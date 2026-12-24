import assert from "node:assert/strict";
import {
    COLD_START_PARAMS,
    DEFAULT_BKT_PARAMS,
} from "../config/algorithm-params";
import type {
    Concept,
    Question,
    StudentAnswer,
    StudentKnowledge,
} from "../types/engine.types";
import { detectColdStart } from "./cold-start";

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

const FIXED_DATE = new Date("2026-12-24T12:00:00.000Z");

const baseConcepts: Concept[] = [
    { id: "c-1", name: "Linear Basics", prerequisiteIds: [] },
    { id: "c-2", name: "Balancing", prerequisiteIds: ["c-1"] },
    { id: "c-3", name: "Fractions", prerequisiteIds: ["c-2"] },
    { id: "c-4", name: "Word Problems", prerequisiteIds: ["c-3"] },
];

const q = (
    id: string,
    conceptMappings: Question["conceptMappings"],
    difficulty: Question["difficulty"] = "EASY",
): Question => ({
    id,
    conceptMappings,
    type: "MCQ",
    difficulty,
    correctAnswer: "A",
});

const baseQuestions: Question[] = [
    q("q-c1-1", [{ conceptId: "c-1", weight: 1 }]),
    q("q-c1-2", [{ conceptId: "c-1", weight: 1 }]),
    q("q-c1-3", [{ conceptId: "c-1", weight: 1 }]),
    q("q-c2-1", [{ conceptId: "c-2", weight: 1 }]),
    q("q-c2-2", [{ conceptId: "c-2", weight: 1 }]),
    q("q-c3-1", [{ conceptId: "c-3", weight: 1 }]),
    q("q-c4-1", [{ conceptId: "c-4", weight: 1 }]),
    q("q-multi", [
        { conceptId: "c-1", weight: 1 },
        { conceptId: "c-2", weight: 1 },
    ]),
];

const ans = (
    questionId: string,
    minuteOffset: number,
    isCorrect = true,
    studentId = "s-1",
    responseTimeMs = 1000,
): StudentAnswer => ({
    studentId,
    questionId,
    isCorrect,
    responseTimeMs,
    answeredAt: new Date(FIXED_DATE.getTime() + minuteOffset * 60_000),
});

const know = (
    conceptId: string,
    totalAttempts: number,
    correctAttempts: number,
    studentId = "s-1",
): StudentKnowledge => ({
    studentId,
    conceptId,
    bktModel: { ...DEFAULT_BKT_PARAMS, probMastery: 0.6 },
    totalAttempts,
    correctAttempts,
    updatedAt: new Date(FIXED_DATE.getTime()),
});

// 1. Completely new student
test("1. detects NO_HISTORY for completely new student", () => {
    const res = detectColdStart({
        studentId: "s-new",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [],
    });
    assert.equal(res.isColdStart, true);
    assert.equal(res.reasonCode, "NO_HISTORY");
    assert.equal(res.observedAnswerCount, 0);
    assert.equal(res.coveredConceptCount, 0);
    assert.equal(res.evidenceSufficientConceptCount, 0);
    assert.equal(res.totalConceptCount, 4);
    assert.deepEqual(res.recommendedDiagnosticConceptIds, ["c-1"]);
});

// 2. Empty answers with empty previousKnowledge
test("2. handles empty answers and empty previousKnowledge", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [],
        previousKnowledge: [],
    });
    assert.equal(res.isColdStart, true);
    assert.equal(res.reasonCode, "NO_HISTORY");
});

// 3. Single observed answer -> LOW_CONCEPT_COVERAGE
test("3. detects LOW_CONCEPT_COVERAGE after one observed answer", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [ans("q-c1-1", 1)],
    });
    assert.equal(res.isColdStart, true);
    assert.equal(res.reasonCode, "LOW_CONCEPT_COVERAGE");
    assert.equal(res.observedAnswerCount, 1);
    assert.equal(res.coveredConceptCount, 1);
    assert.equal(res.evidenceSufficientConceptCount, 0);
    // c-2 is now prerequisite-ready because c-1 is covered!
    assert.equal(res.recommendedDiagnosticConceptIds[0], "c-2");
});

