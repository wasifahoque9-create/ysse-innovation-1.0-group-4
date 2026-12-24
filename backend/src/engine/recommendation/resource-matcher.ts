/**
 * Learning Resource Matching Engine Module (Problem 06).
 *
 * Deterministic, rule-based content-matching recommender that maps explicitly
 * concept-tagged `LearningResource` records to student `KnowledgeGap` items.
 *
 * Honest scope:
 * - This is a rule-based content matcher, NOT a trained ML recommendation model.
 * - Relevance is strictly explicit (`resource.conceptIds.includes(conceptId)`);
 *   titles, URLs, and descriptions are never parsed to infer concept links.
 * - Thresholds reuse `GAP_DETECTION_PARAMS` (configurable MVP heuristics, not
 *   empirically calibrated values).
 * - URL validation checks syntax and HTTP/HTTPS protocol only; it performs no
 *   network requests and does not prove a resource is reachable or safe.
 *
 * Pure TypeScript — no Prisma, database, Express, network, AI, or ML dependencies.
 */

import { DIFFICULTY_ORDER, GAP_DETECTION_PARAMS } from "../config/algorithm-params";
import type {
    DifficultyLevel,
    GapSeverity,
    KnowledgeGap,
    LearningPathStep,
    LearningRecommendation,
    LearningResource,
    PriorityLevel,
} from "../types/engine.types";

/**
 * Provisional MVP limit on resources returned per concept recommendation.
 */
const MAX_RESOURCES_PER_CONCEPT = 3;

/**
 * Input contract for deterministic content-based resource matching.
 */
export interface MatchLearningResourcesInput {
    studentId: string;
    knowledgeGaps: readonly KnowledgeGap[];
    resources: readonly LearningResource[];
    /** Optional explicit concept scope; throws `RangeError` when provided as `[]`. */
    targetConceptIds?: readonly string[] | undefined;
    /** Optional prerequisite-ordered learning path used as tie-breaker after gap severity. */
    learningPath?: readonly LearningPathStep[] | undefined;
}

type ResourceType = LearningResource["type"];

const VALID_DIFFICULTIES: ReadonlySet<DifficultyLevel> = new Set(DIFFICULTY_ORDER);
const VALID_RESOURCE_TYPES: ReadonlySet<ResourceType> = new Set([
    "VIDEO",
    "ARTICLE",
    "PDF",
    "EXERCISE",
]);
const VALID_SEVERITIES: ReadonlySet<GapSeverity> = new Set([
    "HIGH",
    "MEDIUM",
    "LOW",
    "INSUFFICIENT_EVIDENCE",
]);

const SEVERITY_PRIORITY: Record<GapSeverity, number> = {
    HIGH: 0,
    MEDIUM: 1,
    LOW: 2,
    INSUFFICIENT_EVIDENCE: 3,
};

/**
 * Locale-independent code-point comparator for deterministic ID tie-breaking.
 */
const compareIds = (a: string, b: string): number =>
    a < b ? -1 : a > b ? 1 : 0;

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

const assertValidGapDetectionParams = (): void => {
    const { minEvidencePerConcept, highGapThreshold, mediumGapThreshold } =
        GAP_DETECTION_PARAMS;

    if (!Number.isInteger(minEvidencePerConcept) || minEvidencePerConcept < 1) {
        throw new RangeError(
            `Invalid GAP_DETECTION_PARAMS.minEvidencePerConcept: expected integer >= 1, received ${minEvidencePerConcept}`,
        );
    }

    if (
        !Number.isFinite(highGapThreshold) ||
        highGapThreshold < 0 ||
        highGapThreshold > 1
    ) {
        throw new RangeError(
            `Invalid GAP_DETECTION_PARAMS.highGapThreshold: expected finite number in [0, 1], received ${highGapThreshold}`,
        );
    }

    if (
        !Number.isFinite(mediumGapThreshold) ||
        mediumGapThreshold < 0 ||
        mediumGapThreshold > 1
    ) {
        throw new RangeError(
            `Invalid GAP_DETECTION_PARAMS.mediumGapThreshold: expected finite number in [0, 1], received ${mediumGapThreshold}`,
        );
    }

    if (highGapThreshold >= mediumGapThreshold) {
        throw new RangeError(
            `Invalid GAP_DETECTION_PARAMS thresholds: highGapThreshold (${highGapThreshold}) must be < mediumGapThreshold (${mediumGapThreshold})`,
        );
    }
};

