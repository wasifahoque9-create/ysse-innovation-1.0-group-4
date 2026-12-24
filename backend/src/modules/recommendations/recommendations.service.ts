import type { ConfidenceStatus, ResourceType } from "@prisma/client";
import { prisma } from "../../db";
import { DEFAULT_BKT_PARAMETERS } from "../../intelligence/bkt";
import { AppError } from "../../utils/AppError";

export interface RecommendationDto {
  resource: {
    id: string;
    title: string;
    description: string | null;
    resourceType: ResourceType;
    contentOrUrl: string;
    language: string;
    reviewedAt: Date | null;
  };
  concept: {
    id: string;
    courseId: string;
    code: string;
    title: string;
    orderIndex: number;
    pKnown: number;
    attemptCount: number;
    confidenceStatus: ConfidenceStatus;
  };
  reason: string;
}

export const getStudentRecommendations = async (
  userId: string,
  courseId?: string,
): Promise<RecommendationDto[]> => {
  if (courseId) {
    const course = await prisma.course.findFirst({
      where: { id: courseId, isPublished: true },
      select: { id: true },
    });
    if (!course) {
      throw new AppError(404, "Published course not found");
    }
  }

  const [concepts, masteryRows, approvedResources] = await Promise.all([
    prisma.concept.findMany({
      where: {
        isActive: true,
        course: { isPublished: true },
        ...(courseId ? { courseId } : {}),
      },
      orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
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
      },
    }),
    prisma.learningResource.findMany({
      where: {
        reviewStatus: "APPROVED",
        concepts: {
          some: {
            concept: {
              isActive: true,
              course: { isPublished: true },
              ...(courseId ? { courseId } : {}),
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
          select: { conceptId: true },
        },
      },
    }),
  ]);

  if (approvedResources.length === 0 || concepts.length === 0) {
    return [];
  }

  const masteryMap = new Map(masteryRows.map((m) => [m.conceptId, m]));

  // Deterministic ordering: lower estimated mastery first, then curriculum orderIndex
  const orderedConcepts = [...concepts]
    .map((c) => {
      const m = masteryMap.get(c.id);
      return {
        ...c,
        pKnown: m?.pKnown ?? DEFAULT_BKT_PARAMETERS.pKnown,
        attemptCount: m?.attemptCount ?? 0,
        confidenceStatus: (m?.confidenceStatus ??
          "NOT_ASSESSED") as ConfidenceStatus,
      };
    })
    .sort((a, b) => {
      if (Math.abs(a.pKnown - b.pKnown) > 1e-9) {
        return a.pKnown - b.pKnown;
      }
      if (a.orderIndex !== b.orderIndex) {
        return a.orderIndex - b.orderIndex;
      }
      return a.id.localeCompare(b.id);
    });

  const seenResourceIds = new Set<string>();
  const recommendations: RecommendationDto[] = [];

  for (const concept of orderedConcepts) {
    const matching = approvedResources.filter(
      (r) =>
        !seenResourceIds.has(r.id) &&
        r.concepts.some((rc) => rc.conceptId === concept.id),
    );

    for (const r of matching) {
      seenResourceIds.add(r.id);

      const reason =
        concept.attemptCount < 3
          ? `Learning support for ${concept.code} (${concept.title}): current status is ${concept.confidenceStatus} (${concept.attemptCount} attempt(s)); not a confirmed weakness.`
          : `Recommended for ${concept.code} (${concept.title}) based on current mastery estimate (${(concept.pKnown * 100).toFixed(0)}%, ${concept.confidenceStatus}).`;

      recommendations.push({
        resource: {
          id: r.id,
          title: r.title,
          description: r.description,
          resourceType: r.resourceType,
          contentOrUrl: r.contentOrUrl,
          language: r.language,
          reviewedAt: r.reviewedAt,
        },
        concept: {
          id: concept.id,
          courseId: concept.courseId,
          code: concept.code,
          title: concept.title,
          orderIndex: concept.orderIndex,
          pKnown: concept.pKnown,
          attemptCount: concept.attemptCount,
          confidenceStatus: concept.confidenceStatus,
        },
        reason,
      });
    }
  }

  return recommendations;
};