// 4. Multiple answers covering only ONE concept
test("4. does not confuse many answers on one concept with sufficient history", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [ans("q-c1-1", 1), ans("q-c1-2", 2), ans("q-c1-3", 3)],
    });
    assert.equal(res.observedAnswerCount, 3);
    assert.equal(res.coveredConceptCount, 1);
    assert.equal(res.evidenceSufficientConceptCount, 1);
    // sufficientRatio = 0.25 (< 0.3), coverageRatio = 0.25 (< 0.5) => still cold start!
    assert.equal(res.isColdStart, true);
    assert.equal(res.reasonCode, "LOW_CONCEPT_COVERAGE");
});

// 5. Broad coverage, insufficient evidence -> INSUFFICIENT_EVIDENCE (isColdStart=false AND policy)
test("5. reports INSUFFICIENT_EVIDENCE when coverage >= 0.5 but evidence sufficiency < 0.3", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [ans("q-c1-1", 1), ans("q-c2-1", 2)],
    });
    assert.equal(res.coveredConceptCount, 2); // 0.5 >= 0.5
    assert.equal(res.evidenceSufficientConceptCount, 0); // 0.0 < 0.3
    assert.equal(res.isColdStart, false);
    assert.equal(res.reasonCode, "INSUFFICIENT_EVIDENCE");
    assert.deepEqual(res.recommendedDiagnosticConceptIds, []);
});

// 6. Sufficient history -> SUFFICIENT_HISTORY, no diagnostic recs
test("6. reports SUFFICIENT_HISTORY and empty diagnostics when both thresholds are met", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [
            ans("q-c1-1", 1),
            ans("q-c1-2", 2),
            ans("q-c2-1", 3),
            ans("q-c2-2", 4),
        ],
    });
    assert.equal(res.isColdStart, false);
    assert.equal(res.reasonCode, "SUFFICIENT_HISTORY");
    assert.equal(res.coveredConceptCount, 2);
    assert.equal(res.evidenceSufficientConceptCount, 2);
    assert.deepEqual(res.recommendedDiagnosticConceptIds, []);
});

// 7. Empty concept collection
test("7. handles empty concept collection cleanly", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: [],
        questions: [],
        answers: [],
    });
    assert.equal(res.isColdStart, true);
    assert.equal(res.reasonCode, "NO_HISTORY");
    assert.equal(res.totalConceptCount, 0);
    assert.deepEqual(res.recommendedDiagnosticConceptIds, []);
});

// 8. Explicit target scope
test("8. scopes counts and diagnostics strictly to targetConceptIds", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [ans("q-c3-1", 1)], // out of scope
        targetConceptIds: ["c-1", "c-2"],
    });
    assert.equal(res.totalConceptCount, 2);
    assert.equal(res.observedAnswerCount, 0);
    assert.equal(res.coveredConceptCount, 0);
    assert.deepEqual(res.recommendedDiagnosticConceptIds, ["c-1"]);
});

// 9. Empty target scope throws RangeError
test("9. rejects explicit empty targetConceptIds with RangeError", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [],
                targetConceptIds: [],
            }),
        RangeError,
    );
});

// 10. Unknown target concept rejected
test("10. rejects unknown targetConceptIds", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [],
                targetConceptIds: ["c-missing"],
            }),
        /unknown conceptId/,
    );
});

// 11. Duplicate target IDs rejected
test("11. rejects duplicate targetConceptIds", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [],
                targetConceptIds: ["c-1", "c-1"],
            }),
        /Duplicate conceptId/,
    );
});

// 12. Duplicate concept IDs rejected
test("12. rejects duplicate concept IDs", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: [
                    { id: "c-1", name: "A", prerequisiteIds: [] },
                    { id: "c-1", name: "B", prerequisiteIds: [] },
                ],
                questions: [],
                answers: [],
            }),
        /Duplicate concept id/,
    );
});

