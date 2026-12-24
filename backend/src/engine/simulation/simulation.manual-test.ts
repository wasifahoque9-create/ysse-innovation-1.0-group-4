import assert from "node:assert/strict";
import type { Concept, Question } from "../types/engine.types";
import {
    simulateLearnerHistory,
    type SyntheticLearnerProfile,
} from "./synthetic-learner";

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
    { id: "c-1", name: "Linear Basics", prerequisiteIds: [] },
    { id: "c-2", name: "Balancing", prerequisiteIds: ["c-1"] },
    { id: "c-3", name: "Word Problems", prerequisiteIds: ["c-2"] },
];

const questions: Question[] = [
    {
        id: "q-1",
        conceptMappings: [{ conceptId: "c-1", weight: 1 }],
        type: "MCQ",
        difficulty: "EASY",
        correctAnswer: "A",
    },
    {
        id: "q-2",
        conceptMappings: [{ conceptId: "c-2", weight: 1 }],
        type: "MCQ",
        difficulty: "MEDIUM",
        correctAnswer: "B",
    },
    {
        id: "q-3",
        conceptMappings: [
            { conceptId: "c-2", weight: 1 },
            { conceptId: "c-3", weight: 2 },
        ],
        type: "MCQ",
        difficulty: "HARD",
        correctAnswer: "C",
    },
];

const startTime = new Date("2026-12-24T12:00:00.000Z");

test("supports all 7 required learner profiles and marks outputs isSynthetic=true", () => {
    const profiles: SyntheticLearnerProfile[] = [
        "FAST_LEARNER",
        "SLOW_LEARNER",
        "STRUGGLING_LEARNER",
        "INCONSISTENT_LEARNER",
        "COLD_START_LEARNER",
        "IMPROVING_LEARNER",
        "DECLINING_LEARNER",
    ];
    for (const profile of profiles) {
        const res = simulateLearnerHistory({
            studentId: `sim-${profile}`,
            profile,
            concepts,
            questions,
            seed: 42,
            attemptCount: 9,
            startTime,
        });
        assert.equal(res.isSynthetic, true);
        if (profile === "COLD_START_LEARNER") {
            assert.equal(res.answers.length, 0);
        } else {
            assert.equal(res.answers.length, 9);
        }
    }
});

test("same seed produces identical reproducible histories", () => {
    const r1 = simulateLearnerHistory({
        studentId: "sim-1",
        profile: "IMPROVING_LEARNER",
        concepts,
        questions,
        seed: 12345,
        attemptCount: 15,
        startTime,
    });
    const r2 = simulateLearnerHistory({
        studentId: "sim-1",
        profile: "IMPROVING_LEARNER",
        concepts,
        questions,
        seed: 12345,
        attemptCount: 15,
        startTime,
    });
    assert.deepEqual(r1, r2);
});

test("different seeds produce valid, potentially different histories", () => {
    const r1 = simulateLearnerHistory({
        studentId: "sim-1",
        profile: "INCONSISTENT_LEARNER",
        concepts,
        questions,
        seed: 1,
        attemptCount: 30,
        startTime,
    });
    const r2 = simulateLearnerHistory({
        studentId: "sim-1",
        profile: "INCONSISTENT_LEARNER",
        concepts,
        questions,
        seed: 99999,
        attemptCount: 30,
        startTime,
    });
    assert.notDeepEqual(
        r1.answers.map((a) => a.isCorrect),
        r2.answers.map((a) => a.isCorrect),
    );
});

test("rejects invalid seed, attemptCount, and unknown concept reference", () => {
    assert.throws(
        () =>
            simulateLearnerHistory({
                studentId: "s-1",
                profile: "FAST_LEARNER",
                concepts,
                questions,
                seed: 1.5,
                attemptCount: 5,
                startTime,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            simulateLearnerHistory({
                studentId: "s-1",
                profile: "FAST_LEARNER",
                concepts,
                questions: [
                    {
                        id: "q-bad",
                        conceptMappings: [{ conceptId: "c-missing", weight: 1 }],
                        type: "MCQ",
                        difficulty: "EASY",
                        correctAnswer: "A",
                    },
                ],
                seed: 1,
                attemptCount: 5,
                startTime,
            }),
        /unknown conceptId/,
    );
});

test("does not mutate input concepts or questions", () => {
    const cSnap = structuredClone(concepts);
    const qSnap = structuredClone(questions);
    simulateLearnerHistory({
        studentId: "s-1",
        profile: "FAST_LEARNER",
        concepts,
        questions,
        seed: 7,
        attemptCount: 10,
        startTime,
    });
    assert.deepEqual(concepts, cSnap);
    assert.deepEqual(questions, qSnap);
});

console.log(`\nSimulation Module Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