const assertValidHttpUrl = (label: string, urlValue: unknown): void => {
    if (typeof urlValue !== "string" || urlValue.trim().length === 0) {
        throw new RangeError(`Invalid ${label}: must be a non-empty URL string`);
    }

    let parsed: URL;
    try {
        parsed = new URL(urlValue);
    } catch {
        throw new RangeError(`Invalid ${label}: malformed URL "${urlValue}"`);
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new RangeError(
            `Invalid ${label}: unsupported protocol "${parsed.protocol}" (only http: and https: are allowed)`,
        );
    }
};

/**
 * Validates knowledge gaps including cross-field consistency matching
 * `detectKnowledgeGaps()` semantics:
 * - `evidenceCount === 0` => `masteryProbability === null`, `hasSufficientEvidence === false`,
 *   `gapSeverity === "INSUFFICIENT_EVIDENCE"`.
 * - `0 < evidenceCount < minEvidencePerConcept` => `masteryProbability !== null`,
 *   `hasSufficientEvidence === false`, `gapSeverity === "INSUFFICIENT_EVIDENCE"`.
 * - `evidenceCount >= minEvidencePerConcept` => `masteryProbability !== null`,
 *   `hasSufficientEvidence === true`, `gapSeverity` in `{HIGH, MEDIUM, LOW}`.
 */
const validateKnowledgeGaps = (
    knowledgeGaps: readonly KnowledgeGap[],
): Map<string, KnowledgeGap> => {
    if (!Array.isArray(knowledgeGaps)) {
        throw new TypeError("Invalid input.knowledgeGaps: expected an array");
    }

    const { minEvidencePerConcept } = GAP_DETECTION_PARAMS;
    const gapByConcept = new Map<string, KnowledgeGap>();

    for (let i = 0; i < knowledgeGaps.length; i += 1) {
        const gap: KnowledgeGap | undefined = knowledgeGaps[i];
        assertNonNullObject(`knowledgeGaps[${i}]`, gap);
        if (gap === undefined) {
            throw new TypeError(
                `Invalid knowledgeGaps[${i}]: expected a non-null object`,
            );
        }

        assertValidNonEmptyId(`knowledgeGaps[${i}].conceptId`, gap.conceptId);

        if (gapByConcept.has(gap.conceptId)) {
            throw new Error(
                `Duplicate knowledgeGap record for conceptId "${gap.conceptId}"`,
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
                `Invalid knowledgeGaps[${i}].evidenceCount: expected a non-negative integer, received ${String(gap.evidenceCount)}`,
            );
        }

        if (typeof gap.hasSufficientEvidence !== "boolean") {
            throw new TypeError(
                `Invalid knowledgeGaps[${i}].hasSufficientEvidence: expected a boolean, received ${typeof gap.hasSufficientEvidence}`,
            );
        }

        // Cross-field consistency aligned with detectKnowledgeGaps().
        if (gap.evidenceCount === 0) {
            if (gap.masteryProbability !== null) {
                throw new RangeError(
                    `Contradictory knowledgeGaps[${i}] ("${gap.conceptId}"): masteryProbability must be null when evidenceCount === 0`,
                );
            }
            if (gap.hasSufficientEvidence) {
                throw new RangeError(
                    `Contradictory knowledgeGaps[${i}] ("${gap.conceptId}"): hasSufficientEvidence cannot be true when evidenceCount === 0`,
                );
            }
            if (gap.gapSeverity !== "INSUFFICIENT_EVIDENCE") {
                throw new RangeError(
                    `Contradictory knowledgeGaps[${i}] ("${gap.conceptId}"): gapSeverity must be INSUFFICIENT_EVIDENCE when evidenceCount === 0`,
                );
            }
        } else if (gap.evidenceCount < minEvidencePerConcept) {
            if (gap.masteryProbability === null) {
                throw new RangeError(
                    `Contradictory knowledgeGaps[${i}] ("${gap.conceptId}"): masteryProbability cannot be null when evidenceCount > 0`,
                );
            }
            if (gap.hasSufficientEvidence) {
                throw new RangeError(
                    `Contradictory knowledgeGaps[${i}] ("${gap.conceptId}"): hasSufficientEvidence cannot be true when evidenceCount (${gap.evidenceCount}) < minEvidencePerConcept (${minEvidencePerConcept})`,
                );
            }
            if (gap.gapSeverity !== "INSUFFICIENT_EVIDENCE") {
                throw new RangeError(
                    `Contradictory knowledgeGaps[${i}] ("${gap.conceptId}"): gapSeverity must be INSUFFICIENT_EVIDENCE when evidence is below minimum (${gap.evidenceCount} < ${minEvidencePerConcept})`,
                );
            }
        } else {
            if (gap.masteryProbability === null) {
                throw new RangeError(
                    `Contradictory knowledgeGaps[${i}] ("${gap.conceptId}"): masteryProbability cannot be null when evidenceCount >= minEvidencePerConcept`,
                );
            }
            if (!gap.hasSufficientEvidence) {
                throw new RangeError(
                    `Contradictory knowledgeGaps[${i}] ("${gap.conceptId}"): hasSufficientEvidence must be true when evidenceCount (${gap.evidenceCount}) >= minEvidencePerConcept (${minEvidencePerConcept})`,
                );
            }
            if (gap.gapSeverity === "INSUFFICIENT_EVIDENCE") {
                throw new RangeError(
                    `Contradictory knowledgeGaps[${i}] ("${gap.conceptId}"): gapSeverity cannot be INSUFFICIENT_EVIDENCE when evidenceCount (${gap.evidenceCount}) >= minEvidencePerConcept (${minEvidencePerConcept})`,
                );
            }
        }

        gapByConcept.set(gap.conceptId, gap);
    }

    return gapByConcept;
};