// 13. Unknown prerequisite rejected
test("13. rejects unknown prerequisites", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: [{ id: "c-1", name: "A", prerequisiteIds: ["missing"] }],
                questions: [],
                answers: [],
            }),
        /unknown prerequisite/,
    );
});

// 14. Duplicate prerequisites rejected
test("14. rejects duplicate prerequisites on a concept", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: [
                    { id: "c-1", name: "A", prerequisiteIds: [] },
                    { id: "c-2", name: "B", prerequisiteIds: ["c-1", "c-1"] },
                ],
                questions: [],
                answers: [],
            }),
        /Duplicate prerequisite/,
    );
});

// 15. Self-dependency rejected
test("15. rejects self-dependency in concepts", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: [{ id: "c-1", name: "A", prerequisiteIds: ["c-1"] }],
                questions: [],
                answers: [],
            }),
        /Self-dependency/,
    );
});

// 16. Cyclic prerequisite graph rejected
test("16. rejects cyclic prerequisite graph", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: [
                    { id: "a", name: "A", prerequisiteIds: ["b"] },
                    { id: "b", name: "B", prerequisiteIds: ["a"] },
                ],
                questions: [],
                answers: [],
            }),
        /Circular prerequisite/,
    );
});

// 17. Prerequisite-ready concept selection across independent roots
test("17. prefers prerequisite-ready roots in deterministic code-point order", () => {
    const concepts: Concept[] = [
        { id: "c-b", name: "B", prerequisiteIds: [] },
        { id: "c-a", name: "A", prerequisiteIds: [] },
        { id: "c-c", name: "C", prerequisiteIds: ["c-a"] },
        { id: "c-d", name: "D", prerequisiteIds: [] },
    ];
    const res = detectColdStart({
        studentId: "s-1",
        concepts,
        questions: [],
        answers: [],
    });
    assert.deepEqual(res.recommendedDiagnosticConceptIds, ["c-a", "c-b", "c-d"]);
});

// 18. Downstream concept blocked by unobserved prerequisite
test("18. ranks unobserved root ahead of blocked downstream concept", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [],
    });
    assert.equal(res.recommendedDiagnosticConceptIds[0], "c-1");
    assert.equal(res.recommendedDiagnosticConceptIds.includes("c-4"), false);
});

// 19. Multi-concept question counts toward coverage
test("19. multi-concept question counts both concepts as covered", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [ans("q-multi", 1)],
    });
    assert.equal(res.coveredConceptCount, 2);
});

// 20. Multi-concept question does NOT count as independent per-concept evidence
test("20. multi-concept question does not inflate evidenceSufficientConceptCount", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [ans("q-multi", 1), ans("q-multi", 2)],
    });
    assert.equal(res.coveredConceptCount, 2);
    assert.equal(res.evidenceSufficientConceptCount, 0);
    assert.equal(res.reasonCode, "INSUFFICIENT_EVIDENCE");
});

// 21. Duplicate answer record rejected
test("21. rejects duplicate exact answer records", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [ans("q-c1-1", 1), ans("q-c1-1", 1)],
            }),
        /Duplicate answer record/,
    );
});

// 22. Wrong student answers rejected
test("22. rejects answers belonging to another student", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [ans("q-c1-1", 1, true, "s-other")],
            }),
        /Mixed studentId/,
    );
});

// 23. Unknown question reference rejected
test("23. rejects answers referencing unknown questionId", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [ans("q-missing", 1)],
            }),
        /unknown questionId/,
    );
});

// 24. Duplicate previousKnowledge records rejected
test("24. rejects duplicate previousKnowledge records", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [],
                previousKnowledge: [know("c-1", 2, 1), know("c-1", 3, 2)],
            }),
        /Duplicate previousKnowledge/,
    );
});

