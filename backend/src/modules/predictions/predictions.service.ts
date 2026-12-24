import { prisma } from "../../db";
import { predictPerformanceBaseline } from "../../intelligence/predictionBaseline";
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

  const baseline = predictPerformanceBaseline(
    history.map((h) => ({
      assessmentId: h.assessmentId,
      score: h.score,
      maxScore: h.maxScore,
      completedAt: h.completedAt,
    })),
  );

  return {
    ...baseline,
    history,
  };
};