const validateResources = (
    resources: readonly LearningResource[],
): LearningResource[] => {
    if (!Array.isArray(resources)) {
        throw new TypeError("Invalid input.resources: expected an array");
    }

    const seenResourceIds = new Set<string>();
    const validated: LearningResource[] = [];

    for (let i = 0; i < resources.length; i += 1) {
        const res: LearningResource | undefined = resources[i];
        assertNonNullObject(`resources[${i}]`, res);
        if (res === undefined) {
            throw new TypeError(`Invalid resources[${i}]: expected a non-null object`);
        }

        assertValidNonEmptyId(`resources[${i}].id`, res.id);
        if (seenResourceIds.has(res.id)) {
            throw new Error(`Duplicate resource id "${res.id}"`);
        }
        seenResourceIds.add(res.id);

        assertValidNonEmptyId(`resources[${i}].title`, res.title);

        if (!Array.isArray(res.conceptIds) || res.conceptIds.length === 0) {
            throw new RangeError(
                `Invalid resources[${i}].conceptIds: resource "${res.id}" must map to at least one concept`,
            );
        }

        const seenConcepts = new Set<string>();
        const clonedConceptIds: string[] = [];
        for (let j = 0; j < res.conceptIds.length; j += 1) {
            const conceptId: string | undefined = res.conceptIds[j];
            assertValidNonEmptyId(`resources[${i}].conceptIds[${j}]`, conceptId);
            if (seenConcepts.has(conceptId)) {
                throw new Error(
                    `Duplicate conceptId "${conceptId}" inside resource "${res.id}"`,
                );
            }
            seenConcepts.add(conceptId);
            clonedConceptIds.push(conceptId);
        }

        if (!VALID_RESOURCE_TYPES.has(res.type)) {
            throw new RangeError(
                `Invalid resources[${i}].type: unexpected value "${String(res.type)}"`,
            );
        }

        if (!VALID_DIFFICULTIES.has(res.difficulty)) {
            throw new RangeError(
                `Invalid resources[${i}].difficulty: unexpected value "${String(res.difficulty)}"`,
            );
        }

        assertValidHttpUrl(`resources[${i}].url`, res.url);

        validated.push({
            id: res.id,
            title: res.title,
            conceptIds: clonedConceptIds,
            type: res.type,
            difficulty: res.difficulty,
            url: res.url,
        });
    }

    return validated;
};