// 25. Invalid evidence counts in previousKnowledge rejected
test("25. rejects negative or inconsistent attempt counts in previousKnowledge", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [],
                previousKnowledge: [know("c-1", -1, 0)],
            }),
        RangeError,
    );
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [],
                previousKnowledge: [know("c-1", 2, 3)],
            }),
        RangeError,
    );
});

// 26. Invalid configuration rejected
test("26. rejects invalid COLD_START_PARAMS configuration", () => {
    const mutable = COLD_START_PARAMS as unknown as Record<string, unknown>;
    const original = mutable.minConceptCoverageRatio;
    try {
        mutable.minConceptCoverageRatio = 1.5;
        assert.throws(
            () =>
                detectColdStart({
                    studentId: "s-1",
                    concepts: baseConcepts,
                    questions: baseQuestions,
                    answers: [],
                }),
            RangeError,
        );
    } finally {
        mutable.minConceptCoverageRatio = original;
    }
});

// 27. Input immutability
test("27. does not mutate input concepts, questions, answers, or previousKnowledge", () => {
    const conceptsCopy = structuredClone(baseConcepts);
    const questionsCopy = structuredClone(baseQuestions);
    const answers = [ans("q-c1-1", 1)];
    const answersCopy = structuredClone(answers);
    const prev = [know("c-2", 1, 1)];
    const prevCopy = structuredClone(prev);

    detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers,
        previousKnowledge: prev,
    });

    assert.deepEqual(baseConcepts, conceptsCopy);
    assert.deepEqual(baseQuestions, questionsCopy);
    assert.deepEqual(answers, answersCopy);
    assert.deepEqual(prev, prevCopy);
});

// 28. Determinism under shuffled input
test("28. produces identical output under shuffled input arrays", () => {
    const answers = [ans("q-c1-1", 1), ans("q-c2-1", 2)];
    const r1 = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers,
    });
    const r2 = detectColdStart({
        studentId: "s-1",
        concepts: [...baseConcepts].reverse(),
        questions: [...baseQuestions].reverse(),
        answers: [...answers].reverse(),
    });
    assert.deepEqual(r1, r2);
});

// 29. Maximum diagnostic concept limit respected
test("29. caps recommendedDiagnosticConceptIds at maxDiagnosticConcepts", () => {
    const manyRoots: Concept[] = [
        { id: "c-1", name: "1", prerequisiteIds: [] },
        { id: "c-2", name: "2", prerequisiteIds: [] },
        { id: "c-3", name: "3", prerequisiteIds: [] },
        { id: "c-4", name: "4", prerequisiteIds: [] },
        { id: "c-5", name: "5", prerequisiteIds: [] },
    ];
    const res = detectColdStart({
        studentId: "s-1",
        concepts: manyRoots,
        questions: [],
        answers: [],
    });
    assert.equal(
        res.recommendedDiagnosticConceptIds.length,
        COLD_START_PARAMS.maxDiagnosticConcepts,
    );
    assert.deepEqual(res.recommendedDiagnosticConceptIds, ["c-1", "c-2", "c-3"]);
});

// 30. Previous knowledge satisfies sufficiency without new answers
test("30. recognizes SUFFICIENT_HISTORY from valid previousKnowledge alone", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [],
        previousKnowledge: [know("c-1", 3, 2), know("c-2", 2, 1)],
    });
    assert.equal(res.isColdStart, false);
    assert.equal(res.reasonCode, "SUFFICIENT_HISTORY");
    assert.equal(res.coveredConceptCount, 2);
    assert.equal(res.evidenceSufficientConceptCount, 2);
    assert.deepEqual(res.recommendedDiagnosticConceptIds, []);
});

// 31. Invalid responseTimeMs / Date rejected
test("31. rejects negative responseTimeMs and invalid Date in answers", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [ans("q-c1-1", 1, true, "s-1", -10)],
            }),
        RangeError,
    );
    assert.throws(
        () =>
            detectColdStart({
                studentId: "s-1",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [
                    {
                        ...ans("q-c1-1", 1),
                        answeredAt: new Date("invalid"),
                    },
                ],
            }),
        /answeredAt/,
    );
});

