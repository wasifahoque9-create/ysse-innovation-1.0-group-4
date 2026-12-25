import type {
  AssessmentType,
  ConfidenceStatus,
  Difficulty,
  Prisma,
  QuestionType,
  SessionStatus,
} from "@prisma/client";
import { prisma } from "../../db";
import {
  DEFAULT_BKT_PARAMS,
  adaptDifficulty,
  detectColdStart,
  detectKnowledgeGaps,
  initializeBKTKnowledge,
  selectNextQuestion,
  toPrismaQuestionType,
  updateStudentKnowledge,
  type BKTModel,
  type StudentKnowledge,
} from "../../engine";
import { AppError } from "../../utils/AppError";
import type { SubmitAnswerBody } from "./sessions.validation";

interface McqOption {
  id: string;
  text: string;
}

export interface SessionDto {
  id: string;
  assessmentId: string;
  status: SessionStatus;
  maxItems: number;
  attemptedCount: number;
  remainingCount: number;
  currentQuestionId: string | null;
  startedAt: Date;
  completedAt: Date | null;
  assessment: {
    id: string;
    title: string;
    type: AssessmentType;
    courseId: string;
  };
}

export interface DeliveredQuestionDto {
  id: string;
  questionType: QuestionType;
  difficulty: Difficulty;
  stem: string;
  options: McqOption[];
  conceptIds: string[];
}

export interface MasteryUpdateDto {
  conceptId: string;
  code: string;
  title: string;
  priorKnown: number;
  nextKnown: number;
  attemptCount: number;
  confidenceStatus: ConfidenceStatus;
  parameterSource: string;
}

const parseMcqOptions = (options: unknown): McqOption[] =>
  Array.isArray(options) ? (options as unknown as McqOption[]) : [];

const toQuestionDto = (question: {
  id: string;
  questionType: QuestionType;
  difficulty: Difficulty;
  stem: string;
  options: unknown;
  concepts: { conceptId: string }[];
}): DeliveredQuestionDto => ({
  id: question.id,
  questionType: question.questionType,
  difficulty: question.difficulty,
  stem: question.stem,
  options: parseMcqOptions(question.options),
  conceptIds: question.concepts.map((c) => c.conceptId),
});

const parseBktModel = (raw: unknown, fallbackMastery: number): BKTModel => {
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    const pKnown =
      typeof obj.probMastery === "number"
        ? obj.probMastery
        : typeof obj.pKnown === "number"
          ? obj.pKnown
          : fallbackMastery;
    const pLearn =
      typeof obj.probTransit === "number"
        ? obj.probTransit
        : typeof obj.pLearn === "number"
          ? obj.pLearn
          : DEFAULT_BKT_PARAMS.probTransit;
    const pSlip =
      typeof obj.probSlip === "number"
        ? obj.probSlip
        : typeof obj.pSlip === "number"
          ? obj.pSlip
          : DEFAULT_BKT_PARAMS.probSlip;
    const pGuess =
      typeof obj.probGuess === "number"
        ? obj.probGuess
        : typeof obj.pGuess === "number"
          ? obj.pGuess
          : DEFAULT_BKT_PARAMS.probGuess;

    return {
      probMastery: pKnown,
      probTransit: pLearn,
      probSlip: pSlip,
      probGuess: pGuess,
    };
  }
  return {
    ...DEFAULT_BKT_PARAMS,
    probMastery: fallbackMastery,
  };
};

const toConfidenceStatus = (attemptCount: number): ConfidenceStatus => {
  if (attemptCount <= 0) return "NOT_ASSESSED";
  if (attemptCount <= 2) return "INSUFFICIENT_EVIDENCE";
  return "PROVISIONAL_ESTIMATE";
};

/**
 * Policy: A student may have at most one ACTIVE session per assessment at a time.
 */
