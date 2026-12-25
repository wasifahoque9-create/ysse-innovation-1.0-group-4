/**
 * Optional Ordinary Least Squares (OLS) Linear Regression Module.
 *
 * Fits a simple line over chronologically ordered observation indices
 * `x_i = 0, 1, ..., n - 1` and forecasts the next observation at `x = n`.
 *
 * Using sequential indices instead of raw Unix timestamps avoids floating-point
 * precision loss from huge millisecond offsets.
 *
 * Honest limitations:
 * - Assumes a linear trend across consecutive attempts, which rarely holds over
 *   short or noisy student histories.
 * - `rSquared` is `null` (NOT fabricated as 1.0) when all scores are identical
 *   (`S_yy === 0`), because there is zero score variance to explain.
 * - Extrapolated predictions outside [0, 1] are clamped to [0, 1] and explicitly
 *   flagged via `wasClamped`.
 * - Heuristic `confidence` in [0, 1] is NOT a statistical confidence interval.
 *
 * Pure TypeScript — no database, Express, Prisma, or external ML dependencies.
 */

import { PREDICTION_PARAMS } from "../config/algorithm-params";
import {
    assertValidPredictionParams,
    validateAndSortObservations,
    type PerformanceObservation,
} from "./weighted-performance";

/**
 * Output of the optional OLS linear regression performance model.
 */
export interface LinearRegressionResult {
    predictedScore: number | null;
    rawPredictedScore: number | null;
    wasClamped: boolean;
    slope: number | null;
    intercept: number | null;
    rSquared: number | null;
    confidence: number | null;
    confidenceBasis: string;
    sampleSize: number;
    isDataSufficient: boolean;
    isReliable: boolean;
    reliabilityReason: string;
}

/**
 * Fits OLS linear regression over chronologically ordered observations and
 * predicts the score at the next step `x = n`.
 *
 * Returns `predictedScore: null` when fewer than
 * `PREDICTION_PARAMS.minSampleSizeRegression` valid observations are available.
 *
 * @param observations Historical observations normalized in [0, 1].
 * @param asOf Optional cutoff Date; observations after `asOf` are excluded to prevent leakage.
 * @returns Regression estimate, fit diagnostics, and reliability metadata.
 */
