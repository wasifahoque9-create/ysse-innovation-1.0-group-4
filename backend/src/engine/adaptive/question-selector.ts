/**
 * Adaptive Question Selector Module.
 *
 * Selects the next eligible `ACTIVE` unattempted question using rule-based
 * concept-gap prioritization and difficulty-proximity fallback.
 *
 * Exact fallback order:
 * 1. Check `preferredDifficulty` across ALL ranked target concepts in priority order.
 *    (Never falls back to an off-difficulty question on concept #1 before checking
 *    `preferredDifficulty` on concept #2.)
 * 2. If none match, check remaining difficulties across ALL ranked target concepts,
 *    ordered by proximity to `preferredDifficulty` (lower difficulty breaks ties).
 * 3. If no target concept has an eligible question, apply a course-level fallback
 *    across all remaining eligible `ACTIVE` unattempted questions, ordered by
 *    difficulty proximity then `question.id`.
 * 4. If no eligible question exists at all, return `selectedQuestion: null`.
 *
 * Security & correctness guarantees:
 * - Only `status === "ACTIVE"` questions are eligible.
 * - Previously attempted question IDs are strictly excluded.
 * - `correctAnswer` is never accepted into or exposed from the selection output.
 * - Multi-concept mappings and weights are validated and preserved.
 * - Callers must supply a course-filtered question pool; this pure selector does
 *   not accept or filter by `courseId`.
 *
 * Future IRT extensibility:
 * - Does NOT rank using uncalibrated Prisma prototype defaults (`irtA=1.0`, `irtB=0.0`).
 * - Rule-based selection is the active MVP strategy.
 *
 * Pure TypeScript — no Prisma, database, Express, or external service dependencies.
 */

import { DIFFICULTY_ORDER } from "../config/algorithm-params";
import type {
    Concept,
    DifficultyLevel,
    GapSeverity,
    KnowledgeGap,
    QuestionConceptMapping,
    QuestionType,
} from "../types/engine.types";

/**
 * Lifecycle status aligned with Prisma's `QuestionStatus` enum.
 */
export type QuestionPoolStatus = "DRAFT" | "ACTIVE" | "RETIRED";

/**
 * Question metadata required for selection. Intentionally omits `correctAnswer`
 * so answer keys can never leak into selection outputs.
 */
export interface SelectableQuestion {
    id: string;
    type: QuestionType;
    difficulty: DifficultyLevel;
    status: QuestionPoolStatus;
    conceptMappings: readonly QuestionConceptMapping[];
}

/**
 * Sanitized selected question returned to callers (never contains `correctAnswer`).
 */
export interface SelectedQuestionSummary {
    id: string;
    type: QuestionType;
    difficulty: DifficultyLevel;
    conceptMappings: readonly QuestionConceptMapping[];
}

/**
 * Describes which tier of the deterministic fallback order produced the selection.
 */
export type QuestionSelectionTier =
    | "TARGET_CONCEPT_PREFERRED_DIFFICULTY"
    | "TARGET_CONCEPT_DIFFICULTY_FALLBACK"
    | "COURSE_FALLBACK"
    | "NONE";

/**
 * Input contract for selecting the next adaptive question.
 */
export interface SelectQuestionInput {
    /** Caller-supplied question pool (must already be scoped to the active course). */
    questions: readonly SelectableQuestion[];
    concepts: readonly Concept[];
    knowledgeGaps: readonly KnowledgeGap[];
    preferredDifficulty: DifficultyLevel;
    attemptedQuestionIds: readonly string[];
    /** Optional subset of concept IDs to prioritize; defaults to all concepts in `knowledgeGaps`. */
    targetConceptIds?: readonly string[] | undefined;
}

/**
 * Deterministic selection output with human-readable rationale.
 */
export interface QuestionSelectionResult {
    selectedQuestion: SelectedQuestionSummary | null;
    matchedConceptId: string | null;
    selectionTier: QuestionSelectionTier;
    preferredDifficulty: DifficultyLevel;
    reason: string;
}

interface RankedConcept {
    conceptId: string;
    severity: GapSeverity;
    masteryProbability: number | null;
    evidenceCount: number;
}

interface NormalizedCandidate {
    question: SelectedQuestionSummary;
    difficulty: DifficultyLevel;
    normalizedWeightByConcept: ReadonlyMap<string, number>;
}

