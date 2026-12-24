import type {
  AssessmentType,
  ConfidenceStatus,
  Difficulty,
  Prisma,
  QuestionType,
  SessionStatus,
} from "@prisma/client";
import { prisma } from "../../db";
import { selectNextAdaptiveQuestion } from "../../intelligence/adaptiveSelector";
import {
  DEFAULT_BKT_PARAMETERS,
  getBktEvidenceStatus,
  updateBkt,
  type BktParameters,
} from "../../intelligence/bkt";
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

const parseBktParams = (raw: unknown): BktParameters => {
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (
      typeof obj.pKnown === "number" &&
      typeof obj.pLearn === "number" &&
      typeof obj.pSlip === "number" &&
      typeof obj.pGuess === "number"
    ) {
      return {
        pKnown: obj.pKnown,
        pLearn: obj.pLearn,
        pSlip: obj.pSlip,
        pGuess: obj.pGuess,
        parameterSource:
          typeof obj.parameterSource === "string"
            ? obj.parameterSource
            : DEFAULT_BKT_PARAMETERS.parameterSource,
      };
    }
  }
  return { ...DEFAULT_BKT_PARAMETERS };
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
          select: { questionId: true },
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
        select: { id: true, priorityWeight: true },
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

    // Cold-start safe: concepts without a StudentMastery row use DEFAULT_BKT_PARAMETERS.pKnown (0.20)
    // and attemptCount = 0. No calibrated theta is fabricated, so selector uses mastery-based difficulty.
    const selection = selectNextAdaptiveQuestion({
      courseId,
      questions: courseQuestions.map((q) => ({
        id: q.id,
        courseId: q.courseId,
        status: q.status,
        difficulty: q.difficulty,
        conceptIds: q.concepts.map((c) => c.conceptId),
        irtA: q.irtA,
        irtB: q.irtB,
        parameterSource: q.parameterSource,
      })),
      conceptMasteries: concepts.map((c) => {
        const m = masteryByConcept.get(c.id);
        return {
          conceptId: c.id,
          pKnown: m?.pKnown ?? DEFAULT_BKT_PARAMETERS.pKnown,
          attemptCount: m?.attemptCount ?? 0,
          priorityWeight: c.priorityWeight,
        };
      }),
      attemptedQuestionIds: attemptedIds,
      currentAttemptCount: attemptedIds.length,
      maxItems: session.assessment.maxItems,
      estimatedAbilityTheta: null,
    });

    if (selection.completed || !selection.selectedQuestionId) {
      throw new AppError(409, "No eligible questions remain for this session");
    }

    const nextQuestion = courseQuestions.find(
      (q) => q.id === selection.selectedQuestionId,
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
          select: { questionId: true },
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

    if (question.questionType !== "MCQ") {
      throw new AppError(
        400,
        `Unsupported question type: ${question.questionType}`,
      );
    }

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

    const isCorrect = input.selectedOption === question.answerKey;

    const attempt = await tx.attempt.create({
      data: {
        sessionId: session.id,
        userId,
        questionId: question.id,
        attemptOrder: newAttemptCount,
        submittedAnswer: { selectedOption: input.selectedOption },
        isCorrect,
        responseTimeMs: input.responseTimeMs,
      },
      select: {
        id: true,
        attemptOrder: true,
        isCorrect: true,
        responseTimeMs: true,
        submittedAt: true,
      },
    });

    // Update BKT mastery for every concept mapped to this question in the same transaction
    const masteryUpdates: MasteryUpdateDto[] = [];

    for (const qc of question.concepts) {
      const existingMastery = await tx.studentMastery.findUnique({
        where: {
          userId_conceptId: { userId, conceptId: qc.conceptId },
        },
      });

      const priorKnown = existingMastery?.pKnown ?? DEFAULT_BKT_PARAMETERS.pKnown;
      const bktParams = parseBktParams(existingMastery?.bktParams);
      const bktResult = updateBkt(priorKnown, isCorrect, bktParams);

      const nextConceptAttemptCount = (existingMastery?.attemptCount ?? 0) + 1;
      const confidenceStatus = getBktEvidenceStatus(nextConceptAttemptCount);

      const savedMastery = await tx.studentMastery.upsert({
        where: {
          userId_conceptId: { userId, conceptId: qc.conceptId },
        },
        update: {
          pKnown: bktResult.nextKnown,
          attemptCount: nextConceptAttemptCount,
          confidenceStatus,
          bktParams: {
            ...bktParams,
            pKnown: bktResult.nextKnown,
          } as unknown as Prisma.InputJsonValue,
        },
        create: {
          userId,
          conceptId: qc.conceptId,
          pKnown: bktResult.nextKnown,
          attemptCount: nextConceptAttemptCount,
          confidenceStatus,
          bktParams: {
            ...bktParams,
            pKnown: bktResult.nextKnown,
          } as unknown as Prisma.InputJsonValue,
        },
      });

      masteryUpdates.push({
        conceptId: qc.conceptId,
        code: qc.concept.code,
        title: qc.concept.title,
        priorKnown: bktResult.priorKnown,
        nextKnown: savedMastery.pKnown,
        attemptCount: savedMastery.attemptCount,
        confidenceStatus: savedMastery.confidenceStatus,
        parameterSource: bktResult.parameterSource,
      });
    }

    return {
      attemptId: attempt.id,
      questionId: question.id,
      attemptOrder: attempt.attemptOrder,
      isCorrect: attempt.isCorrect,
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
      explanation: a.question.explanation,
      responseTimeMs: a.responseTimeMs,
      submittedAt: a.submittedAt,
    })),
  };
};
