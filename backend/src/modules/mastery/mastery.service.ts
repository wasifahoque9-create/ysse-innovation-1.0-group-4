import type { ConfidenceStatus, ResourceType } from "@prisma/client";
import { prisma } from "../../db";
import {
  DEFAULT_BKT_PARAMS,
  buildConceptMappingIndex,
  extractBehaviorFeatures,
  initializeBKTKnowledge,
  interpretLearningBehavior,
  runLearnXEngine,
  type EngineOutput,
  type LearningResource,
  type Question,
  type StudentAnswer,
  type StudentKnowledge,
} from "../../engine";
import { AppError } from "../../utils/AppError";

export interface StudentConceptMasteryDto {
  conceptId: string;
  courseId: string;
  code: string;
  title: string;
  orderIndex: number;
  pKnown: number;
  attemptCount: number;
  confidenceStatus: ConfidenceStatus;
  isInsufficientEvidence: boolean;
  parameterSource: string;
  lastUpdatedAt: Date | null;
}

export const getStudentMasteryList = async (
  userId: string,
  courseId?: string,
): Promise<StudentConceptMasteryDto[]> => {
  if (courseId) {
    const course = await prisma.course.findFirst({
      where: { id: courseId, isPublished: true },
      select: { id: true },
    });
    if (!course) {
      throw new AppError(404, "Published course not found");
    }
  }

  const [concepts, masteryRows] = await Promise.all([
    prisma.concept.findMany({
      where: {
        isActive: true,
        course: { isPublished: true },
        ...(courseId ? { courseId } : {}),
      },
      orderBy: [{ courseId: "asc" }, { orderIndex: "asc" }],
      select: {
        id: true,
        courseId: true,
        code: true,
        title: true,
        orderIndex: true,
      },
    }),
    prisma.studentMastery.findMany({
      where: {
        userId,
        ...(courseId ? { concept: { courseId } } : {}),
      },
      select: {
        conceptId: true,
        pKnown: true,
        attemptCount: true,
        confidenceStatus: true,
        lastUpdatedAt: true,
      },
    }),
  ]);

  const masteryMap = new Map(masteryRows.map((m) => [m.conceptId, m]));

  return concepts.map((c) => {
    const m = masteryMap.get(c.id);
    const attemptCount = m?.attemptCount ?? 0;
    const confidenceStatus: ConfidenceStatus =
      m?.confidenceStatus ?? "NOT_ASSESSED";

    return {
      conceptId: c.id,
      courseId: c.courseId,
      code: c.code,
      title: c.title,
      orderIndex: c.orderIndex,
      pKnown: m?.pKnown ?? 0,
      attemptCount,
      confidenceStatus,
      isInsufficientEvidence: attemptCount < 3,
      parameterSource: "prototype_default",
      lastUpdatedAt: m?.lastUpdatedAt ?? null,
    };
  });
};

const mapResourceTypeToEngine = (
  resourceType: ResourceType,
): LearningResource["type"] => {
  switch (resourceType) {
    case "VIDEO_LINK":
      return "VIDEO";
    case "EXERCISE_SHEET":
      return "EXERCISE";
    case "WORKED_EXAMPLE":
      return "PDF";
    case "ARTICLE":
    default:
      return "ARTICLE";
  }
};

/**
 * Runs the canonical `runLearnXEngine` pipeline + `interpretLearningBehavior`
 * over live Prisma records for a student.
 * Safe for cold-start students (0 attempts / 0 approved resources).
 */