const VALID_DIFFICULTIES: ReadonlySet<DifficultyLevel> = new Set(DIFFICULTY_ORDER);
const VALID_QUESTION_TYPES: ReadonlySet<QuestionType> = new Set([
    "MCQ",
    "TRUE_FALSE",
    "SHORT_ANSWER",
]);
const VALID_STATUSES: ReadonlySet<QuestionPoolStatus> = new Set([
    "DRAFT",
    "ACTIVE",
    "RETIRED",
]);

const SEVERITY_RANK: Record<GapSeverity, number> = {
    HIGH: 0,
    MEDIUM: 1,
    INSUFFICIENT_EVIDENCE: 2,
    LOW: 3,
};

const VALID_SEVERITIES: ReadonlySet<GapSeverity> = new Set([
    "HIGH",
    "MEDIUM",
    "INSUFFICIENT_EVIDENCE",
    "LOW",
]);

const assertNonNullObject = (label: string, value: unknown): void => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new TypeError(`Invalid ${label}: expected a non-null object`);
    }
};

function assertValidNonEmptyId(
    label: string,
    value: unknown,
): asserts value is string {
    if (typeof value !== "string") {
        throw new TypeError(
            `Invalid ${label}: expected a non-empty string, received ${typeof value}`,
        );
    }
    if (value.trim().length === 0) {
        throw new RangeError(`Invalid ${label}: must be a non-empty string`);
    }
}

const getDifficultyDistance = (
    preferred: DifficultyLevel,
    candidate: DifficultyLevel,
): number => {
    const prefIdx = DIFFICULTY_ORDER.indexOf(preferred);
    const candIdx = DIFFICULTY_ORDER.indexOf(candidate);
    return Math.abs(prefIdx - candIdx);
};

const getOrderedFallbackDifficulties = (
    preferred: DifficultyLevel,
): DifficultyLevel[] =>
    DIFFICULTY_ORDER.filter((level) => level !== preferred).sort((a, b) => {
        const distDiff =
            getDifficultyDistance(preferred, a) -
            getDifficultyDistance(preferred, b);
        if (distDiff !== 0) {
            return distDiff;
        }
        // Tie-break deterministically by lower difficulty index (EASY before HARD).
        return DIFFICULTY_ORDER.indexOf(a) - DIFFICULTY_ORDER.indexOf(b);
    });

const toSummary = (
    question: SelectableQuestion,
    clonedMappings: QuestionConceptMapping[],
): SelectedQuestionSummary => ({
    id: question.id,
    type: question.type,
    difficulty: question.difficulty,
    conceptMappings: Object.freeze(
        clonedMappings.map((m) => Object.freeze({ conceptId: m.conceptId, weight: m.weight })),
    ),
});

const validateConcepts = (concepts: readonly Concept[]): Set<string> => {
    if (!Array.isArray(concepts)) {
        throw new TypeError("Invalid concepts: expected an array");
    }

    const validIds = new Set<string>();
    for (let i = 0; i < concepts.length; i += 1) {
        const concept: Concept | undefined = concepts[i];
        assertNonNullObject(`concepts[${i}]`, concept);
        if (concept === undefined) {
            throw new TypeError(`Invalid concepts[${i}]: expected a non-null object`);
        }
        assertValidNonEmptyId(`concepts[${i}].id`, concept.id);
        if (validIds.has(concept.id)) {
            throw new Error(`Duplicate concept id "${concept.id}"`);
        }
        validIds.add(concept.id);
    }

    return validIds;
};

