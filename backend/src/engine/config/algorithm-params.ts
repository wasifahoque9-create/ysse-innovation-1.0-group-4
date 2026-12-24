/**
 * Configurable MVP heuristic defaults for the LearnX Intelligence Engine.
 * All manually selected thresholds, weights, and probability defaults in this file
 * are starting heuristics — not empirically calibrated or research-validated optimal values.
 */

import type { BKTModel, DifficultyLevel } from "../types/engine.types";

/* =========================================
   1. BKT DEFAULTS
   (Standard heuristic priors — NOT fitted to a real dataset)
   Constraint check:
   - All probabilities in [0, 1]
   - probSlip + probGuess < 1 (0.10 + 0.20 = 0.30 < 1)
========================================= */

export const DEFAULT_BKT_PARAMS: Readonly<BKTModel> = {
    probMastery: 0.2,
    probSlip: 0.1,
    probGuess: 0.2,
    probTransit: 0.15,
};

// Optional numeric bounds used to guard extreme posterior values if needed
export const BKT_BOUNDS = {
    minProb: 0.001,
    maxProb: 0.999,
} as const;


/* =========================================
   2. KNOWLEDGE GAP DETECTION
========================================= */

export const GAP_DETECTION_PARAMS = {
    // Minimum valid attempts on a concept before classifying gap severity
    minEvidencePerConcept: 2,

    // Mastery probability thresholds (only evaluated when evidence >= minEvidencePerConcept)
    highGapThreshold: 0.4,   // mastery < 0.40 => HIGH gap
    mediumGapThreshold: 0.7, // 0.40 <= mastery < 0.70 => MEDIUM gap; >= 0.70 => LOW gap
} as const;


/* =========================================
   3. LEARNING BEHAVIOR ANALYSIS
========================================= */

export const BEHAVIOR_PARAMS = {
    // Minimum total valid answers before reporting isDataSufficient = true
    minAttemptsForAnalysis: 3,

    // Minimum answers needed to split into earlier vs recent windows for trend
    minAttemptsForTrend: 4,

    // Minimum accuracy delta (recent - earlier) to classify IMPROVING / DECLINING
    trendDeltaThreshold: 0.1,
} as const;

/**
 * Provisional heuristic thresholds for interpreting extracted behavioral metrics.
 * These values are NOT empirically calibrated or research-validated.
 */
export const BEHAVIOR_ANALYSIS_PARAMS = {
    // Overall and difficulty-level accuracy thresholds
    lowAccuracyThreshold: 0.4,       // accuracy < 0.40 => lower observed accuracy
    moderateAccuracyThreshold: 0.7,  // 0.40 <= accuracy < 0.70 => moderate observed accuracy

    // Minimum attempts at a difficulty before emitting a difficulty-specific insight
    minDifficultyAttempts: 2,

    // Sample size below which low difficulty accuracy is capped at MEDIUM priority
    // to avoid overconfident conclusions from very small samples
    strongDifficultySampleSize: 4,

    // Repeated single-concept incorrect attempts threshold for HIGH priority
    highRepeatedMistakeThreshold: 2,
} as const;


/* =========================================
   4. ADAPTIVE DIFFICULTY
========================================= */

export const DIFFICULTY_ORDER: readonly DifficultyLevel[] = [
    "EASY",
    "MEDIUM",
    "HARD",
];

export const ADAPTIVE_PARAMS = {
    // Starting difficulty when entering cold-start diagnostic mode
    defaultColdStartDifficulty: "EASY" as DifficultyLevel,

    // Mastery thresholds for stepping difficulty up / down
    stepUpMasteryThreshold: 0.75,
    stepDownMasteryThreshold: 0.4,

    // Minimum recent attempts on a concept before allowing difficulty jump
    minAttemptsBeforeAdapt: 2,
} as const;


/* =========================================
   5. COLD-START DETERMINATION
========================================= */

export const COLD_START_PARAMS = {
    // Minimum fraction of in-scope concepts that must have at least 1 observation
    minConceptCoverageRatio: 0.5,

    // Minimum fraction of in-scope concepts meeting GAP_DETECTION_PARAMS.minEvidencePerConcept
    minEvidenceSufficientConceptRatio: 0.3,

    // Maximum diagnostic concepts returned in a single cold-start recommendation
    maxDiagnosticConcepts: 3,
} as const;


/* =========================================
   6. PERFORMANCE PREDICTION
========================================= */

export const PREDICTION_PARAMS = {
    // Minimum valid observations required before computing a prediction
    minSampleSizeWeighted: 3,
    minSampleSizeRegression: 5,

    // Exponential recency decay in (0, 1]; newer answers weigh more
    // weight_i = recencyDecay ^ (distanceFromLatest)
    recencyDecay: 0.85,

    // Difficulty weighting when computing weighted historical performance
    difficultyWeights: {
        EASY: 1.0,
        MEDIUM: 1.25,
        HARD: 1.5,
    } satisfies Record<DifficultyLevel, number>,

    // Thresholds for separating isReliable from heuristic confidence
    minConfidenceForReliability: 0.5,
    minRSquaredForRegressionReliability: 0.25,
} as const;


/* =========================================
   7. RELIABILITY / EVALUATION
========================================= */

export const RELIABILITY_PARAMS = {
    // Number of equal-width probability bins for calibration checks (e.g. ECE)
    calibrationBins: 5,

    // Minimum samples per group before fairness comparison is reported as meaningful
    minGroupSizeForFairness: 10,

    // Maximum acceptable group metric gap (heuristic flag, not legal/scientific proof)
    maxAcceptableGroupGap: 0.15,
} as const;
