import { prisma } from "../../db";
import { AppError } from "../../utils/AppError";

const RESOURCE_SELECT = {
  id: true,
  title: true,
  description: true,
  resourceType: true,
  contentOrUrl: true,
  language: true,
  reviewStatus: true,
  reviewedById: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
  concepts: {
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
} as const;

export const getTeacherCourseOverview = async () => {
  const [courses, resourceCounts] = await Promise.all([
    prisma.course.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        classLevel: true,
        subject: true,
        _count: {
          select: {
            concepts: { where: { isActive: true } },
            questions: { where: { status: "ACTIVE" } },
          },
        },
      },
    }),
    prisma.learningResource.groupBy({
      by: ["reviewStatus"],
      _count: { _all: true },
    }),
  ]);

  const countsByStatus: Record<string, number> = {
    PENDING: 0,
    APPROVED: 0,
    REJECTED: 0,
    ARCHIVED: 0,
  };

  for (const row of resourceCounts) {
    countsByStatus[row.reviewStatus] = row._count._all;
  }

  return {
    courses: courses.map((c) => ({
      id: c.id,
      title: c.title,
      classLevel: c.classLevel,
      subject: c.subject,
      activeConceptCount: c._count.concepts,
      activeQuestionCount: c._count.questions,
    })),
    resourceReviewCounts: countsByStatus,
  };
};

export const createTeacherResource = async (
  actorId: string,
  input: {
    title: string;
    description: string | null;
    resourceType: "ARTICLE" | "WORKED_EXAMPLE" | "VIDEO_LINK" | "EXERCISE_SHEET";
    contentOrUrl: string;
    language: string;
    conceptIds: string[];
  },
) => {
  if (input.conceptIds.length > 0) {
    const concepts = await prisma.concept.findMany({
      where: { id: { in: input.conceptIds } },
      select: { id: true },
    });
    if (concepts.length !== input.conceptIds.length) {
      throw new AppError(400, "One or more concept IDs are invalid", [
        { field: "conceptIds", message: "Invalid concept ID" },
      ]);
    }
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.learningResource.create({
      data: {
        title: input.title,
        description: input.description,
        resourceType: input.resourceType,
        contentOrUrl: input.contentOrUrl,
        language: input.language,
        reviewStatus: "PENDING",
      },
      select: { id: true },
    });

    if (input.conceptIds.length > 0) {
      await tx.resourceConcept.createMany({
        data: input.conceptIds.map((conceptId) => ({
          resourceId: created.id,
          conceptId,
        })),
      });
    }

    await tx.auditEvent.create({
      data: {
        actorId,
        action: "RESOURCE_SUBMITTED",
        targetType: "LearningResource",
        targetId: created.id,
      },
    });

    const resource = await tx.learningResource.findUnique({
      where: { id: created.id },
      select: RESOURCE_SELECT,
    });

    return {
      ...resource!,
      concepts: resource!.concepts.map((c) => c.concept),
    };
  });
};

export const listPendingResources = async () => {
  const rows = await prisma.learningResource.findMany({
    where: { reviewStatus: "PENDING" },
    orderBy: { createdAt: "asc" },
    select: RESOURCE_SELECT,
  });

  return rows.map((r) => ({
    ...r,
    concepts: r.concepts.map((c) => c.concept),
  }));
};

export const getTeacherResourceById = async (resourceId: string) => {
  const row = await prisma.learningResource.findUnique({
    where: { id: resourceId },
    select: RESOURCE_SELECT,
  });

  if (!row) {
    throw new AppError(404, "Learning resource not found");
  }

  return {
    ...row,
    concepts: row.concepts.map((c) => c.concept),
  };
};

export const approveResource = async (
  resourceId: string,
  reviewerId: string,
) => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.learningResource.findUnique({
      where: { id: resourceId },
      select: { id: true, reviewStatus: true },
    });

    if (!existing) {
      throw new AppError(404, "Learning resource not found");
    }
    if (existing.reviewStatus !== "PENDING") {
      throw new AppError(
        409,
        `Resource has already been reviewed (${existing.reviewStatus})`,
      );
    }

    const now = new Date();
    const updated = await tx.learningResource.updateMany({
      where: { id: resourceId, reviewStatus: "PENDING" },
      data: {
        reviewStatus: "APPROVED",
        reviewedById: reviewerId,
        reviewedAt: now,
      },
    });

    if (updated.count !== 1) {
      throw new AppError(409, "Concurrent review conflict on resource");
    }

    await tx.auditEvent.create({
      data: {
        actorId: reviewerId,
        action: "RESOURCE_APPROVED",
        targetType: "LearningResource",
        targetId: resourceId,
      },
    });

    const resource = await tx.learningResource.findUnique({
      where: { id: resourceId },
      select: RESOURCE_SELECT,
    });

    return {
      ...resource!,
      concepts: resource!.concepts.map((c) => c.concept),
    };
  });
};

export const rejectResource = async (
  resourceId: string,
  reviewerId: string,
  reason: string,
) => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.learningResource.findUnique({
      where: { id: resourceId },
      select: { id: true, reviewStatus: true },
    });

    if (!existing) {
      throw new AppError(404, "Learning resource not found");
    }
    if (existing.reviewStatus !== "PENDING") {
      throw new AppError(
        409,
        `Resource has already been reviewed (${existing.reviewStatus})`,
      );
    }

    const now = new Date();
    const updated = await tx.learningResource.updateMany({
      where: { id: resourceId, reviewStatus: "PENDING" },
      data: {
        reviewStatus: "REJECTED",
        reviewedById: reviewerId,
        reviewedAt: now,
      },
    });

    if (updated.count !== 1) {
      throw new AppError(409, "Concurrent review conflict on resource");
    }

    await tx.auditEvent.create({
      data: {
        actorId: reviewerId,
        action: "RESOURCE_REJECTED",
        targetType: "LearningResource",
        targetId: resourceId,
        metadata: { reason },
      },
    });

    const resource = await tx.learningResource.findUnique({
      where: { id: resourceId },
      select: RESOURCE_SELECT,
    });

    return {
      ...resource!,
      concepts: resource!.concepts.map((c) => c.concept),
    };
  });
};