const validateAndBuildEligibleCandidates = (
    questions: readonly SelectableQuestion[],
    validConceptIds: ReadonlySet<string>,
    attemptedSet: ReadonlySet<string>,
): NormalizedCandidate[] => {
    if (!Array.isArray(questions)) {
        throw new TypeError("Invalid questions: expected an array");
    }

    const seenQuestionIds = new Set<string>();
    const eligible: NormalizedCandidate[] = [];

    for (let i = 0; i < questions.length; i += 1) {
        const q: SelectableQuestion | undefined = questions[i];
        assertNonNullObject(`questions[${i}]`, q);
        if (q === undefined) {
            throw new TypeError(`Invalid questions[${i}]: expected a non-null object`);
        }

        assertValidNonEmptyId(`questions[${i}].id`, q.id);
        if (seenQuestionIds.has(q.id)) {
            throw new Error(`Duplicate question id "${q.id}"`);
        }
        seenQuestionIds.add(q.id);

        if (!VALID_QUESTION_TYPES.has(q.type)) {
            throw new RangeError(
                `Invalid questions[${i}].type: unexpected value "${String(q.type)}"`,
            );
        }

        if (!VALID_DIFFICULTIES.has(q.difficulty)) {
            throw new RangeError(
                `Invalid questions[${i}].difficulty: unexpected value "${String(q.difficulty)}"`,
            );
        }

        if (!VALID_STATUSES.has(q.status)) {
            throw new RangeError(
                `Invalid questions[${i}].status: unexpected value "${String(q.status)}"`,
            );
        }

        if (!Array.isArray(q.conceptMappings) || q.conceptMappings.length === 0) {
            throw new RangeError(
                `Invalid questions[${i}].conceptMappings: question "${q.id}" must map to at least one concept`,
            );
        }

        const seenConcepts = new Set<string>();
        const rawMappings: QuestionConceptMapping[] = [];
        let totalWeight = 0;

        for (let j = 0; j < q.conceptMappings.length; j += 1) {
            const mapping: QuestionConceptMapping | undefined = q.conceptMappings[j];
            assertNonNullObject(`questions[${i}].conceptMappings[${j}]`, mapping);
            if (mapping === undefined) {
                throw new TypeError(
                    `Invalid questions[${i}].conceptMappings[${j}]: expected a non-null object`,
                );
            }

            assertValidNonEmptyId(
                `questions[${i}].conceptMappings[${j}].conceptId`,
                mapping.conceptId,
            );

            if (!validConceptIds.has(mapping.conceptId)) {
                throw new Error(
                    `Question "${q.id}" references unknown conceptId "${mapping.conceptId}"`,
                );
            }

            if (seenConcepts.has(mapping.conceptId)) {
                throw new Error(
                    `Duplicate concept mapping ("${q.id}", "${mapping.conceptId}")`,
                );
            }

            if (
                typeof mapping.weight !== "number" ||
                !Number.isFinite(mapping.weight) ||
                mapping.weight <= 0
            ) {
                throw new RangeError(
                    `Invalid questions[${i}].conceptMappings[${j}].weight: expected finite number > 0, received ${String(mapping.weight)}`,
                );
            }

            seenConcepts.add(mapping.conceptId);
            rawMappings.push({ conceptId: mapping.conceptId, weight: mapping.weight });
            totalWeight += mapping.weight;
        }

        if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
            throw new RangeError(
                `Invalid total mapping weight for question "${q.id}": received ${totalWeight}`,
            );
        }

        // Preserve deterministic ordering of conceptMappings.
        rawMappings.sort((a, b) => a.conceptId.localeCompare(b.conceptId));

        // Only ACTIVE and unattempted questions enter the candidate pool.
        if (q.status !== "ACTIVE" || attemptedSet.has(q.id)) {
            continue;
        }

        const normalizedWeightByConcept = new Map<string, number>();
        for (const m of rawMappings) {
            normalizedWeightByConcept.set(m.conceptId, m.weight / totalWeight);
        }

        eligible.push({
            question: toSummary(q, rawMappings),
            difficulty: q.difficulty,
            normalizedWeightByConcept,
        });
    }

    return eligible;
};