// 32. Invalid studentId rejected
test("32. rejects empty studentId", () => {
    assert.throws(
        () =>
            detectColdStart({
                studentId: "   ",
                concepts: baseConcepts,
                questions: baseQuestions,
                answers: [],
            }),
        RangeError,
    );
});

// 33. Unobserved out-of-scope prerequisite blocks diagnostic recommendation (returns [])
test("33. returns empty diagnostics when scoped concept is blocked by unobserved out-of-scope prerequisite", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [],
        targetConceptIds: ["c-2", "c-3"], // c-1 (out of scope) is unobserved!
    });
    assert.equal(res.isColdStart, true);
    assert.equal(res.reasonCode, "NO_HISTORY");
    assert.equal(res.totalConceptCount, 2);
    assert.deepEqual(res.recommendedDiagnosticConceptIds, []);
});

// 34. Observed out-of-scope prerequisite unblocks scoped concept without entering output
test("34. unblocks scoped concept when out-of-scope prerequisite has observed evidence", () => {
    const res = detectColdStart({
        studentId: "s-1",
        concepts: baseConcepts,
        questions: baseQuestions,
        answers: [ans("q-c1-1", 1)], // c-1 observed outside target scope
        targetConceptIds: ["c-2", "c-3"],
    });
    assert.equal(res.isColdStart, true);
    assert.equal(res.coveredConceptCount, 0); // denominator/coverage stays scoped!
    assert.equal(res.totalConceptCount, 2);
    assert.deepEqual(res.recommendedDiagnosticConceptIds, ["c-2"]);
    assert.equal(res.recommendedDiagnosticConceptIds.includes("c-1"), false);
});

// 35. Evidence sufficiency met while coverage < threshold does NOT report SUFFICIENT_HISTORY
test("35. reports LOW_CONCEPT_COVERAGE (not SUFFICIENT_HISTORY) when sufficiency >= 0.3 but coverage < 0.5", () => {
    const tenConcepts: Concept[] = Array.from({ length: 10 }, (_, i) => ({
        id: `k-${i}`,
        name: `K ${i}`,
        prerequisiteIds: [],
    }));
    const prev = [know("k-0", 2, 1), know("k-1", 2, 1), know("k-2", 2, 1)]; // 3/10 = 0.30
    const res = detectColdStart({
        studentId: "s-1",
        concepts: tenConcepts,
        questions: [],
        answers: [],
        previousKnowledge: prev,
    });
    assert.equal(res.coveredConceptCount, 3);
    assert.equal(res.evidenceSufficientConceptCount, 3);
    assert.equal(res.isColdStart, false); // AND-based policy
    assert.equal(res.reasonCode, "LOW_CONCEPT_COVERAGE");
    assert.match(res.reason, /not SUFFICIENT_HISTORY/i);
});

// 36. Collision-safe JSON signature avoids false duplicate detection on separator chars
test("36. JSON answer signature prevents collision when IDs contain pipe characters", () => {
    const pipeQuestions: Question[] = [
        q("b|c", [{ conceptId: "c-1", weight: 1 }]),
        q("c", [{ conceptId: "c-1", weight: 1 }]),
    ];
    const r1 = detectColdStart({
        studentId: "a",
        concepts: baseConcepts,
        questions: pipeQuestions,
        answers: [ans("b|c", 1, true, "a", 1000)],
    });
    const r2 = detectColdStart({
        studentId: "a|b",
        concepts: baseConcepts,
        questions: pipeQuestions,
        answers: [ans("c", 1, true, "a|b", 1000)],
    });
    assert.equal(r1.observedAnswerCount, 1);
    assert.equal(r2.observedAnswerCount, 1);
});

console.log(`\nCold Start Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
