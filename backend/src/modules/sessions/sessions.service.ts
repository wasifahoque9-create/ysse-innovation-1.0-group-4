import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { selectNextQuestion } from "../../intelligence/adaptiveSelector";
import {
  DEFAULT_BKT_PARAMS,
  getConfidenceStatus,
  updateBktMastery,
  type BktParams,
} from "../../intelligence/bkt";
import { AppError } from "../../utils/AppError";
import type { CreateSessionBody, SubmitAnswerBody } from "./sessions.validation";

export const createAssessmentSession = async (
  userId: string,
  input: CreateSessionBody,
) => {
  const assessment = await prisma.assessment.findUnique({
    where: { id: input.assessmentId },
    select: { id: true, courseId: true, title: true, type: true, maxItems: true, active: true },
  });

  if (!assessment || !assessment.active) {
    throw new AppError(404, "Active assessment not found");
  }

  const session = await prisma.assessmentSession.create({
    data: {
      assessmentId: assessment.id,
      userId,
      status: "active",
    },
    include: {
      assessment: {
        select: { id: true, title: true, type: true, maxItems: true, courseId: true },
      },
    },
  });

  return session;
};

export const getNextQuestionForSession = async (
  sessionId: string,
  userId: string,
) => {
  const session = await prisma.assessmentSession.findUnique({
    where: { id: sessionId },
    include: {
      assessment: true,
      attempts: {
        include: {
          question: {
            include: {
              concepts: { select: { conceptId: true } },
            },
          },
        },
      },
    },
  });

  if (!session) {
    throw new AppError(404, "Session not found");
  }
  if (session.userId !== userId) {
    throw new AppError(403, "Forbidden access to this session");
  }
  if (session.status !== "active") {
    return {
      completed: true,
      sessionStatus: session.status,
      question: null,
      selectionMeta: null,
    };
  }

  if (session.attempts.length >= session.assessment.maxItems) {
    await prisma.assessmentSession.update({
      where: { id: session.id },
      data: { status: "completed", completedAt: new Date() },
    });

    return {
      completed: true,
      sessionStatus: "completed",
      question: null,
      selectionMeta: null,
    };
  }

  const courseId = session.assessment.courseId;

  const [concepts, masteryRows, questions] = await Promise.all([
    prisma.concept.findMany({
      where: { courseId, active: true },
      select: { id: true, code: true, title: true, priorityWeight: true },
    }),
    prisma.studentMastery.findMany({
      where: { userId },
      select: { conceptId: true, pKnown: true, evidenceCount: true },
    }),
    prisma.question.findMany({
      where: { courseId, status: "active" },
      include: {
        concepts: { select: { conceptId: true } },
      },
    }),
  ]);

  const masteryByConcept = new Map(
    masteryRows.map((m) => [m.conceptId, m]),
  );

  const sessionConceptCounts: Record<string, number> = {};
  for (const attempt of session.attempts) {
    for (const qc of attempt.question.concepts) {
      sessionConceptCounts[qc.conceptId] =
        (sessionConceptCounts[qc.conceptId] ?? 0) + 1;
    }
  }

  const selection = selectNextQuestion({
    candidates: questions.map((q) => ({
      id: q.id,
      difficulty: q.difficulty,
      conceptIds: q.concepts.map((c) => c.conceptId),
      irtA: q.irtA,
      irtB: q.irtB,
      active: q.status === "active",
    })),
    administeredQuestionIds: session.attempts.map((a) => a.questionId),
    conceptStates: concepts.map((c) => {
      const m = masteryByConcept.get(c.id);
      return {
        conceptId: c.id,
        pKnown: m?.pKnown ?? DEFAULT_BKT_PARAMS.L0,
        evidenceCount: m?.evidenceCount ?? 0,
        priorityWeight: c.priorityWeight,
      };
    }),
    sessionConceptCounts,
  });

  if (!selection.selectedQuestionId) {
    await prisma.assessmentSession.update({
      where: { id: session.id },
      data: { status: "completed", completedAt: new Date() },
    });

    return {
      completed: true,
      sessionStatus: "completed",
      question: null,
      selectionMeta: selection,
    };
  }

  const chosen = questions.find((q) => q.id === selection.selectedQuestionId)!;

  // Never include answerKey or explanation in next-question response
  return {
    completed: false,
    sessionStatus: session.status,
    progress: {
      answeredCount: session.attempts.length,
      maxItems: session.assessment.maxItems,
    },
    question: {
      id: chosen.id,
      stem: chosen.stem,
      options: chosen.options,
      difficulty: chosen.difficulty,
      concepts: chosen.concepts.map((c) => c.conceptId),
    },
    selectionMeta: {
      targetConceptId: selection.targetConceptId,
      targetDifficulty: selection.targetDifficulty,
      fallbackUsed: selection.fallbackUsed,
      reason: selection.reason,
      trace: selection.trace,
    },
  };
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
        assessment: true,
        _count: { select: { attempts: true } },
      },
    });

    if (!session) {
      throw new AppError(404, "Session not found");
    }
    if (session.userId !== userId) {
      throw new AppError(403, "Forbidden access to this session");
    }
    if (session.status !== "active") {
      throw new AppError(409, "Session is already closed");
    }

    const existingAttempt = await tx.attempt.findUnique({
      where: {
        sessionId_questionId: {
          sessionId: session.id,
          questionId: input.questionId,
        },
      },
      select: { id: true },
    });

    if (existingAttempt) {
      throw new AppError(409, "Answer already submitted for this question in session");
    }

    const question = await tx.question.findUnique({
      where: { id: input.questionId },
      include: {
        concepts: {
          include: {
            concept: { select: { id: true, code: true, title: true } },
          },
        },
      },
    });

    if (!question || question.courseId !== session.assessment.courseId) {
      throw new AppError(404, "Question not found for this assessment");
    }

    const isCorrect = input.selectedOption === question.answerKey;
    let flaggedPossibleSlip = false;

    const masteryUpdates = [];

    for (const qc of question.concepts) {
      const existingMastery = await tx.studentMastery.findUnique({
        where: {
          userId_conceptId: { userId, conceptId: qc.conceptId },
        },
      });

      const priorMastery = existingMastery?.pKnown ?? DEFAULT_BKT_PARAMS.L0;
      const params = (existingMastery?.bktParams as BktParams | null) ?? DEFAULT_BKT_PARAMS;
      const bktResult = updateBktMastery(priorMastery, isCorrect, params);

      if (bktResult.isPossibleSlip) {
        flaggedPossibleSlip = true;
      }

      const newEvidenceCount = (existingMastery?.evidenceCount ?? 0) + 1;
      const confidenceStatus = getConfidenceStatus(newEvidenceCount);

      const updated = await tx.studentMastery.upsert({
        where: {
          userId_conceptId: { userId, conceptId: qc.conceptId },
        },
        update: {
          pKnown: bktResult.nextMastery,
          evidenceCount: newEvidenceCount,
          confidenceStatus,
          bktParams: params as unknown as Prisma.InputJsonValue,
        },
        create: {
          userId,
          conceptId: qc.conceptId,
          pKnown: bktResult.nextMastery,
          evidenceCount: newEvidenceCount,
          confidenceStatus,
          bktParams: params as unknown as Prisma.InputJsonValue,
        },
      });

      masteryUpdates.push({
        conceptId: qc.conceptId,
        code: qc.concept.code,
        title: qc.concept.title,
        priorMastery: bktResult.priorMastery,
        nextMastery: updated.pKnown,
        evidenceCount: updated.evidenceCount,
        confidenceStatus: updated.confidenceStatus,
        isPossibleSlip: bktResult.isPossibleSlip,
        parameterSource: bktResult.parameterSource,
      });
    }

    const attempt = await tx.attempt.create({
      data: {
        sessionId: session.id,
        questionId: question.id,
        response: { selectedOption: input.selectedOption },
        isCorrect,
        responseTimeMs: input.responseTimeMs,
        isPossibleSlip: flaggedPossibleSlip,
      },
    });

    const answeredCount = session._count.attempts + 1;
    const isSessionCompleted = answeredCount >= session.assessment.maxItems;

    if (isSessionCompleted) {
      await tx.assessmentSession.update({
        where: { id: session.id },
        data: { status: "completed", completedAt: new Date() },
      });
    }

    return {
      attemptId: attempt.id,
      isCorrect,
      isPossibleSlip: flaggedPossibleSlip,
      explanation: question.explanation,
      sessionCompleted: isSessionCompleted,
      progress: {
        answeredCount,
        maxItems: session.assessment.maxItems,
      },
      masteryUpdates,
    };
  });
};