export const createAssessmentSession = async (
  userId: string,
  assessmentId: string,
): Promise<SessionDto> => {
  const assessment = await prisma.assessment.findFirst({
    where: {
      id: assessmentId,
      isPublished: true,
      course: { isPublished: true },
    },
    select: {
      id: true,
      title: true,
      type: true,
      maxItems: true,
      courseId: true,
    },
  });

  if (!assessment) {
    throw new AppError(404, "Published assessment not found");
  }

  const existingActive = await prisma.assessmentSession.findFirst({
    where: {
      userId,
      assessmentId: assessment.id,
      status: "ACTIVE",
    },
    select: { id: true },
  });

  if (existingActive) {
    throw new AppError(
      409,
      "An active session already exists for this assessment",
    );
  }

  const session = await prisma.assessmentSession.create({
    data: {
      assessmentId: assessment.id,
      userId,
      status: "ACTIVE",
      currentItemIndex: 0,
      currentQuestionId: null,
    },
  });

  return {
    id: session.id,
    assessmentId: session.assessmentId,
    status: session.status,
    maxItems: assessment.maxItems,
    attemptedCount: 0,
    remainingCount: assessment.maxItems,
    currentQuestionId: session.currentQuestionId,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    assessment: {
      id: assessment.id,
      title: assessment.title,
      type: assessment.type,
      courseId: assessment.courseId,
    },
  };
};

export const getNextQuestionForSession = async (
  sessionId: string,
  userId: string,
) => {
  return prisma.$transaction(async (tx) => {
    const session = await tx.assessmentSession.findUnique({
      where: { id: sessionId },
      include: {
        assessment: {
          select: {
            id: true,
            courseId: true,
            maxItems: true,
          },
        },
        attempts: {
          select: { questionId: true, isCorrect: true, reviewStatus: true },
        },
      },
    });

    if (!session) {
      throw new AppError(404, "Assessment session not found");
    }
    if (session.userId !== userId) {
      throw new AppError(403, "Forbidden access to this session");
    }
    if (session.status !== "ACTIVE") {
      throw new AppError(409, "Assessment session is already completed or closed");
    }

    const attemptedIds = session.attempts.map((a) => a.questionId);
    if (attemptedIds.length >= session.assessment.maxItems) {
      await tx.assessmentSession.update({
        where: { id: session.id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          currentQuestionId: null,
        },
      });
      throw new AppError(409, "Assessment session has reached maximum items");
    }

    // Idempotent delivery: if a valid currentQuestionId is already assigned, return it
    if (session.currentQuestionId) {
      const currentQ = await tx.question.findFirst({
        where: {
          id: session.currentQuestionId,
          courseId: session.assessment.courseId,
          status: "ACTIVE",
        },
        select: {
          id: true,
          questionType: true,
          difficulty: true,
          stem: true,
          options: true,
          concepts: { select: { conceptId: true } },
        },
      });

      if (currentQ && !attemptedIds.includes(currentQ.id)) {
        return {
          sessionId: session.id,
          progress: {
            attemptedCount: attemptedIds.length,
            maxItems: session.assessment.maxItems,
            remainingCount: session.assessment.maxItems - attemptedIds.length,
          },
          question: toQuestionDto(currentQ),
        };
      }
    }

    const courseId = session.assessment.courseId;

    const [concepts, masteryRows, courseQuestions] = await Promise.all([
      tx.concept.findMany({
        where: { courseId, isActive: true },
        select: {
          id: true,
          title: true,
          priorityWeight: true,
          prerequisites: { select: { prerequisiteConceptId: true } },
        },
      }),
      tx.studentMastery.findMany({
        where: {
          userId,
          concept: { courseId, isActive: true },
        },
        select: { conceptId: true, pKnown: true, attemptCount: true },
      }),
      tx.question.findMany({
        where: { courseId, status: "ACTIVE" },
        select: {
          id: true,
          courseId: true,
          status: true,
          questionType: true,
          difficulty: true,
          stem: true,
          options: true,
          irtA: true,
          irtB: true,
          parameterSource: true,
          concepts: { select: { conceptId: true } },
        },
      }),
    ]);

    const masteryByConcept = new Map(
      masteryRows.map((m) => [m.conceptId, m]),
    );

    const knowledgeStates: StudentKnowledge[] = concepts.map((c) => {
      const m = masteryByConcept.get(c.id);
      const attempts = m?.attemptCount ?? 0;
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
              totalAttempts: attempts,
              correctAttempts: 0,
              updatedAt: new Date(),
            }
          : undefined,
      });
    });

    const activeConceptIds = new Set(concepts.map((c) => c.id));
    const engineConcepts = concepts.map((c) => ({
      id: c.id,
      name: c.title,
      prerequisiteIds: (c.prerequisites ?? [])
        .map((p) => p.prerequisiteConceptId)
        .filter((pid) => activeConceptIds.has(pid)),
    }));

    const knowledgeGaps = detectKnowledgeGaps(
      knowledgeStates,
      concepts.map((c) => c.id),
    );

    const engineQuestions = courseQuestions
      .map((q) => ({
        id: q.id,
        type: q.questionType,
        difficulty: q.difficulty,
        correctAnswer: "",
        conceptMappings: q.concepts
          .filter((c) => activeConceptIds.has(c.conceptId))
          .map((c) => ({ conceptId: c.conceptId, weight: 1 })),
      }))
      .filter((q) => q.conceptMappings.length > 0);

    const coldStartStatus = detectColdStart({
      studentId: userId,
      concepts: engineConcepts,
      questions: engineQuestions,
      answers: [],
      previousKnowledge: knowledgeStates,
      targetConceptIds: concepts.map((c) => c.id),
    });

    const evidenced = knowledgeGaps.filter(
      (g) => g.evidenceCount > 0 && g.masteryProbability !== null,
    );
    const meanMastery =
      evidenced.length > 0
        ? evidenced.reduce((s, g) => s + (g.masteryProbability ?? 0), 0) /
          evidenced.length
        : null;

    const gradedSessionAttempts = session.attempts.filter(
      (a) => a.reviewStatus !== "PENDING",
    );
    const recentAttempts = gradedSessionAttempts.length;
    const recentAccuracy =
      recentAttempts > 0
        ? gradedSessionAttempts.filter((a) => a.isCorrect).length /
          recentAttempts
        : null;

    const difficultyDecision = adaptDifficulty({
      currentDifficulty: null,
      masteryProbability: meanMastery,
      recentAttempts,
      recentAccuracy,
      isColdStart: coldStartStatus.isColdStart,
    });

    // Cold-start safe canonical selector from src/engine/ (no uncalibrated IRT ranking).
    const selection = selectNextQuestion({
      questions: courseQuestions.map((q) => ({
        id: q.id,
        type: q.questionType,
        difficulty: q.difficulty,
        status: q.status,
        conceptMappings: q.concepts.map((c) => ({
          conceptId: c.conceptId,
          weight: 1,
        })),
      })),
      concepts: engineConcepts,
      knowledgeGaps,
      preferredDifficulty: difficultyDecision.nextDifficulty,
      attemptedQuestionIds: attemptedIds,
    });

    if (!selection.selectedQuestion) {
      throw new AppError(409, "No eligible questions remain for this session");
    }

    const nextQuestion = courseQuestions.find(
      (q) => q.id === selection.selectedQuestion?.id,
    );

    if (!nextQuestion) {
      throw new AppError(409, "No eligible questions remain for this session");
    }

    await tx.assessmentSession.update({
      where: { id: session.id },
      data: { currentQuestionId: nextQuestion.id },
    });

    return {
      sessionId: session.id,
      progress: {
        attemptedCount: attemptedIds.length,
        maxItems: session.assessment.maxItems,
        remainingCount: session.assessment.maxItems - attemptedIds.length,
      },
      question: toQuestionDto(nextQuestion),
    };
  });
};

