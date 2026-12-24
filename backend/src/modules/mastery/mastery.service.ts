import type { ConfidenceStatus } from "@prisma/client";
import { prisma } from "../../db";
import { DEFAULT_BKT_PARAMS } from "../../engine";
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
      pKnown: m?.pKnown ?? DEFAULT_BKT_PARAMS.probMastery,
      attemptCount,
      confidenceStatus,
      isInsufficientEvidence: attemptCount < 3,
      parameterSource: "prototype_default",
      lastUpdatedAt: m?.lastUpdatedAt ?? null,
    };
  });
};
