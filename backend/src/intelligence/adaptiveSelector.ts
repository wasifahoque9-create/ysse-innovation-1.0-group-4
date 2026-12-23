import { fisherInformation2PL, masteryToThetaApprox } from "./irt2pl";

export type DifficultyBand = "easy" | "medium" | "hard";

export interface SelectorConceptState {
  conceptId: string;
  pKnown: number;
  evidenceCount: number;
  priorityWeight: number;
}

export interface SelectorCandidateItem {
  id: string;
  difficulty: DifficultyBand;
  conceptIds: string[];
  irtA?: number;
  irtB?: number;
  active: boolean;
}

export interface AdaptiveSelectionInput {
  candidates: SelectorCandidateItem[];
  administeredQuestionIds: string[];
  conceptStates: SelectorConceptState[];
  sessionConceptCounts?: Record<string, number>;
  maxExposurePerConcept?: number;
}

export interface AdaptiveSelectionResult {
  selectedQuestionId: string | null;
  targetConceptId: string | null;
  targetDifficulty: DifficultyBand | null;
  fallbackUsed: boolean;
  reason: string;
  trace: {
    unadministeredCount: number;
    rankedConcepts: Array<{ conceptId: string; score: number }>;
    irtDemonstrationTieBreak: boolean;
  };
}

export const selectDifficultyBand = (pKnown: number): DifficultyBand => {
  if (pKnown < 0.45) return "easy";
  if (pKnown <= 0.75) return "medium";
  return "hard";
};

const scoreConceptPriority = (
  state: SelectorConceptState,
  sessionCount: number,
): number => {
  const uncertaintyBonus = state.evidenceCount < 3 ? 0.25 : 0;
  const coverageBonus = sessionCount === 0 ? 0.2 : 0;
  return (
    (1 - state.pKnown) * state.priorityWeight + uncertaintyBonus + coverageBonus
  );
};

const pickBestItem = (
  items: SelectorCandidateItem[],
  theta: number,
): { item: SelectorCandidateItem; usedIrt: boolean } => {
  const sorted = [...items].sort((a, b) => {
    const aHasIrt = typeof a.irtA === "number" && a.irtA > 0 && typeof a.irtB === "number";
    const bHasIrt = typeof b.irtA === "number" && b.irtA > 0 && typeof b.irtB === "number";

    if (aHasIrt && bHasIrt) {
      const infoA = fisherInformation2PL(theta, a.irtA!, a.irtB!);
      const infoB = fisherInformation2PL(theta, b.irtA!, b.irtB!);
      if (Math.abs(infoB - infoA) > 1e-9) {
        return infoB - infoA;
      }
    }
    return a.id.localeCompare(b.id);
  });

  const best = sorted[0]!;
  const usedIrt =
    items.length > 1 &&
    typeof best.irtA === "number" &&
    best.irtA > 0 &&
    typeof best.irtB === "number";

  return { item: best, usedIrt };
};

/**
 * Deterministic CAT-inspired adaptive item selector.
 * Never repeats administered items; relaxes difficulty band before falling back to any unadministered item.
 */
export const selectNextQuestion = (
  input: AdaptiveSelectionInput,
): AdaptiveSelectionResult => {
  const administered = new Set(input.administeredQuestionIds);
  const sessionCounts = input.sessionConceptCounts ?? {};
  const exposureCap = input.maxExposurePerConcept ?? 4;

  const unadministered = input.candidates.filter(
    (item) => item.active && !administered.has(item.id),
  );

  const rankedConcepts = [...input.conceptStates]
    .map((c) => ({
      state: c,
      score: scoreConceptPriority(c, sessionCounts[c.conceptId] ?? 0),
    }))
    .sort((a, b) => {
      if (Math.abs(b.score - a.score) > 1e-9) return b.score - a.score;
      return a.state.conceptId.localeCompare(b.state.conceptId);
    });

  const traceBase = {
    unadministeredCount: unadministered.length,
    rankedConcepts: rankedConcepts.map((r) => ({
      conceptId: r.state.conceptId,
      score: Number(r.score.toFixed(4)),
    })),
    irtDemonstrationTieBreak: false,
  };

  if (unadministered.length === 0) {
    return {
      selectedQuestionId: null,
      targetConceptId: null,
      targetDifficulty: null,
      fallbackUsed: false,
      reason: "No unadministered active questions remain in this unit.",
      trace: traceBase,
    };
  }

  for (const { state } of rankedConcepts) {
    const count = sessionCounts[state.conceptId] ?? 0;
    if (count >= exposureCap) continue;

    const targetBand = selectDifficultyBand(state.pKnown);
    const theta = masteryToThetaApprox(state.pKnown);

    const exactMatches = unadministered.filter(
      (q) =>
        q.conceptIds.includes(state.conceptId) && q.difficulty === targetBand,
    );

    if (exactMatches.length > 0) {
      const { item, usedIrt } = pickBestItem(exactMatches, theta);
      return {
        selectedQuestionId: item.id,
        targetConceptId: state.conceptId,
        targetDifficulty: targetBand,
        fallbackUsed: false,
        reason: `Selected ${targetBand} item for priority concept ${state.conceptId} (p_known=${state.pKnown.toFixed(2)}).`,
        trace: { ...traceBase, irtDemonstrationTieBreak: usedIrt },
      };
    }

    // Fallback step 1: relax difficulty band within target concept
    const conceptMatches = unadministered.filter((q) =>
      q.conceptIds.includes(state.conceptId),
    );
    if (conceptMatches.length > 0) {
      const { item, usedIrt } = pickBestItem(conceptMatches, theta);
      return {
        selectedQuestionId: item.id,
        targetConceptId: state.conceptId,
        targetDifficulty: item.difficulty,
        fallbackUsed: true,
        reason: `Fallback: relaxed difficulty band from ${targetBand} to ${item.difficulty} for concept ${state.conceptId}.`,
        trace: { ...traceBase, irtDemonstrationTieBreak: usedIrt },
      };
    }
  }

  // Fallback step 2: any remaining unadministered item in the unit
  const { item, usedIrt } = pickBestItem(unadministered, 0);
  return {
    selectedQuestionId: item.id,
    targetConceptId: item.conceptIds[0] ?? null,
    targetDifficulty: item.difficulty,
    fallbackUsed: true,
    reason: "Fallback: selected next available unadministered item in the unit.",
    trace: { ...traceBase, irtDemonstrationTieBreak: usedIrt },
  };
};