export const submitAnswerForSession = async (
  sessionId: string,
  userId: string,
  input: SubmitAnswerBody,
) => {
  return prisma.$transaction(async (tx) => {
    const session = await tx.assessmentSession.findUnique({
      where: { id: sessionId },
      include: {
        assessment: {
          select: { id: true, courseId: true, maxItems: true },
        },
        attempts: {
          select: { questionId: true, isCorrect: true, reviewStatus: true },
        },
      },
    });

    if (!session) {
      throw new AppError(404, "Assessment session not found");
    }
    if (session.userId !== userId) {
      throw new AppError(403, "Forbidden access to this session");
    }
    if (session.status !== "ACTIVE") {
      throw new AppError(409, "Assessment session is already completed or closed");
    }

    if (session.attempts.some((a) => a.questionId === input.questionId)) {
      throw new AppError(
        409,
        "Duplicate submission for this question in session",
      );
    }

    if (session.currentQuestionId !== input.questionId) {
      throw new AppError(
        400,
        "Submitted question does not match the currently delivered session question",
      );
    }

    const question = await tx.question.findFirst({
      where: {
        id: input.questionId,
        courseId: session.assessment.courseId,
        status: "ACTIVE",
      },
      select: {
        id: true,
        questionType: true,
        options: true,
        answerKey: true,
        explanation: true,
        concepts: {
          select: {
            conceptId: true,
            concept: {
              select: { id: true, code: true, title: true },
            },
          },
        },
      },
    });

    if (!question) {
      throw new AppError(409, "Question is no longer eligible for this session");
    }

    // Enforce canonical Prisma QuestionType boundary guard before grading/persistence.
    toPrismaQuestionType(question.questionType);

    let isCorrect = false;
    let reviewStatus: "PENDING" | "CORRECT" | "INCORRECT" = "PENDING";

    if (question.questionType === "MCQ") {
      const options = parseMcqOptions(question.options);
      const validOptionIds = new Set(options.map((o) => o.id));
      if (!validOptionIds.has(input.selectedOption)) {
        throw new AppError(400, "Validation Error", [
          {
            field: "selectedOption",
            message: "selectedOption must match one of the question options",
          },
        ]);
      }
      isCorrect = input.selectedOption === question.answerKey;
      reviewStatus = isCorrect ? "CORRECT" : "INCORRECT";
    } else if (question.questionType === "SHORT_ANSWER") {
      // Short-answer submissions are not auto-graded; they await manual review.
      isCorrect = false;
      reviewStatus = "PENDING";
    }

    const newAttemptCount = session.attempts.length + 1;
    const isSessionCompleted = newAttemptCount >= session.assessment.maxItems;

    // Atomic compare-and-clear guard against concurrent duplicate submissions
    const updated = await tx.assessmentSession.updateMany({
      where: {
        id: session.id,
        status: "ACTIVE",
        currentQuestionId: input.questionId,
      },
      data: {
        currentQuestionId: null,
        currentItemIndex: newAttemptCount,
        ...(isSessionCompleted
          ? { status: "COMPLETED", completedAt: new Date() }
          : {}),
      },
    });

    if (updated.count !== 1) {
      throw new AppError(
        409,
        "Concurrent submission conflict or session state changed",
      );
    }

    const attempt = await tx.attempt.create({
      data: {
        sessionId: session.id,
        userId,
        questionId: question.id,
        attemptOrder: newAttemptCount,
        submittedAnswer: { selectedOption: input.selectedOption },
        isCorrect,
        reviewStatus,
        responseTimeMs: input.responseTimeMs,
      },
      select: {
        id: true,
        attemptOrder: true,
        isCorrect: true,
        reviewStatus: true,
        responseTimeMs: true,
        submittedAt: true,
      },
    });

    // Update BKT mastery using canonical src/engine/ BKT modules in the same transaction.
    // Short-answer submissions pending review do not affect mastery until graded.
    const masteryUpdates: MasteryUpdateDto[] = [];

    if (reviewStatus !== "PENDING") {
      for (const qc of question.concepts) {
        const existingMastery = await tx.studentMastery.findUnique({
          where: {
            userId_conceptId: { userId, conceptId: qc.conceptId },
          },
        });

        const priorKnown = existingMastery?.pKnown ?? DEFAULT_BKT_PARAMS.probMastery;
        const bktModel = parseBktModel(existingMastery?.bktParams, priorKnown);
        const currentKnowledge = initializeBKTKnowledge({
          studentId: userId,
          conceptId: qc.conceptId,
          previousKnowledge: existingMastery
            ? {
                studentId: userId,
                conceptId: qc.conceptId,
                bktModel,
                totalAttempts: existingMastery.attemptCount,
                correctAttempts: 0,
                updatedAt: existingMastery.lastUpdatedAt,
              }
            : undefined,
        });

        const updatedKnowledge = updateStudentKnowledge(
          currentKnowledge,
          isCorrect,
          attempt.submittedAt,
        );

        const nextConceptAttemptCount = updatedKnowledge.totalAttempts;
        const confidenceStatus = toConfidenceStatus(nextConceptAttemptCount);
        const persistedParams = {
          pKnown: updatedKnowledge.bktModel.probMastery,
          pLearn: updatedKnowledge.bktModel.probTransit,
          pSlip: updatedKnowledge.bktModel.probSlip,
          pGuess: updatedKnowledge.bktModel.probGuess,
          parameterSource: "prototype_default",
        };

        const savedMastery = await tx.studentMastery.upsert({
          where: {
            userId_conceptId: { userId, conceptId: qc.conceptId },
          },
          update: {
            pKnown: updatedKnowledge.bktModel.probMastery,
            attemptCount: nextConceptAttemptCount,
            confidenceStatus,
            bktParams: persistedParams as unknown as Prisma.InputJsonValue,
          },
          create: {
            userId,
            conceptId: qc.conceptId,
            pKnown: updatedKnowledge.bktModel.probMastery,
            attemptCount: nextConceptAttemptCount,
            confidenceStatus,
            bktParams: persistedParams as unknown as Prisma.InputJsonValue,
          },
        });

        masteryUpdates.push({
          conceptId: qc.conceptId,
          code: qc.concept.code,
          title: qc.concept.title,
          priorKnown: currentKnowledge.bktModel.probMastery,
          nextKnown: savedMastery.pKnown,
          attemptCount: savedMastery.attemptCount,
          confidenceStatus: savedMastery.confidenceStatus,
          parameterSource: "prototype_default",
        });
      }
    }

    return {
      attemptId: attempt.id,
      questionId: question.id,
      attemptOrder: attempt.attemptOrder,
      isCorrect: attempt.isCorrect,
      reviewStatus: attempt.reviewStatus,
      explanation: question.explanation,
      responseTimeMs: attempt.responseTimeMs,
      submittedAt: attempt.submittedAt,
      sessionStatus: isSessionCompleted ? "COMPLETED" : "ACTIVE",
      progress: {
        attemptedCount: newAttemptCount,
        maxItems: session.assessment.maxItems,
        remainingCount: Math.max(
          0,
          session.assessment.maxItems - newAttemptCount,
        ),
      },
      masteryUpdates,
    };
  });
};