export const getStudentIntelligenceSummary = async (
  userId: string,
  courseId?: string,
): Promise<{
  engineOutput: EngineOutput;
  behaviorInsights: ReturnType<typeof interpretLearningBehavior>;
}> => {
  if (courseId) {
    const course = await prisma.course.findFirst({
      where: { id: courseId, isPublished: true },
      select: { id: true },
    });
    if (!course) {
      throw new AppError(404, "Published course not found");
    }
  }

  const [concepts, masteryRows, questions, gradedAttempts, resources] =
    await Promise.all([
      prisma.concept.findMany({
        where: {
          isActive: true,
          course: { isPublished: true },
          ...(courseId ? { courseId } : {}),
        },
        orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
        select: {
          id: true,
          title: true,
          prerequisites: { select: { prerequisiteConceptId: true } },
        },
      }),
      prisma.studentMastery.findMany({
        where: {
          userId,
          ...(courseId ? { concept: { courseId } } : {}),
        },
        select: {
          conceptId: true,
          pKnown: true,
          attemptCount: true,
          lastUpdatedAt: true,
        },
      }),
      prisma.question.findMany({
        where: {
          status: "ACTIVE",
          course: { isPublished: true },
          ...(courseId ? { courseId } : {}),
        },
        select: {
          id: true,
          questionType: true,
          difficulty: true,
          concepts: { select: { conceptId: true, weight: true } },
        },
      }),
      prisma.attempt.findMany({
        where: {
          userId,
          reviewStatus: { not: "PENDING" },
          question: {
            course: { isPublished: true },
            ...(courseId ? { courseId } : {}),
          },
        },
        orderBy: [{ submittedAt: "asc" }, { attemptOrder: "asc" }],
        select: {
          questionId: true,
          isCorrect: true,
          responseTimeMs: true,
          submittedAt: true,
        },
      }),
      prisma.learningResource.findMany({
        where: {
          reviewStatus: "APPROVED",
          concepts: {
            some: {
              concept: {
                isActive: true,
                course: { isPublished: true },
                ...(courseId ? { courseId } : {}),
              },
            },
          },
        },
        select: {
          id: true,
          title: true,
          resourceType: true,
          contentOrUrl: true,
          concepts: { select: { conceptId: true } },
        },
      }),
    ]);

  const activeConceptIds = new Set(concepts.map((c) => c.id));
  const engineConcepts = concepts.map((c) => ({
    id: c.id,
    name: c.title,
    prerequisiteIds: (c.prerequisites ?? [])
      .map((p) => p.prerequisiteConceptId)
      .filter((pid) => activeConceptIds.has(pid)),
  }));

  const engineQuestions: Question[] = questions
    .map((q) => {
      const validMappings = q.concepts
        .filter((m) => activeConceptIds.has(m.conceptId) && m.weight > 0)
        .map((m) => ({ conceptId: m.conceptId, weight: m.weight }));
      return {
        id: q.id,
        conceptMappings: validMappings,
        type: q.questionType,
        difficulty: q.difficulty,
        correctAnswer: "",
      };
    })
    .filter((q) => q.conceptMappings.length > 0);

  const validQuestionIds = new Set(engineQuestions.map((q) => q.id));

  const masteryMap = new Map(masteryRows.map((m) => [m.conceptId, m]));
  const previousKnowledge: StudentKnowledge[] = concepts.map((c) => {
    const m = masteryMap.get(c.id);
    return initializeBKTKnowledge({
      studentId: userId,
      conceptId: c.id,
      previousKnowledge: m
        ? {
            studentId: userId,
            conceptId: c.id,
            bktModel: {
              ...DEFAULT_BKT_PARAMS,
              probMastery: m.pKnown,
            },
            totalAttempts: m.attemptCount,
            correctAttempts: 0,
            updatedAt: m.lastUpdatedAt,
          }
        : undefined,
    });
  });

  // Pass persisted answers ONLY for behavior/prediction context; BKT state is already persisted.
  const answers: StudentAnswer[] = gradedAttempts
    .filter((a) => validQuestionIds.has(a.questionId))
    .map((a) => ({
      studentId: userId,
      questionId: a.questionId,
      isCorrect: a.isCorrect,
      responseTimeMs: Math.max(0, a.responseTimeMs ?? 0),
      answeredAt: a.submittedAt,
    }));

  const engineResources: LearningResource[] = resources
    .map((r) => ({
      id: r.id,
      title: r.title,
      conceptIds: r.concepts
        .map((c) => c.conceptId)
        .filter((cid) => activeConceptIds.has(cid)),
      type: mapResourceTypeToEngine(r.resourceType),
      difficulty: "MEDIUM" as const,
      url: r.contentOrUrl,
    }))
    .filter((r) => r.conceptIds.length > 0);

  const engineOutput = runLearnXEngine({
    studentId: userId,
    questions: engineQuestions,
    concepts: engineConcepts,
    previousKnowledge,
    answers: [], // avoid double-counting already-persisted BKT updates
    resources: engineResources,
    answeredQuestionIds: answers.map((a) => a.questionId),
    ...(courseId && engineConcepts.length > 0
      ? { targetConceptIds: engineConcepts.map((c) => c.id) }
      : {}),
  });

  // Compute learning behavior & insights using actual graded attempts (without double-counting persisted BKT)
  const learningBehavior =
    engineQuestions.length > 0 && answers.length > 0
      ? extractBehaviorFeatures({
          studentId: userId,
          answers,
          mappingIndex: buildConceptMappingIndex(engineQuestions, engineConcepts),
        })
      : engineOutput.learningBehavior;

  const behaviorInsights = interpretLearningBehavior(learningBehavior);

  return {
    engineOutput: {
      ...engineOutput,
      learningBehavior,
      // Expose 0 for unassessed concepts consistent with mastery API
      knowledgeGaps: engineOutput.knowledgeGaps.map((g) => ({
        ...g,
        masteryProbability: g.evidenceCount === 0 ? 0 : g.masteryProbability,
      })),
    },
    behaviorInsights,
  };
};