/**
 * Validates `learningPath` strictly against its own included concept IDs.
 * Supporting prerequisite concepts in the path are NOT required to have a
 * gap record or matching resource.
 */
const validateLearningPath = (
    learningPath: readonly LearningPathStep[],
): Map<string, number> => {
    if (!Array.isArray(learningPath)) {
        throw new TypeError("Invalid input.learningPath: expected an array");
    }

    const orderByConcept = new Map<string, number>();
    const seenOrders = new Set<number>();

    // Pass 1: shape, unique conceptId, unique positive integer order, valid mastery and reason.
    for (let i = 0; i < learningPath.length; i += 1) {
        const step: LearningPathStep | undefined = learningPath[i];
        assertNonNullObject(`learningPath[${i}]`, step);
        if (step === undefined) {
            throw new TypeError(
                `Invalid learningPath[${i}]: expected a non-null object`,
            );
        }

        assertValidNonEmptyId(`learningPath[${i}].conceptId`, step.conceptId);
        if (orderByConcept.has(step.conceptId)) {
            throw new Error(
                `Duplicate conceptId "${step.conceptId}" in learningPath`,
            );
        }

        if (
            typeof step.order !== "number" ||
            !Number.isInteger(step.order) ||
            step.order < 1
        ) {
            throw new RangeError(
                `Invalid learningPath[${i}].order: expected integer >= 1, received ${String(step.order)}`,
            );
        }
        if (seenOrders.has(step.order)) {
            throw new Error(
                `Duplicate order value ${step.order} in learningPath`,
            );
        }

        if (
            step.masteryProbability !== null &&
            (typeof step.masteryProbability !== "number" ||
                !Number.isFinite(step.masteryProbability) ||
                step.masteryProbability < 0 ||
                step.masteryProbability > 1)
        ) {
            throw new RangeError(
                `Invalid learningPath[${i}].masteryProbability: expected null or finite number in [0, 1], received ${String(step.masteryProbability)}`,
            );
        }

        if (typeof step.reason !== "string" || step.reason.trim().length === 0) {
            throw new RangeError(
                `Invalid learningPath[${i}].reason: must be a non-empty string`,
            );
        }

        if (!Array.isArray(step.prerequisiteIds)) {
            throw new TypeError(
                `Invalid learningPath[${i}].prerequisiteIds: expected an array`,
            );
        }

        orderByConcept.set(step.conceptId, step.order);
        seenOrders.add(step.order);
    }

    // Pass 2: validate prerequisite uniqueness, no self-dependency, inclusion in path, and strict order.
    for (let i = 0; i < learningPath.length; i += 1) {
        const step: LearningPathStep | undefined = learningPath[i];
        if (step === undefined) {
            continue;
        }
        const seenPrereqs = new Set<string>();
        for (let j = 0; j < step.prerequisiteIds.length; j += 1) {
            const prereqId: string | undefined = step.prerequisiteIds[j];
            assertValidNonEmptyId(
                `learningPath[${i}].prerequisiteIds[${j}]`,
                prereqId,
            );
            if (prereqId === step.conceptId) {
                throw new Error(
                    `Self-dependency detected in learningPath: concept "${step.conceptId}" cannot list itself as a prerequisite`,
                );
            }
            if (seenPrereqs.has(prereqId)) {
                throw new Error(
                    `Duplicate prerequisiteId "${prereqId}" on learningPath step "${step.conceptId}"`,
                );
            }
            seenPrereqs.add(prereqId);

            const prereqOrder = orderByConcept.get(prereqId);
            if (prereqOrder === undefined) {
                throw new Error(
                    `learningPath step "${step.conceptId}" references prerequisite "${prereqId}" missing from learningPath`,
                );
            }
            if (prereqOrder >= step.order) {
                throw new Error(
                    `Invalid learningPath order: prerequisite "${prereqId}" (order=${prereqOrder}) must appear before "${step.conceptId}" (order=${step.order})`,
                );
            }
        }
    }

    return orderByConcept;
};

