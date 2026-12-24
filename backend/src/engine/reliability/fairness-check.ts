/**
 * Group-Wise Fairness Check Module (Problem 08).
 *
 * Compares prediction MAE across explicitly supplied, **non-sensitive**
 * evaluation groups (e.g., cohort labels, curriculum tracks, or practice modes).
 *
 * Ethical & methodological safeguards:
 * - Never infers or collects sensitive/demographic attributes.
 * - Groups below `RELIABILITY_PARAMS.minGroupSizeForFairness` are explicitly
 *   marked `isSufficientSize: false` and excluded from gap flagging.
 * - Small observed error gaps do NOT prove fairness mathematically, legally,
 *   or scientifically — this module is a basic monitoring heuristic only.
 *
 * Pure TypeScript — no database, Prisma, Express, or external ML dependencies.
 */

import { RELIABILITY_PARAMS } from "../config/algorithm-params";

export interface GroupPredictionRecord {
    /** Caller-supplied non-sensitive evaluation group label. */
    groupId: string;
    /** Normalized predicted score in [0, 1]. */
    predictedScore: number;
    /** Normalized actual score in [0, 1]. */
    actualScore: number;
}

export interface GroupErrorSummary {
    groupId: string;
    sampleCount: number;
    isSufficientSize: boolean;
    mae: number | null;
}

export interface FairnessCheckResult {
    isEvaluable: boolean;
    groups: readonly GroupErrorSummary[];
    maxObservedMaeGap: number | null;
    exceedsThreshold: boolean | null;
    thresholdUsed: number;
    summary: string;
}

export interface EvaluateFairnessInput {
    records: readonly GroupPredictionRecord[];
    minGroupSize?: number | undefined;
    maxAcceptableGap?: number | undefined;
}

const compareIds = (a: string, b: string): number =>
    a < b ? -1 : a > b ? 1 : 0;

/**
 * Compares MAE across non-sensitive caller-supplied evaluation groups using
 * `RELIABILITY_PARAMS` thresholds.
 */
export const evaluateGroupFairness = (
    input: EvaluateFairnessInput,
): FairnessCheckResult => {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new TypeError("Invalid input: expected a non-null object");
    }
    if (!Array.isArray(input.records)) {
        throw new TypeError("Invalid input.records: expected an array");
    }

    const minGroupSize =
        input.minGroupSize ?? RELIABILITY_PARAMS.minGroupSizeForFairness;
    const maxAcceptableGap =
        input.maxAcceptableGap ?? RELIABILITY_PARAMS.maxAcceptableGroupGap;

    if (!Number.isInteger(minGroupSize) || minGroupSize < 1) {
        throw new RangeError(
            `Invalid minGroupSize: expected integer >= 1, received ${String(minGroupSize)}`,
        );
    }
    if (
        !Number.isFinite(maxAcceptableGap) ||
        maxAcceptableGap < 0 ||
        maxAcceptableGap > 1
    ) {
        throw new RangeError(
            `Invalid maxAcceptableGap: expected finite number in [0, 1], received ${String(maxAcceptableGap)}`,
        );
    }

    const buckets = new Map<string, { count: number; absErrorSum: number }>();

    for (let i = 0; i < input.records.length; i += 1) {
        const rec: GroupPredictionRecord | undefined = input.records[i];
        if (typeof rec !== "object" || rec === null || Array.isArray(rec)) {
            throw new TypeError(`Invalid records[${i}]: expected a non-null object`);
        }
        if (typeof rec.groupId !== "string" || rec.groupId.trim().length === 0) {
            throw new RangeError(
                `Invalid records[${i}].groupId: must be a non-empty string`,
            );
        }
        if (
            typeof rec.predictedScore !== "number" ||
            !Number.isFinite(rec.predictedScore) ||
            rec.predictedScore < 0 ||
            rec.predictedScore > 1
        ) {
            throw new RangeError(
                `Invalid records[${i}].predictedScore: expected finite number in [0, 1]`,
            );
        }
        if (
            typeof rec.actualScore !== "number" ||
            !Number.isFinite(rec.actualScore) ||
            rec.actualScore < 0 ||
            rec.actualScore > 1
        ) {
            throw new RangeError(
                `Invalid records[${i}].actualScore: expected finite number in [0, 1]`,
            );
        }

        const bucket = buckets.get(rec.groupId) ?? { count: 0, absErrorSum: 0 };
        bucket.count += 1;
        bucket.absErrorSum += Math.abs(rec.predictedScore - rec.actualScore);
        buckets.set(rec.groupId, bucket);
    }

    const groupIds = [...buckets.keys()].sort(compareIds);
    const groups: GroupErrorSummary[] = [];
    const sufficientMaes: number[] = [];

    for (const groupId of groupIds) {
        const bucket = buckets.get(groupId)!;
        const isSufficientSize = bucket.count >= minGroupSize;
        const mae = isSufficientSize ? bucket.absErrorSum / bucket.count : null;
        if (mae !== null) {
            sufficientMaes.push(mae);
        }
        groups.push({
            groupId,
            sampleCount: bucket.count,
            isSufficientSize,
            mae,
        });
    }

    if (sufficientMaes.length < 2) {
        return {
            isEvaluable: false,
            groups: Object.freeze(groups),
            maxObservedMaeGap: null,
            exceedsThreshold: null,
            thresholdUsed: maxAcceptableGap,
            summary: `Fairness comparison cannot be performed: at least 2 groups with >= ${minGroupSize} samples each are required (found ${sufficientMaes.length}).`,
        };
    }

    const minMae = Math.min(...sufficientMaes);
    const maxMae = Math.max(...sufficientMaes);
    const maxObservedMaeGap = maxMae - minMae;
    const exceedsThreshold = maxObservedMaeGap > maxAcceptableGap;

    return {
        isEvaluable: true,
        groups: Object.freeze(groups),
        maxObservedMaeGap,
        exceedsThreshold,
        thresholdUsed: maxAcceptableGap,
        summary: exceedsThreshold
            ? `Observed MAE gap (${maxObservedMaeGap.toFixed(4)}) exceeds heuristic threshold (${maxAcceptableGap.toFixed(4)}) across ${sufficientMaes.length} sufficiently sized groups.`
            : `Observed MAE gap (${maxObservedMaeGap.toFixed(4)}) is within heuristic threshold (${maxAcceptableGap.toFixed(4)}) across ${sufficientMaes.length} sufficiently sized groups. This monitoring check does NOT prove fairness.`,
    };
};
