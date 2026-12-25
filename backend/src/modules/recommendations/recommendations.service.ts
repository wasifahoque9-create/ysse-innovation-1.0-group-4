import type { ConfidenceStatus, ResourceType } from "@prisma/client";
import { prisma } from "../../db";
import {
  DEFAULT_BKT_PARAMS,
  detectKnowledgeGaps,
  generateLearningPath,
  initializeBKTKnowledge,
  matchLearningResources,
  type LearningPathStep,
  type LearningResource,
  type StudentKnowledge,
} from "../../engine";
import { AppError } from "../../utils/AppError";

export interface RecommendationDto {
  resource: {
    id: string;
    title: string;
    description: string | null;
    resourceType: ResourceType;
    contentOrUrl: string;
    language: string;
    reviewedAt: Date | null;
  };
  concept: {
    id: string;
    courseId: string;
    code: string;
    title: string;
    orderIndex: number;
    pKnown: number;
    attemptCount: number;
    confidenceStatus: ConfidenceStatus;
  };
  reason: string;
}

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

const loadConceptAndMasteryContext = async (
  userId: string,
  courseId?: string,
) => {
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
      orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
      select: {
        id: true,
        courseId: true,
        code: true,
        title: true,
        orderIndex: true,
        prerequisites: {
          select: { prerequisiteConceptId: true },
        },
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

  const masteryMap = new Map(masteryRows.map((m) => [m.conceptId, m]));

  const knowledgeStates: StudentKnowledge[] = concepts.map((c) => {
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
            updatedAt: new Date(),
          }
        : undefined,
    });
  });

  const knowledgeGaps = detectKnowledgeGaps(
    knowledgeStates,
    concepts.map((c) => c.id),
  );

  const learningPath: LearningPathStep[] =
    concepts.length > 0
      ? generateLearningPath({
          concepts: engineConcepts,
          knowledgeGaps,
        })
      : [];

  return { concepts, masteryMap, engineConcepts, knowledgeGaps, learningPath };
};

export const getStudentLearningPath = async (
  userId: string,
  courseId?: string,
): Promise<LearningPathStep[]> => {
  const { learningPath } = await loadConceptAndMasteryContext(userId, courseId);
  return learningPath;
};

export const getStudentRecommendations = async (
  userId: string,
  courseId?: string,
): Promise<RecommendationDto[]> => {
  const [context, approvedResources] = await Promise.all([
    loadConceptAndMasteryContext(userId, courseId),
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
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        description: true,
        resourceType: true,
        contentOrUrl: true,
        language: true,
        reviewedAt: true,
        concepts: {
          select: { conceptId: true },
        },
      },
    }),
  ]);

  const { concepts, masteryMap, knowledgeGaps, learningPath } = context;
  if (approvedResources.length === 0 || concepts.length === 0) {
    return [];
  }

  const conceptById = new Map(concepts.map((c) => [c.id, c]));
  const resourceById = new Map(approvedResources.map((r) => [r.id, r]));

  const engineResources: LearningResource[] = approvedResources.map((r) => ({
    id: r.id,
    title: r.title,
    conceptIds: r.concepts.map((rc) => rc.conceptId),
    type: mapResourceTypeToEngine(r.resourceType),
    difficulty: "MEDIUM",
    url: r.contentOrUrl,
  }));

  const matched = matchLearningResources({
    studentId: userId,
    knowledgeGaps,
    resources: engineResources,
    learningPath,
  });

  const recommendations: RecommendationDto[] = [];
  const seenResourceIds = new Set<string>();
  for (const rec of matched) {
    const concept = conceptById.get(rec.conceptId);
    if (!concept) continue;

    const m = masteryMap.get(concept.id);
    for (const resourceId of rec.resourceIds) {
      if (seenResourceIds.has(resourceId)) continue;
      const resource = resourceById.get(resourceId);
      if (!resource) continue;
      seenResourceIds.add(resourceId);

      recommendations.push({
        resource: {
          id: resource.id,
          title: resource.title,
          description: resource.description,
          resourceType: resource.resourceType,
          contentOrUrl: resource.contentOrUrl,
          language: resource.language,
          reviewedAt: resource.reviewedAt,
        },
        concept: {
          id: concept.id,
          courseId: concept.courseId,
          code: concept.code,
          title: concept.title,
          orderIndex: concept.orderIndex,
          pKnown: m?.pKnown ?? 0,
          attemptCount: m?.attemptCount ?? 0,
          confidenceStatus: (m?.confidenceStatus ??
            "NOT_ASSESSED") as ConfidenceStatus,
        },
        reason: rec.reason,
      });
    }
  }

  return recommendations;
};
