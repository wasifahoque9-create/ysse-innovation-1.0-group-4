/**
 * Personalized Learning Path Generator Module.
 *
 * Produces a deterministic, dependency-safe, 1-indexed sequence of
 * `LearningPathStep` items combining:
 * - Prerequisite DAG validation & adjacency from `buildPrerequisiteGraph`.
 * - Kahn's topological scheduling with severity-first priority among currently
 *   eligible (zero remaining prerequisite) concepts.
 * - Explicit target-scope expansion that pulls in required transitive
 *   prerequisites as supporting steps without pulling in unrelated concepts.
 *
 * Key guarantees:
 * - Every included prerequisite strictly appears before its dependent concept.
 * - `null` mastery is preserved as `null` (never coerced to `0`).
 * - `INSUFFICIENT_EVIDENCE` and missing gap records are never described as
 *   confirmed conceptual weaknesses.
 * - Identical inputs always yield identical output (no timestamps or randomness).
 * - Never mutates input arrays or objects.
 *
 * Pure TypeScript — no database, Prisma, Express, ML, IRT, or external calls.
 */

import { buildPrerequisiteGraph } from "../knowledge/prerequisite-graph";
import type {
    Concept,
    GapSeverity,
    KnowledgeGap,
    LearningPathStep,
} from "../types/engine.types";

/**
 * Input contract for generating a personalized learning path.
 */
export interface GenerateLearningPathInput {
    /** Canonical concepts with prerequisite relationships. */
    concepts: readonly Concept[];
    /** Knowledge gap records produced by `detectKnowledgeGaps` (or equivalent). */
    knowledgeGaps: readonly KnowledgeGap[];
    /**
     * Optional explicit subset of target concept IDs.
     * Required transitive prerequisites outside this scope are automatically
     * included as supporting steps so dependency order is always valid.
     * Unrelated concepts are excluded. Passing `[]` throws a `RangeError`.
     */
    targetConceptIds?: readonly string[] | undefined;
}

const SEVERITY_PRIORITY: Record<GapSeverity, number> = {
    HIGH: 0,
    MEDIUM: 1,
    LOW: 2,
    INSUFFICIENT_EVIDENCE: 3,
};