const getPreferredDifficulty = (
    gap: KnowledgeGap,
): DifficultyLevel | null => {
    if (
        gap.masteryProbability === null ||
        !gap.hasSufficientEvidence ||
        gap.gapSeverity === "INSUFFICIENT_EVIDENCE"
    ) {
        return null;
    }

    if (gap.masteryProbability < GAP_DETECTION_PARAMS.highGapThreshold) {
        return "EASY";
    }
    if (gap.masteryProbability < GAP_DETECTION_PARAMS.mediumGapThreshold) {
        return "MEDIUM";
    }
    return "HARD";
};

const getDifficultyDistance = (
    preferred: DifficultyLevel,
    candidate: DifficultyLevel,
): number =>
    Math.abs(
        DIFFICULTY_ORDER.indexOf(preferred) -
            DIFFICULTY_ORDER.indexOf(candidate),
    );

const getPriorityForGap = (gap: KnowledgeGap): PriorityLevel => {
    if (
        gap.gapSeverity === "INSUFFICIENT_EVIDENCE" ||
        !gap.hasSufficientEvidence ||
        gap.masteryProbability === null
    ) {
        return "LOW";
    }
    return gap.gapSeverity;
};

/**
 * Selects up to `MAX_RESOURCES_PER_CONCEPT` explicitly linked resources using:
 * 1. Difficulty rank as the strict primary criterion (exact -> adjacent easier
 *    -> adjacent harder -> remaining; or conservative `EASY -> MEDIUM -> HARD`
 *    for `null` mastery / insufficient evidence).
 * 2. Resource type diversity ONLY within the same difficulty rank bucket (so a
 *    worse-difficulty resource never displaces a better difficulty match).
 * 3. Deterministic code-point `resource.id` tie-breaking.
 */
const selectResourcesForConcept = (
    candidates: readonly LearningResource[],
    preferredDifficulty: DifficultyLevel | null,
): { selected: LearningResource[]; exactMatchCount: number } => {
    if (candidates.length === 0) {
        return { selected: [], exactMatchCount: 0 };
    }

    const rankDifficulty = (difficulty: DifficultyLevel): number => {
        if (preferredDifficulty === null) {
            return DIFFICULTY_ORDER.indexOf(difficulty);
        }
        return getDifficultyDistance(preferredDifficulty, difficulty);
    };

    // Group candidates into difficulty-rank + easier-first buckets.
    const sorted = [...candidates].sort((a, b) => {
        const rankDiff = rankDifficulty(a.difficulty) - rankDifficulty(b.difficulty);
        if (rankDiff !== 0) {
            return rankDiff;
        }
        const easierDiff =
            DIFFICULTY_ORDER.indexOf(a.difficulty) -
            DIFFICULTY_ORDER.indexOf(b.difficulty);
        if (easierDiff !== 0) {
            return easierDiff;
        }
        return compareIds(a.id, b.id);
    });

    const buckets: LearningResource[][] = [];
    for (const candidate of sorted) {
        const prevBucket = buckets[buckets.length - 1];
        const prevItem = prevBucket?.[0];
        if (
            prevBucket !== undefined &&
            prevItem !== undefined &&
            prevItem.difficulty === candidate.difficulty
        ) {
            prevBucket.push(candidate);
        } else {
            buckets.push([candidate]);
        }
    }

    const selected: LearningResource[] = [];
    const usedIds = new Set<string>();
    const usedTypes = new Set<ResourceType>();

    // Process each difficulty bucket completely before falling back to a worse difficulty.
    for (const bucket of buckets) {
        if (selected.length >= MAX_RESOURCES_PER_CONCEPT) {
            break;
        }

        // First pick unseen resource types within this exact difficulty bucket.
        for (const candidate of bucket) {
            if (selected.length >= MAX_RESOURCES_PER_CONCEPT) {
                break;
            }
            if (!usedIds.has(candidate.id) && !usedTypes.has(candidate.type)) {
                selected.push(candidate);
                usedIds.add(candidate.id);
                usedTypes.add(candidate.type);
            }
        }

        // Then fill remaining slots from this same difficulty bucket before moving on.
        for (const candidate of bucket) {
            if (selected.length >= MAX_RESOURCES_PER_CONCEPT) {
                break;
            }
            if (!usedIds.has(candidate.id)) {
                selected.push(candidate);
                usedIds.add(candidate.id);
            }
        }
    }

    const exactMatchCount =
        preferredDifficulty === null
            ? 0
            : selected.filter((r) => r.difficulty === preferredDifficulty).length;

    return { selected, exactMatchCount };
};

