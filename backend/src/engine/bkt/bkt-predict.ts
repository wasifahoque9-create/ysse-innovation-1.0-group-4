/**
 * BKT (Bayesian Knowledge Tracing) Prediction Module.
 *
 * Estimates the probability that a student will answer the next question on a
 * concept correctly, given their current latent mastery state.
 *
 * Mathematical formula (law of total probability):
 *   P(Correct) = P(Mastery) * (1 - P(Slip)) + (1 - P(Mastery)) * P(Guess)
 *
 * Intuition:
 * - If the student has mastered the concept (P(Mastery)), they answer correctly
 *   unless they slip (1 - P(Slip)).
 * - If the student has not mastered the concept (1 - P(Mastery)), they can still
 *   answer correctly by guessing (P(Guess)).
 *
 * Why P(Transit) is NOT applied here:
 * Prediction evaluates expected performance *before* the next practice attempt occurs.
 * Learning transition P(Transit) models mastery gained *during/after* an opportunity
 * and therefore belongs strictly in `bkt-update.ts`.
 *
 * Prediction is a pure read-only calculation and must never mutate the input model.
 */

import type { BKTModel, StudentKnowledge } from "../types/engine.types";
import { assertValidBKTModel } from "./bkt-initialize";

/**
 * Predicts the probability [0, 1] of a correct response on the next question
 * for a concept described by the given BKT model.
 *
 * Reuses `assertValidBKTModel` so invalid parameters fail consistently across all
 * BKT modules instead of duplicating checks or silently clamping bad values.
 *
 * @param model Validated BKT model representing current concept mastery.
 * @returns Predicted probability of a correct answer in [0, 1].
 * @throws {RangeError} If `model` parameters or configured `BKT_BOUNDS` fail
 *   `assertValidBKTModel()`, or if the computed probability is non-finite or outside [0, 1].
 */
export const predictCorrectProbability = (model: BKTModel): number => {
    assertValidBKTModel(model);

    const { probMastery, probSlip, probGuess } = model;
    const probability =
        probMastery * (1 - probSlip) + (1 - probMastery) * probGuess;

    if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
        throw new RangeError(
            `Invalid BKT prediction computed: expected a finite number in [0, 1], received ${probability}`,
        );
    }

    return probability;
};

/**
 * Predicts the probability [0, 1] that a student will answer the next question
 * correctly based on their current `StudentKnowledge` snapshot.
 *
 * Delegates directly to `predictCorrectProbability` without mutating `knowledge`.
 *
 * @param knowledge Current StudentKnowledge snapshot for a student and concept.
 * @returns Predicted probability of a correct answer in [0, 1].
 * @throws {RangeError} If `knowledge.bktModel` parameters or configured `BKT_BOUNDS` fail
 *   `assertValidBKTModel()`, or if the computed probability is non-finite or outside [0, 1].
 */
export const predictStudentPerformance = (knowledge: StudentKnowledge): number =>
    predictCorrectProbability(knowledge.bktModel);
