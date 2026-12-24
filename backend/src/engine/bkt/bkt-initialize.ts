/**
 * BKT (Bayesian Knowledge Tracing) Initialization Module.
 *
 * Prepares a valid, immutable StudentKnowledge state for a (studentId, conceptId) pair
 * before evidence updates begin. Each BKT model tracks four probabilities:
 * - probMastery (P(L0)): Prior probability the student already knows the concept.
 * - probSlip    (P(S)):  Probability of answering incorrectly despite knowing the concept.
 * - probGuess   (P(G)):  Probability of answering correctly without knowing the concept.
 * - probTransit (P(T)):  Probability of transitioning from unknown to known after an opportunity.
 *
 * Parameters are validated strictly instead of silently clamped so misconfigured callers
 * or corrupted persisted state fail fast rather than producing misleading mastery estimates.
 */

import { BKT_BOUNDS, DEFAULT_BKT_PARAMS } from "../config/algorithm-params";
import type { BKTModel, StudentKnowledge } from "../types/engine.types";

/**
 * Input contract for initializing or resuming BKT state for one student and concept.
 */
export interface InitializeBKTInput {
    /** Identifier of the student whose knowledge state is being initialized. */
    studentId: string;
    /** Identifier of the concept being tracked. */
    conceptId: string;
    /**
     * Optional persisted state to resume. When provided, its studentId and conceptId
     * must match the requested values to prevent cross-student or cross-concept leakage.
     */
    previousKnowledge?: StudentKnowledge | undefined;
    /**
     * Optional starting BKT parameters overriding DEFAULT_BKT_PARAMS when no
     * previousKnowledge is supplied. Ignored when resuming previousKnowledge.
     */
    initialParams?: BKTModel | undefined;
    /**
     * Optional timestamp injected for deterministic tests or reproducible runs.
     * Defaults to the current system time when omitted and initializing fresh state.
     */
    now?: Date | undefined;
}

const isFiniteInUnitInterval = (value: number): boolean =>
    Number.isFinite(value) && value >= 0 && value <= 1;

/**
 * Ensures configured BKT_BOUNDS define a valid open-ended clamping range within [0, 1].
 * Invalid bounds indicate a configuration error and must fail before model updates rely on them.
 */
const assertValidBKTBounds = (): void => {
    const { minProb, maxProb } = BKT_BOUNDS;

    if (!isFiniteInUnitInterval(minProb)) {
        throw new RangeError(
            `Invalid BKT_BOUNDS.minProb: expected a finite number in [0, 1], received ${minProb}`,
        );
    }

    if (!isFiniteInUnitInterval(maxProb)) {
        throw new RangeError(
            `Invalid BKT_BOUNDS.maxProb: expected a finite number in [0, 1], received ${maxProb}`,
        );
    }

    if (minProb >= maxProb) {
        throw new RangeError(
            `Invalid BKT_BOUNDS: minProb (${minProb}) must be strictly less than maxProb (${maxProb})`,
        );
    }
};

/**
 * Validates BKT probability parameters without silently clamping invalid inputs.
 * Exported so bkt-update.ts and bkt-predict.ts can reuse the same checks.
 *
 * Enforces:
 * - BKT_BOUNDS integrity.
 * - All four probabilities are finite numbers in [0, 1].
 * - probSlip < 1 and probGuess < 1 to avoid degenerate posterior divisions.
 * - probSlip + probGuess < 1 so a known state always has strictly higher probability
 *   of a correct answer than an unknown state: P(correct | known) > P(correct | unknown).
 *
 * @param model BKT probability parameters to validate.
 * @throws {RangeError} If any bound or probability violates BKT validity constraints.
 */
export const assertValidBKTModel = (model: BKTModel): void => {
    assertValidBKTBounds();

    const entries: ReadonlyArray<readonly [keyof BKTModel, number]> = [
        ["probMastery", model.probMastery],
        ["probSlip", model.probSlip],
        ["probGuess", model.probGuess],
        ["probTransit", model.probTransit],
    ];

    for (const [key, value] of entries) {
        if (!isFiniteInUnitInterval(value)) {
            throw new RangeError(
                `Invalid BKT parameter "${key}": expected a finite number in [0, 1], received ${value}`,
            );
        }
    }

    if (model.probSlip >= 1) {
        throw new RangeError(
            `Invalid BKT parameter "probSlip": must be strictly less than 1, received ${model.probSlip}`,
        );
    }

    if (model.probGuess >= 1) {
        throw new RangeError(
            `Invalid BKT parameter "probGuess": must be strictly less than 1, received ${model.probGuess}`,
        );
    }

    if (model.probSlip + model.probGuess >= 1) {
        throw new RangeError(
            `Invalid BKT parameters: probSlip + probGuess must be < 1, received ${model.probSlip + model.probGuess}`,
        );
    }
};

