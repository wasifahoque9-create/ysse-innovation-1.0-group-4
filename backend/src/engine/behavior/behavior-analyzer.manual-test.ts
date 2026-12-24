import assert from "node:assert/strict";
import type {
    Concept,
    LearningBehavior,
    Question,
    StudentAnswer,
} from "../types/engine.types";
import {
    analyzeBehavior,
    interpretLearningBehavior,
} from "./behavior-analyzer";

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

const concepts: Concept[] = [
    { id: "c-linear", name: "Linear Equations", prerequisiteIds: [] },
    { id: "c-balance", name: "Equation Balancing", prerequisiteIds: ["c-linear"] },
    { id: "c-word", name: "Word Problems", prerequisiteIds: ["c-balance"] },
];

const questions: Question[] = [
    {
        id: "q-easy-1",
        conceptMappings: [{ conceptId: "c-linear", weight: 1 }],
        type: "MCQ",
        difficulty: "EASY",
        correctAnswer: "A",
    },
    {
        id: "q-easy-2",
        conceptMappings: [{ conceptId: "c-linear", weight: 1 }],
        type: "MCQ",
        difficulty: "EASY",
        correctAnswer: "B",
    },
    {
        id: "q-med-1",
        conceptMappings: [{ conceptId: "c-balance", weight: 1 }],
        type: "MCQ",
        difficulty: "MEDIUM",
        correctAnswer: "C",
    },
    {
        id: "q-hard-1",
        conceptMappings: [{ conceptId: "c-word", weight: 1 }],
        type: "MCQ",
        difficulty: "HARD",
        correctAnswer: "D",
    },
    {
        id: "q-hard-2",
        conceptMappings: [{ conceptId: "c-word", weight: 1 }],
        type: "MCQ",
        difficulty: "HARD",
        correctAnswer: "A",
    },
];

const makeAnswer = (
    questionId: string,
    isCorrect: boolean,
    responseTimeMs: number,
    minuteOffset: number,
): StudentAnswer => ({
    studentId: "s-1",
    questionId,
    isCorrect,
    responseTimeMs,
    answeredAt: new Date(Date.UTC(2026, 11, 24, 12, minuteOffset, 0)),
});

const makeValidBehavior = (
    overrides: Partial<LearningBehavior> = {},
): LearningBehavior => ({
    studentId: "s-1",
    totalObservedResponseTimeMs: 4000,
    totalAttempts: 4,
    correctAttempts: 2,
    incorrectAttempts: 2,
    averageResponseTimeMs: 1000,
    repeatedMistakeCount: 1,
    accuracy: 0.5,
    performanceByDifficulty: {
        EASY: { attempts: 2, correct: 2, accuracy: 1 },
        MEDIUM: { attempts: 0, correct: 0, accuracy: null },
        HARD: { attempts: 2, correct: 0, accuracy: 0 },
    },
    performanceTrend: "STABLE",
    isDataSufficient: true,
    ...overrides,
});

// 1. Valid high / medium / low performance
test("classifies high, medium, and low overall performance", () => {
    const high = analyzeBehavior({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", true, 1200, 1),
            makeAnswer("q-easy-2", true, 1400, 2),
            makeAnswer("q-med-1", true, 1600, 3),
        ],
        questions,
        concepts,
    });
    assert.equal(
        high.insights.find((i) => i.category === "OVERALL_PERFORMANCE")?.priority,
        "LOW",
    );

    const medium = analyzeBehavior({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", true, 1000, 1),
            makeAnswer("q-easy-2", true, 1000, 2),
            makeAnswer("q-med-1", false, 1000, 3),
            makeAnswer("q-hard-1", false, 1000, 4),
        ],
        questions,
        concepts,
    });
    assert.equal(
        medium.insights.find((i) => i.category === "OVERALL_PERFORMANCE")?.priority,
        "MEDIUM",
    );

    const low = analyzeBehavior({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", false, 1000, 1),
            makeAnswer("q-easy-2", false, 1000, 2),
            makeAnswer("q-med-1", false, 1000, 3),
        ],
        questions,
        concepts,
    });
    assert.equal(
        low.insights.find((i) => i.category === "OVERALL_PERFORMANCE")?.priority,
        "HIGH",
    );
});

