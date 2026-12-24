import assert from "node:assert/strict";
import { ADAPTIVE_PARAMS } from "../config/algorithm-params";
import { adaptDifficulty, type AdaptDifficultyInput } from "./difficulty-adapter";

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

// 1. Cold-start handling (null currentDifficulty => INITIAL; explicit flag with existing difficulty => STAY)
test("handles cold-start safely with INITIAL for null and STAY for existing difficulty", () => {
    const nullDiff = adaptDifficulty({
        currentDifficulty: null,
        masteryProbability: null,
        recentAttempts: 0,
    });
    assert.equal(nullDiff.mode, "COLD_START");
    assert.equal(nullDiff.nextDifficulty, ADAPTIVE_PARAMS.defaultColdStartDifficulty);
    assert.equal(nullDiff.stepDirection, "INITIAL");

    const explicitFlag = adaptDifficulty({
        currentDifficulty: "MEDIUM",
        masteryProbability: 0.9,
        recentAttempts: 5,
        isColdStart: true,
    });
    assert.equal(explicitFlag.mode, "COLD_START");
    assert.equal(explicitFlag.nextDifficulty, "EASY");
    assert.equal(explicitFlag.stepDirection, "STAY");
});

// 2. Insufficient attempts & null mastery
test("holds difficulty when recent attempts < minAttemptsBeforeAdapt or mastery is null", () => {
    const lowAttempts = adaptDifficulty({
        currentDifficulty: "MEDIUM",
        masteryProbability: 0.95,
        recentAttempts: 1,
        recentAccuracy: 1.0,
    });
    assert.equal(lowAttempts.nextDifficulty, "MEDIUM");
    assert.equal(lowAttempts.changed, false);
    assert.equal(lowAttempts.stepDirection, "STAY");

    const nullMastery = adaptDifficulty({
        currentDifficulty: "MEDIUM",
        masteryProbability: null,
        recentAttempts: 5,
    });
    assert.equal(nullMastery.nextDifficulty, "MEDIUM");
    assert.equal(nullMastery.changed, false);
});

// 3. Upward transitions (single step only, clamped at HARD)
test("steps up at most one level and respects HARD ceiling", () => {
    const easyToMed = adaptDifficulty({
        currentDifficulty: "EASY",
        masteryProbability: 0.99, // must NOT jump directly to HARD
        recentAttempts: 3,
        recentAccuracy: 1.0,
    });
    assert.equal(easyToMed.nextDifficulty, "MEDIUM");
    assert.equal(easyToMed.changed, true);
    assert.equal(easyToMed.stepDirection, "UP");

    const medToHard = adaptDifficulty({
        currentDifficulty: "MEDIUM",
        masteryProbability: 0.75, // exact threshold boundary
        recentAttempts: 2,
    });
    assert.equal(medToHard.nextDifficulty, "HARD");
    assert.equal(medToHard.stepDirection, "UP");

    const stayHard = adaptDifficulty({
        currentDifficulty: "HARD",
        masteryProbability: 0.95,
        recentAttempts: 4,
    });
    assert.equal(stayHard.nextDifficulty, "HARD");
    assert.equal(stayHard.changed, false);
    assert.equal(stayHard.stepDirection, "STAY");
});

// 4. Downward transitions (single step only, clamped at EASY)
test("steps down at most one level and respects EASY floor", () => {
    const hardToMed = adaptDifficulty({
        currentDifficulty: "HARD",
        masteryProbability: 0.1, // must NOT jump directly to EASY
        recentAttempts: 2,
        recentAccuracy: 0.0,
    });
    assert.equal(hardToMed.nextDifficulty, "MEDIUM");
    assert.equal(hardToMed.changed, true);
    assert.equal(hardToMed.stepDirection, "DOWN");

    const medToEasy = adaptDifficulty({
        currentDifficulty: "MEDIUM",
        masteryProbability: 0.4, // exact threshold boundary
        recentAttempts: 2,
    });
    assert.equal(medToEasy.nextDifficulty, "EASY");
    assert.equal(medToEasy.stepDirection, "DOWN");

    const stayEasy = adaptDifficulty({
        currentDifficulty: "EASY",
        masteryProbability: 0.1,
        recentAttempts: 5,
    });
    assert.equal(stayEasy.nextDifficulty, "EASY");
    assert.equal(stayEasy.changed, false);
    assert.equal(stayEasy.stepDirection, "STAY");
});