export const getSessionProgress = async (
  sessionId: string,
  userId: string,
): Promise<SessionDto> => {
  const session = await prisma.assessmentSession.findUnique({
    where: { id: sessionId },
    include: {
      assessment: {
        select: { id: true, title: true, type: true, maxItems: true, courseId: true },
      },
      _count: { select: { attempts: true } },
    },
  });

  if (!session) {
    throw new AppError(404, "Assessment session not found");
  }
  if (session.userId !== userId) {
    throw new AppError(403, "Forbidden access to this session");
  }

  const attemptedCount = session._count.attempts;
  return {
    id: session.id,
    assessmentId: session.assessmentId,
    status: session.status,
    maxItems: session.assessment.maxItems,
    attemptedCount,
    remainingCount: Math.max(0, session.assessment.maxItems - attemptedCount),
    currentQuestionId: session.currentQuestionId,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    assessment: {
      id: session.assessment.id,
      title: session.assessment.title,
      type: session.assessment.type,
      courseId: session.assessment.courseId,
    },
  };
};

export const getSessionResults = async (sessionId: string, userId: string) => {
  const session = await prisma.assessmentSession.findUnique({
    where: { id: sessionId },
    include: {
      assessment: {
        select: { id: true, title: true, type: true, maxItems: true, courseId: true },
      },
      attempts: {
        orderBy: { attemptOrder: "asc" },
        select: {
          id: true,
          attemptOrder: true,
          questionId: true,
          submittedAnswer: true,
          isCorrect: true,
          reviewStatus: true,
          responseTimeMs: true,
          submittedAt: true,
          question: {
            select: {
              stem: true,
              difficulty: true,
              explanation: true,
            },
          },
        },
      },
    },
  });

  if (!session) {
    throw new AppError(404, "Assessment session not found");
  }
  if (session.userId !== userId) {
    throw new AppError(403, "Forbidden access to this session");
  }

  const attemptedCount = session.attempts.length;
  const correctCount = session.attempts.filter((a) => a.isCorrect).length;

  return {
    sessionId: session.id,
    status: session.status,
    assessment: session.assessment,
    summary: {
      maxItems: session.assessment.maxItems,
      attemptedCount,
      remainingCount: Math.max(0, session.assessment.maxItems - attemptedCount),
      correctCount,
      scorePercentage:
        attemptedCount > 0
          ? Number(((correctCount / attemptedCount) * 100).toFixed(2))
          : 0,
    },
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    attempts: session.attempts.map((a) => ({
      id: a.id,
      attemptOrder: a.attemptOrder,
      questionId: a.questionId,
      stem: a.question.stem,
      difficulty: a.question.difficulty,
      submittedAnswer: a.submittedAnswer,
      isCorrect: a.isCorrect,
      reviewStatus: a.reviewStatus,
      explanation: a.question.explanation,
      responseTimeMs: a.responseTimeMs,
      submittedAt: a.submittedAt,
    })),
  };
};
