/**
 * Concept-Level Knowledge Gap Detection Module.
 *
 * Evaluates each target concept using its BKT mastery probability (`probMastery`)
 * and observed evidence count (`totalAttempts`).
 *
 * Why evidence sufficiency is checked first:
 * A low mastery probability with zero or very few attempts (for example, an
 * unassessed prior or a single unlucky slip) is NOT reliable proof of a conceptual
 * weakness. Concepts below `GAP_DETECTION_PARAMS.minEvidencePerConcept` are
 * explicitly labeled `INSUFFICIENT_EVIDENCE` instead of being falsely flagged as
 * confirmed gaps.
 *
 * This module is pure, deterministic, and independent of databases, HTTP, and Prisma.
 */

import { GAP_DETECTION_PARAMS } from "../config/algorithm-params";
import type {
    GapSeverity,
    KnowledgeGap,
    StudentKnowledge,
} from "../types/engine.types";
import { assertValidBKTModel } from "../bkt/bkt-initialize";

function assertNonNullObject<T extends object>(
    label: string,
    value: T | null | undefined,
): asserts value is T {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new TypeError(
            `Invalid ${label}: expected a non-null object`,
        );
    }
}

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

const assertValidAttemptCounts = (
    totalAttempts: number,
    correctAttempts: number,
    conceptId: string,
): void => {
    if (!Number.isInteger(totalAttempts) || totalAttempts < 0) {
        throw new RangeError(
            `Invalid totalAttempts for concept "${conceptId}": expected a non-negative integer, received ${totalAttempts}`,
        );
    }

    if (!Number.isInteger(correctAttempts) || correctAttempts < 0) {
        throw new RangeError(
            `Invalid correctAttempts for concept "${conceptId}": expected a non-negative integer, received ${correctAttempts}`,
        );
    }

    if (correctAttempts > totalAttempts) {
        throw new RangeError(
            `Invalid attempt counts for concept "${conceptId}": correctAttempts (${correctAttempts}) cannot exceed totalAttempts (${totalAttempts})`,
        );
    }
};

const assertValidGapThresholds = (): void => {
    const { minEvidencePerConcept, highGapThreshold, mediumGapThreshold } =
        GAP_DETECTION_PARAMS;

    if (!Number.isInteger(minEvidencePerConcept) || minEvidencePerConcept < 1) {
        throw new RangeError(
            `Invalid GAP_DETECTION_PARAMS.minEvidencePerConcept: expected an integer >= 1, received ${minEvidencePerConcept}`,
        );
    }

    if (
        !Number.isFinite(highGapThreshold) ||
        highGapThreshold < 0 ||
        highGapThreshold > 1
    ) {
        throw new RangeError(
            `Invalid GAP_DETECTION_PARAMS.highGapThreshold: expected a finite number in [0, 1], received ${highGapThreshold}`,
        );
    }

    if (
        !Number.isFinite(mediumGapThreshold) ||
        mediumGapThreshold < 0 ||
        mediumGapThreshold > 1
    ) {
        throw new RangeError(
            `Invalid GAP_DETECTION_PARAMS.mediumGapThreshold: expected a finite number in [0, 1], received ${mediumGapThreshold}`,
        );
    }

    if (highGapThreshold >= mediumGapThreshold) {
        throw new RangeError(
            `Invalid GAP_DETECTION_PARAMS thresholds: highGapThreshold (${highGapThreshold}) must be < mediumGapThreshold (${mediumGapThreshold})`,
        );
    }
};

const classifyGapSeverity = (masteryProbability: number): GapSeverity => {
    if (masteryProbability < GAP_DETECTION_PARAMS.highGapThreshold) {
        return "HIGH";
    }

    if (masteryProbability < GAP_DETECTION_PARAMS.mediumGapThreshold) {
        return "MEDIUM";
    }

    return "LOW";
};