// 5. Middle target band stays put
test("holds difficulty when mastery is inside target band", () => {
    const res = adaptDifficulty({
        currentDifficulty: "MEDIUM",
        masteryProbability: 0.55,
        recentAttempts: 3,
        recentAccuracy: 0.5,
    });
    assert.equal(res.nextDifficulty, "MEDIUM");
    assert.equal(res.changed, false);
    assert.equal(res.stepDirection, "STAY");
});

// 6. Conflicting supporting accuracy holds steady
test("holds steady when supporting recent accuracy strongly contradicts BKT mastery", () => {
    const conflictUp = adaptDifficulty({
        currentDifficulty: "EASY",
        masteryProbability: 0.85,
        recentAttempts: 3,
        recentAccuracy: 0.2,
    });
    assert.equal(conflictUp.nextDifficulty, "EASY");
    assert.equal(conflictUp.stepDirection, "STAY");

    const conflictDown = adaptDifficulty({
        currentDifficulty: "HARD",
        masteryProbability: 0.3,
        recentAttempts: 3,
        recentAccuracy: 0.9,
    });
    assert.equal(conflictDown.nextDifficulty, "HARD");
    assert.equal(conflictDown.stepDirection, "STAY");
});

// 7. Invalid inputs rejected
test("rejects invalid difficulty, mastery, attempts, accuracy, and isColdStart", () => {
    assert.throws(
        () =>
            adaptDifficulty({
                currentDifficulty: "EXTREME" as unknown as "EASY",
                masteryProbability: 0.5,
                recentAttempts: 2,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            adaptDifficulty({
                currentDifficulty: "EASY",
                masteryProbability: 1.2,
                recentAttempts: 2,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            adaptDifficulty({
                currentDifficulty: "EASY",
                masteryProbability: 0.5,
                recentAttempts: -1,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            adaptDifficulty({
                currentDifficulty: "EASY",
                masteryProbability: 0.5,
                recentAttempts: 0,
                recentAccuracy: 0.5,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            adaptDifficulty({
                currentDifficulty: "EASY",
                masteryProbability: 0.5,
                recentAttempts: 2,
                isColdStart: "yes" as unknown as boolean,
            }),
        TypeError,
    );
});

// 7b. Invalid ADAPTIVE_PARAMS configuration rejected
test("rejects invalid ADAPTIVE_PARAMS thresholds", () => {
    const mutable = ADAPTIVE_PARAMS as unknown as Record<string, unknown>;
    const originalDown = mutable.stepDownMasteryThreshold;
    try {
        mutable.stepDownMasteryThreshold = 0.9; // >= stepUpMasteryThreshold (0.75)
        assert.throws(
            () =>
                adaptDifficulty({
                    currentDifficulty: "EASY",
                    masteryProbability: 0.5,
                    recentAttempts: 2,
                }),
            RangeError,
        );
    } finally {
        mutable.stepDownMasteryThreshold = originalDown;
    }
});

// 8. Determinism and immutability
test("is deterministic and does not mutate input object", () => {
    const input: AdaptDifficultyInput = {
        currentDifficulty: "EASY",
        masteryProbability: 0.85,
        recentAttempts: 3,
        recentAccuracy: 1.0,
    };
    const snapshot = structuredClone(input);
    const r1 = adaptDifficulty(input);
    const r2 = adaptDifficulty(input);
    assert.deepEqual(r1, r2);
    assert.deepEqual(input, snapshot);
});

console.log(`\nDifficulty Adapter Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