// 2. Insufficient data (empty & < minAttemptsForAnalysis)
test("handles empty and insufficient data without poor-performance claims", () => {
    const empty = analyzeBehavior({
        studentId: "s-1",
        answers: [],
        questions,
        concepts,
    });
    assert.equal(empty.insights.length, 1);
    assert.equal(empty.insights[0]?.category, "DATA_SUFFICIENCY");

    const lowN = analyzeBehavior({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", false, 1500, 1),
            makeAnswer("q-easy-2", false, 1500, 2),
        ],
        questions,
        concepts,
    });
    assert.equal(lowN.insights.length, 1);
    assert.equal(lowN.insights[0]?.category, "DATA_SUFFICIENCY");
});

// 3. Difficulty-specific insights (small sample capped at MEDIUM; >=4 allows HIGH)
test("caps small-sample difficulty weakness to MEDIUM and escalates at n>=4", () => {
    const smallSample = analyzeBehavior({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", true, 1000, 1),
            makeAnswer("q-easy-2", true, 1000, 2),
            makeAnswer("q-med-1", false, 1000, 3),  // n=1 => ignored
            makeAnswer("q-hard-1", false, 1000, 4), // n=2 => MEDIUM (small sample)
            makeAnswer("q-hard-2", false, 1000, 5),
        ],
        questions,
        concepts,
    });
    const smallDiff = smallSample.insights.filter(
        (i) => i.category === "DIFFICULTY_PERFORMANCE",
    );
    assert.equal(smallDiff.length, 1);
    assert.equal(smallDiff[0]?.priority, "MEDIUM");
    assert.match(smallDiff[0]!.supportingMetric, /n=2/);

    const largerSample = interpretLearningBehavior(
        makeValidBehavior({
            totalAttempts: 4,
            correctAttempts: 0,
            incorrectAttempts: 4,
            accuracy: 0,
            repeatedMistakeCount: 1,
            performanceByDifficulty: {
                EASY: { attempts: 0, correct: 0, accuracy: null },
                MEDIUM: { attempts: 0, correct: 0, accuracy: null },
                HARD: { attempts: 4, correct: 0, accuracy: 0 },
            },
        }),
    );
    const largeDiff = largerSample.insights.find(
        (i) => i.category === "DIFFICULTY_PERFORMANCE",
    );
    assert.equal(largeDiff?.priority, "HIGH");
    assert.match(largeDiff!.supportingMetric, /n=4/);
});

// 4. Improving / declining / stable trends
test("reports IMPROVING, DECLINING, and STABLE trend insights", () => {
    const improving = analyzeBehavior({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", false, 1000, 1),
            makeAnswer("q-easy-2", false, 1000, 2),
            makeAnswer("q-med-1", true, 1000, 3),
            makeAnswer("q-hard-1", true, 1000, 4),
        ],
        questions,
        concepts,
    });
    assert.match(
        improving.insights.find((i) => i.category === "PERFORMANCE_TREND")?.supportingMetric ?? "",
        /IMPROVING/,
    );

    const declining = analyzeBehavior({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", true, 1000, 1),
            makeAnswer("q-easy-2", true, 1000, 2),
            makeAnswer("q-med-1", false, 1000, 3),
            makeAnswer("q-hard-1", false, 1000, 4),
        ],
        questions,
        concepts,
    });
    const decInsight = declining.insights.find((i) => i.category === "PERFORMANCE_TREND");
    assert.equal(decInsight?.priority, "HIGH");
    assert.match(decInsight?.supportingMetric ?? "", /DECLINING/);

    const stable = interpretLearningBehavior(makeValidBehavior({ performanceTrend: "STABLE" }));
    assert.match(
        stable.insights.find((i) => i.category === "PERFORMANCE_TREND")?.supportingMetric ?? "",
        /STABLE/,
    );
});

