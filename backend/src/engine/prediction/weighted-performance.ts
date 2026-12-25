/**
 * Weighted Historical Performance Baseline Module.
 *
 * Primary MVP prediction model using exponential recency decay multiplied by
 * difficulty weight:
 *   w_i = recencyDecay^(n - 1 - i) * difficultyWeight(difficulty_i)
 *   y_hat = sum(w_i * score_i) / sum(w_i)
 *
 * Where observations are ordered chronologically (index n - 1 is most recent)
 * and each `score_i` is normalized in [0, 1].
 *
 * Honest limitations:
 * - Heuristic `confidence` in [0, 1] combines sample support and score stability;
 *   it is NOT a calibrated statistical confidence interval or guaranteed outcome.
 * - All thresholds come from `PREDICTION_PARAMS` (configurable MVP heuristics).
 *
 * Pure TypeScript — no database, Express, Prisma, or external ML dependencies.
 */

import { PREDICTION_PARAMS } from "../config/algorithm-params";
import type { DifficultyLevel } from "../types/engine.types";

/**
 * Single historical performance observation normalized to [0, 1].
 */
export interface PerformanceObservation {
    /** Normalized score in [0, 1] (e.g., 0 or 1 for an item, or session score ratio). */
    score: number;
    /** Canonical difficulty level of the question or assessment. */
    difficulty: DifficultyLevel;
    /** Timestamp when the observation occurred. */
    observedAt: Date;
}

/**
 * Output of the weighted historical performance baseline.
 */
export interface WeightedPerformanceResult {
    predictedScore: number | null;
    confidence: number | null;
    confidenceBasis: string;
    sampleSize: number;
    isDataSufficient: boolean;
    isReliable: boolean;
    reliabilityReason: string;
    weightedVariance: number | null;
}

const VALID_DIFFICULTIES: ReadonlySet<DifficultyLevel> = new Set([
    "EASY",
    "MEDIUM",
    "HARD",
]);

/**
 * Validates all prediction configuration parameters consistently across direct
 * model calls and the orchestrator.
 */
export const assertValidPredictionParams = (): void => {
    const {
        minSampleSizeWeighted,
        minSampleSizeRegression,
        recencyDecay,
        difficultyWeights,
        minConfidenceForReliability,
        minRSquaredForRegressionReliability,
    } = PREDICTION_PARAMS;

    if (!Number.isInteger(minSampleSizeWeighted) || minSampleSizeWeighted < 1) {
        throw new RangeError(
            `Invalid PREDICTION_PARAMS.minSampleSizeWeighted: expected integer >= 1, received ${minSampleSizeWeighted}`,
        );
    }

    if (!Number.isInteger(minSampleSizeRegression) || minSampleSizeRegression < 2) {
        throw new RangeError(
            `Invalid PREDICTION_PARAMS.minSampleSizeRegression: expected integer >= 2, received ${minSampleSizeRegression}`,
        );
    }

    if (!Number.isFinite(recencyDecay) || recencyDecay <= 0 || recencyDecay > 1) {
        throw new RangeError(
            `Invalid PREDICTION_PARAMS.recencyDecay: expected finite number in (0, 1], received ${recencyDecay}`,
        );
    }

    for (const level of VALID_DIFFICULTIES) {
        const weight = difficultyWeights[level];
        if (typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0) {
            throw new RangeError(
                `Invalid PREDICTION_PARAMS.difficultyWeights.${level}: expected finite number > 0, received ${String(weight)}`,
            );
        }
    }

    if (
        !Number.isFinite(minConfidenceForReliability) ||
        minConfidenceForReliability < 0 ||
        minConfidenceForReliability > 1
    ) {
        throw new RangeError(
            `Invalid PREDICTION_PARAMS.minConfidenceForReliability: expected finite number in [0, 1], received ${minConfidenceForReliability}`,
        );
    }

    if (
        !Number.isFinite(minRSquaredForRegressionReliability) ||
        minRSquaredForRegressionReliability < 0 ||
        minRSquaredForRegressionReliability > 1
    ) {
        throw new RangeError(
            `Invalid PREDICTION_PARAMS.minRSquaredForRegressionReliability: expected finite number in [0, 1], received ${minRSquaredForRegressionReliability}`,
        );
    }
};

/**
 * Validates and defensively clones historical observations, optionally filtering
 * out observations strictly after `asOf` to prevent future data leakage.
 *
 * Equal-timestamp ordering assumption:
 * When multiple observations share the exact same `observedAt` timestamp, original
 * input order is preserved (never sorted by score or difficulty) so sorting cannot
 * manufacture an artificial trend.
 */
