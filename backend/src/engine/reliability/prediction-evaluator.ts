/**
 * Prediction Reliability Evaluator Module (Problem 08).
 *
 * Computes aggregate prediction error metrics (MAE and RMSE) from historical
 * prediction-vs-actual outcome pairs.
 *
 * Data-leakage safety:
 * - Each record's `predictedAt` timestamp MUST be strictly earlier than its
 *   `outcomeObservedAt` timestamp (never evaluate a prediction against an
 *   observation that already existed when the prediction was produced).
 *
 * Honest scope:
 * - Aggregate reports contain NO individual student IDs.
 * - Results from synthetic simulations must never be presented as real-world
 *   predictive accuracy.
 *
 * Pure TypeScript — no database, Prisma, Express, or external ML dependencies.
 */

export interface PredictionOutcomeRecord {
    /** Normalized predicted score in [0, 1]. */
    predictedScore: number;
    /** Normalized actual observed outcome in [0, 1]. */
    actualScore: number;
    /** Timestamp when the prediction was generated. */
    predictedAt: Date;
    /** Timestamp when the actual outcome occurred (must be > predictedAt). */
    outcomeObservedAt: Date;
}

export interface PredictionEvaluationResult {
    sampleCount: number;
    isDataSufficient: boolean;
    mae: number | null;
    rmse: number | null;
    /** Always explicitly flags whether results were produced on synthetic data. */
    dataSource: "REAL" | "SYNTHETIC";
    summary: string;
}

export interface EvaluatePredictionsInput {
    records: readonly PredictionOutcomeRecord[];
    /** Minimum valid pairs required before returning error metrics (default: 3). */
    minSampleCount?: number | undefined;
    /** Explicitly declare whether records are real or synthetic. */
    dataSource?: "REAL" | "SYNTHETIC" | undefined;
}

const assertUnitInterval = (label: string, value: unknown): number => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
        throw new RangeError(
            `Invalid ${label}: expected a finite number in [0, 1], received ${String(value)}`,
        );
    }
    return value;
};

const assertValidDate = (label: string, value: unknown): Date => {
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
        throw new Error(
            `Invalid ${label}: expected a valid Date instance with a finite timestamp`,
        );
    }
    return value;
};

/**
 * Evaluates aggregate MAE and RMSE for historical `(predictedScore, actualScore)` pairs.
 * Rejects future-leaking records where `outcomeObservedAt <= predictedAt`.
 */
export const evaluatePredictions = (
    input: EvaluatePredictionsInput,
): PredictionEvaluationResult => {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new TypeError("Invalid input: expected a non-null object");
    }
    if (!Array.isArray(input.records)) {
        throw new TypeError("Invalid input.records: expected an array");
    }

    const minSampleCount = input.minSampleCount ?? 3;
    if (!Number.isInteger(minSampleCount) || minSampleCount < 1) {
        throw new RangeError(
            `Invalid minSampleCount: expected integer >= 1, received ${String(minSampleCount)}`,
        );
    }

    const dataSource = input.dataSource ?? "REAL";
    if (dataSource !== "REAL" && dataSource !== "SYNTHETIC") {
        throw new RangeError(
            `Invalid dataSource: expected "REAL" or "SYNTHETIC", received "${String(dataSource)}"`,
        );
    }

    let absErrorSum = 0;
    let sqErrorSum = 0;

    for (let i = 0; i < input.records.length; i += 1) {
        const rec: PredictionOutcomeRecord | undefined = input.records[i];
        if (typeof rec !== "object" || rec === null || Array.isArray(rec)) {
            throw new TypeError(`Invalid records[${i}]: expected a non-null object`);
        }

        const pred = assertUnitInterval(`records[${i}].predictedScore`, rec.predictedScore);
        const actual = assertUnitInterval(`records[${i}].actualScore`, rec.actualScore);
        const predictedAt = assertValidDate(`records[${i}].predictedAt`, rec.predictedAt);
        const outcomeAt = assertValidDate(
            `records[${i}].outcomeObservedAt`,
            rec.outcomeObservedAt,
        );

        if (outcomeAt.getTime() <= predictedAt.getTime()) {
            throw new Error(
                `Potential data leakage in records[${i}]: outcomeObservedAt (${outcomeAt.toISOString()}) must be strictly after predictedAt (${predictedAt.toISOString()})`,
            );
        }

        const error = pred - actual;
        absErrorSum += Math.abs(error);
        sqErrorSum += error * error;
    }

    const sampleCount = input.records.length;
    if (sampleCount < minSampleCount) {
        return {
            sampleCount,
            isDataSufficient: false,
            mae: null,
            rmse: null,
            dataSource,
            summary: `Insufficient evaluation records (${sampleCount}/${minSampleCount} required); MAE and RMSE cannot be meaningfully reported.`,
        };
    }

    const mae = absErrorSum / sampleCount;
    const rmse = Math.sqrt(sqErrorSum / sampleCount);

    const sourceNote =
        dataSource === "SYNTHETIC"
            ? " Metrics are from SYNTHETIC simulation data and do NOT represent real-world accuracy."
            : " Observed on supplied historical records only.";

    return {
        sampleCount,
        isDataSufficient: true,
        mae,
        rmse,
        dataSource,
        summary: `Evaluated ${sampleCount} prediction-outcome pairs: MAE=${mae.toFixed(4)}, RMSE=${rmse.toFixed(4)}.${sourceNote}`,
    };
};
