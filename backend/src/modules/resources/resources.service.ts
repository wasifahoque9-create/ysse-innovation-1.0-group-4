import type { ResourceType } from "@prisma/client";
import { prisma } from "../../db";
import { AppError } from "../../utils/AppError";

export interface ApprovedResourceDto {
  id: string;
  title: string;
  description: string | null;
  resourceType: ResourceType;
  contentOrUrl: string;
  language: string;
  reviewedAt: Date | null;
  concepts: Array<{
    id: string;
    courseId: string;
    code: string;
    title: string;
  }>;
}

export const listApprovedResources = async (filters: {
  courseId?: string;
  conceptId?: string;
}): Promise<ApprovedResourceDto[]> => {
  const resources = await prisma.learningResource.findMany({
    where: {
      reviewStatus: "APPROVED",
      concepts: {
        some: {
          concept: {
            isActive: true,
            course: { isPublished: true },
            ...(filters.courseId ? { courseId: filters.courseId } : {}),
            ...(filters.conceptId ? { id: filters.conceptId } : {}),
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
        where: {
          concept: {
            isActive: true,
            course: { isPublished: true },
          },
        },
        select: {
          concept: {
            select: {
              id: true,
              courseId: true,
              code: true,
              title: true,
            },
          },
        },
      },
    },
  });

  return resources.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    resourceType: r.resourceType,
    contentOrUrl: r.contentOrUrl,
    language: r.language,
    reviewedAt: r.reviewedAt,
    concepts: r.concepts.map((c) => c.concept),
  }));
};

export const getApprovedResourceById = async (
  resourceId: string,
): Promise<ApprovedResourceDto> => {
  const resource = await prisma.learningResource.findFirst({
    where: {
      id: resourceId,
      reviewStatus: "APPROVED",
    },
    select: {
      id: true,
      title: true,
      description: true,
      resourceType: true,
      contentOrUrl: true,
      language: true,
      reviewedAt: true,
      concepts: {
        where: {
          concept: {
            isActive: true,
            course: { isPublished: true },
          },
        },
        select: {
          concept: {
            select: {
              id: true,
              courseId: true,
              code: true,
              title: true,
            },
          },
        },
      },
    },
  });

  if (!resource) {
    throw new AppError(404, "Approved learning resource not found");
  }

  return {
    id: resource.id,
    title: resource.title,
    description: resource.description,
    resourceType: resource.resourceType,
    contentOrUrl: resource.contentOrUrl,
    language: resource.language,
    reviewedAt: resource.reviewedAt,
    concepts: resource.concepts.map((c) => c.concept),
  };
};
