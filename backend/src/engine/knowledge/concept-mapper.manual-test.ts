import assert from "node:assert/strict";
import type { Concept, Question, StudentAnswer } from "../types/engine.types";
import {
    buildConceptMappingIndex,
    mapAnswersToConcepts,
} from "./concept-mapper";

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

const singleQuestion: Question = {
    id: "q-1",
    conceptMappings: [{ conceptId: "c-linear", weight: 1 }],
    type: "MCQ",
    difficulty: "EASY",
    correctAnswer: "A",
};

const multiQuestion: Question = {
    id: "q-2",
    conceptMappings: [
        { conceptId: "c-word", weight: 3 },
        { conceptId: "c-balance", weight: 1 },
    ],
    type: "MCQ",
    difficulty: "HARD",
    correctAnswer: "B",
};

const validAnswer = (overrides: Partial<StudentAnswer> = {}): StudentAnswer => ({
    studentId: "s-1",
    questionId: "q-1",
    isCorrect: true,
    responseTimeMs: 1200,
    answeredAt: new Date("2026-12-24T12:00:00.000Z"),
    ...overrides,
});

// 1. Single-concept question
test("maps a single-concept question accurately", () => {
    const index = buildConceptMappingIndex([singleQuestion], concepts);
    const links = index.questionToConcepts.get("q-1");
    assert.ok(links);
    assert.equal(links.length, 1);
    assert.deepEqual(links[0], {
        conceptId: "c-linear",
        weight: 1,
        normalizedWeight: 1,
    });
    assert.equal(index.questionDifficulty.get("q-1"), "EASY");
});

// 2. Multi-concept question with normalized weights
test("maps a multi-concept question with normalized weights", () => {
    const index = buildConceptMappingIndex([multiQuestion], concepts);
    const links = index.questionToConcepts.get("q-2");
    assert.ok(links);
    assert.equal(links.length, 2);
    assert.deepEqual(links[0], {
        conceptId: "c-balance",
        weight: 1,
        normalizedWeight: 0.25,
    });
    assert.deepEqual(links[1], {
        conceptId: "c-word",
        weight: 3,
        normalizedWeight: 0.75,
    });
});

// 3. Duplicate question IDs
test("rejects duplicate question IDs", () => {
    assert.throws(
        () => buildConceptMappingIndex([singleQuestion, { ...singleQuestion }], concepts),
        /Duplicate question id/,
    );
});

// 4. Duplicate concept mapping within a question
test("rejects duplicate concept mapping inside a question", () => {
    const badQuestion: Question = {
        ...singleQuestion,
        id: "q-dup",
        conceptMappings: [
            { conceptId: "c-linear", weight: 1 },
            { conceptId: "c-linear", weight: 2 },
        ],
    };
    assert.throws(
        () => buildConceptMappingIndex([badQuestion], concepts),
        /Duplicate concept mapping/,
    );
});

// 5. Unknown concept reference
test("rejects unknown concept reference", () => {
    const badQuestion: Question = {
        ...singleQuestion,
        id: "q-unknown-c",
        conceptMappings: [{ conceptId: "c-missing", weight: 1 }],
    };
    assert.throws(
        () => buildConceptMappingIndex([badQuestion], concepts),
        /unknown conceptId/,
    );
});

// 6. Invalid weights
test("rejects zero, negative, and non-finite weights", () => {
    for (const badWeight of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
        const badQuestion: Question = {
            ...singleQuestion,
            id: "q-bad-w",
            conceptMappings: [{ conceptId: "c-linear", weight: badWeight }],
        };
        assert.throws(
            () => buildConceptMappingIndex([badQuestion], concepts),
            RangeError,
        );
    }
});

// 7. Unknown question in an answer
test("rejects answer referencing unknown questionId", () => {
    const index = buildConceptMappingIndex([singleQuestion], concepts);
    assert.throws(
        () => mapAnswersToConcepts([validAnswer({ questionId: "q-missing" })], index),
        /unknown questionId/,
    );
});

// 8. Invalid student answer fields + safe cloning
test("rejects invalid student answer fields", () => {
    const index = buildConceptMappingIndex([singleQuestion], concepts);

    assert.throws(
        () => mapAnswersToConcepts([validAnswer({ studentId: "   " })], index),
        RangeError,
    );
    assert.throws(
        () =>
            mapAnswersToConcepts(
                [validAnswer({ isCorrect: "yes" as unknown as boolean })],
                index,
            ),
        TypeError,
    );
    assert.throws(
        () => mapAnswersToConcepts([validAnswer({ responseTimeMs: -10 })], index),
        RangeError,
    );
    assert.throws(
        () => mapAnswersToConcepts([validAnswer({ responseTimeMs: Number.NaN })], index),
        RangeError,
    );
    assert.throws(
        () =>
            mapAnswersToConcepts(
                [validAnswer({ answeredAt: new Date("invalid") })],
                index,
            ),
        /Invalid answers\[0\]\.answeredAt/,
    );
});

test("clones returned answer and Date safely", () => {
    const index = buildConceptMappingIndex([singleQuestion], concepts);
    const original = validAnswer();
    const originalTime = original.answeredAt.getTime();
    const [mapped] = mapAnswersToConcepts([original], index);
    assert.ok(mapped);

    // Mutate original after mapping
    original.isCorrect = false;
    original.answeredAt.setTime(0);

    assert.equal(mapped.answer.isCorrect, true);
    assert.equal(mapped.answer.answeredAt.getTime(), originalTime);
});

// 9. Deterministic ordering regardless of input order
test("produces deterministic ordering for different input orders", () => {
    const indexA = buildConceptMappingIndex([multiQuestion, singleQuestion], concepts);
    const indexB = buildConceptMappingIndex([singleQuestion, multiQuestion], concepts);

    assert.deepEqual(
        indexA.questionToConcepts.get("q-2"),
        indexB.questionToConcepts.get("q-2"),
    );
    assert.deepEqual(
        indexA.conceptToQuestions.get("c-linear"),
        indexB.conceptToQuestions.get("c-linear"),
    );
    assert.deepEqual(
        indexA.conceptToQuestions.get("c-balance"),
        indexB.conceptToQuestions.get("c-balance"),
    );
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
