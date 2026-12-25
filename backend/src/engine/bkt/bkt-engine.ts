/**
 * BKT (Bayesian Knowledge Tracing) Orchestration Module.
 *
 * Coordinates the full BKT lifecycle for a single (studentId, conceptId) pair by
 * delegating to the specialized BKT modules:
 * 1. `initializeBKTKnowledge` — initializes or resumes validated StudentKnowledge.
 * 2. `updateStudentKnowledge` — applies ordered observations sequentially.
 * 3. `predictStudentPerformance` — predicts P(Correct) for the next unseen question.
 *
 * Why answer order matters:
 * BKT is a sequential Hidden Markov Model. Each answer updates the posterior mastery
 * estimate and applies a learning transition before the next observation is evaluated,
 * so reordering the same set of correct/incorrect answers produces different mastery paths.
 *
 * This module contains no BKT equations, database calls, or HTTP logic.
 */

import type { BKTModel, StudentKnowledge } from "../types/engine.types";
import { initializeBKTKnowledge } from "./bkt-initialize";
import { predictStudentPerformance } from "./bkt-predict";
import { updateStudentKnowledge } from "./bkt-update";

/**
 * Input contract for running the BKT lifecycle on one student and concept.
 */
export interface RunBKTInput {
    /** Identifier of the student being evaluated. */
    studentId: string;
    /** Identifier of the concept being tracked. */
    conceptId: string;
    /** Ordered sequence of answer correctness observations for this concept. */
    answers: readonly boolean[];
    /** Optional prior knowledge snapshot to resume instead of starting fresh. */
    previousKnowledge?: StudentKnowledge | undefined;
    /**
     * Optional custom starting BKT parameters passed through to `initializeBKTKnowledge`.
     * Ignored when `previousKnowledge` is provided.
     */
    initialParams?: BKTModel | undefined;
    /** Optional injected timestamp for deterministic testing and reproducible outputs. */
    now?: Date | undefined;
}

/**
 * Output contract returned after initializing, updating, and predicting with BKT.
 */
export interface RunBKTOutput {
    /** Final immutable StudentKnowledge snapshot after all answers are applied. */
    knowledge: StudentKnowledge;
    /** Predicted probability [0, 1] of answering the next question on this concept correctly. */
    predictedCorrectProbability: number;
    /** Total number of observations processed during this call. */
    processedAnswerCount: number;
}

/**
 * Validates that `answers` is an array containing strictly boolean elements.
 * Using an indexed loop ensures sparse array holes are also caught as `undefined`.
 */
const assertValidAnswerSequence = (answers: readonly boolean[]): void => {
    if (!Array.isArray(answers)) {
        throw new TypeError("Invalid answers: expected an array of booleans");
    }

    for (let i = 0; i < answers.length; i += 1) {
        const value = answers[i];
        if (typeof value !== "boolean") {
            throw new TypeError(
                `Invalid answers[${i}]: expected a boolean, received ${typeof value}`,
            );
        }
    }
};

/**
 * Runs the complete BKT workflow for a single student and concept.
 *
 * Processing steps:
 * 1. Validate the ordered `answers` array before mutating any state or running updates.
 * 2. Initialize or resume knowledge via `initializeBKTKnowledge` (reusing its ID, date,
 *    mismatch, attempt-count, and BKT parameter validations).
 * 3. Apply each observation strictly in order via `updateStudentKnowledge`.
 * 4. Predict expected correctness on the *final* knowledge snapshot via `predictStudentPerformance`.
 *
 * When `answers` is empty, no mastery update or learning transition is applied; the
 * prediction reflects the initialized or resumed knowledge state as-is.
 *
 * @param input Student/concept identifiers, ordered boolean answers, and optional prior/config state.
 * @returns Final knowledge state, next-question correctness prediction, and processed answer count.
 * @throws {TypeError} If `answers` is not an array of strictly boolean values.
 * @throws {Error} If identifiers, dates, or `previousKnowledge` ownership fail downstream validation.
 * @throws {RangeError} If BKT parameters, bounds, attempt counts, or intermediate math fail validation.
 */
export const runBKT = (input: RunBKTInput): RunBKTOutput => {
    const {
        studentId,
        conceptId,
        answers,
        previousKnowledge,
        initialParams,
        now,
    } = input;

    assertValidAnswerSequence(answers);

    let currentKnowledge = initializeBKTKnowledge({
        studentId,
        conceptId,
        previousKnowledge,
        initialParams,
        now,
    });

    for (const isCorrect of answers) {
        currentKnowledge = updateStudentKnowledge(currentKnowledge, isCorrect, now);
    }

    const predictedCorrectProbability = predictStudentPerformance(currentKnowledge);

    return {
        knowledge: currentKnowledge,
        predictedCorrectProbability,
        processedAnswerCount: answers.length,
    };
};
