import { prisma } from "../../db";
import { DEFAULT_BKT_PARAMS } from "../../intelligence/bkt";
import { rankLearningGaps } from "../../intelligence/gapRanking";
import { computePerformanceTrend } from "../../intelligence/predictionBaseline";

export const getStudentMasteryOverview = async (userId: string) => {
  const [concepts, masteryRows, attempts] = await Promise.all([
    prisma.concept.findMany({
      where: { active: true, course: { active: true } },
      orderBy: { code: "asc" },
      select: { id: true, code: true, title: true, priorityWeight: true },
    }),
    prisma.studentMastery.findMany({
      where: { userId },
    }),
    prisma.attempt.findMany({
      where: { session: { userId } },
      orderBy: { submittedAt: "asc" },
      select: { isCorrect: true, submittedAt: true },
    }),
  ]);

  const masteryMap = new Map(masteryRows.map((m) => [m.conceptId, m]));

  const rankedConcepts = rankLearningGaps(
    concepts.map((c) => {
      const m = masteryMap.get(c.id);
      return {
        conceptId: c.id,
        code: c.code,
        title: c.title,
        pKnown: m?.pKnown ?? DEFAULT_BKT_PARAMS.L0,
        evidenceCount: m?.evidenceCount ?? 0,
        priorityWeight: c.priorityWeight,
      };
    }),
  );

  const trend = computePerformanceTrend(attempts);

  return {
    parameterSource: DEFAULT_BKT_PARAMS.parameterSource,
    concepts: rankedConcepts,
    trend,
  };
};

export const getStudentRecommendations = async (userId: string) => {
  const overview = await getStudentMasteryOverview(userId);

  const targetConcepts = overview.concepts.filter(
    (c) => c.statusLabel === "weak" || c.statusLabel === "developing",
  );

  const conceptIdsToFetch = targetConcepts.map((c) => c.conceptId);

  const resources =
    conceptIdsToFetch.length > 0
      ? await prisma.learningResource.findMany({
          where: {
            status: "reviewed",
            concepts: {
              some: { conceptId: { in: conceptIdsToFetch } },
            },
          },
          include: {
            concepts: {
              select: { conceptId: true },
            },
          },
        })
      : [];

  const recommendations = targetConcepts.map((concept) => {
    const matchedResources = resources
      .filter((r) => r.concepts.some((rc) => rc.conceptId === concept.conceptId))
      .map((r) => ({
        id: r.id,
        title: r.title,
        type: r.type,
        bodyOrUrl: r.bodyOrUrl,
        language: r.language,
      }));

    return {
      conceptId: concept.conceptId,
      code: concept.code,
      title: concept.title,
      statusLabel: concept.statusLabel,
      gapScore: concept.gapScore,
      reason: concept.reason,
      resources: matchedResources,
    };
  });

  const needsMoreAssessment = overview.concepts
    .filter((c) => c.statusLabel === "needs_more_assessment")
    .map((c) => ({
      conceptId: c.conceptId,
      code: c.code,
      title: c.title,
      evidenceCount: c.evidenceCount,
      reason: c.reason,
    }));

  return {
    recommendations,
    needsMoreAssessment,
  };
};