// 5. Repeated mistakes (framed as heuristic, non-judgmental)
test("reports repeated mistake heuristic insight without judgmental wording", () => {
    const result = interpretLearningBehavior(makeValidBehavior({ repeatedMistakeCount: 2 }));
    const repeated = result.insights.find((i) => i.category === "REPEATED_MISTAKES");
    assert.ok(repeated);
    assert.equal(repeated.priority, "HIGH");
    assert.match(repeated.explanation, /heuristic/i);

    const allText = result.insights
        .map((i) => `${i.summary} ${i.explanation}`)
        .join(" ")
        .toLowerCase();
    for (const forbidden of ["lazy", "slow", "weak-minded", "incapable"]) {
        assert.equal(allText.includes(forbidden), false);
    }
});

// 6. Invalid accuracy rejected
test("rejects mismatched or out-of-range accuracy", () => {
    assert.throws(
        () => interpretLearningBehavior(makeValidBehavior({ accuracy: 0.9 })),
        RangeError,
    );
    assert.throws(
        () => interpretLearningBehavior(makeValidBehavior({ accuracy: 1.5 })),
        RangeError,
    );
    assert.throws(
        () => interpretLearningBehavior(makeValidBehavior({ accuracy: null })),
        RangeError,
    );
});

// 7. Negative counts rejected
test("rejects negative counts", () => {
    assert.throws(
        () => interpretLearningBehavior(makeValidBehavior({ totalAttempts: -1 })),
        RangeError,
    );
    assert.throws(
        () => interpretLearningBehavior(makeValidBehavior({ repeatedMistakeCount: -1 })),
        RangeError,
    );
});

// 8. Inconsistent total / correct / incorrect counts rejected
test("rejects inconsistent total/correct/incorrect counts and repeated mistakes", () => {
    assert.throws(
        () => interpretLearningBehavior(makeValidBehavior({ correctAttempts: 3 })),
        RangeError,
    );
    assert.throws(
        () => interpretLearningBehavior(makeValidBehavior({ repeatedMistakeCount: 3 })),
        RangeError,
    );
});

// 9. Invalid difficulty buckets rejected
test("rejects inconsistent or malformed difficulty buckets", () => {
    assert.throws(
        () =>
            interpretLearningBehavior(
                makeValidBehavior({
                    performanceByDifficulty: {
                        EASY: { attempts: 1, correct: 1, accuracy: 1 }, // sum = 3 != 4
                        MEDIUM: { attempts: 0, correct: 0, accuracy: null },
                        HARD: { attempts: 2, correct: 0, accuracy: 0 },
                    },
                }),
            ),
        RangeError,
    );
    assert.throws(
        () =>
            interpretLearningBehavior(
                makeValidBehavior({
                    performanceByDifficulty: {
                        EASY: { attempts: 2, correct: 2, accuracy: 0.5 }, // wrong accuracy
                        MEDIUM: { attempts: 0, correct: 0, accuracy: null },
                        HARD: { attempts: 2, correct: 0, accuracy: 0 },
                    },
                }),
            ),
        RangeError,
    );
    assert.throws(
        () =>
            interpretLearningBehavior(
                makeValidBehavior({
                    performanceByDifficulty: {
                        EASY: null as unknown as LearningBehavior["performanceByDifficulty"]["EASY"],
                        MEDIUM: { attempts: 0, correct: 0, accuracy: null },
                        HARD: { attempts: 2, correct: 0, accuracy: 0 },
                    },
                }),
            ),
        TypeError,
    );
});

// 10. Input immutability & determinism
test("does not mutate input behavior or answers and produces deterministic output", () => {
    const behavior = makeValidBehavior();
    const snapshot = structuredClone(behavior);
    const r1 = interpretLearningBehavior(behavior);
    const r2 = interpretLearningBehavior(behavior);
    assert.deepEqual(r1, r2);
    assert.deepEqual(behavior, snapshot);
});

console.log(`\nBehavior Analyzer Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
