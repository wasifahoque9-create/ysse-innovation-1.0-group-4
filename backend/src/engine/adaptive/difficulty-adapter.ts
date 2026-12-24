/**
 * Adaptive Difficulty Adapter Module.
 *
 * Adjusts assessment difficulty by at most one level per decision along
 * `DIFFICULTY_ORDER` (`EASY <-> MEDIUM <-> HARD`).
 *
 * Signal hierarchy:
 * - Primary signal: BKT mastery probability (`masteryProbability`).
 * - Supporting signal: recent accuracy (`recentAccuracy`), used conservatively
 *   to avoid jumping difficulty when recent observations strongly contradict BKT.
 *
 * Honest scope:
 * - Rule-based CAT-inspired heuristic using configurable thresholds from
 *   `ADAPTIVE_PARAMS`. This is NOT a calibrated IRT/CAT implementation.
 * - Pure TypeScript — no database, Express, Prisma, or question-selection logic.
 */

import { ADAPTIVE_PARAMS, DIFFICULTY_ORDER } from "../config/algorithm-params";
import type { AdaptiveMode, DifficultyLevel } from "../types/engine.types";

/**
 * Input contract for computing the next difficulty level.
 */
export interface AdaptDifficultyInput {
    /** Current difficulty, or `null` when starting a cold-start session. */
    currentDifficulty: DifficultyLevel | null;
    /** Current BKT mastery probability in [0, 1], or `null` when unavailable. */
    masteryProbability: number | null;
    /** Number of recent attempts available as evidence for adaptation. */
    recentAttempts: number;
    /**
     * Optional supporting accuracy ratio in [0, 1].
     * Must be computed from exactly the same recent-attempt window represented by `recentAttempts`.
     */
    recentAccuracy?: number | null | undefined;
    /** Optional explicit flag indicating cold-start diagnostic mode. */
    isColdStart?: boolean | undefined;
}

/**
 * Direction of the difficulty transition relative to `currentDifficulty`.
 */
export type DifficultyStepDirection = "INITIAL" | "UP" | "DOWN" | "STAY";

/**
 * Deterministic difficulty adaptation decision with human-readable rationale.
 */
export interface DifficultyAdaptationResult {
    mode: AdaptiveMode;
    currentDifficulty: DifficultyLevel | null;
    nextDifficulty: DifficultyLevel;
    changed: boolean;
    stepDirection: DifficultyStepDirection;
    reason: string;
}

const VALID_DIFFICULTIES: ReadonlySet<DifficultyLevel> = new Set(DIFFICULTY_ORDER);

const assertValidAdaptiveParams = (): void => {
    const {
        defaultColdStartDifficulty,
        stepUpMasteryThreshold,
        stepDownMasteryThreshold,
        minAttemptsBeforeAdapt,
    } = ADAPTIVE_PARAMS;

    if (!VALID_DIFFICULTIES.has(defaultColdStartDifficulty)) {
        throw new RangeError(
            `Invalid ADAPTIVE_PARAMS.defaultColdStartDifficulty: "${String(defaultColdStartDifficulty)}"`,
        );
    }

    if (
        !Number.isFinite(stepDownMasteryThreshold) ||
        stepDownMasteryThreshold < 0 ||
        stepDownMasteryThreshold > 1
    ) {
        throw new RangeError(
            `Invalid ADAPTIVE_PARAMS.stepDownMasteryThreshold: expected finite number in [0, 1], received ${stepDownMasteryThreshold}`,
        );
    }

    if (
        !Number.isFinite(stepUpMasteryThreshold) ||
        stepUpMasteryThreshold < 0 ||
        stepUpMasteryThreshold > 1
    ) {
        throw new RangeError(
            `Invalid ADAPTIVE_PARAMS.stepUpMasteryThreshold: expected finite number in [0, 1], received ${stepUpMasteryThreshold}`,
        );
    }

    if (stepDownMasteryThreshold >= stepUpMasteryThreshold) {
        throw new RangeError(
            `Invalid ADAPTIVE_PARAMS thresholds: stepDownMasteryThreshold (${stepDownMasteryThreshold}) must be < stepUpMasteryThreshold (${stepUpMasteryThreshold})`,
        );
    }

    if (!Number.isInteger(minAttemptsBeforeAdapt) || minAttemptsBeforeAdapt < 1) {
        throw new RangeError(
            `Invalid ADAPTIVE_PARAMS.minAttemptsBeforeAdapt: expected integer >= 1, received ${minAttemptsBeforeAdapt}`,
        );
    }
};

