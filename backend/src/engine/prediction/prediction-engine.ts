/**
 * Performance Prediction Orchestrator Module.
 *
 * Selects the appropriate prediction model using configured sample thresholds:
 * - Primary model: Weighted Historical Performance (`WEIGHTED_AVERAGE`).
 * - Optional model: OLS Linear Regression (`LINEAR_REGRESSION`) when explicitly
 *   requested AND enough historical observations exist.
 * - Insufficient data: returns `predictedScore: null`, `confidence: null`,
 *   `method: "NONE"`, `isDataSufficient: false`, `isReliable: false`.
 *
 * Supports an optional `asOf` cutoff Date to exclude future observations and
 * prevent data leakage during evaluation or replay.
 *
 * Pure TypeScript — no database, Express, Prisma, or external ML dependencies.
 */

import { PREDICTION_PARAMS } from "../config/algorithm-params";
import type { PerformancePrediction } from "../types/engine.types";
import { predictLinearRegression } from "./linear-regression";
import {
    assertValidPredictionParams,
    predictWeightedPerformance,
    validateAndSortObservations,
    type PerformanceObservation,
} from "./weighted-performance";

/**
 * Input contract for predicting a student's next normalized score [0, 1].
 */
export interface PredictPerformanceInput {
    studentId: string;
    observations: readonly PerformanceObservation[];
    /**
     * Optional model preference. Defaults to `"WEIGHTED_AVERAGE"` (primary baseline).
     * When `"LINEAR_REGRESSION"` is requested with fewer than
     * `minSampleSizeRegression` samples, falls back safely to `"WEIGHTED_AVERAGE"`
     * (if enough samples exist) or `"NONE"`.
     */
    preferredMethod?: "WEIGHTED_AVERAGE" | "LINEAR_REGRESSION" | undefined;
    /** Optional cutoff Date; observations after `asOf` are ignored to prevent leakage. */
    asOf?: Date | undefined;
}

const assertValidStudentId = (studentId: unknown): void => {
    if (typeof studentId !== "string") {
        throw new TypeError(
            `Invalid studentId: expected a non-empty string, received ${typeof studentId}`,
        );
    }

    if (studentId.trim().length === 0) {
        throw new RangeError("Invalid studentId: must be a non-empty string");
    }
};

/**
 * Predicts a student's next normalized score in [0, 1] with explicit
 * sample-size, confidence, and reliability metadata.
 *
 * Never fabricates a score when data is insufficient and never claims a
 * guaranteed academic outcome.
 */
export const predictPerformance = (
    input: PredictPerformanceInput,
): PerformancePrediction => {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new TypeError("Invalid input: expected a non-null object");
    }

    assertValidStudentId(input.studentId);
    assertValidPredictionParams();

    const preferredMethod = input.preferredMethod ?? "WEIGHTED_AVERAGE";
    if (
        preferredMethod !== "WEIGHTED_AVERAGE" &&
        preferredMethod !== "LINEAR_REGRESSION"
    ) {
        throw new RangeError(
            `Invalid preferredMethod: expected "WEIGHTED_AVERAGE" or "LINEAR_REGRESSION", received "${String(preferredMethod)}"`,
        );
    }

    const validObservations = validateAndSortObservations(
        input.observations,
        input.asOf,
    );
    const n = validObservations.length;

    // Case 1: Insufficient data for any prediction method.
    if (n < PREDICTION_PARAMS.minSampleSizeWeighted) {
        return {
            studentId: input.studentId,
            predictedScore: null,
            confidence: null,
            confidenceBasis: `Insufficient historical data (${n}/${PREDICTION_PARAMS.minSampleSizeWeighted} required); no prediction computed.`,
            method: "NONE",
            sampleSize: n,
            isDataSufficient: false,
            isReliable: false,
            reliabilityReason: `Insufficient historical data: ${n} valid observation(s), minimum ${PREDICTION_PARAMS.minSampleSizeWeighted} required for baseline prediction.`,
        };
    }

    // Case 2: Linear regression requested and enough samples exist.
    // Fall back to weighted baseline if regression is unreliable, preserving the rejection reason.
    let regressionRejectionNote = "";
    if (
        preferredMethod === "LINEAR_REGRESSION" &&
        n >= PREDICTION_PARAMS.minSampleSizeRegression
    ) {
        const reg = predictLinearRegression(validObservations, input.asOf);
        if (reg.isReliable) {
            return {
                studentId: input.studentId,
                predictedScore: reg.predictedScore,
                confidence: reg.confidence,
                confidenceBasis: reg.confidenceBasis,
                method: "LINEAR_REGRESSION",
                sampleSize: reg.sampleSize,
                isDataSufficient: reg.isDataSufficient,
                isReliable: reg.isReliable,
                reliabilityReason: reg.reliabilityReason,
            };
        }
        regressionRejectionNote = ` Fell back from LINEAR_REGRESSION because it was unreliable: ${reg.reliabilityReason}`;
    }

    // Case 3: Weighted historical performance baseline (primary or safe fallback).
    const weighted = predictWeightedPerformance(validObservations, input.asOf);
    const fallbackNote =
        regressionRejectionNote.length > 0
            ? regressionRejectionNote
            : preferredMethod === "LINEAR_REGRESSION"
              ? ` Fell back from LINEAR_REGRESSION because ${n} < ${PREDICTION_PARAMS.minSampleSizeRegression} required samples.`
              : "";

    return {
        studentId: input.studentId,
        predictedScore: weighted.predictedScore,
        confidence: weighted.confidence,
        confidenceBasis: weighted.confidenceBasis,
        method: "WEIGHTED_AVERAGE",
        sampleSize: weighted.sampleSize,
        isDataSufficient: weighted.isDataSufficient,
        isReliable: weighted.isReliable,
        reliabilityReason: `${weighted.reliabilityReason}${fallbackNote}`,
    };
};
