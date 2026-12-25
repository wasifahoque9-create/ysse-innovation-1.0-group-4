import assert from "node:assert/strict";
import type { Concept, Question, StudentAnswer } from "../types/engine.types";
import { extractBehaviorFeatures } from "./feature-extractor";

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
        id: "q-multi-1",
        conceptMappings: [
            { conceptId: "c-balance", weight: 1 },
            { conceptId: "c-word", weight: 2 },
        ],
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
    studentId = "s-1",
): StudentAnswer => ({
    studentId,
    questionId,
    isCorrect,
    responseTimeMs,
    answeredAt: new Date(Date.UTC(2026, 11, 24, 12, minuteOffset, 0)),
});

// 1. Empty answers
test("handles empty answers with null accuracy and INSUFFICIENT_DATA", () => {
    const result = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [],
        questions,
        concepts,
    });
    assert.equal(result.totalAttempts, 0);
    assert.equal(result.correctAttempts, 0);
    assert.equal(result.incorrectAttempts, 0);
    assert.equal(result.totalObservedResponseTimeMs, 0);
    assert.equal(result.averageResponseTimeMs, null);
    assert.equal(result.accuracy, null);
    assert.equal(result.repeatedMistakeCount, 0);
    assert.equal(result.performanceTrend, "INSUFFICIENT_DATA");
    assert.equal(result.isDataSufficient, false);
    assert.equal(result.performanceByDifficulty.EASY.accuracy, null);
    assert.equal(result.performanceByDifficulty.MEDIUM.accuracy, null);
    assert.equal(result.performanceByDifficulty.HARD.accuracy, null);
});

// 2. All correct
test("computes accurate metrics when all answers are correct", () => {
    const result = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", true, 1000, 1),
            makeAnswer("q-easy-2", true, 2000, 2),
            makeAnswer("q-med-1", true, 3000, 3),
        ],
        questions,
        concepts,
    });
    assert.equal(result.totalAttempts, 3);
    assert.equal(result.correctAttempts, 3);
    assert.equal(result.incorrectAttempts, 0);
    assert.equal(result.accuracy, 1);
    assert.equal(result.totalObservedResponseTimeMs, 6000);
    assert.equal(result.averageResponseTimeMs, 2000);
    assert.equal(result.repeatedMistakeCount, 0);
    assert.equal(result.isDataSufficient, true);
    assert.equal(result.performanceTrend, "INSUFFICIENT_DATA"); // < 4
});

// 3. All incorrect + repeated mistake heuristic on single-concept questions
test("computes metrics and repeated mistakes when all answers are incorrect", () => {
    const result = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", false, 1500, 1),
            makeAnswer("q-easy-2", false, 2500, 2),
            makeAnswer("q-med-1", false, 2000, 3),
        ],
        questions,
        concepts,
    });
    assert.equal(result.accuracy, 0);
    assert.equal(result.incorrectAttempts, 3);
    // 2 mistakes on c-linear => 1 repeated mistake; 1 mistake on c-balance => 0
    assert.equal(result.repeatedMistakeCount, 1);
    assert.equal(result.performanceByDifficulty.EASY.accuracy, 0);
    assert.equal(result.performanceByDifficulty.MEDIUM.accuracy, 0);
    assert.equal(result.performanceByDifficulty.HARD.accuracy, null);
});

// 4. Mixed answers + difficulty-wise stats
test("computes mixed difficulty-wise stats accurately", () => {
    const result = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", true, 1000, 1),
            makeAnswer("q-easy-2", false, 2000, 2),
            makeAnswer("q-med-1", true, 3000, 3),
            makeAnswer("q-hard-1", false, 4000, 4),
        ],
        questions,
        concepts,
    });
    assert.equal(result.accuracy, 0.5);
    assert.equal(result.averageResponseTimeMs, 2500);
    assert.deepEqual(result.performanceByDifficulty.EASY, {
        attempts: 2,
        correct: 1,
        accuracy: 0.5,
    });
    assert.deepEqual(result.performanceByDifficulty.MEDIUM, {
        attempts: 1,
        correct: 1,
        accuracy: 1,
    });
    assert.deepEqual(result.performanceByDifficulty.HARD, {
        attempts: 1,
        correct: 0,
        accuracy: 0,
    });
});

// 5. Trend detection: IMPROVING, DECLINING, STABLE
test("detects IMPROVING, DECLINING, and STABLE performance trends", () => {
    const improving = extractBehaviorFeatures({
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
    assert.equal(improving.performanceTrend, "IMPROVING");

    const declining = extractBehaviorFeatures({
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
    assert.equal(declining.performanceTrend, "DECLINING");

    const stable = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", true, 1000, 1),
            makeAnswer("q-easy-2", false, 1000, 2),
            makeAnswer("q-med-1", true, 1000, 3),
            makeAnswer("q-hard-1", false, 1000, 4),
        ],
        questions,
        concepts,
    });
    assert.equal(stable.performanceTrend, "STABLE");
});

// 6. Chronological sorting independent of input order
test("sorts answers chronologically before computing trend", () => {
    const result = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [
            makeAnswer("q-hard-1", true, 1000, 40),
            makeAnswer("q-easy-1", false, 1000, 10),
            makeAnswer("q-med-1", true, 1000, 30),
            makeAnswer("q-easy-2", false, 1000, 20),
        ],
        questions,
        concepts,
    });
    assert.equal(result.performanceTrend, "IMPROVING");
});