const buildReason = (
    gap: KnowledgeGap,
    preferredDifficulty: DifficultyLevel | null,
    selected: readonly LearningResource[],
    exactMatchCount: number,
    pathOrder: number | undefined,
): string => {
    const parts: string[] = [];

    if (pathOrder !== undefined) {
        parts.push(`Learning-path step ${pathOrder}.`);
    }

    if (
        gap.gapSeverity === "INSUFFICIENT_EVIDENCE" ||
        !gap.hasSufficientEvidence ||
        gap.masteryProbability === null
    ) {
        const masteryDesc =
            gap.masteryProbability === null
                ? "mastery is null (unobserved)"
                : `provisional mastery=${(gap.masteryProbability * 100).toFixed(1)}%`;
        parts.push(
            `Diagnostic/reinforcement recommendation due to insufficient evidence (${gap.evidenceCount} attempt(s), ${masteryDesc}); not treated as a confirmed weakness.`,
        );
        parts.push(
            `No mastery-based difficulty inferred; selected conservative starting difficulty order (${selected.map((r) => r.difficulty).join(", ")}).`,
        );
        return parts.join(" ");
    }

    parts.push(
        `Prioritized for ${gap.gapSeverity} gap (mastery=${(gap.masteryProbability * 100).toFixed(1)}%, n=${gap.evidenceCount}).`,
    );

    if (preferredDifficulty !== null) {
        if (exactMatchCount === selected.length) {
            parts.push(
                `All ${selected.length} resource(s) match heuristic preferred difficulty ${preferredDifficulty}.`,
            );
        } else if (exactMatchCount > 0) {
            parts.push(
                `${exactMatchCount}/${selected.length} resource(s) match heuristic preferred difficulty ${preferredDifficulty}; remaining item(s) use closest available difficulty fallback.`,
            );
        } else {
            parts.push(
                `No exact ${preferredDifficulty} resource available; used closest difficulty fallback (${selected.map((r) => r.difficulty).join(", ")}).`,
            );
        }
    }

    return parts.join(" ");
};

/**
 * Matches explicitly concept-tagged learning resources to knowledge gaps using
 * deterministic rule-based difficulty matching, intra-rank type diversity, and
 * fallback ordering.
 *
 * Recommendation sorting order:
 * 1. Confirmed gap severity (`HIGH` -> `MEDIUM` -> `LOW` -> `INSUFFICIENT_EVIDENCE`).
 * 2. Learning-path order (when severity is equal).
 * 3. Known mastery probability ascending (null never coerced to 0).
 * 4. Code-point `conceptId` tie-breaker.
 *
 * Does not fabricate recommendations when no resource maps to a concept, never
 * duplicates a resource ID inside one recommendation, and never mutates inputs.
 */
