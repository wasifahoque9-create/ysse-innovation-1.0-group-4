/**
 * Learning Behavior Analyzer Module.
 *
 * Converts extracted statistical features from `feature-extractor.ts` into
 * deterministic, evidence-based, non-judgmental insights.
 *
 * Design principles:
 * - Reuses `extractBehaviorFeatures` instead of recalculating raw metrics.
 * - Validates `LearningBehavior` thoroughly before emitting insights so
 *   malformed inputs fail fast instead of producing misleading feedback.
 * - Uses provisional heuristic thresholds from `BEHAVIOR_ANALYSIS_PARAMS`.
 * - Never labels students negatively (no "lazy", "slow", "weak-minded", etc.).
 * - Distinguishes insufficient evidence from poor performance.
 * - Treats response time strictly as a descriptive signal — never as standalone
 *   proof of confusion, rushing, or mastery.
 * - Explicitly labels repeated mistakes as a single-concept heuristic, not a
 *   confirmed conceptual misconception category.
 *
 * Pure TypeScript — no Express, Prisma, database, external ML, or AI API calls.
 */

import {
    BEHAVIOR_ANALYSIS_PARAMS,
    BEHAVIOR_PARAMS,
} from "../config/algorithm-params";
import type {
    DifficultyLevel,
    LearningBehavior,
    PerformanceTrend,
    PriorityLevel,
} from "../types/engine.types";
import {
    extractBehaviorFeatures,
    type ExtractBehaviorFeaturesInput,
} from "./feature-extractor";

/**
 * Category describing which behavioral signal produced an insight.
 */
export type BehaviorInsightCategory =
    | "DATA_SUFFICIENCY"
    | "OVERALL_PERFORMANCE"
    | "DIFFICULTY_PERFORMANCE"
    | "PERFORMANCE_TREND"
    | "REPEATED_MISTAKES"
    | "RESPONSE_TIME";

/**
 * Evidence-based interpretation of a single observed behavioral signal.
 */
export interface BehaviorInsight {
    category: BehaviorInsightCategory;
    priority: PriorityLevel;
    summary: string;
    supportingMetric: string;
    explanation: string;
}

/**
 * Structured output combining extracted features with deterministic insights.
 */
export interface BehaviorAnalysisResult {
    behavior: LearningBehavior;
    insights: readonly BehaviorInsight[];
}

const DIFFICULTY_LEVELS: readonly DifficultyLevel[] = ["EASY", "MEDIUM", "HARD"];
const VALID_TRENDS: ReadonlySet<PerformanceTrend> = new Set([
    "IMPROVING",
    "STABLE",
    "DECLINING",
    "INSUFFICIENT_DATA",
]);
const ACCURACY_TOLERANCE = 1e-9;

const formatPercent = (ratio: number): string =>
    `${(ratio * 100).toFixed(1)}%`;

const assertNonNegativeInteger = (label: string, value: unknown): number => {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new RangeError(
            `Invalid ${label}: expected a non-negative integer, received ${String(value)}`,
        );
    }
    return value;
};

const assertNonNegativeFinite = (label: string, value: unknown): number => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
        throw new RangeError(
            `Invalid ${label}: expected a finite number >= 0, received ${String(value)}`,
        );
    }
    return value;
};

const assertValidAccuracy = (
    label: string,
    accuracy: unknown,
    correct: number,
    attempts: number,
): void => {
    if (attempts === 0) {
        if (accuracy !== null) {
            throw new RangeError(
                `Invalid ${label}: expected null when attempts === 0, received ${String(accuracy)}`,
            );
        }
        return;
    }

    if (
        typeof accuracy !== "number" ||
        !Number.isFinite(accuracy) ||
        accuracy < 0 ||
        accuracy > 1
    ) {
        throw new RangeError(
            `Invalid ${label}: expected a finite number in [0, 1], received ${String(accuracy)}`,
        );
    }

    const expected = correct / attempts;
    if (Math.abs(accuracy - expected) > ACCURACY_TOLERANCE) {
        throw new RangeError(
            `Invalid ${label}: value ${accuracy} does not match ${correct}/${attempts} (${expected})`,
        );
    }
};