const rankTargetConcepts = (
    knowledgeGaps: readonly KnowledgeGap[],
    validConceptIds: ReadonlySet<string>,
    targetConceptIds?: readonly string[],
): RankedConcept[] => {
    if (!Array.isArray(knowledgeGaps)) {
        throw new TypeError("Invalid knowledgeGaps: expected an array");
    }

    const gapByConcept = new Map<string, KnowledgeGap>();
    for (let i = 0; i < knowledgeGaps.length; i += 1) {
        const gap: KnowledgeGap | undefined = knowledgeGaps[i];
        assertNonNullObject(`knowledgeGaps[${i}]`, gap);
        if (gap === undefined) {
            throw new TypeError(`Invalid knowledgeGaps[${i}]: expected a non-null object`);
        }

        assertValidNonEmptyId(`knowledgeGaps[${i}].conceptId`, gap.conceptId);

        if (!validConceptIds.has(gap.conceptId)) {
            throw new Error(
                `knowledgeGaps[${i}] references unknown conceptId "${gap.conceptId}"`,
            );
        }

        if (gapByConcept.has(gap.conceptId)) {
            throw new Error(
                `Duplicate knowledgeGap entry for conceptId "${gap.conceptId}"`,
            );
        }

        if (typeof gap.hasSufficientEvidence !== "boolean") {
            throw new TypeError(
                `Invalid knowledgeGaps[${i}].hasSufficientEvidence: expected a boolean, received ${typeof gap.hasSufficientEvidence}`,
            );
        }

        if (!VALID_SEVERITIES.has(gap.gapSeverity)) {
            throw new RangeError(
                `Invalid knowledgeGaps[${i}].gapSeverity: unexpected value "${String(gap.gapSeverity)}"`,
            );
        }

        if (
            gap.masteryProbability !== null &&
            (typeof gap.masteryProbability !== "number" ||
                !Number.isFinite(gap.masteryProbability) ||
                gap.masteryProbability < 0 ||
                gap.masteryProbability > 1)
        ) {
            throw new RangeError(
                `Invalid knowledgeGaps[${i}].masteryProbability: expected null or finite number in [0, 1], received ${String(gap.masteryProbability)}`,
            );
        }

        if (
            typeof gap.evidenceCount !== "number" ||
            !Number.isInteger(gap.evidenceCount) ||
            gap.evidenceCount < 0
        ) {
            throw new RangeError(
                `Invalid knowledgeGaps[${i}].evidenceCount: expected non-negative integer, received ${String(gap.evidenceCount)}`,
            );
        }

        gapByConcept.set(gap.conceptId, gap);
    }

    let scopeIds: string[];
    if (targetConceptIds !== undefined) {
        if (!Array.isArray(targetConceptIds)) {
            throw new TypeError("Invalid targetConceptIds: expected an array");
        }
        const seenScope = new Set<string>();
        scopeIds = [];
        for (let i = 0; i < targetConceptIds.length; i += 1) {
            const id: string | undefined = targetConceptIds[i];
            assertValidNonEmptyId(`targetConceptIds[${i}]`, id);
            if (!validConceptIds.has(id)) {
                throw new Error(
                    `targetConceptIds[${i}] references unknown conceptId "${id}"`,
                );
            }
            if (!seenScope.has(id)) {
                seenScope.add(id);
                scopeIds.push(id);
            }
        }
    } else {
        scopeIds = [...gapByConcept.keys()];
    }

    const ranked: RankedConcept[] = scopeIds.map((conceptId) => {
        const gap = gapByConcept.get(conceptId);
        if (gap === undefined) {
            return {
                conceptId,
                severity: "INSUFFICIENT_EVIDENCE",
                masteryProbability: null,
                evidenceCount: 0,
            };
        }
        return {
            conceptId,
            severity: gap.gapSeverity,
            masteryProbability: gap.masteryProbability,
            evidenceCount: gap.evidenceCount,
        };
    });

    ranked.sort((a, b) => {
        const sevDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
        if (sevDiff !== 0) {
            return sevDiff;
        }

        // Within the same severity, apply an explicit null-mastery ranking policy:
        // - Known numeric mastery (e.g., 0.0) ranks BEFORE null (unobserved), because
        //   observed low mastery is stronger evidence than missing mastery.
        // - Never coerce null to 0.
        const aHasMastery = a.masteryProbability !== null;
        const bHasMastery = b.masteryProbability !== null;
        if (aHasMastery !== bHasMastery) {
            return aHasMastery ? -1 : 1;
        }
        if (
            a.masteryProbability !== null &&
            b.masteryProbability !== null &&
            a.masteryProbability !== b.masteryProbability
        ) {
            return a.masteryProbability - b.masteryProbability;
        }

        if (a.evidenceCount !== b.evidenceCount) {
            return a.evidenceCount - b.evidenceCount;
        }

        return a.conceptId.localeCompare(b.conceptId);
    });

    return ranked;
};

const pickBestCandidateForConcept = (
    candidates: readonly NormalizedCandidate[],
    conceptId: string,
    difficulty: DifficultyLevel,
): NormalizedCandidate | undefined => {
    const matching = candidates.filter(
        (c) =>
            c.difficulty === difficulty &&
            c.normalizedWeightByConcept.has(conceptId),
    );

    if (matching.length === 0) {
        return undefined;
    }

    matching.sort((a, b) => {
        const wA = a.normalizedWeightByConcept.get(conceptId) ?? 0;
        const wB = b.normalizedWeightByConcept.get(conceptId) ?? 0;
        if (wA !== wB) {
            return wB - wA; // Higher concept weight first
        }
        return a.question.id.localeCompare(b.question.id);
    });

    return matching[0];
};

/**
 * Selects the next eligible `ACTIVE` unattempted question deterministically.
 *
 * Strictly checks `preferredDifficulty` across ALL ranked target concepts before
 * falling back to adjacent difficulties on any concept, then falls back to the
 * course-level eligible pool if no target concept has an available item.
 */
