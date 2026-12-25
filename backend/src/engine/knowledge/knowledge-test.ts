import assert from "node:assert/strict";
import { runBKT } from "../bkt/bkt-engine";
import { DEFAULT_BKT_PARAMS } from "../config/algorithm-params";
import type {
    Concept,
    Question,
    StudentAnswer,
    StudentKnowledge,
} from "../types/engine.types";
import {
    buildConceptMappingIndex,
    mapAnswersToConcepts,
} from "./concept-mapper";
import { detectKnowledgeGaps } from "./gap-detector";
import {
    buildPrerequisiteGraph,
    getTopologicalOrder,
} from "./prerequisite-graph";

let passed = 0;
let failed = 0;

const test = (suite: string, name: string, fn: () => void): void => {
    try {
        fn();
        console.log(`PASS [${suite}]: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL [${suite}]: ${name}`);
        console.error(err);
        failed += 1;
    }
};

/* =========================================
   SHARED FIXTURES
========================================= */

const FIXED_DATE = new Date("2026-12-24T12:00:00.000Z");

const baseConcepts: Concept[] = [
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

const makeAnswer = (overrides: Partial<StudentAnswer> = {}): StudentAnswer => ({
    studentId: "s-1",
    questionId: "q-1",
    isCorrect: true,
    responseTimeMs: 1200,
    answeredAt: new Date(FIXED_DATE.getTime()),
    ...overrides,
});

const makeKnowledge = (
    conceptId: string,
    probMastery: number,
    totalAttempts: number,
    correctAttempts: number,
    studentId = "s-1",
): StudentKnowledge => ({
    studentId,
    conceptId,
    bktModel: {
        ...DEFAULT_BKT_PARAMS,
        probMastery,
    },
    totalAttempts,
    correctAttempts,
    updatedAt: new Date(FIXED_DATE.getTime()),
});

/* =========================================
   1. CONCEPT MAPPER (10 TESTS)
========================================= */

test("concept-mapper", "maps a single-concept question accurately", () => {
    const index = buildConceptMappingIndex([singleQuestion], baseConcepts);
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

test("concept-mapper", "maps a multi-concept question with normalized weights", () => {
    const index = buildConceptMappingIndex([multiQuestion], baseConcepts);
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

test("concept-mapper", "rejects duplicate question IDs", () => {
    assert.throws(
        () =>
            buildConceptMappingIndex(
                [singleQuestion, { ...singleQuestion }],
                baseConcepts,
            ),
        /Duplicate question id/,
    );
});

test("concept-mapper", "rejects duplicate concept mapping inside a question", () => {
    const badQuestion: Question = {
        ...singleQuestion,
        id: "q-dup",
        conceptMappings: [
            { conceptId: "c-linear", weight: 1 },
            { conceptId: "c-linear", weight: 2 },
        ],
    };
    assert.throws(
        () => buildConceptMappingIndex([badQuestion], baseConcepts),
        /Duplicate concept mapping/,
    );
});

test("concept-mapper", "rejects unknown concept reference", () => {
    const badQuestion: Question = {
        ...singleQuestion,
        id: "q-unknown-c",
        conceptMappings: [{ conceptId: "c-missing", weight: 1 }],
    };
    assert.throws(
        () => buildConceptMappingIndex([badQuestion], baseConcepts),
        /unknown conceptId/,
    );
});

test("concept-mapper", "rejects zero, negative, and non-finite weights", () => {
    for (const badWeight of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
        const badQuestion: Question = {
            ...singleQuestion,
            id: "q-bad-w",
            conceptMappings: [{ conceptId: "c-linear", weight: badWeight }],
        };
        assert.throws(
            () => buildConceptMappingIndex([badQuestion], baseConcepts),
            RangeError,
        );
    }
});

test("concept-mapper", "rejects answer referencing unknown questionId", () => {
    const index = buildConceptMappingIndex([singleQuestion], baseConcepts);
    assert.throws(
        () => mapAnswersToConcepts([makeAnswer({ questionId: "q-missing" })], index),
        /unknown questionId/,
    );
});

test("concept-mapper", "rejects invalid student answer fields", () => {
    const index = buildConceptMappingIndex([singleQuestion], baseConcepts);

    assert.throws(
        () => mapAnswersToConcepts([makeAnswer({ studentId: "   " })], index),
        RangeError,
    );
    assert.throws(
        () =>
            mapAnswersToConcepts(
                [makeAnswer({ isCorrect: "yes" as unknown as boolean })],
                index,
            ),
        TypeError,
    );
    assert.throws(
        () => mapAnswersToConcepts([makeAnswer({ responseTimeMs: -10 })], index),
        RangeError,
    );
    assert.throws(
        () => mapAnswersToConcepts([makeAnswer({ responseTimeMs: Number.NaN })], index),
        RangeError,
    );
    assert.throws(
        () =>
            mapAnswersToConcepts(
                [makeAnswer({ answeredAt: new Date("invalid") })],
                index,
            ),
        /Invalid answers\[0\]\.answeredAt/,
    );
});

test("concept-mapper", "clones returned answer and Date safely", () => {
    const index = buildConceptMappingIndex([singleQuestion], baseConcepts);
    const original = makeAnswer();
    const originalTime = original.answeredAt.getTime();
    const [mapped] = mapAnswersToConcepts([original], index);
    assert.ok(mapped);

    original.isCorrect = false;
    original.answeredAt.setTime(0);

    assert.equal(mapped.answer.isCorrect, true);
    assert.equal(mapped.answer.answeredAt.getTime(), originalTime);
});

test("concept-mapper", "produces deterministic ordering for different input orders", () => {
    const indexA = buildConceptMappingIndex(
        [multiQuestion, singleQuestion],
        baseConcepts,
    );
    const indexB = buildConceptMappingIndex(
        [singleQuestion, multiQuestion],
        baseConcepts,
    );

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

/* =========================================
   2. PREREQUISITE GRAPH (14 TESTS)
========================================= */

test("prerequisite-graph", "handles empty graph cleanly", () => {
    const graph = buildPrerequisiteGraph([]);
    assert.equal(graph.conceptsById.size, 0);
    assert.equal(graph.prerequisitesByConcept.size, 0);
    assert.equal(graph.dependentsByConcept.size, 0);
    assert.deepEqual(graph.topologicalOrder, []);
});

test("prerequisite-graph", "handles single concept graph", () => {
    const graph = buildPrerequisiteGraph([
        { id: "c-only", name: "Only Concept", prerequisiteIds: [] },
    ]);
    assert.deepEqual(graph.topologicalOrder, ["c-only"]);
    assert.deepEqual(graph.prerequisitesByConcept.get("c-only"), []);
    assert.deepEqual(graph.dependentsByConcept.get("c-only"), []);
});

test("prerequisite-graph", "orders a valid linear prerequisite chain", () => {
    const concepts: Concept[] = [
        { id: "c-word", name: "Word Problems", prerequisiteIds: ["c-balance"] },
        { id: "c-linear", name: "Linear Equations", prerequisiteIds: [] },
        { id: "c-balance", name: "Equation Balancing", prerequisiteIds: ["c-linear"] },
    ];
    const graph = buildPrerequisiteGraph(concepts);
    assert.deepEqual(graph.topologicalOrder, ["c-linear", "c-balance", "c-word"]);
    assert.deepEqual(graph.dependentsByConcept.get("c-linear"), ["c-balance"]);
    assert.deepEqual(graph.prerequisitesByConcept.get("c-word"), ["c-balance"]);
});

test("prerequisite-graph", "handles multiple prerequisites in a diamond graph", () => {
    const concepts: Concept[] = [
        { id: "d", name: "D", prerequisiteIds: ["c", "b"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "c", name: "C", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    assert.deepEqual(getTopologicalOrder(concepts), ["a", "b", "c", "d"]);
});

test("prerequisite-graph", "handles disconnected concepts deterministically", () => {
    const concepts: Concept[] = [
        { id: "z", name: "Z", prerequisiteIds: [] },
        { id: "m", name: "M", prerequisiteIds: [] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    assert.deepEqual(getTopologicalOrder(concepts), ["a", "b", "m", "z"]);
});

test("prerequisite-graph", "produces deterministic order across shuffled inputs", () => {
    const input1: Concept[] = [
        { id: "d", name: "D", prerequisiteIds: ["c", "b"] },
        { id: "c", name: "C", prerequisiteIds: ["a"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    const input2: Concept[] = [
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
        { id: "d", name: "D", prerequisiteIds: ["b", "c"] },
        { id: "c", name: "C", prerequisiteIds: ["a"] },
    ];
    assert.deepEqual(getTopologicalOrder(input1), getTopologicalOrder(input2));
});

test("prerequisite-graph", "rejects duplicate concept IDs", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: [] },
        { id: "a", name: "A duplicate", prerequisiteIds: [] },
    ];
    assert.throws(() => buildPrerequisiteGraph(concepts), /Duplicate concept id/);
});

test("prerequisite-graph", "rejects unknown prerequisite references", () => {
    const concepts: Concept[] = [
        { id: "b", name: "B", prerequisiteIds: ["missing"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /unknown prerequisite "missing"/,
    );
});

test("prerequisite-graph", "rejects self-dependency", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: ["a"] },
    ];
    assert.throws(() => buildPrerequisiteGraph(concepts), /Self-dependency/);
});

test("prerequisite-graph", "rejects duplicate prerequisite entries on the same concept", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: [] },
        { id: "b", name: "B", prerequisiteIds: ["a", "a"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /Duplicate prerequisite/,
    );
});

test("prerequisite-graph", "detects simple 2-node cycle", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: ["b"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /Circular prerequisite dependency detected; blocked concepts \(in cycle or depending on a cycle\): a, b/,
    );
});

test("prerequisite-graph", "detects longer 4-node cycle", () => {
    const concepts: Concept[] = [
        { id: "root", name: "Root", prerequisiteIds: [] },
        { id: "a", name: "A", prerequisiteIds: ["d", "root"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "c", name: "C", prerequisiteIds: ["b"] },
        { id: "d", name: "D", prerequisiteIds: ["c"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /Circular prerequisite dependency detected; blocked concepts \(in cycle or depending on a cycle\): a, b, c, d/,
    );
});

test("prerequisite-graph", "reports both cycle members and downstream dependent as blocked", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: ["b"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "downstream", name: "Downstream", prerequisiteIds: ["b"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /Circular prerequisite dependency detected; blocked concepts \(in cycle or depending on a cycle\): a, b, downstream/,
    );
});

test("prerequisite-graph", "does not mutate input array or concept objects", () => {
    const prereqs = ["c", "b"];
    const d: Concept = { id: "d", name: "D", prerequisiteIds: prereqs };
    const input: Concept[] = [
        d,
        { id: "c", name: "C", prerequisiteIds: ["a"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    const graph = buildPrerequisiteGraph(input);

    assert.deepEqual(d.prerequisiteIds, ["c", "b"]);
    prereqs.push("x");
    assert.deepEqual(graph.conceptsById.get("d")?.prerequisiteIds, ["b", "c"]);
});

/* =========================================
   3. GAP DETECTOR (REGRESSION TESTS)
========================================= */

test("gap-detector", "returns INSUFFICIENT_EVIDENCE for missing record and zero attempts", () => {
    const gaps = detectKnowledgeGaps(
        [makeKnowledge("c-linear", 0.2, 0, 0)],
        ["c-linear", "c-missing"],
    );
    assert.deepEqual(gaps, [
        {
            conceptId: "c-linear",
            masteryProbability: null,
            gapSeverity: "INSUFFICIENT_EVIDENCE",
            evidenceCount: 0,
            hasSufficientEvidence: false,
        },
        {
            conceptId: "c-missing",
            masteryProbability: null,
            gapSeverity: "INSUFFICIENT_EVIDENCE",
            evidenceCount: 0,
            hasSufficientEvidence: false,
        },
    ]);
});

test("gap-detector", "keeps masteryProbability but flags INSUFFICIENT_EVIDENCE when attempts < minEvidence", () => {
    const [gap] = detectKnowledgeGaps(
        [makeKnowledge("c-linear", 0.25, 1, 0)],
        ["c-linear"],
    );
    assert.deepEqual(gap, {
        conceptId: "c-linear",
        masteryProbability: 0.25,
        gapSeverity: "INSUFFICIENT_EVIDENCE",
        evidenceCount: 1,
        hasSufficientEvidence: false,
    });
});

test("gap-detector", "classifies HIGH, MEDIUM, and LOW severities using configured thresholds", () => {
    const states: StudentKnowledge[] = [
        makeKnowledge("c-high", 0.35, 3, 1),
        makeKnowledge("c-med", 0.55, 2, 1),
        makeKnowledge("c-low", 0.85, 4, 4),
    ];
    const gaps = detectKnowledgeGaps(states, ["c-high", "c-med", "c-low", "c-high"]);
    assert.equal(gaps.length, 3);
    assert.equal(gaps[0]?.gapSeverity, "HIGH");
    assert.equal(gaps[1]?.gapSeverity, "MEDIUM");
    assert.equal(gaps[2]?.gapSeverity, "LOW");
    assert.equal(gaps.every((g) => g.hasSufficientEvidence), true);
});

test("gap-detector", "rejects malformed entries, null bktModel, mixed students, and duplicates", () => {
    assert.throws(
        () => detectKnowledgeGaps([null as unknown as StudentKnowledge], ["c-linear"]),
        TypeError,
    );
    assert.throws(
        () =>
            detectKnowledgeGaps(
                [
                    {
                        ...makeKnowledge("c-linear", 0.5, 2, 1),
                        bktModel: null as unknown as StudentKnowledge["bktModel"],
                    },
                ],
                ["c-linear"],
            ),
        TypeError,
    );
    assert.throws(
        () =>
            detectKnowledgeGaps(
                [
                    makeKnowledge("c-linear", 0.5, 2, 1, "s-1"),
                    makeKnowledge("c-balance", 0.5, 2, 1, "s-2"),
                ],
                ["c-linear"],
            ),
        /Mixed studentId/,
    );
    assert.throws(
        () =>
            detectKnowledgeGaps(
                [
                    makeKnowledge("c-linear", 0.5, 2, 1),
                    makeKnowledge("c-linear", 0.6, 3, 2),
                ],
                ["c-linear"],
            ),
        /Duplicate StudentKnowledge/,
    );
});

/* =========================================
   4. INTEGRATION TESTS (END-TO-END FLOW)
========================================= */

test("integration", "Question -> Concept mapping -> Student answer mapping", () => {
    const questions: Question[] = [singleQuestion, multiQuestion];
    const index = buildConceptMappingIndex(questions, baseConcepts);
    const mapped = mapAnswersToConcepts(
        [
            makeAnswer({ questionId: "q-1", isCorrect: true }),
            makeAnswer({ questionId: "q-2", isCorrect: false }),
        ],
        index,
    );

    assert.equal(mapped.length, 2);
    assert.equal(mapped[0]?.difficulty, "EASY");
    assert.equal(mapped[0]?.conceptLinks.length, 1);
    assert.equal(mapped[0]?.conceptLinks[0]?.conceptId, "c-linear");
    assert.equal(mapped[1]?.difficulty, "HARD");
    assert.equal(mapped[1]?.conceptLinks.length, 2);
});

test("integration", "Concept mapping -> BKT evidence -> Knowledge Gap Detection", () => {
    const questions: Question[] = [
        singleQuestion,
        {
            id: "q-3",
            conceptMappings: [{ conceptId: "c-linear", weight: 1 }],
            type: "MCQ",
            difficulty: "MEDIUM",
            correctAnswer: "C",
        },
        {
            id: "q-4",
            conceptMappings: [{ conceptId: "c-balance", weight: 1 }],
            type: "MCQ",
            difficulty: "MEDIUM",
            correctAnswer: "D",
        },
    ];
    const index = buildConceptMappingIndex(questions, baseConcepts);
    const mapped = mapAnswersToConcepts(
        [
            makeAnswer({ questionId: "q-1", isCorrect: true }),
            makeAnswer({ questionId: "q-3", isCorrect: true }),
            makeAnswer({ questionId: "q-4", isCorrect: false }),
        ],
        index,
    );

    // Group ONLY single-concept answers for strict standard BKT updates.
    const answersByConcept = new Map<string, boolean[]>();
    for (const item of mapped) {
        if (item.conceptLinks.length === 1) {
            const conceptId = item.conceptLinks[0]?.conceptId;
            if (conceptId !== undefined) {
                const list = answersByConcept.get(conceptId) ?? [];
                list.push(item.answer.isCorrect);
                answersByConcept.set(conceptId, list);
            }
        }
    }

    const knowledgeStates: StudentKnowledge[] = [];
    for (const [conceptId, results] of answersByConcept.entries()) {
        const result = runBKT({
            studentId: "s-1",
            conceptId,
            answers: results,
            now: FIXED_DATE,
        });
        knowledgeStates.push(result.knowledge);
    }

    const gaps = detectKnowledgeGaps(knowledgeStates, [
        "c-linear",
        "c-balance",
        "c-word",
    ]);

    assert.equal(gaps.length, 3);
    // 2 correct answers on c-linear => high mastery => LOW gap
    assert.equal(gaps[0]?.conceptId, "c-linear");
    assert.equal(gaps[0]?.hasSufficientEvidence, true);
    assert.equal(gaps[0]?.gapSeverity, "LOW");
    // Only 1 answer on c-balance => INSUFFICIENT_EVIDENCE
    assert.equal(gaps[1]?.conceptId, "c-balance");
    assert.equal(gaps[1]?.hasSufficientEvidence, false);
    assert.equal(gaps[1]?.gapSeverity, "INSUFFICIENT_EVIDENCE");
    // No answers on c-word => INSUFFICIENT_EVIDENCE with null mastery
    assert.equal(gaps[2]?.conceptId, "c-word");
    assert.equal(gaps[2]?.masteryProbability, null);
    assert.equal(gaps[2]?.gapSeverity, "INSUFFICIENT_EVIDENCE");
});

test("integration", "Prerequisite graph -> valid topological learning order for gaps", () => {
    const shuffledConcepts: Concept[] = [
        baseConcepts[2]!,
        baseConcepts[0]!,
        baseConcepts[1]!,
    ];
    const order = getTopologicalOrder(shuffledConcepts);
    const gaps = detectKnowledgeGaps([], order);

    assert.deepEqual(
        gaps.map((g) => g.conceptId),
        ["c-linear", "c-balance", "c-word"],
    );
    assert.equal(
        gaps.every((g) => g.gapSeverity === "INSUFFICIENT_EVIDENCE"),
        true,
    );
});

test("integration", "multi-concept question preserves weights without mutating inputs", () => {
    const inputQuestions: Question[] = [
        {
            id: "q-multi",
            conceptMappings: [
                { conceptId: "c-word", weight: 4 },
                { conceptId: "c-balance", weight: 1 },
            ],
            type: "MCQ",
            difficulty: "HARD",
            correctAnswer: "B",
        },
    ];
    const snapshot = structuredClone(inputQuestions);
    const index = buildConceptMappingIndex(inputQuestions, baseConcepts);
    const [mapped] = mapAnswersToConcepts(
        [makeAnswer({ questionId: "q-multi", isCorrect: true })],
        index,
    );

    assert.ok(mapped);
    assert.equal(mapped.conceptLinks.length, 2);
    assert.equal(mapped.conceptLinks[0]?.normalizedWeight, 0.2);
    assert.equal(mapped.conceptLinks[1]?.normalizedWeight, 0.8);
    assert.deepEqual(inputQuestions, snapshot);
});

console.log(`\nKnowledge Regression Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
