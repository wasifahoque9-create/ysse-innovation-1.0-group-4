/**
 * BKT (Bayesian Knowledge Tracing) Update Module.
 *
 * Updates a student's estimated concept mastery probability P(M) given a new
 * binary observation (correct or incorrect answer).
 *
 * Model intuition:
 * - Slip P(S):  A student who knows the concept can still answer incorrectly.
 * - Guess P(G): A student who does not know the concept can still answer correctly.
 * - Transit P(T): After an opportunity to practice, an unmastered concept may be learned.
 *
 * Update sequence (two steps):
 * 1. Bayesian posterior update given the observed answer:
 *      Correct:   P(M | Correct)   = [P(M) * (1 - P(S))] / [P(M) * (1 - P(S)) + (1 - P(M)) * P(G)]
 *      Incorrect: P(M | Incorrect) = [P(M) * P(S)]       / [P(M) * P(S)       + (1 - P(M)) * (1 - P(G))]
 * 2. Learning transition applied after the observation:
 *      P(M_next) = P(M | Obs) + [1 - P(M | Obs)] * P(T)
 *
 * Applying P(T) after the posterior update keeps the model causal: the observation
 * informs whether the student knew the concept *before* answering, while the transition
 * models learning that may occur *during* the practice opportunity itself.
 *
 * All updates are immutable so previous state snapshots remain safe for auditing,
 * comparison, and rollback if an update fails validation.
 */

import { BKT_BOUNDS } from "../config/algorithm-params";
import type { BKTModel, StudentKnowledge } from "../types/engine.types";
import { assertValidBKTModel } from "./bkt-initialize";

const assertValidBoolean = (label: string, value: boolean): void => {
    if (typeof value !== "boolean") {
        throw new TypeError(`Invalid ${label}: expected a boolean, received ${typeof value}`);
    }
};

const assertValidNonEmptyId = (label: string, value: string): void => {
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new Error(`Invalid ${label}: must be a non-empty string`);
    }
};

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

const assertValidDate = (label: string, value: Date): void => {
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
        throw new Error(
            `Invalid ${label}: expected a valid Date instance with a finite timestamp`,
        );
    }
};

/**
 * Computes an immutable Bayesian Knowledge Tracing mastery update from a single answer.
 *
 * Input parameters are validated via `assertValidBKTModel` before computation so invalid
 * configurations or corrupted state fail explicitly rather than propagating NaN/Infinity.
 *
 * The final mastery probability is bounded to [BKT_BOUNDS.minProb, BKT_BOUNDS.maxProb]
 * to prevent absorbing boundary values (0 or 1) that would make future Bayesian updates
 * unresponsive to new evidence.
 *
 * @param model Current validated BKT parameters for the concept.
 * @param isCorrect Whether the student answered the question correctly.
 * @returns A new BKTModel with updated `probMastery` and preserved slip/guess/transit values.
 * @throws {TypeError} If `isCorrect` is not a boolean.
 * @throws {RangeError} If `model` is invalid, the likelihood denominator is zero/invalid,
 *   or any intermediate result is non-finite.
 */
export const updateBKTModel = (
    model: BKTModel,
    isCorrect: boolean,
): BKTModel => {
    assertValidBKTModel(model);
    assertValidBoolean("isCorrect", isCorrect);

    const { probMastery, probSlip, probGuess, probTransit } = model;

    // Likelihood of the observed response given mastery vs non-mastery.
    const numerator = isCorrect
        ? probMastery * (1 - probSlip)
        : probMastery * probSlip;

    const complementary = isCorrect
        ? (1 - probMastery) * probGuess
        : (1 - probMastery) * (1 - probGuess);

    const denominator = numerator + complementary;

    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
        throw new RangeError(
            `Cannot compute BKT posterior: observation is impossible or non-finite under the given model (isCorrect=${String(isCorrect)}, numerator=${numerator}, denominator=${denominator})`,
        );
    }

    const posterior = numerator / denominator;
    if (!Number.isFinite(posterior)) {
        throw new RangeError(
            `Invalid BKT posterior computed: expected a finite number, received ${posterior}`,
        );
    }

    const transitionedMastery = posterior + (1 - posterior) * probTransit;
    if (!Number.isFinite(transitionedMastery)) {
        throw new RangeError(
            `Invalid BKT transitioned mastery computed: expected a finite number, received ${transitionedMastery}`,
        );
    }

    // Keep mastery strictly inside configured bounds so future evidence can still move it.
    const boundedMastery = Math.min(
        BKT_BOUNDS.maxProb,
        Math.max(BKT_BOUNDS.minProb, transitionedMastery),
    );

    return {
        probMastery: boundedMastery,
        probSlip,
        probGuess,
        probTransit,
    };
};

/**
 * Produces an updated StudentKnowledge snapshot after recording a single answer.
 *
 * Validates student/concept identifiers, previous timestamp integrity, attempt counts,
 * and optional injected `now` before computing the update so corrupted state fails fast.
 * Does not mutate the incoming `knowledge` object or its nested `bktModel`.
 *
 * @param knowledge Current StudentKnowledge state for one student and concept.
 * @param isCorrect Whether the student answered correctly.
 * @param now Optional injected timestamp for deterministic tests; defaults to current time.
 * @returns A new StudentKnowledge object with updated BKT mastery, attempt counts, and timestamp.
 * @throws {TypeError} If `isCorrect` is not a boolean.
 * @throws {RangeError} If attempt counts or BKT parameters are invalid, or update computation fails.
 * @throws {Error} If identifiers are empty or `knowledge.updatedAt` / injected `now` is not a valid Date.
 */
export const updateStudentKnowledge = (
    knowledge: StudentKnowledge,
    isCorrect: boolean,
    now?: Date,
): StudentKnowledge => {
    assertValidNonEmptyId("knowledge.studentId", knowledge.studentId);
    assertValidNonEmptyId("knowledge.conceptId", knowledge.conceptId);
    assertValidDate("knowledge.updatedAt", knowledge.updatedAt);
    assertValidAttemptCounts(knowledge.totalAttempts, knowledge.correctAttempts);

    if (now !== undefined) {
        assertValidDate("now", now);
    }

    const updatedBktModel = updateBKTModel(knowledge.bktModel, isCorrect);

    return {
        studentId: knowledge.studentId,
        conceptId: knowledge.conceptId,
        bktModel: updatedBktModel,
        totalAttempts: knowledge.totalAttempts + 1,
        correctAttempts: knowledge.correctAttempts + (isCorrect ? 1 : 0),
        updatedAt: now !== undefined ? new Date(now.getTime()) : new Date(),
    };
};