export const matchLearningResources = (
    input: MatchLearningResourcesInput,
): LearningRecommendation[] => {
    assertNonNullObject("input", input);
    assertValidNonEmptyId("input.studentId", input.studentId);
    assertValidGapDetectionParams();

    const gapByConcept = validateKnowledgeGaps(input.knowledgeGaps);
    const validatedResources = validateResources(input.resources);

    // Validate optional learning path independently against its own concept IDs.
    const pathOrderByConcept =
        input.learningPath !== undefined
            ? validateLearningPath(input.learningPath)
            : undefined;

    // Validate optional explicit target scope (never silently broadened).
    let scopeConceptIds: string[];
    if (input.targetConceptIds !== undefined) {
        if (!Array.isArray(input.targetConceptIds)) {
            throw new TypeError("Invalid input.targetConceptIds: expected an array");
        }
        if (input.targetConceptIds.length === 0) {
            throw new RangeError(
                "Invalid input.targetConceptIds: when provided, must contain at least one conceptId (omit to use all knowledge gaps)",
            );
        }

        const seenScope = new Set<string>();
        scopeConceptIds = [];
        for (let i = 0; i < input.targetConceptIds.length; i += 1) {
            const targetId: string | undefined = input.targetConceptIds[i];
            assertValidNonEmptyId(`targetConceptIds[${i}]`, targetId);
            if (!gapByConcept.has(targetId)) {
                throw new Error(
                    `targetConceptIds[${i}] references unknown conceptId "${targetId}" (not present in knowledgeGaps)`,
                );
            }
            if (seenScope.has(targetId)) {
                throw new Error(
                    `Duplicate conceptId "${targetId}" in targetConceptIds`,
                );
            }
            seenScope.add(targetId);
            scopeConceptIds.push(targetId);
        }
    } else {
        scopeConceptIds = [...gapByConcept.keys()];
    }

    // Group validated resources explicitly by conceptId.
    const resourcesByConcept = new Map<string, LearningResource[]>();
    for (const resource of validatedResources) {
        for (const conceptId of resource.conceptIds) {
            const bucket = resourcesByConcept.get(conceptId) ?? [];
            bucket.push(resource);
            resourcesByConcept.set(conceptId, bucket);
        }
    }

    // Sort eligible concepts: severity -> learningPath order -> known mastery -> conceptId.
    scopeConceptIds.sort((a, b) => {
        const gapA = gapByConcept.get(a);
        const gapB = gapByConcept.get(b);
        const sevA: GapSeverity = gapA?.gapSeverity ?? "INSUFFICIENT_EVIDENCE";
        const sevB: GapSeverity = gapB?.gapSeverity ?? "INSUFFICIENT_EVIDENCE";

        const sevDiff = SEVERITY_PRIORITY[sevA] - SEVERITY_PRIORITY[sevB];
        if (sevDiff !== 0) {
            return sevDiff;
        }

        if (pathOrderByConcept !== undefined) {
            const orderA = pathOrderByConcept.get(a);
            const orderB = pathOrderByConcept.get(b);
            if (orderA !== undefined && orderB !== undefined && orderA !== orderB) {
                return orderA - orderB;
            }
            if ((orderA !== undefined) !== (orderB !== undefined)) {
                return orderA !== undefined ? -1 : 1;
            }
        }

        const mA = gapA?.masteryProbability ?? null;
        const mB = gapB?.masteryProbability ?? null;
        if ((mA !== null) !== (mB !== null)) {
            return mA !== null ? -1 : 1;
        }
        if (mA !== null && mB !== null && mA !== mB) {
            return mA - mB;
        }

        return compareIds(a, b);
    });

    const recommendations: LearningRecommendation[] = [];

    for (const conceptId of scopeConceptIds) {
        const gap = gapByConcept.get(conceptId);
        if (gap === undefined) {
            continue;
        }

        const candidates = resourcesByConcept.get(conceptId);
        if (candidates === undefined || candidates.length === 0) {
            continue;
        }

        const preferredDifficulty = getPreferredDifficulty(gap);
        const { selected, exactMatchCount } = selectResourcesForConcept(
            candidates,
            preferredDifficulty,
        );

        if (selected.length === 0) {
            continue;
        }

        const pathOrder = pathOrderByConcept?.get(conceptId);

        recommendations.push({
            studentId: input.studentId,
            conceptId,
            resourceIds: selected.map((r) => r.id),
            reason: buildReason(
                gap,
                preferredDifficulty,
                selected,
                exactMatchCount,
                pathOrder,
            ),
            priority: getPriorityForGap(gap),
        });
    }

    return recommendations;
};
