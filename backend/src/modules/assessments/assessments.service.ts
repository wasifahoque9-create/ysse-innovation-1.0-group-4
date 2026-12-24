import type { AssessmentType } from "@prisma/client";
import { prisma } from "../../db";

export interface AssessmentDto {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  type: AssessmentType;
  maxItems: number;
}

export const listPublishedAssessments = async (
  courseId?: string,
): Promise<AssessmentDto[]> => {
  return prisma.assessment.findMany({
    where: {
      isPublished: true,
      course: { isPublished: true },
      ...(courseId ? { courseId } : {}),
    },
    orderBy: [{ type: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      courseId: true,
      title: true,
      description: true,
      type: true,
      maxItems: true,
    },
  });
};
