import assert from "node:assert/strict";
import { PREDICTION_PARAMS } from "../config/algorithm-params";
import type { DifficultyLevel } from "../types/engine.types";
import { predictLinearRegression } from "./linear-regression";
import { predictPerformance } from "./prediction-engine";
import {
    assertValidPredictionParams,
    predictWeightedPerformance,
    validateAndSortObservations,
    type PerformanceObservation,
} from "./weighted-performance";

let passed = 0;
let failed = 0;

const test = (name: string, fn: () => void): void => {
    try {
        fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        failed += 1;
    }
};

const obs = (
    score: number,
    minuteOffset: number,
    difficulty: DifficultyLevel = "MEDIUM",
): PerformanceObservation => ({
    score,
    difficulty,
    observedAt: new Date(Date.UTC(2026, 11, 24, 12, minuteOffset, 0)),
});

// 1. Empty history -> method NONE, null score/confidence
test("handles empty history with method NONE and null predictions", () => {
    const res = predictPerformance({ studentId: "s-1", observations: [] });
    assert.equal(res.method, "NONE");
    assert.equal(res.predictedScore, null);
    assert.equal(res.confidence, null);
    assert.equal(res.sampleSize, 0);
    assert.equal(res.isDataSufficient, false);
    assert.equal(res.isReliable, false);
});

// 2. No prediction below minimum weighted sample size (< 3)
test("returns NONE when sample size is below weighted minimum", () => {
    const res = predictPerformance({
        studentId: "s-1",
        observations: [obs(0.6, 1), obs(0.8, 2)],
    });
    assert.equal(res.method, "NONE");
    assert.equal(res.predictedScore, null);
    assert.equal(res.sampleSize, 2);
});

// 3. Same-timestamp observations preserve input order (no artificial trend from score sorting)
test("preserves input order for equal timestamps instead of manufacturing a trend", () => {
    const sameTime = new Date(Date.UTC(2026, 11, 24, 12, 0, 0));
    const descending: PerformanceObservation[] = [
        { score: 1.0, difficulty: "HARD", observedAt: new Date(sameTime.getTime()) },
        { score: 0.8, difficulty: "MEDIUM", observedAt: new Date(sameTime.getTime()) },
        { score: 0.6, difficulty: "MEDIUM", observedAt: new Date(sameTime.getTime()) },
        { score: 0.4, difficulty: "EASY", observedAt: new Date(sameTime.getTime()) },
        { score: 0.2, difficulty: "EASY", observedAt: new Date(sameTime.getTime()) },
    ];

    const sorted = validateAndSortObservations(descending);
    assert.deepEqual(
        sorted.map((o) => o.score),
        [1.0, 0.8, 0.6, 0.4, 0.2],
    );

    const reg = predictLinearRegression(descending);
    assert.ok(reg.slope !== null && reg.slope < 0);
});

// 4. Weighted baseline prioritizes recent observations
test("weighted baseline prioritizes recent observations accurately", () => {
    const res = predictWeightedPerformance([
        obs(0.2, 1, "EASY"),
        obs(0.5, 2, "EASY"),
        obs(1.0, 3, "EASY"),
    ]);
    assert.equal(res.isDataSufficient, true);
    assert.ok(res.predictedScore !== null && res.predictedScore > 0.6);
    assert.ok(res.confidence !== null && res.confidence >= 0 && res.confidence <= 1);
});

// 5. Constant-score regression (integer AND repeating decimal like 0.1)
test("constant-score regression detects identical integer and decimal (0.1) scores", () => {
    const sameDecimals = Array.from({ length: 6 }, (_, i) => obs(0.1, i + 1));
    const rDec = predictLinearRegression(sameDecimals);
    assert.equal(rDec.predictedScore, 0.1);
    assert.equal(rDec.slope, 0);
    assert.equal(rDec.rSquared, null);
    assert.equal(rDec.isReliable, false);
    assert.match(rDec.reliabilityReason, /R² is undefined/);

    const sameOnes = Array.from({ length: 8 }, (_, i) => obs(1, i + 1));
    const rOne = predictLinearRegression(sameOnes);
    assert.equal(rOne.predictedScore, 1);
    assert.equal(rOne.slope, 0);
    assert.equal(rOne.rSquared, null);
    assert.equal(rOne.isReliable, false);
});

// 6. Perfect linear trend and clamping beyond [0, 1]
test("fits perfect upward trend and flags clamping above 1.0", () => {
    const upward = [
        obs(0.2, 1),
        obs(0.4, 2),
        obs(0.6, 3),
        obs(0.8, 4),
        obs(1.0, 5),
    ];
    const r = predictLinearRegression(upward);
    assert.ok(r.slope !== null && Math.abs(r.slope - 0.2) < 1e-9);
    assert.ok(r.rSquared !== null && Math.abs(r.rSquared - 1) < 1e-9);
    assert.ok(r.rawPredictedScore !== null && Math.abs(r.rawPredictedScore - 1.2) < 1e-9);
    assert.equal(r.predictedScore, 1);
    assert.equal(r.wasClamped, true);
    assert.equal(r.isReliable, true);
});

// 7. Noisy / poor-fit linear regression (low R²)
test("flags noisy low-R² linear regression as unreliable", () => {
    const noisy = [
        obs(0.1, 1),
        obs(0.9, 2),
        obs(0.2, 3),
        obs(0.8, 4),
        obs(0.1, 5),
    ];
    const r = predictLinearRegression(noisy);
    assert.ok(r.rSquared !== null && r.rSquared < PREDICTION_PARAMS.minRSquaredForRegressionReliability);
    assert.equal(r.isReliable, false);
    assert.match(r.reliabilityReason, /limited variance/i);
});