const assertUnitInterval = (label: string, value: unknown): number => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
        throw new RangeError(
            `Invalid ${label}: expected a finite number in [0, 1], received ${String(value)}`,
        );
    }
    return value;
};

const assertValidInput = (input: AdaptDifficultyInput): void => {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new TypeError("Invalid input: expected a non-null object");
    }

    if (
        input.currentDifficulty !== null &&
        !VALID_DIFFICULTIES.has(input.currentDifficulty)
    ) {
        throw new RangeError(
            `Invalid currentDifficulty: unexpected value "${String(input.currentDifficulty)}"`,
        );
    }

    if (input.masteryProbability !== null) {
        assertUnitInterval("masteryProbability", input.masteryProbability);
    }

    if (
        typeof input.recentAttempts !== "number" ||
        !Number.isInteger(input.recentAttempts) ||
        input.recentAttempts < 0
    ) {
        throw new RangeError(
            `Invalid recentAttempts: expected a non-negative integer, received ${String(input.recentAttempts)}`,
        );
    }

    if (input.recentAccuracy !== undefined && input.recentAccuracy !== null) {
        assertUnitInterval("recentAccuracy", input.recentAccuracy);
        if (input.recentAttempts === 0) {
            throw new RangeError(
                "Invalid recentAccuracy: must be null or undefined when recentAttempts === 0",
            );
        }
    }

    if (input.isColdStart !== undefined && typeof input.isColdStart !== "boolean") {
        throw new TypeError(
            `Invalid isColdStart: expected a boolean, received ${typeof input.isColdStart}`,
        );
    }
};

/**
 * Determines the next difficulty level (`EASY`, `MEDIUM`, or `HARD`) using BKT
 * mastery as the primary signal and recent accuracy as supporting evidence.
 *
 * Guarantees:
 * - Cold-start sessions always select `ADAPTIVE_PARAMS.defaultColdStartDifficulty`.
 * - Never changes difficulty when mastery is `null` or `recentAttempts < minAttemptsBeforeAdapt`.
 * - Never jumps more than one difficulty level per decision.
 * - Deterministic and side-effect free (never mutates input).
 */