/**
 * Validates persisted attempt counters.
 * Counts must be non-negative integers, and correctAttempts cannot exceed totalAttempts
 * because every correct response must be counted among total recorded attempts.
 */
const assertValidAttemptCounts = (totalAttempts: number, correctAttempts: number): void => {
    if (!Number.isInteger(totalAttempts) || totalAttempts < 0) {
        throw new RangeError(
            `Invalid totalAttempts: expected a non-negative integer, received ${totalAttempts}`,
        );
    }

    if (!Number.isInteger(correctAttempts) || correctAttempts < 0) {
        throw new RangeError(
            `Invalid correctAttempts: expected a non-negative integer, received ${correctAttempts}`,
        );
    }

    if (correctAttempts > totalAttempts) {
        throw new RangeError(
            `Invalid attempt counts: correctAttempts (${correctAttempts}) cannot exceed totalAttempts (${totalAttempts})`,
        );
    }
};

const assertValidNonEmptyId = (label: string, value: string): void => {
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new Error(`Invalid ${label}: must be a non-empty string`);
    }
};

const assertValidDate = (label: string, value: Date): void => {
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
        throw new Error(
            `Invalid ${label}: expected a valid Date instance with a finite timestamp`,
        );
    }
};

/**
 * Clones BKTModel fields so callers and subsequent updates cannot mutate
 * DEFAULT_BKT_PARAMS or the caller's previousKnowledge object in place.
 */
const cloneBKTModel = (model: BKTModel): BKTModel => ({
    probMastery: model.probMastery,
    probSlip: model.probSlip,
    probGuess: model.probGuess,
    probTransit: model.probTransit,
});

/**
 * Initializes or resumes a StudentKnowledge state for a (studentId, conceptId) pair.
 *
 * When `previousKnowledge` is supplied, its identifiers must match the requested
 * student and concept; mismatches throw immediately instead of silently resetting mastery.
 * Returned state clones both `bktModel` and `updatedAt` to avoid accidental shared mutation.
 *
 * @param input Student/concept identifiers, optional previousKnowledge, initialParams, and injected `now`.
 * @returns A validated, freshly cloned StudentKnowledge object ready for BKT updates.
 * @throws {Error} If identifiers are empty, previousKnowledge mismatches, or dates are invalid.
 * @throws {RangeError} If BKT parameters, BKT_BOUNDS, or attempt counts are invalid.
 */
export const initializeBKTKnowledge = (
    input: InitializeBKTInput,
): StudentKnowledge => {
    const { studentId, conceptId, previousKnowledge, initialParams, now } = input;

    assertValidNonEmptyId("studentId", studentId);
    assertValidNonEmptyId("conceptId", conceptId);

    if (previousKnowledge !== undefined) {
        if (
            previousKnowledge.studentId !== studentId ||
            previousKnowledge.conceptId !== conceptId
        ) {
            throw new Error(
                `Mismatched previousKnowledge: expected (studentId="${studentId}", conceptId="${conceptId}"), received (studentId="${previousKnowledge.studentId}", conceptId="${previousKnowledge.conceptId}")`,
            );
        }

        assertValidBKTModel(previousKnowledge.bktModel);
        assertValidAttemptCounts(
            previousKnowledge.totalAttempts,
            previousKnowledge.correctAttempts,
        );
        assertValidDate("previousKnowledge.updatedAt", previousKnowledge.updatedAt);

        return {
            studentId: previousKnowledge.studentId,
            conceptId: previousKnowledge.conceptId,
            bktModel: cloneBKTModel(previousKnowledge.bktModel),
            totalAttempts: previousKnowledge.totalAttempts,
            correctAttempts: previousKnowledge.correctAttempts,
            updatedAt: new Date(previousKnowledge.updatedAt.getTime()),
        };
    }

    const baseModel = initialParams ?? DEFAULT_BKT_PARAMS;
    assertValidBKTModel(baseModel);

    if (now !== undefined) {
        assertValidDate("now", now);
    }

    return {
        studentId,
        conceptId,
        bktModel: cloneBKTModel(baseModel),
        totalAttempts: 0,
        correctAttempts: 0,
        updatedAt: now !== undefined ? new Date(now.getTime()) : new Date(),
    };
};