const VALID_SEVERITIES: ReadonlySet<GapSeverity> = new Set([
    "HIGH",
    "MEDIUM",
    "LOW",
    "INSUFFICIENT_EVIDENCE",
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

const validateKnowledgeGaps = (
    knowledgeGaps: readonly KnowledgeGap[],
    validConceptIds: ReadonlySet<string>,
): Map<string, KnowledgeGap> => {
    if (!Array.isArray(knowledgeGaps)) {
        throw new TypeError("Invalid input.knowledgeGaps: expected an array");
    }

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

        if (!validConceptIds.has(gap.conceptId)) {
            throw new Error(
                `knowledgeGaps[${i}] references unknown conceptId "${gap.conceptId}"`,
            );
        }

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

        if (gap.masteryProbability !== null) {
            if (
                typeof gap.masteryProbability !== "number" ||
                !Number.isFinite(gap.masteryProbability) ||
                gap.masteryProbability < 0 ||
                gap.masteryProbability > 1
            ) {
                throw new RangeError(
                    `Invalid knowledgeGaps[${i}].masteryProbability: expected null or finite number in [0, 1], received ${String(gap.masteryProbability)}`,
                );
            }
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

        gapByConcept.set(gap.conceptId, gap);
    }

    return gapByConcept;
};

const compareReadyConcepts = (
    aId: string,
    bId: string,
    gapByConcept: ReadonlyMap<string, KnowledgeGap>,
): number => {
    const gapA = gapByConcept.get(aId);
    const gapB = gapByConcept.get(bId);

    const sevA: GapSeverity = gapA?.gapSeverity ?? "INSUFFICIENT_EVIDENCE";
    const sevB: GapSeverity = gapB?.gapSeverity ?? "INSUFFICIENT_EVIDENCE";

    const sevDiff = SEVERITY_PRIORITY[sevA] - SEVERITY_PRIORITY[sevB];
    if (sevDiff !== 0) {
        return sevDiff;
    }

    // Explicit null-mastery policy: never coerce null to 0.
    // Known numeric mastery ranks ahead of null; between two numbers, lower mastery comes first.
    const mA = gapA?.masteryProbability ?? null;
    const mB = gapB?.masteryProbability ?? null;
    if ((mA !== null) !== (mB !== null)) {
        return mA !== null ? -1 : 1;
    }
    if (mA !== null && mB !== null && mA !== mB) {
        return mA - mB;
    }

    return aId.localeCompare(bId);
};

const formatReason = (
    conceptId: string,
    gap: KnowledgeGap | undefined,
    prerequisiteIds: readonly string[],
    isSupportingPrereq: boolean,
): string => {
    const parts: string[] = [];

    if (isSupportingPrereq) {
        parts.push(
            `Included as a required supporting prerequisite for target concepts outside its own explicit scope.`,
        );
    }

    if (prerequisiteIds.length > 0) {
        parts.push(
            `Scheduled after prerequisites: ${prerequisiteIds.join(", ")}.`,
        );
    }

    if (gap === undefined) {
        parts.push(
            `No assessment gap record exists for "${conceptId}" yet; mastery is unknown (not a confirmed weakness).`,
        );
        return parts.join(" ");
    }

    if (gap.gapSeverity === "INSUFFICIENT_EVIDENCE" || !gap.hasSufficientEvidence) {
        const masteryText =
            gap.masteryProbability === null
                ? "mastery is null (unobserved)"
                : `provisional mastery=${(gap.masteryProbability * 100).toFixed(1)}%`;
        parts.push(
            `Insufficient evidence (${gap.evidenceCount} attempt(s), ${masteryText}); gather more evidence rather than treating this as a confirmed weakness.`,
        );
        return parts.join(" ");
    }

    const masteryText =
        gap.masteryProbability === null
            ? "mastery unavailable"
            : `mastery=${(gap.masteryProbability * 100).toFixed(1)}%`;

    parts.push(
        `Gap severity ${gap.gapSeverity} based on ${gap.evidenceCount} attempt(s) (${masteryText}).`,
    );
    return parts.join(" ");
};

/**
 * Generates an ordered, dependency-safe personalized learning path using
 * Kahn's topological scheduling prioritized by gap severity, known mastery
 * (ascending), and lexicographical `conceptId`.
 *
 * Reuses `buildPrerequisiteGraph` for all DAG validation (duplicates, unknown
 * prerequisites, self-dependencies, and cycles). Does not mutate any inputs.
 *
 * @param input Concepts, knowledge gap assessments, and optional target concept scope.
 * @returns Deterministically ordered 1-indexed `LearningPathStep[]`.
 * @throws {TypeError} If input containers or fields have invalid types.
 * @throws {RangeError} If IDs are empty, `targetConceptIds` is explicitly `[]`,
 *   or numeric/enum values are out of range.
 * @throws {Error} On duplicate IDs/gaps, unknown references, self-dependencies, or cycles.
 */
export const generateLearningPath = (
    input: GenerateLearningPathInput,
): LearningPathStep[] => {
    assertNonNullObject("input", input);

    // 1. Validate concepts and build DAG via existing prerequisite-graph module.
    const graph = buildPrerequisiteGraph(input.concepts);
    const validConceptIds = new Set<string>(graph.conceptsById.keys());

    // 2. Validate knowledge gap records strictly.
    const gapByConcept = validateKnowledgeGaps(input.knowledgeGaps, validConceptIds);

    // 3. Validate optional targetConceptIds and expand required transitive prerequisites.
    const includedIds = new Set<string>();
    const explicitTargetIds = new Set<string>();

    if (input.targetConceptIds !== undefined) {
        if (!Array.isArray(input.targetConceptIds)) {
            throw new TypeError("Invalid input.targetConceptIds: expected an array");
        }
        if (input.targetConceptIds.length === 0) {
            throw new RangeError(
                "Invalid input.targetConceptIds: when provided, must contain at least one conceptId (omit to include all concepts)",
            );
        }

        const queue: string[] = [];
        for (let i = 0; i < input.targetConceptIds.length; i += 1) {
            const targetId: string | undefined = input.targetConceptIds[i];
            assertValidNonEmptyId(`targetConceptIds[${i}]`, targetId);
            if (!validConceptIds.has(targetId)) {
                throw new Error(
                    `targetConceptIds[${i}] references unknown conceptId "${targetId}"`,
                );
            }
            if (explicitTargetIds.has(targetId)) {
                throw new Error(
                    `Duplicate conceptId "${targetId}" in targetConceptIds`,
                );
            }
            explicitTargetIds.add(targetId);
            includedIds.add(targetId);
            queue.push(targetId);
        }

        // Expand transitive prerequisites as supporting steps.
        while (queue.length > 0) {
            const currentId = queue.shift();
            if (currentId === undefined) {
                break;
            }
            const prereqs = graph.prerequisitesByConcept.get(currentId) ?? [];
            for (const prereqId of prereqs) {
                if (!includedIds.has(prereqId)) {
                    includedIds.add(prereqId);
                    queue.push(prereqId);
                }
            }
        }
    } else {
        for (const id of validConceptIds) {
            includedIds.add(id);
            explicitTargetIds.add(id);
        }
    }

    if (includedIds.size === 0) {
        return [];
    }

    // 4. Priority-aware Kahn's topological scheduling strictly over `includedIds`.
    const inDegree = new Map<string, number>();
    for (const id of includedIds) {
        const prereqs = graph.prerequisitesByConcept.get(id) ?? [];
        const includedPrereqCount = prereqs.filter((p) => includedIds.has(p)).length;
        inDegree.set(id, includedPrereqCount);
    }

    const ready: string[] = [];
    for (const [id, degree] of inDegree.entries()) {
        if (degree === 0) {
            ready.push(id);
        }
    }

    const steps: LearningPathStep[] = [];
    while (ready.length > 0) {
        ready.sort((a, b) => compareReadyConcepts(a, b, gapByConcept));
        const currentId = ready.shift();
        if (currentId === undefined) {
            break;
        }

        const prerequisiteIds = [
            ...(graph.prerequisitesByConcept.get(currentId) ?? []),
        ].filter((p) => includedIds.has(p));
        const gap = gapByConcept.get(currentId);
        const isSupportingPrereq =
            input.targetConceptIds !== undefined && !explicitTargetIds.has(currentId);

        steps.push({
            conceptId: currentId,
            order: steps.length + 1,
            prerequisiteIds,
            masteryProbability: gap?.masteryProbability ?? null,
            reason: formatReason(
                currentId,
                gap,
                prerequisiteIds,
                isSupportingPrereq,
            ),
        });

        const dependents = graph.dependentsByConcept.get(currentId) ?? [];
        for (const dependentId of dependents) {
            if (!includedIds.has(dependentId)) {
                continue;
            }
            const nextDegree = (inDegree.get(dependentId) ?? 0) - 1;
            inDegree.set(dependentId, nextDegree);
            if (nextDegree === 0) {
                ready.push(dependentId);
            }
        }
    }

    return steps;
};
