import { prisma } from "../../db";
import { predictPerformance, type PerformanceObservation } from "../../engine";
import { AppError } from "../../utils/AppError";

export const getStudentPerformancePrediction = async (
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

  const completedSessions = await prisma.assessmentSession.findMany({
    where: {
      userId,
      status: "COMPLETED",
      completedAt: { not: null },
      assessment: {
        isPublished: true,
        course: { isPublished: true },
        ...(courseId ? { courseId } : {}),
      },
    },
    orderBy: { completedAt: "asc" },
    select: {
      id: true,
      completedAt: true,
      assessment: {
        select: {
          id: true,
          title: true,
          type: true,
          maxItems: true,
          courseId: true,
        },
      },
      attempts: {
        select: {
          isCorrect: true,
        },
      },
    },
  });

  // Only include completed sessions that have at least 1 graded attempt
  const validSessions = completedSessions.filter(
    (s) => s.attempts.length > 0 && s.completedAt !== null,
  );

  const history = validSessions.map((s) => {
    const correctCount = s.attempts.filter((a) => a.isCorrect).length;
    const maxScore = s.assessment.maxItems;
    return {
      assessmentId: s.assessment.id,
      sessionId: s.id,
      assessmentTitle: s.assessment.title,
      assessmentType: s.assessment.type,
      score: correctCount,
      maxScore,
      normalizedScore: Number((correctCount / maxScore).toFixed(4)),
      completedAt: s.completedAt!,
    };
  });

  const observations: PerformanceObservation[] = history.map((h) => ({
    score: Math.min(1, Math.max(0, h.score / h.maxScore)),
    difficulty: "MEDIUM",
    observedAt: h.completedAt,
  }));

  const prediction = predictPerformance({
    studentId: userId,
    observations,
    preferredMethod: "WEIGHTED_AVERAGE",
  });

  const evidenceStatus =
    prediction.sampleSize === 0
      ? "NOT_ASSESSED"
      : !prediction.isDataSufficient
        ? "INSUFFICIENT_DATA"
        : "PROVISIONAL";

  const predictedNormalizedScore =
    prediction.predictedScore !== null
      ? Number(prediction.predictedScore.toFixed(4))
      : null;

  const predictedPercentage =
    prediction.predictedScore !== null
      ? Number((prediction.predictedScore * 100).toFixed(2))
      : null;

  return {
    evidenceStatus,
    recordCount: prediction.sampleSize,
    predictedNormalizedScore,
    predictedPercentage,
    method: "weighted_historical_performance",
    disclaimer: prediction.reliabilityReason,
    history,
  };
};
