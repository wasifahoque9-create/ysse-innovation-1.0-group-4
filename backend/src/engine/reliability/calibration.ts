/**
 * Confidence Calibration Evaluator Module (Problem 08).
 *
 * Evaluates whether predicted probability/confidence scores correspond to
 * actual observed binary outcomes (0 or 1) using equal-width reliability bins
 * and Expected Calibration Error (ECE):
 *
 *   ECE = sum_b (n_b / N) * |avgConfidence_b - empiricalRate_b|
 *
 * Honest limitations:
 * - Calibration is DISTINCT from prediction error (MAE/RMSE).
 * - A heuristic confidence score from `prediction-engine.ts` is NOT a
 *   statistically calibrated probability unless empirically validated here.
 * - Small sample counts yield noisy bins; always inspect `bins[i].sampleCount`.
 *
 * Pure TypeScript — no database, Prisma, Express, or external ML dependencies.
 */

import { RELIABILITY_PARAMS } from "../config/algorithm-params";

export interface CalibrationRecord {
    /** Predicted probability or confidence score in [0, 1]. */
    confidence: number;
    /** Actual binary outcome: 0 (incorrect/not achieved) or 1 (correct/achieved). */
    outcome: 0 | 1;
}

export interface CalibrationBin {
    binIndex: number;
    lowerBound: number;
    upperBound: number;
    sampleCount: number;
    meanConfidence: number | null;
    empiricalOutcomeRate: number | null;
    calibrationGap: number | null;
}

export interface CalibrationEvaluationResult {
    sampleCount: number;
    binCount: number;
    isDataSufficient: boolean;
    ece: number | null;
    bins: readonly CalibrationBin[];
    summary: string;
}

export interface EvaluateCalibrationInput {
    records: readonly CalibrationRecord[];
    /** Number of equal-width bins in [0, 1] (defaults to `RELIABILITY_PARAMS.calibrationBins`). */
    binCount?: number | undefined;
    /** Minimum samples required before reporting ECE as meaningful (default: 10). */
    minSampleCount?: number | undefined;
}

/**
 * Computes equal-width reliability bins and Expected Calibration Error (ECE).
 * Empty bins report `null` means/gaps instead of fabricated zeros.
 */
export const evaluateCalibration = (
    input: EvaluateCalibrationInput,
): CalibrationEvaluationResult => {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new TypeError("Invalid input: expected a non-null object");
    }
    if (!Array.isArray(input.records)) {
        throw new TypeError("Invalid input.records: expected an array");
    }

    const binCount = input.binCount ?? RELIABILITY_PARAMS.calibrationBins;
    if (!Number.isInteger(binCount) || binCount < 1) {
        throw new RangeError(
            `Invalid binCount: expected integer >= 1, received ${String(binCount)}`,
        );
    }

    const minSampleCount = input.minSampleCount ?? 10;
    if (!Number.isInteger(minSampleCount) || minSampleCount < 1) {
        throw new RangeError(
            `Invalid minSampleCount: expected integer >= 1, received ${String(minSampleCount)}`,
        );
    }

    const binSums: Array<{ count: number; confSum: number; outcomeSum: number }> =
        Array.from({ length: binCount }, () => ({
            count: 0,
            confSum: 0,
            outcomeSum: 0,
        }));

    for (let i = 0; i < input.records.length; i += 1) {
        const rec: CalibrationRecord | undefined = input.records[i];
        if (typeof rec !== "object" || rec === null || Array.isArray(rec)) {
            throw new TypeError(`Invalid records[${i}]: expected a non-null object`);
        }

        if (
            typeof rec.confidence !== "number" ||
            !Number.isFinite(rec.confidence) ||
            rec.confidence < 0 ||
            rec.confidence > 1
        ) {
            throw new RangeError(
                `Invalid records[${i}].confidence: expected finite number in [0, 1], received ${String(rec.confidence)}`,
            );
        }

        if (rec.outcome !== 0 && rec.outcome !== 1) {
            throw new RangeError(
                `Invalid records[${i}].outcome: expected 0 or 1, received ${String(rec.outcome)}`,
            );
        }

        const rawIdx = Math.floor(rec.confidence * binCount);
        const binIdx = Math.min(binCount - 1, Math.max(0, rawIdx));
        const bucket = binSums[binIdx];
        if (bucket !== undefined) {
            bucket.count += 1;
            bucket.confSum += rec.confidence;
            bucket.outcomeSum += rec.outcome;
        }
    }

    const sampleCount = input.records.length;
    const isDataSufficient = sampleCount >= minSampleCount;
    const width = 1 / binCount;

    const bins: CalibrationBin[] = [];
    let eceAccumulator = 0;

    for (let i = 0; i < binCount; i += 1) {
        const bucket = binSums[i]!;
        const lowerBound = i * width;
        const upperBound = i === binCount - 1 ? 1 : (i + 1) * width;

        if (bucket.count === 0) {
            bins.push({
                binIndex: i,
                lowerBound,
                upperBound,
                sampleCount: 0,
                meanConfidence: null,
                empiricalOutcomeRate: null,
                calibrationGap: null,
            });
            continue;
        }

        const meanConfidence = bucket.confSum / bucket.count;
        const empiricalOutcomeRate = bucket.outcomeSum / bucket.count;
        const calibrationGap = Math.abs(meanConfidence - empiricalOutcomeRate);
        eceAccumulator += (bucket.count / sampleCount) * calibrationGap;

        bins.push({
            binIndex: i,
            lowerBound,
            upperBound,
            sampleCount: bucket.count,
            meanConfidence,
            empiricalOutcomeRate,
            calibrationGap,
        });
    }

    const ece = isDataSufficient ? eceAccumulator : null;

    return {
        sampleCount,
        binCount,
        isDataSufficient,
        ece,
        bins: Object.freeze(bins),
        summary: isDataSufficient
            ? `Computed ${binCount}-bin ECE=${ece!.toFixed(4)} across ${sampleCount} records. Heuristic confidence scores are not proven statistically calibrated from small or synthetic samples alone.`
            : `Insufficient samples (${sampleCount}/${minSampleCount} required) to report ECE reliably. Empty and sparse bins are preserved with null metrics.`,
    };
};