export const adaptDifficulty = (
    input: AdaptDifficultyInput,
): DifficultyAdaptationResult => {
    assertValidAdaptiveParams();
    assertValidInput(input);

    const {
        currentDifficulty,
        masteryProbability,
        recentAttempts,
        recentAccuracy,
        isColdStart,
    } = input;

    // 1. Cold-start mode: start safely at configured default difficulty.
    if (isColdStart === true || currentDifficulty === null) {
        const nextDifficulty = ADAPTIVE_PARAMS.defaultColdStartDifficulty;
        return {
            mode: "COLD_START",
            currentDifficulty,
            nextDifficulty,
            changed:
                currentDifficulty !== null && currentDifficulty !== nextDifficulty,
            stepDirection: currentDifficulty === null ? "INITIAL" : "STAY",
            reason: `Cold-start mode active: starting at default diagnostic difficulty ${nextDifficulty}.`,
        };
    }

    // 2. Insufficient evidence: hold current difficulty without guessing.
    if (
        masteryProbability === null ||
        recentAttempts < ADAPTIVE_PARAMS.minAttemptsBeforeAdapt
    ) {
        return {
            mode: "ADAPTIVE",
            currentDifficulty,
            nextDifficulty: currentDifficulty,
            changed: false,
            stepDirection: "STAY",
            reason:
                masteryProbability === null
                    ? `No valid BKT mastery estimate available; holding difficulty at ${currentDifficulty}.`
                    : `Insufficient recent attempts (${recentAttempts}/${ADAPTIVE_PARAMS.minAttemptsBeforeAdapt} required); holding difficulty at ${currentDifficulty}.`,
        };
    }

    const currentIndex = DIFFICULTY_ORDER.indexOf(currentDifficulty);
    if (currentIndex === -1) {
        throw new RangeError(
            `Difficulty "${currentDifficulty}" is not present in DIFFICULTY_ORDER`,
        );
    }

    const hasSupportingAccuracy =
        recentAccuracy !== undefined && recentAccuracy !== null;

    // 3. Step UP (by at most 1 level) when BKT mastery is high and recent accuracy doesn't contradict.
    if (masteryProbability >= ADAPTIVE_PARAMS.stepUpMasteryThreshold) {
        if (
            hasSupportingAccuracy &&
            recentAccuracy < ADAPTIVE_PARAMS.stepDownMasteryThreshold
        ) {
            return {
                mode: "ADAPTIVE",
                currentDifficulty,
                nextDifficulty: currentDifficulty,
                changed: false,
                stepDirection: "STAY",
                reason: `BKT mastery (${masteryProbability.toFixed(2)}) meets step-up threshold (${ADAPTIVE_PARAMS.stepUpMasteryThreshold}), but low recent accuracy (${recentAccuracy.toFixed(2)}) conflicts; holding at ${currentDifficulty}.`,
            };
        }

        const nextIndex = Math.min(DIFFICULTY_ORDER.length - 1, currentIndex + 1);
        const nextDifficulty = DIFFICULTY_ORDER[nextIndex] ?? currentDifficulty;
        const changed = nextDifficulty !== currentDifficulty;

        return {
            mode: "ADAPTIVE",
            currentDifficulty,
            nextDifficulty,
            changed,
            stepDirection: changed ? "UP" : "STAY",
            reason: changed
                ? `BKT mastery (${masteryProbability.toFixed(2)} >= ${ADAPTIVE_PARAMS.stepUpMasteryThreshold}) across ${recentAttempts} recent attempts supports stepping up one level from ${currentDifficulty} to ${nextDifficulty}.`
                : `BKT mastery (${masteryProbability.toFixed(2)}) meets step-up threshold, but ${currentDifficulty} is already the maximum difficulty level.`,
        };
    }

    // 4. Step DOWN (by at most 1 level) when BKT mastery is low and recent accuracy doesn't contradict.
    if (masteryProbability <= ADAPTIVE_PARAMS.stepDownMasteryThreshold) {
        if (
            hasSupportingAccuracy &&
            recentAccuracy >= ADAPTIVE_PARAMS.stepUpMasteryThreshold
        ) {
            return {
                mode: "ADAPTIVE",
                currentDifficulty,
                nextDifficulty: currentDifficulty,
                changed: false,
                stepDirection: "STAY",
                reason: `BKT mastery (${masteryProbability.toFixed(2)}) meets step-down threshold (${ADAPTIVE_PARAMS.stepDownMasteryThreshold}), but high recent accuracy (${recentAccuracy.toFixed(2)}) conflicts; holding at ${currentDifficulty}.`,
            };
        }

        const nextIndex = Math.max(0, currentIndex - 1);
        const nextDifficulty = DIFFICULTY_ORDER[nextIndex] ?? currentDifficulty;
        const changed = nextDifficulty !== currentDifficulty;

        return {
            mode: "ADAPTIVE",
            currentDifficulty,
            nextDifficulty,
            changed,
            stepDirection: changed ? "DOWN" : "STAY",
            reason: changed
                ? `BKT mastery (${masteryProbability.toFixed(2)} <= ${ADAPTIVE_PARAMS.stepDownMasteryThreshold}) across ${recentAttempts} recent attempts supports stepping down one level from ${currentDifficulty} to ${nextDifficulty}.`
                : `BKT mastery (${masteryProbability.toFixed(2)}) meets step-down threshold, but ${currentDifficulty} is already the minimum difficulty level.`,
        };
    }

    // 5. Middle band: hold current difficulty.
    return {
        mode: "ADAPTIVE",
        currentDifficulty,
        nextDifficulty: currentDifficulty,
        changed: false,
        stepDirection: "STAY",
        reason: `BKT mastery (${masteryProbability.toFixed(2)}) is within the target band (${ADAPTIVE_PARAMS.stepDownMasteryThreshold}, ${ADAPTIVE_PARAMS.stepUpMasteryThreshold}); holding at ${currentDifficulty}.`,
    };
};
