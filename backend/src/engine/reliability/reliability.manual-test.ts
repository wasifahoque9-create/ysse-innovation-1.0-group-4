import assert from "node:assert/strict";
import { evaluateCalibration } from "./calibration";
import { evaluateGroupFairness } from "./fairness-check";
import { evaluatePredictions } from "./prediction-evaluator";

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

const t0 = new Date("2026-12-24T12:00:00.000Z");
const t1 = new Date("2026-12-24T13:00:00.000Z");

// Prediction Evaluator
test("prediction-evaluator: handles empty and insufficient samples safely", () => {
    const empty = evaluatePredictions({ records: [] });
    assert.equal(empty.isDataSufficient, false);
    assert.equal(empty.mae, null);
    assert.equal(empty.rmse, null);
});

test("prediction-evaluator: computes exact MAE and RMSE", () => {
    const res = evaluatePredictions({
        records: [
            { predictedScore: 0.8, actualScore: 1.0, predictedAt: t0, outcomeObservedAt: t1 },
            { predictedScore: 0.6, actualScore: 0.4, predictedAt: t0, outcomeObservedAt: t1 },
            { predictedScore: 0.5, actualScore: 0.5, predictedAt: t0, outcomeObservedAt: t1 },
        ],
        dataSource: "SYNTHETIC",
    });
    assert.equal(res.isDataSufficient, true);
    assert.ok(res.mae !== null && Math.abs(res.mae - 0.4 / 3) < 1e-9);
    assert.ok(res.rmse !== null && Math.abs(res.rmse - Math.sqrt(0.08 / 3)) < 1e-9);
    assert.equal(res.dataSource, "SYNTHETIC");
    assert.match(res.summary, /SYNTHETIC/);
});

test("prediction-evaluator: rejects data leakage (outcome <= predictedAt)", () => {
    assert.throws(
        () =>
            evaluatePredictions({
                records: [
                    { predictedScore: 0.5, actualScore: 0.5, predictedAt: t1, outcomeObservedAt: t0 },
                ],
            }),
        /data leakage/i,
    );
});

test("prediction-evaluator: rejects non-finite or out-of-range scores", () => {
    assert.throws(
        () =>
            evaluatePredictions({
                records: [
                    { predictedScore: 1.5, actualScore: 0.5, predictedAt: t0, outcomeObservedAt: t1 },
                ],
            }),
        RangeError,
    );
});

// Calibration
test("calibration: handles empty bins and insufficient samples safely", () => {
    const res = evaluateCalibration({
        records: [
            { confidence: 0.1, outcome: 0 },
            { confidence: 0.9, outcome: 1 },
        ],
        binCount: 5,
        minSampleCount: 10,
    });
    assert.equal(res.isDataSufficient, false);
    assert.equal(res.ece, null);
    assert.equal(res.bins.length, 5);
    assert.equal(res.bins[2]?.sampleCount, 0);
    assert.equal(res.bins[2]?.meanConfidence, null);
});

test("calibration: computes ECE accurately for sufficient well-calibrated samples", () => {
    const records = [
        ...Array.from({ length: 5 }, () => ({ confidence: 0.2, outcome: 0 as const })),
        { confidence: 0.2, outcome: 1 as const },
        ...Array.from({ length: 5 }, () => ({ confidence: 0.8, outcome: 1 as const })),
        { confidence: 0.8, outcome: 0 as const },
    ];
    const res = evaluateCalibration({ records, binCount: 5, minSampleCount: 10 });
    assert.equal(res.isDataSufficient, true);
    assert.ok(res.ece !== null && res.ece >= 0 && res.ece <= 1);
    assert.match(res.summary, /not proven statistically calibrated/i);
});

test("calibration: rejects invalid confidence or outcome", () => {
    assert.throws(
        () => evaluateCalibration({ records: [{ confidence: -0.1, outcome: 0 }] }),
        RangeError,
    );
    assert.throws(
        () =>
            evaluateCalibration({
                records: [{ confidence: 0.5, outcome: 2 as unknown as 0 }],
            }),
        RangeError,
    );
});

// Fairness Check
test("fairness: marks undersized groups as not evaluable", () => {
    const res = evaluateGroupFairness({
        records: [
            { groupId: "cohort-a", predictedScore: 0.8, actualScore: 0.7 },
            { groupId: "cohort-b", predictedScore: 0.5, actualScore: 0.9 },
        ],
        minGroupSize: 10,
    });
    assert.equal(res.isEvaluable, false);
    assert.equal(res.maxObservedMaeGap, null);
    assert.equal(res.exceedsThreshold, null);
    assert.equal(res.groups[0]?.isSufficientSize, false);
});

test("fairness: flags group MAE gap exceeding threshold and stays honest otherwise", () => {
    const groupA = Array.from({ length: 10 }, () => ({
        groupId: "track-a",
        predictedScore: 0.8,
        actualScore: 0.8, // MAE = 0.0
    }));
    const groupB = Array.from({ length: 10 }, () => ({
        groupId: "track-b",
        predictedScore: 0.8,
        actualScore: 0.5, // MAE = 0.3
    }));

    const flagged = evaluateGroupFairness({
        records: [...groupA, ...groupB],
        minGroupSize: 10,
        maxAcceptableGap: 0.15,
    });
    assert.equal(flagged.isEvaluable, true);
    assert.ok(flagged.maxObservedMaeGap !== null && Math.abs(flagged.maxObservedMaeGap - 0.3) < 1e-9);
    assert.equal(flagged.exceedsThreshold, true);

    const groupC = Array.from({ length: 10 }, () => ({
        groupId: "track-b",
        predictedScore: 0.8,
        actualScore: 0.75, // MAE = 0.05
    }));
    const within = evaluateGroupFairness({
        records: [...groupA, ...groupC],
        minGroupSize: 10,
        maxAcceptableGap: 0.15,
    });
    assert.equal(within.exceedsThreshold, false);
    assert.match(within.summary, /does NOT prove fairness/i);
});

console.log(`\nReliability Module Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