const assertValidLearningBehavior = (behavior: LearningBehavior): void => {
    if (typeof behavior !== "object" || behavior === null || Array.isArray(behavior)) {
        throw new TypeError("Invalid behavior: expected a non-null object");
    }

    if (typeof behavior.studentId !== "string") {
        throw new TypeError(
            `Invalid behavior.studentId: expected a non-empty string, received ${typeof behavior.studentId}`,
        );
    }
    if (behavior.studentId.trim().length === 0) {
        throw new RangeError("Invalid behavior.studentId: must be a non-empty string");
    }

    assertNonNegativeFinite(
        "behavior.totalObservedResponseTimeMs",
        behavior.totalObservedResponseTimeMs,
    );

    const totalAttempts = assertNonNegativeInteger(
        "behavior.totalAttempts",
        behavior.totalAttempts,
    );
    const correctAttempts = assertNonNegativeInteger(
        "behavior.correctAttempts",
        behavior.correctAttempts,
    );
    const incorrectAttempts = assertNonNegativeInteger(
        "behavior.incorrectAttempts",
        behavior.incorrectAttempts,
    );
    const repeatedMistakeCount = assertNonNegativeInteger(
        "behavior.repeatedMistakeCount",
        behavior.repeatedMistakeCount,
    );

    if (correctAttempts + incorrectAttempts !== totalAttempts) {
        throw new RangeError(
            `Inconsistent attempt counts: correctAttempts (${correctAttempts}) + incorrectAttempts (${incorrectAttempts}) !== totalAttempts (${totalAttempts})`,
        );
    }

    if (repeatedMistakeCount > incorrectAttempts) {
        throw new RangeError(
            `Invalid behavior.repeatedMistakeCount: ${repeatedMistakeCount} cannot exceed incorrectAttempts (${incorrectAttempts})`,
        );
    }

    if (totalAttempts === 0) {
        if (behavior.averageResponseTimeMs !== null) {
            throw new RangeError(
                `Invalid behavior.averageResponseTimeMs: expected null when totalAttempts === 0, received ${String(behavior.averageResponseTimeMs)}`,
            );
        }
    } else {
        assertNonNegativeFinite(
            "behavior.averageResponseTimeMs",
            behavior.averageResponseTimeMs,
        );
    }

    assertValidAccuracy(
        "behavior.accuracy",
        behavior.accuracy,
        correctAttempts,
        totalAttempts,
    );

    if (typeof behavior.isDataSufficient !== "boolean") {
        throw new TypeError(
            `Invalid behavior.isDataSufficient: expected a boolean, received ${typeof behavior.isDataSufficient}`,
        );
    }

    if (!VALID_TRENDS.has(behavior.performanceTrend)) {
        throw new RangeError(
            `Invalid behavior.performanceTrend: unexpected value "${String(behavior.performanceTrend)}"`,
        );
    }

    const byDifficulty = behavior.performanceByDifficulty;
    if (
        typeof byDifficulty !== "object" ||
        byDifficulty === null ||
        Array.isArray(byDifficulty)
    ) {
        throw new TypeError(
            "Invalid behavior.performanceByDifficulty: expected a non-null object",
        );
    }

    let bucketAttemptsSum = 0;
    let bucketCorrectSum = 0;

    for (const level of DIFFICULTY_LEVELS) {
        const bucket = byDifficulty[level];
        if (typeof bucket !== "object" || bucket === null || Array.isArray(bucket)) {
            throw new TypeError(
                `Invalid behavior.performanceByDifficulty.${level}: expected a non-null object`,
            );
        }

        const attempts = assertNonNegativeInteger(
            `behavior.performanceByDifficulty.${level}.attempts`,
            bucket.attempts,
        );
        const correct = assertNonNegativeInteger(
            `behavior.performanceByDifficulty.${level}.correct`,
            bucket.correct,
        );

        if (correct > attempts) {
            throw new RangeError(
                `Invalid behavior.performanceByDifficulty.${level}: correct (${correct}) cannot exceed attempts (${attempts})`,
            );
        }

        assertValidAccuracy(
            `behavior.performanceByDifficulty.${level}.accuracy`,
            bucket.accuracy,
            correct,
            attempts,
        );

        bucketAttemptsSum += attempts;
        bucketCorrectSum += correct;
    }

    if (bucketAttemptsSum !== totalAttempts) {
        throw new RangeError(
            `Inconsistent difficulty buckets: sum of attempts (${bucketAttemptsSum}) !== totalAttempts (${totalAttempts})`,
        );
    }

    if (bucketCorrectSum !== correctAttempts) {
        throw new RangeError(
            `Inconsistent difficulty buckets: sum of correct (${bucketCorrectSum}) !== correctAttempts (${correctAttempts})`,
        );
    }
};