export const selectNextQuestion = (
    input: SelectQuestionInput,
): QuestionSelectionResult => {
    assertNonNullObject("input", input);

    if (!VALID_DIFFICULTIES.has(input.preferredDifficulty)) {
        throw new RangeError(
            `Invalid preferredDifficulty: unexpected value "${String(input.preferredDifficulty)}"`,
        );
    }

    if (!Array.isArray(input.attemptedQuestionIds)) {
        throw new TypeError("Invalid attemptedQuestionIds: expected an array");
    }

    const attemptedSet = new Set<string>();
    for (let i = 0; i < input.attemptedQuestionIds.length; i += 1) {
        const id: string | undefined = input.attemptedQuestionIds[i];
        assertValidNonEmptyId(`attemptedQuestionIds[${i}]`, id);
        attemptedSet.add(id);
    }

    const validConceptIds = validateConcepts(input.concepts);
    const eligibleCandidates = validateAndBuildEligibleCandidates(
        input.questions,
        validConceptIds,
        attemptedSet,
    );
    const rankedConcepts = rankTargetConcepts(
        input.knowledgeGaps,
        validConceptIds,
        input.targetConceptIds,
    );

    if (eligibleCandidates.length === 0) {
        return {
            selectedQuestion: null,
            matchedConceptId: null,
            selectionTier: "NONE",
            preferredDifficulty: input.preferredDifficulty,
            reason: "No eligible ACTIVE unattempted questions remain in the pool.",
        };
    }

    // Pass 1: exact preferred difficulty across ALL ranked target concepts first.
    for (const target of rankedConcepts) {
        const match = pickBestCandidateForConcept(
            eligibleCandidates,
            target.conceptId,
            input.preferredDifficulty,
        );
        if (match !== undefined) {
            return {
                selectedQuestion: match.question,
                matchedConceptId: target.conceptId,
                selectionTier: "TARGET_CONCEPT_PREFERRED_DIFFICULTY",
                preferredDifficulty: input.preferredDifficulty,
                reason: `Selected ACTIVE question "${match.question.id}" matching target concept "${target.conceptId}" (${target.severity}) at preferred difficulty ${input.preferredDifficulty}.`,
            };
        }
    }

    // Pass 2: remaining difficulties ordered by proximity across ALL ranked target concepts.
    const fallbackDifficulties = getOrderedFallbackDifficulties(
        input.preferredDifficulty,
    );
    for (const target of rankedConcepts) {
        for (const fallbackDiff of fallbackDifficulties) {
            const match = pickBestCandidateForConcept(
                eligibleCandidates,
                target.conceptId,
                fallbackDiff,
            );
            if (match !== undefined) {
                return {
                    selectedQuestion: match.question,
                    matchedConceptId: target.conceptId,
                    selectionTier: "TARGET_CONCEPT_DIFFICULTY_FALLBACK",
                    preferredDifficulty: input.preferredDifficulty,
                    reason: `No target concept had a question at preferred difficulty ${input.preferredDifficulty}; selected "${match.question.id}" for concept "${target.conceptId}" (${target.severity}) at nearest available difficulty ${fallbackDiff}.`,
                };
            }
        }
    }

    // Pass 3: course-level fallback across all remaining eligible ACTIVE unattempted questions.
    const courseFallbackSorted = [...eligibleCandidates].sort((a, b) => {
        const distDiff =
            getDifficultyDistance(input.preferredDifficulty, a.difficulty) -
            getDifficultyDistance(input.preferredDifficulty, b.difficulty);
        if (distDiff !== 0) {
            return distDiff;
        }
        const diffOrder =
            DIFFICULTY_ORDER.indexOf(a.difficulty) -
            DIFFICULTY_ORDER.indexOf(b.difficulty);
        if (diffOrder !== 0) {
            return diffOrder;
        }
        return a.question.id.localeCompare(b.question.id);
    });

    const fallbackQuestion = courseFallbackSorted[0];
    if (fallbackQuestion !== undefined) {
        return {
            selectedQuestion: fallbackQuestion.question,
            matchedConceptId: null,
            selectionTier: "COURSE_FALLBACK",
            preferredDifficulty: input.preferredDifficulty,
            reason: `No target concept had an eligible question; selected course-level fallback "${fallbackQuestion.question.id}" at difficulty ${fallbackQuestion.difficulty}.`,
        };
    }

    return {
        selectedQuestion: null,
        matchedConceptId: null,
        selectionTier: "NONE",
        preferredDifficulty: input.preferredDifficulty,
        reason: "No eligible ACTIVE unattempted questions remain in the pool.",
    };
};
