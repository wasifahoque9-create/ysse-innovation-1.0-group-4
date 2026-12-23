import { prisma } from "../../db";
import { AppError } from "../../utils/AppError";

export const getClassAnalytics = async (classId: string, teacherId: string) => {
  const teacherClass = await prisma.teacherClass.findUnique({
    where: { id: classId },
    include: {
      course: {
        include: {
          concepts: {
            where: { active: true },
            orderBy: { code: "asc" },
          },
        },
      },
      enrollments: {
        select: { studentId: true },
      },
    },
  });

  if (!teacherClass) {
    throw new AppError(404, "Class not found");
  }
  if (teacherClass.teacherId !== teacherId) {
    throw new AppError(403, "Forbidden: you are not assigned to this class");
  }

  const studentIds = teacherClass.enrollments.map((e) => e.studentId);

  const masteryRows =
    studentIds.length > 0
      ? await prisma.studentMastery.findMany({
          where: {
            userId: { in: studentIds },
            conceptId: {
              in: teacherClass.course.concepts.map((c) => c.id),
            },
          },
        })
      : [];

  const conceptSummaries = teacherClass.course.concepts.map((concept) => {
    const rows = masteryRows.filter((m) => m.conceptId === concept.id);
    const assessedCount = rows.filter((r) => r.evidenceCount > 0).length;
    const avgPKnown =
      rows.length > 0
        ? Number(
            (rows.reduce((sum, r) => sum + r.pKnown, 0) / rows.length).toFixed(
              3,
            ),
          )
        : null;
    const totalEvidence = rows.reduce((sum, r) => sum + r.evidenceCount, 0);

    return {
      conceptId: concept.id,
      code: concept.code,
      title: concept.title,
      enrolledStudents: studentIds.length,
      assessedStudents: assessedCount,
      averageMastery: avgPKnown,
      totalEvidenceCount: totalEvidence,
    };
  });

  return {
    classId: teacherClass.id,
    className: teacherClass.name,
    courseTitle: teacherClass.course.title,
    enrolledCount: studentIds.length,
    conceptSummaries,
  };
};

export interface ReviewRecommendationInput {
  decision: "approved" | "dismissed" | "overridden";
  reason: string;
}

export const reviewRecommendation = async (
  recommendationTargetId: string,
  teacherId: string,
  input: ReviewRecommendationInput,
) => {
  const event = await prisma.auditEvent.create({
    data: {
      actorId: teacherId,
      action: `recommendation_${input.decision}`,
      target: recommendationTargetId,
      metadata: {
        decision: input.decision,
        reason: input.reason,
      },
    },
  });

  return event;
};