// 6b. Odd-sized trend window (5 answers excludes middle observation for equal 2 vs 2 windows)
test("uses equal-sized earlier and recent windows for odd answer counts", () => {
    const result = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [
            makeAnswer("q-easy-1", false, 1000, 1),
            makeAnswer("q-easy-2", false, 1000, 2),
            makeAnswer("q-med-1", true, 1000, 3),   // middle item skipped
            makeAnswer("q-hard-1", true, 1000, 4),
            makeAnswer("q-hard-1", true, 1000, 5),
        ],
        questions,
        concepts,
    });
    assert.equal(result.performanceTrend, "IMPROVING");
});

// 6c. Identical timestamps & questionId tie-break deterministically
test("breaks identical timestamp and questionId ties deterministically", () => {
    const sameTime = new Date(Date.UTC(2026, 11, 24, 12, 0, 0));
    const a1: StudentAnswer = {
        studentId: "s-1",
        questionId: "q-easy-1",
        isCorrect: true,
        responseTimeMs: 1000,
        answeredAt: new Date(sameTime.getTime()),
    };
    const a2: StudentAnswer = {
        studentId: "s-1",
        questionId: "q-easy-1",
        isCorrect: false,
        responseTimeMs: 1000,
        answeredAt: new Date(sameTime.getTime()),
    };
    const a3: StudentAnswer = {
        studentId: "s-1",
        questionId: "q-easy-1",
        isCorrect: true,
        responseTimeMs: 1000,
        answeredAt: new Date(sameTime.getTime()),
    };
    const a4: StudentAnswer = {
        studentId: "s-1",
        questionId: "q-easy-1",
        isCorrect: false,
        responseTimeMs: 1000,
        answeredAt: new Date(sameTime.getTime()),
    };

    const run1 = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [a1, a2, a3, a4],
        questions,
        concepts,
    });
    const run2 = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [a4, a3, a2, a1],
        questions,
        concepts,
    });
    assert.deepEqual(run1, run2);
});

// 7. Multi-concept incorrect answers excluded from repeated mistake heuristic
test("does not attribute multi-concept errors as single-concept repeated mistakes", () => {
    const result = extractBehaviorFeatures({
        studentId: "s-1",
        answers: [
            makeAnswer("q-med-1", false, 1000, 1),   // single concept: c-balance
            makeAnswer("q-multi-1", false, 1000, 2), // multi concept: c-balance + c-word
            makeAnswer("q-multi-1", false, 1000, 3), // multi concept repeated
        ],
        questions,
        concepts,
    });
    // Only 1 single-concept error on c-balance => repeatedMistakeCount must be 0
    assert.equal(result.repeatedMistakeCount, 0);
});

// 8. Validation errors: invalid responseTimeMs, invalid Date, mixed studentId, unknown questionId
test("rejects invalid responseTimeMs, invalid Date, mixed studentId, and unknown questionId", () => {
    assert.throws(
        () =>
            extractBehaviorFeatures({
                studentId: "s-1",
                answers: [makeAnswer("q-easy-1", true, -5, 1)],
                questions,
                concepts,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            extractBehaviorFeatures({
                studentId: "s-1",
                answers: [
                    {
                        ...makeAnswer("q-easy-1", true, 1000, 1),
                        answeredAt: new Date("invalid"),
                    },
                ],
                questions,
                concepts,
            }),
        /answeredAt/,
    );
    assert.throws(
        () =>
            extractBehaviorFeatures({
                studentId: "s-1",
                answers: [
                    makeAnswer("q-easy-1", true, 1000, 1, "s-1"),
                    makeAnswer("q-easy-2", true, 1000, 2, "s-2"),
                ],
                questions,
                concepts,
            }),
        /Mixed studentId/,
    );
    assert.throws(
        () =>
            extractBehaviorFeatures({
                studentId: "s-1",
                answers: [makeAnswer("q-missing", true, 1000, 1)],
                questions,
                concepts,
            }),
        /unknown questionId/,
    );
});

// 9. Input immutability
test("does not mutate input answers, questions, or concepts", () => {
    const answers: StudentAnswer[] = [
        makeAnswer("q-hard-1", true, 1000, 4),
        makeAnswer("q-easy-1", false, 2000, 1),
    ];
    const answersSnapshot = structuredClone(answers);
    const questionsSnapshot = structuredClone(questions);
    const conceptsSnapshot = structuredClone(concepts);

    extractBehaviorFeatures({
        studentId: "s-1",
        answers,
        questions,
        concepts,
    });

    assert.deepEqual(answers, answersSnapshot);
    assert.deepEqual(questions, questionsSnapshot);
    assert.deepEqual(concepts, conceptsSnapshot);
});

console.log(`\nFeature Extractor Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