export const predictLinearRegression = (
    observations: readonly PerformanceObservation[],
    asOf?: Date,
): LinearRegressionResult => {
    const {
        minSampleSizeRegression,
        minConfidenceForReliability,
        minRSquaredForRegressionReliability,
    } = PREDICTION_PARAMS;

    assertValidPredictionParams();

    const sorted = validateAndSortObservations(observations, asOf);
    const n = sorted.length;

    if (n < minSampleSizeRegression) {
        return {
            predictedScore: null,
            rawPredictedScore: null,
            wasClamped: false,
            slope: null,
            intercept: null,
            rSquared: null,
            confidence: null,
            confidenceBasis: `Insufficient samples (${n}/${minSampleSizeRegression} required) to fit linear regression.`,
            sampleSize: n,
            isDataSufficient: false,
            isReliable: false,
            reliabilityReason: `Insufficient historical data for linear regression: ${n} valid observation(s), minimum ${minSampleSizeRegression} required.`,
        };
    }

    const sampleFactor = Math.min(1, n / (minSampleSizeRegression * 2));

    // Direct constant-score check (avoids floating-point drift on e.g. 6 * 0.1 where sYY > 0).
    // Do NOT mark this as a reliable linear regression merely because sample support is sufficient.
    const firstScore = sorted[0]?.score;
    const allScoresIdentical =
        firstScore !== undefined && sorted.every((obs) => obs.score === firstScore);

    if (allScoresIdentical) {
        const confidence = Math.min(1, Math.max(0, sampleFactor));

        return {
            predictedScore: firstScore,
            rawPredictedScore: firstScore,
            wasClamped: false,
            slope: 0,
            intercept: firstScore,
            rSquared: null,
            confidence,
            confidenceBasis: `All ${n} observations are identical (score=${firstScore}, variance=0); R² is undefined (null). Heuristic confidence reflects sample support (${sampleFactor.toFixed(2)}) only.`,
            sampleSize: n,
            isDataSufficient: true,
            isReliable: false,
            reliabilityReason: `Constant historical baseline (n=${n}, score variance=0): R² is undefined, so this is not marked as a reliable linear regression. Returned predictedScore equals meanY (${firstScore.toFixed(3)}).`,
        };
    }

    // x_i = 0, 1, ..., n - 1
    const meanX = (n - 1) / 2;
    let sumY = 0;
    for (const obs of sorted) {
        sumY += obs.score;
    }
    const meanY = sumY / n;

    let sXX = 0;
    let sXY = 0;
    let sYY = 0;

    for (let i = 0; i < n; i += 1) {
        const obs = sorted[i];
        if (obs === undefined) {
            continue;
        }
        const dx = i - meanX;
        const dy = obs.score - meanY;
        sXX += dx * dx;
        sXY += dx * dy;
        sYY += dy * dy;
    }

    if (!Number.isFinite(sXX) || sXX <= 0) {
        throw new RangeError(
            `Cannot fit linear regression: invalid variance in step index (sXX=${sXX})`,
        );
    }

    const slope = sXY / sXX;
    const intercept = meanY - slope * meanX;
    const rawPredictedScore = intercept + slope * n;

    if (!Number.isFinite(slope) || !Number.isFinite(intercept) || !Number.isFinite(rawPredictedScore)) {
        throw new RangeError("Linear regression produced non-finite parameters");
    }

    const predictedScore = Math.min(1, Math.max(0, rawPredictedScore));
    const wasClamped = predictedScore !== rawPredictedScore;

    if (sYY === 0) {
        const confidence = Math.min(1, Math.max(0, sampleFactor));

        return {
            predictedScore: meanY,
            rawPredictedScore: meanY,
            wasClamped: false,
            slope: 0,
            intercept: meanY,
            rSquared: null,
            confidence,
            confidenceBasis: `Effective score variance is zero (n=${n}); R² is undefined (null). Heuristic confidence reflects sample support (${sampleFactor.toFixed(2)}) only.`,
            sampleSize: n,
            isDataSufficient: true,
            isReliable: false,
            reliabilityReason: `Constant historical baseline (n=${n}, sYY=0): R² is undefined, so this is not marked as a reliable linear regression. Returned predictedScore equals meanY (${meanY.toFixed(3)}).`,
        };
    }

    let ssRes = 0;
    for (let i = 0; i < n; i += 1) {
        const obs = sorted[i];
        if (obs === undefined) {
            continue;
        }
        const residual = obs.score - (intercept + slope * i);
        ssRes += residual * residual;
    }

    // For in-sample OLS with an intercept, R² lies in [0, 1] mathematically;
    // clamp tiny floating-point rounding drift around 0 or 1.
    const rawRSquared = 1 - ssRes / sYY;
    const rSquared =
        rawRSquared < 0 && rawRSquared > -1e-12
            ? 0
            : rawRSquared > 1 && rawRSquared < 1 + 1e-12
              ? 1
              : rawRSquared;
    const fitFactor = Math.min(1, Math.max(0, rSquared));
    const confidence = Math.min(1, Math.max(0, sampleFactor * fitFactor));

    const meetsFit = rSquared >= minRSquaredForRegressionReliability;
    const meetsConfidence = confidence >= minConfidenceForReliability;
    const isReliable = meetsFit && meetsConfidence;

    let reliabilityReason: string;
    if (isReliable) {
        reliabilityReason = `Linear regression meets R² (${rSquared.toFixed(2)} >= ${minRSquaredForRegressionReliability}) and heuristic confidence (${confidence.toFixed(2)} >= ${minConfidenceForReliability}) thresholds. Estimate is provisional, not a guaranteed outcome.`;
    } else if (!meetsFit) {
        reliabilityReason = `Linear trend explains limited variance (R²=${rSquared.toFixed(2)} < ${minRSquaredForRegressionReliability}). Consider weighted baseline instead.`;
    } else {
        reliabilityReason = `Heuristic confidence (${confidence.toFixed(2)}) is below reliability threshold (${minConfidenceForReliability}).`;
    }

    if (wasClamped) {
        reliabilityReason += ` Raw extrapolation (${rawPredictedScore.toFixed(3)}) was clamped to [0, 1].`;
    }

    return {
        predictedScore,
        rawPredictedScore,
        wasClamped,
        slope,
        intercept,
        rSquared,
        confidence,
        confidenceBasis: `Heuristic combining sample support (${sampleFactor.toFixed(2)}, n=${n}) and clamped R² fit (${fitFactor.toFixed(2)}, raw R²=${rSquared.toFixed(3)}). Not a statistical confidence interval.`,
        sampleSize: n,
        isDataSufficient: true,
        isReliable,
        reliabilityReason,
    };
};
