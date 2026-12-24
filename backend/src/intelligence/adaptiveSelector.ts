import { fisherInformation2PL } from "./irt2pl";

export type QuestionDifficulty = "EASY" | "MEDIUM" | "HARD";
export type QuestionStatusValue = "DRAFT" | "ACTIVE" | "RETIRED";

export interface SelectorQuestion {
  id: string;
  courseId: string;
  status: QuestionStatusValue;
  difficulty: QuestionDifficulty;
  conceptIds: string[];
  irtA?: number | null;
  irtB?: number | null;
  parameterSource?: string;
}

export interface SelectorConceptMastery {
  conceptId: string;
  pKnown: number;
  attemptCount: number;
  priorityWeight?: number;
}

export interface AdaptiveSelectionInput {
  courseId: string;
  questions: readonly SelectorQuestion[];
  conceptMasteries: readonly SelectorConceptMastery[];
  attemptedQuestionIds: readonly string[];
  currentAttemptCount: number;
  maxItems: number;
  estimatedAbilityTheta?: number | null;
}

export interface AdaptiveSelectionResult {
  selectedQuestionId: string | null;
  completed: boolean;
  targetConceptId: string | null;
  preferredDifficulty: QuestionDifficulty | null;
  selectedDifficulty: QuestionDifficulty | null;
  usedIrtRanking: boolean;
  fallbackApplied: boolean;
  reason: string;
}

export const getPreferredDifficultyForMastery = (
  pKnown: number,
): QuestionDifficulty => {
  if (pKnown < 0.45) return "EASY";
  if (pKnown <= 0.75) return "MEDIUM";
  return "HARD";
};

const hasReliableIrt = (
  q: SelectorQuestion,
  theta: number | null | undefined,
): theta is number =>
  typeof theta === "number" &&
  Number.isFinite(theta) &&
  typeof q.irtA === "number" &&
  Number.isFinite(q.irtA) &&
  q.irtA > 0 &&
  typeof q.irtB === "number" &&
  Number.isFinite(q.irtB);

const chooseDeterministicCandidate = (
  candidates: readonly SelectorQuestion[],
  theta: number | null | undefined,
): { question: SelectorQuestion; usedIrt: boolean } => {
  const allUseIrt =
    candidates.length > 1 &&
    candidates.every((q) => hasReliableIrt(q, theta));

  const sorted = [...candidates].sort((a, b) => {
    if (allUseIrt && typeof theta === "number") {
      const infoA = fisherInformation2PL(theta, a.irtA!, a.irtB!);
      const infoB = fisherInformation2PL(theta, b.irtA!, b.irtB!);
      if (Math.abs(infoB - infoA) > 1e-9) {
        return infoB - infoA;
      }
    }
    return a.id.localeCompare(b.id);
  });

  return {
    question: sorted[0]!,
    usedIrt: allUseIrt,
  };
};

/**
 * Deterministic adaptive question selector (pure, database-independent).
 *
 * Selection & fallback order:
 * 1. Enforce assessment maxItems limit.
 * 2. Filter to ACTIVE questions in target courseId that have not been attempted.
 * 3. Rank concepts by lowest mastery + low-evidence uncertainty bonus.
 * 4. For highest-priority concept: prefer target difficulty band (EASY/MEDIUM/HARD),
 *    using IRT 2PL Fisher information when reliable, else deterministic ID order.
 * 5. Fallback 1: relax difficulty band within the target concept.
 * 6. Fallback 2: move to next ranked concept; Fallback 3: any eligible item in course.
 */
export const selectNextAdaptiveQuestion = (
  input: AdaptiveSelectionInput,
): AdaptiveSelectionResult => {
  if (!Number.isInteger(input.maxItems) || input.maxItems <= 0) {
    throw new Error("Invalid assessment constraint: maxItems must be a positive integer.");
  }
  if (!Number.isInteger(input.currentAttemptCount) || input.currentAttemptCount < 0) {
    throw new Error("Invalid currentAttemptCount: must be a non-negative integer.");
  }

  if (input.currentAttemptCount >= input.maxItems) {
    return {
      selectedQuestionId: null,
      completed: true,
      targetConceptId: null,
      preferredDifficulty: null,
      selectedDifficulty: null,
      usedIrtRanking: false,
      fallbackApplied: false,
      reason: "Assessment maximum item limit reached.",
    };
  }

  const attemptedSet = new Set(input.attemptedQuestionIds);
  const eligible = input.questions.filter(
    (q) =>
      q.courseId === input.courseId &&
      q.status === "ACTIVE" &&
      !attemptedSet.has(q.id),
  );

  if (eligible.length === 0) {
    return {
      selectedQuestionId: null,
      completed: true,
      targetConceptId: null,
      preferredDifficulty: null,
      selectedDifficulty: null,
      usedIrtRanking: false,
      fallbackApplied: false,
      reason: "No eligible unattempted active questions remain in this course.",
    };
  }

  const rankedConcepts = [...input.conceptMasteries]
    .map((m) => {
      const weight = m.priorityWeight ?? 1.0;
      const lowEvidenceBonus = m.attemptCount < 3 ? 0.25 : 0;
      const priorityScore = (1 - m.pKnown) * weight + lowEvidenceBonus;
      return { ...m, priorityScore };
    })
    .sort((a, b) => {
      if (Math.abs(b.priorityScore - a.priorityScore) > 1e-9) {
        return b.priorityScore - a.priorityScore;
      }
      return a.conceptId.localeCompare(b.conceptId);
    });

  for (const concept of rankedConcepts) {
    const preferredDifficulty = getPreferredDifficultyForMastery(concept.pKnown);
    const conceptPool = eligible.filter((q) =>
      q.conceptIds.includes(concept.conceptId),
    );

    if (conceptPool.length === 0) continue;

    const exactBandPool = conceptPool.filter(
      (q) => q.difficulty === preferredDifficulty,
    );

    if (exactBandPool.length > 0) {
      const { question, usedIrt } = chooseDeterministicCandidate(
        exactBandPool,
        input.estimatedAbilityTheta,
      );
      return {
        selectedQuestionId: question.id,
        completed: false,
        targetConceptId: concept.conceptId,
        preferredDifficulty,
        selectedDifficulty: question.difficulty,
        usedIrtRanking: usedIrt,
        fallbackApplied: false,
        reason: `Selected ${question.difficulty} item for concept ${concept.conceptId} (pKnown=${concept.pKnown.toFixed(2)}).`,
      };
    }

    // Fallback 1: relax difficulty band within target concept
    const { question, usedIrt } = chooseDeterministicCandidate(
      conceptPool,
      input.estimatedAbilityTheta,
    );
    return {
      selectedQuestionId: question.id,
      completed: false,
      targetConceptId: concept.conceptId,
      preferredDifficulty,
      selectedDifficulty: question.difficulty,
      usedIrtRanking: usedIrt,
      fallbackApplied: true,
      reason: `Relaxed difficulty from ${preferredDifficulty} to ${question.difficulty} for concept ${concept.conceptId}.`,
    };
  }

  // Fallback 2: any remaining eligible question in the course
  const { question, usedIrt } = chooseDeterministicCandidate(
    eligible,
    input.estimatedAbilityTheta,
  );
  return {
    selectedQuestionId: question.id,
    completed: false,
    targetConceptId: question.conceptIds[0] ?? null,
    preferredDifficulty: null,
    selectedDifficulty: question.difficulty,
    usedIrtRanking: usedIrt,
    fallbackApplied: true,
    reason: "Fallback to next eligible unattempted question in the course.",
  };
};