/**
 * Detects concept-level knowledge gaps for a list of target concept IDs.
 *
 * Uses `GAP_DETECTION_PARAMS` thresholds:
 * - No knowledge record or `totalAttempts === 0`: `masteryProbability: null`,
 *   `gapSeverity: "INSUFFICIENT_EVIDENCE"`, `hasSufficientEvidence: false`.
 * - `0 < totalAttempts < minEvidencePerConcept`: preserves `probMastery`, but returns
 *   `gapSeverity: "INSUFFICIENT_EVIDENCE"` and `hasSufficientEvidence: false`.
 * - `totalAttempts >= minEvidencePerConcept`: classifies severity as:
 *   - `HIGH` when `probMastery < highGapThreshold`
 *   - `MEDIUM` when `highGapThreshold <= probMastery < mediumGapThreshold`
 *   - `LOW` when `probMastery >= mediumGapThreshold`
 *
 * Output preserves the input order of `targetConceptIds` (skipping duplicate IDs).
 * Does not mutate `knowledgeStates` or `targetConceptIds`.
 *
 * @param knowledgeStates Validated BKT StudentKnowledge records (must belong to a single student).
 * @param targetConceptIds Ordered concept IDs to evaluate.
 * @returns An array of `KnowledgeGap` assessments aligned with `targetConceptIds`.
 * @throws {TypeError} If inputs are not arrays, entries/`bktModel` are null or non-objects,
 *   or IDs are not strings.
 * @throws {RangeError} If IDs are blank, or thresholds, attempt counts, or BKT parameters are invalid.
 * @throws {Error} If `knowledgeStates` mixes multiple students or contains duplicate records
 *   for the same `conceptId`.
 */
export const detectKnowledgeGaps = (
    knowledgeStates: readonly StudentKnowledge[],
    targetConceptIds: readonly string[],
): KnowledgeGap[] => {
    if (!Array.isArray(knowledgeStates)) {
        throw new TypeError("Invalid knowledgeStates: expected an array");
    }

    if (!Array.isArray(targetConceptIds)) {
        throw new TypeError("Invalid targetConceptIds: expected an array");
    }

    assertValidGapThresholds();

    const knowledgeByConcept = new Map<string, StudentKnowledge>();
    let expectedStudentId: string | undefined;

    for (let i = 0; i < knowledgeStates.length; i += 1) {
        const state: StudentKnowledge | undefined = knowledgeStates[i];
        assertNonNullObject(`knowledgeStates[${i}]`, state);

        assertValidNonEmptyId(`knowledgeStates[${i}].studentId`, state.studentId);
        assertValidNonEmptyId(`knowledgeStates[${i}].conceptId`, state.conceptId);
        assertNonNullObject(`knowledgeStates[${i}].bktModel`, state.bktModel);
        assertValidBKTModel(state.bktModel);
        assertValidAttemptCounts(
            state.totalAttempts,
            state.correctAttempts,
            state.conceptId,
        );

        if (expectedStudentId === undefined) {
            expectedStudentId = state.studentId;
        } else if (state.studentId !== expectedStudentId) {
            throw new Error(
                `Mixed studentId values in knowledgeStates: expected "${expectedStudentId}", received "${state.studentId}" at index ${i}`,
            );
        }

        if (knowledgeByConcept.has(state.conceptId)) {
            throw new Error(
                `Duplicate StudentKnowledge record for conceptId "${state.conceptId}"`,
            );
        }

        knowledgeByConcept.set(state.conceptId, state);
    }

    const seenTargets = new Set<string>();
    const gaps: KnowledgeGap[] = [];

    for (let i = 0; i < targetConceptIds.length; i += 1) {
        const conceptId = targetConceptIds[i];
        assertValidNonEmptyId(`targetConceptIds[${i}]`, conceptId);

        if (seenTargets.has(conceptId)) {
            continue;
        }
        seenTargets.add(conceptId);

        const state = knowledgeByConcept.get(conceptId);

        if (state === undefined || state.totalAttempts === 0) {
            gaps.push({
                conceptId,
                masteryProbability: null,
                gapSeverity: "INSUFFICIENT_EVIDENCE",
                evidenceCount: 0,
                hasSufficientEvidence: false,
            });
            continue;
        }

        const evidenceCount = state.totalAttempts;
        const masteryProbability = state.bktModel.probMastery;
        const hasSufficientEvidence =
            evidenceCount >= GAP_DETECTION_PARAMS.minEvidencePerConcept;

        gaps.push({
            conceptId,
            masteryProbability,
            gapSeverity: hasSufficientEvidence
                ? classifyGapSeverity(masteryProbability)
                : "INSUFFICIENT_EVIDENCE",
            evidenceCount,
            hasSufficientEvidence,
        });
    }

    return gaps;
};