// 8. In-sample OLS oscillating scores produce valid R² in [0, 1] and orchestrator falls back
test("orchestrator falls back to weighted baseline when regression is unreliable", () => {
    const noisy = [
        obs(0.1, 1),
        obs(0.9, 2),
        obs(0.2, 3),
        obs(0.8, 4),
        obs(0.1, 5),
        obs(0.9, 6),
    ];
    const direct = predictLinearRegression(noisy);
    assert.ok(direct.rSquared !== null && direct.rSquared >= 0 && direct.rSquared <= 1);
    assert.equal(direct.isReliable, false);

    const orchestrated = predictPerformance({
        studentId: "s-1",
        observations: noisy,
        preferredMethod: "LINEAR_REGRESSION",
    });
    assert.equal(orchestrated.method, "WEIGHTED_AVERAGE");
    assert.match(orchestrated.reliabilityReason, /Fell back from LINEAR_REGRESSION because it was unreliable/);
});

// 9. Lower-bound clamping below 0.0
test("flags clamping when downward extrapolation drops below 0.0", () => {
    const downward = [
        obs(0.8, 1),
        obs(0.6, 2),
        obs(0.4, 3),
        obs(0.2, 4),
        obs(0.0, 5),
    ];
    const r = predictLinearRegression(downward);
    assert.ok(r.rawPredictedScore !== null && r.rawPredictedScore < 0);
    assert.equal(r.predictedScore, 0);
    assert.equal(r.wasClamped, true);
});

// 10. Weighted fallback when 3 <= n < 5
test("falls back from LINEAR_REGRESSION to WEIGHTED_AVERAGE when 3 <= n < 5", () => {
    const res = predictPerformance({
        studentId: "s-1",
        observations: [obs(0.5, 1), obs(0.6, 2), obs(0.7, 3), obs(0.8, 4)],
        preferredMethod: "LINEAR_REGRESSION",
    });
    assert.equal(res.method, "WEIGHTED_AVERAGE");
    assert.equal(res.sampleSize, 4);
    assert.match(res.reliabilityReason, /Fell back from LINEAR_REGRESSION/);
});

// 11. Future observation exclusion via asOf cutoff
test("excludes observations after asOf cutoff to prevent future data leakage", () => {
    const cutoff = new Date(Date.UTC(2026, 11, 24, 12, 3, 0));
    const observations = [
        obs(0.2, 1),
        obs(0.2, 2),
        obs(0.2, 3),
        obs(1.0, 10),
        obs(1.0, 20),
    ];
    const res = predictPerformance({
        studentId: "s-1",
        observations,
        asOf: cutoff,
    });
    assert.equal(res.sampleSize, 3);
    assert.ok(res.predictedScore !== null && Math.abs(res.predictedScore - 0.2) < 1e-9);
});

// 12. Invalid configuration values rejected consistently
test("rejects invalid PREDICTION_PARAMS configuration values", () => {
    const mutableParams = PREDICTION_PARAMS as unknown as Record<string, unknown>;
    const originalDecay = mutableParams.recencyDecay;
    const originalWeights = PREDICTION_PARAMS.difficultyWeights;
    const originalHard = originalWeights.HARD;

    try {
        mutableParams.recencyDecay = 0;
        assert.throws(() => assertValidPredictionParams(), RangeError);
        assert.throws(() => predictWeightedPerformance([]), RangeError);
        assert.throws(() => predictLinearRegression([]), RangeError);
        assert.throws(
            () => predictPerformance({ studentId: "s-1", observations: [] }),
            RangeError,
        );

        mutableParams.recencyDecay = originalDecay;
        (originalWeights as unknown as Record<string, number>).HARD = Number.NaN;
        assert.throws(() => assertValidPredictionParams(), RangeError);
    } finally {
        mutableParams.recencyDecay = originalDecay;
        (originalWeights as unknown as Record<string, number>).HARD = originalHard;
    }
});

// 13. Invalid input validation
test("rejects invalid score, invalid Date, empty studentId, and bad method", () => {
    assert.throws(
        () =>
            predictPerformance({
                studentId: "s-1",
                observations: [obs(1.5, 1), obs(0.5, 2), obs(0.5, 3)],
            }),
        RangeError,
    );
    assert.throws(
        () =>
            predictPerformance({
                studentId: "s-1",
                observations: [
                    { score: 0.5, difficulty: "EASY", observedAt: new Date("invalid") },
                ],
            }),
        /observedAt/,
    );
    assert.throws(
        () => predictPerformance({ studentId: "   ", observations: [] }),
        RangeError,
    );
    assert.throws(
        () =>
            predictPerformance({
                studentId: "s-1",
                observations: [],
                preferredMethod: "MAGIC_ML" as unknown as "WEIGHTED_AVERAGE",
            }),
        RangeError,
    );
});

// 14. Input immutability & determinism
test("is deterministic and does not mutate input observations", () => {
    const data = [obs(0.9, 5), obs(0.3, 1), obs(0.7, 3), obs(0.5, 2), obs(0.8, 4)];
    const snapshot = structuredClone(data);
    const r1 = predictPerformance({
        studentId: "s-1",
        observations: data,
        preferredMethod: "LINEAR_REGRESSION",
    });
    const r2 = predictPerformance({
        studentId: "s-1",
        observations: [...data].reverse(),
        preferredMethod: "LINEAR_REGRESSION",
    });
    assert.deepEqual(r1, r2);
    assert.deepEqual(data, snapshot);
});

console.log(`\nPrediction Module Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