export const validateAndSortObservations = (
    observations: readonly PerformanceObservation[],
    asOf?: Date,
): PerformanceObservation[] => {
    if (!Array.isArray(observations)) {
        throw new TypeError("Invalid observations: expected an array");
    }

    if (asOf !== undefined) {
        if (!(asOf instanceof Date) || !Number.isFinite(asOf.getTime())) {
            throw new Error(
                "Invalid asOf cutoff: expected a valid Date instance with a finite timestamp",
            );
        }
    }

    const cutoffMs = asOf?.getTime();
    const cleaned: Array<{ obs: PerformanceObservation; inputIndex: number }> = [];

    for (let i = 0; i < observations.length; i += 1) {
        const obs: PerformanceObservation | undefined = observations[i];
        if (typeof obs !== "object" || obs === null || Array.isArray(obs)) {
            throw new TypeError(
                `Invalid observations[${i}]: expected a non-null object`,
            );
        }

        if (
            typeof obs.score !== "number" ||
            !Number.isFinite(obs.score) ||
            obs.score < 0 ||
            obs.score > 1
        ) {
            throw new RangeError(
                `Invalid observations[${i}].score: expected a finite number in [0, 1], received ${String(obs.score)}`,
            );
        }

        if (!VALID_DIFFICULTIES.has(obs.difficulty)) {
            throw new RangeError(
                `Invalid observations[${i}].difficulty: unexpected value "${String(obs.difficulty)}"`,
            );
        }

        if (
            !(obs.observedAt instanceof Date) ||
            !Number.isFinite(obs.observedAt.getTime())
        ) {
            throw new Error(
                `Invalid observations[${i}].observedAt: expected a valid Date instance with a finite timestamp`,
            );
        }

        // Anti-leakage guard: exclude observations from the future relative to asOf.
        if (cutoffMs !== undefined && obs.observedAt.getTime() > cutoffMs) {
            continue;
        }

        cleaned.push({
            obs: {
                score: obs.score,
                difficulty: obs.difficulty,
                observedAt: new Date(obs.observedAt.getTime()),
            },
            inputIndex: i,
        });
    }

    cleaned.sort((a, b) => {
        const timeDiff =
            a.obs.observedAt.getTime() - b.obs.observedAt.getTime();
        if (timeDiff !== 0) {
            return timeDiff;
        }
        // Preserve caller input order for equal timestamps (avoid artificial score/difficulty trends).
        return a.inputIndex - b.inputIndex;
    });

    return cleaned.map((entry) => entry.obs);
};

/**
 * Computes a recency- and difficulty-weighted historical performance prediction.
 *
 * Returns `predictedScore: null` and `confidence: null` when fewer than
 * `PREDICTION_PARAMS.minSampleSizeWeighted` valid observations are available.
 *
 * @param observations Historical observations normalized in [0, 1].
 * @param asOf Optional cutoff Date; observations after `asOf` are excluded to prevent leakage.
 * @returns Weighted performance estimate with transparent confidence and reliability metadata.
 */
export const predictWeightedPerformance = (
    observations: readonly PerformanceObservation[],
    asOf?: Date,
): WeightedPerformanceResult => {
    assertValidPredictionParams();
    const sorted = validateAndSortObservations(observations, asOf);
    const n = sorted.length;

    if (n < PREDICTION_PARAMS.minSampleSizeWeighted) {
        return {
            predictedScore: null,
            confidence: null,
            confidenceBasis: `Insufficient samples (${n}/${PREDICTION_PARAMS.minSampleSizeWeighted} required) to compute weighted performance confidence.`,
            sampleSize: n,
            isDataSufficient: false,
            isReliable: false,
            reliabilityReason: `Insufficient historical data: ${n} valid observation(s), minimum ${PREDICTION_PARAMS.minSampleSizeWeighted} required.`,
            weightedVariance: null,
        };
    }

    let weightSum = 0;
    let weightedScoreSum = 0;
    const weights: number[] = [];

    for (let i = 0; i < n; i += 1) {
        const obs = sorted[i];
        if (obs === undefined) {
            continue;
        }
        const distanceFromLatest = n - 1 - i;
        const w =
            Math.pow(PREDICTION_PARAMS.recencyDecay, distanceFromLatest) *
            PREDICTION_PARAMS.difficultyWeights[obs.difficulty];

        weights.push(w);
        weightSum += w;
        weightedScoreSum += w * obs.score;
    }

    if (!Number.isFinite(weightSum) || weightSum <= 0) {
        throw new RangeError(
            `Invalid total prediction weight: expected finite number > 0, received ${weightSum}`,
        );
    }

    const predictedScore = Math.min(1, Math.max(0, weightedScoreSum / weightSum));

    let weightedSquaredDiffSum = 0;
    for (let i = 0; i < n; i += 1) {
        const obs = sorted[i];
        const w = weights[i];
        if (obs === undefined || w === undefined) {
            continue;
        }
        const diff = obs.score - predictedScore;
        weightedSquaredDiffSum += w * diff * diff;
    }

    const weightedVariance = weightedSquaredDiffSum / weightSum;
    const weightedStdDev = Math.sqrt(Math.max(0, weightedVariance));

    // Heuristic confidence in [0, 1] — NOT a calibrated confidence interval.
    const sampleFactor = Math.min(
        1,
        n / (PREDICTION_PARAMS.minSampleSizeWeighted * 2),
    );
    // Max possible std dev for scores in [0, 1] is 0.5.
    const stabilityFactor = Math.max(0, 1 - Math.min(1, weightedStdDev / 0.5));
    const confidence = Math.min(1, Math.max(0, sampleFactor * stabilityFactor));

    const isReliable = confidence >= PREDICTION_PARAMS.minConfidenceForReliability;

    return {
        predictedScore,
        confidence,
        confidenceBasis: `Heuristic combining sample support (${sampleFactor.toFixed(2)}, n=${n}) and score stability (${stabilityFactor.toFixed(2)}, weightedStdDev=${weightedStdDev.toFixed(3)}). Not a statistical confidence interval.`,
        sampleSize: n,
        isDataSufficient: true,
        isReliable,
        reliabilityReason: isReliable
            ? `Weighted baseline meets minimum sample size (${n}) and heuristic confidence threshold (${PREDICTION_PARAMS.minConfidenceForReliability}). Estimate is provisional, not a guaranteed outcome.`
            : `Weighted baseline has high variance or limited sample support (confidence=${confidence.toFixed(2)} < ${PREDICTION_PARAMS.minConfidenceForReliability}).`,
        weightedVariance,
    };
};