/**
 * Interprets a validated `LearningBehavior` summary into evidence-based insights.
 * Does not mutate `behavior`.
 *
 * @param behavior Extracted behavioral metrics from `extractBehaviorFeatures`.
 * @returns Analysis result containing the input behavior summary and frozen insights.
 * @throws {TypeError} If `behavior` or nested objects/fields have invalid types.
 * @throws {RangeError} If counts, accuracy, buckets, or trend values are inconsistent or out of range.
 */
export const interpretLearningBehavior = (
    behavior: LearningBehavior,
): BehaviorAnalysisResult => {
    assertValidLearningBehavior(behavior);

    const insights: BehaviorInsight[] = [];

    // Guard: never emit poor-performance conclusions when overall evidence is insufficient.
    if (!behavior.isDataSufficient || behavior.accuracy === null) {
        insights.push({
            category: "DATA_SUFFICIENCY",
            priority: "LOW",
            summary: "Insufficient data for behavioral interpretation.",
            supportingMetric: `totalAttempts=${behavior.totalAttempts} (minimum required=${BEHAVIOR_PARAMS.minAttemptsForAnalysis})`,
            explanation:
                "More completed answers are needed before interpreting overall accuracy, difficulty performance, or trend reliably.",
        });

        return {
            behavior,
            insights: Object.freeze(insights),
        };
    }

    // 1. Overall accuracy interpretation (using provisional heuristic thresholds).
    if (behavior.accuracy < BEHAVIOR_ANALYSIS_PARAMS.lowAccuracyThreshold) {
        insights.push({
            category: "OVERALL_PERFORMANCE",
            priority: "HIGH",
            summary: "Low observed accuracy across recorded attempts.",
            supportingMetric: `accuracy=${formatPercent(behavior.accuracy)} (${behavior.correctAttempts}/${behavior.totalAttempts})`,
            explanation:
                "Current evidence suggests additional practice and review of foundational concepts may help.",
        });
    } else if (behavior.accuracy < BEHAVIOR_ANALYSIS_PARAMS.moderateAccuracyThreshold) {
        insights.push({
            category: "OVERALL_PERFORMANCE",
            priority: "MEDIUM",
            summary: "Moderate observed accuracy across recorded attempts.",
            supportingMetric: `accuracy=${formatPercent(behavior.accuracy)} (${behavior.correctAttempts}/${behavior.totalAttempts})`,
            explanation:
                "Performance is mixed; targeted practice on lower-scoring concepts is recommended.",
        });
    } else {
        insights.push({
            category: "OVERALL_PERFORMANCE",
            priority: "LOW",
            summary: "Strong observed accuracy across recorded attempts.",
            supportingMetric: `accuracy=${formatPercent(behavior.accuracy)} (${behavior.correctAttempts}/${behavior.totalAttempts})`,
            explanation:
                "Current observed accuracy meets the provisional target threshold; continue monitoring on new concepts.",
        });
    }

    // 2. Difficulty-wise weakness (requires minDifficultyAttempts; caps HIGH on small samples).
    for (const level of DIFFICULTY_LEVELS) {
        const bucket = behavior.performanceByDifficulty[level];
        if (
            bucket.attempts < BEHAVIOR_ANALYSIS_PARAMS.minDifficultyAttempts ||
            bucket.accuracy === null
        ) {
            continue;
        }

        const isSmallSample =
            bucket.attempts < BEHAVIOR_ANALYSIS_PARAMS.strongDifficultySampleSize;

        if (bucket.accuracy < BEHAVIOR_ANALYSIS_PARAMS.lowAccuracyThreshold) {
            insights.push({
                category: "DIFFICULTY_PERFORMANCE",
                priority: isSmallSample ? "MEDIUM" : "HIGH",
                summary: `Lower observed accuracy on ${level} questions.`,
                supportingMetric: `${level}: ${formatPercent(bucket.accuracy)} (${bucket.correct}/${bucket.attempts}, n=${bucket.attempts})`,
                explanation: isSmallSample
                    ? `Based on a small sample (n=${bucket.attempts}), observed ${level} accuracy is low. Treat as a provisional signal and gather more ${level} attempts before drawing strong conclusions.`
                    : `Based on n=${bucket.attempts} observed ${level} attempts, accuracy is below the provisional threshold; consider reviewing prerequisites or practicing additional ${level} items.`,
            });
        } else if (bucket.accuracy < BEHAVIOR_ANALYSIS_PARAMS.moderateAccuracyThreshold) {
            insights.push({
                category: "DIFFICULTY_PERFORMANCE",
                priority: "MEDIUM",
                summary: `Moderate observed accuracy on ${level} questions.`,
                supportingMetric: `${level}: ${formatPercent(bucket.accuracy)} (${bucket.correct}/${bucket.attempts}, n=${bucket.attempts})`,
                explanation: `Performance on ${level} items shows room for reinforcement based on n=${bucket.attempts} observed attempts.`,
            });
        }
    }

    // 3. Performance trend (only reported when enough observations exist).
    if (behavior.performanceTrend === "IMPROVING") {
        insights.push({
            category: "PERFORMANCE_TREND",
            priority: "LOW",
            summary: "Recent accuracy is higher than earlier accuracy.",
            supportingMetric: `trend=IMPROVING (n=${behavior.totalAttempts})`,
            explanation:
                "Observed accuracy increased across equal-sized earlier and recent windows; this is a descriptive signal, not a guaranteed future outcome.",
        });
    } else if (behavior.performanceTrend === "DECLINING") {
        insights.push({
            category: "PERFORMANCE_TREND",
            priority: "HIGH",
            summary: "Recent accuracy is lower than earlier accuracy.",
            supportingMetric: `trend=DECLINING (n=${behavior.totalAttempts})`,
            explanation:
                "Observed accuracy decreased across equal-sized earlier and recent windows; reviewing recent topics may help before advancing difficulty.",
        });
    } else if (behavior.performanceTrend === "STABLE") {
        insights.push({
            category: "PERFORMANCE_TREND",
            priority: "LOW",
            summary: "Observed accuracy is stable over recent attempts.",
            supportingMetric: `trend=STABLE (n=${behavior.totalAttempts})`,
            explanation:
                "Earlier and recent equal-sized windows stayed within the configured trend threshold.",
        });
    } else {
        insights.push({
            category: "DATA_SUFFICIENCY",
            priority: "LOW",
            summary: "Insufficient data to evaluate performance trend.",
            supportingMetric: `totalAttempts=${behavior.totalAttempts} (minimum for trend=${BEHAVIOR_PARAMS.minAttemptsForTrend})`,
            explanation:
                "Additional attempts are required before comparing earlier and recent performance windows.",
        });
    }

    // 4. Repeated mistakes heuristic (explicitly framed as a heuristic).
    if (behavior.repeatedMistakeCount > 0) {
        insights.push({
            category: "REPEATED_MISTAKES",
            priority:
                behavior.repeatedMistakeCount >=
                BEHAVIOR_ANALYSIS_PARAMS.highRepeatedMistakeThreshold
                    ? "HIGH"
                    : "MEDIUM",
            summary:
                "Repeated incorrect attempts observed on single-concept questions.",
            supportingMetric: `repeatedMistakeCount=${behavior.repeatedMistakeCount}`,
            explanation:
                "This heuristic counts extra wrong answers beyond the first mistake on the same single-concept skill. It is not a confirmed error category or misconception diagnosis.",
        });
    }

    // 5. Descriptive response time (never treated as proof of confusion or mastery).
    if (behavior.averageResponseTimeMs !== null) {
        insights.push({
            category: "RESPONSE_TIME",
            priority: "LOW",
            summary: "Observed average question response time recorded.",
            supportingMetric: `averageResponseTimeMs=${Math.round(behavior.averageResponseTimeMs)}ms`,
            explanation:
                "Response time reflects per-question answering duration only and does not by itself indicate confusion, rushing, or mastery.",
        });
    }

    return {
        behavior,
        insights: Object.freeze(insights),
    };
};

/**
 * Extracts behavioral features via `extractBehaviorFeatures` and produces
 * deterministic, evidence-based behavioral insights.
 *
 * @param input Student ID, answers, and question/concept mapping context.
 * @returns Combined `LearningBehavior` metrics and evidence-based `BehaviorInsight[]`.
 * @throws Re-throws any validation errors from `extractBehaviorFeatures` or `interpretLearningBehavior`.
 */
export const analyzeBehavior = (
    input: ExtractBehaviorFeaturesInput,
): BehaviorAnalysisResult => {
    const behavior = extractBehaviorFeatures(input);
    return interpretLearningBehavior(behavior);
};
