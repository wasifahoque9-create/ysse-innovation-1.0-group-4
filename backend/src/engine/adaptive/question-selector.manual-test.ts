import assert from "node:assert/strict";
import type { Concept, KnowledgeGap } from "../types/engine.types";
import {
    selectNextQuestion,
    type SelectableQuestion,
} from "./question-selector";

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
    { id: "c-1", name: "Concept 1", prerequisiteIds: [] },
    { id: "c-2", name: "Concept 2", prerequisiteIds: ["c-1"] },
    { id: "c-3", name: "Concept 3", prerequisiteIds: ["c-2"] },
];

const gaps: KnowledgeGap[] = [
    {
        conceptId: "c-1",
        masteryProbability: 0.25,
        gapSeverity: "HIGH",
        evidenceCount: 3,
        hasSufficientEvidence: true,
    },
    {
        conceptId: "c-2",
        masteryProbability: 0.55,
        gapSeverity: "MEDIUM",
        evidenceCount: 2,
        hasSufficientEvidence: true,
    },
    {
        conceptId: "c-3",
        masteryProbability: 0.9,
        gapSeverity: "LOW",
        evidenceCount: 4,
        hasSufficientEvidence: true,
    },
];

const q = (
    id: string,
    difficulty: SelectableQuestion["difficulty"],
    conceptMappings: SelectableQuestion["conceptMappings"],
    status: SelectableQuestion["status"] = "ACTIVE",
): SelectableQuestion => ({
    id,
    type: "MCQ",
    difficulty,
    status,
    conceptMappings,
});

// 1. Exact concept and difficulty match
test("selects exact match for highest-priority concept and preferred difficulty", () => {
    const res = selectNextQuestion({
        questions: [
            q("q-c2-med", "MEDIUM", [{ conceptId: "c-2", weight: 1 }]),
            q("q-c1-med", "MEDIUM", [{ conceptId: "c-1", weight: 1 }]),
        ],
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
    });
    assert.equal(res.selectionTier, "TARGET_CONCEPT_PREFERRED_DIFFICULTY");
    assert.equal(res.selectedQuestion?.id, "q-c1-med");
    assert.equal(res.matchedConceptId, "c-1");
});

// 2. Next-ranked concept preferred difficulty beats earlier concept fallback!
test("checks preferred difficulty of next-ranked concept before earlier concept fallback", () => {
    const res = selectNextQuestion({
        questions: [
            q("q-c1-easy", "EASY", [{ conceptId: "c-1", weight: 1 }]),  // c-1 fallback
            q("q-c2-med", "MEDIUM", [{ conceptId: "c-2", weight: 1 }]), // c-2 exact preferred!
        ],
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
    });
    assert.equal(res.selectionTier, "TARGET_CONCEPT_PREFERRED_DIFFICULTY");
    assert.equal(res.selectedQuestion?.id, "q-c2-med");
    assert.equal(res.matchedConceptId, "c-2");
});

// 3. Same-concept difficulty fallback ordered by proximity (EASY before HARD tie-break)
test("falls back by difficulty proximity when no target has preferred difficulty", () => {
    const res = selectNextQuestion({
        questions: [
            q("q-c1-hard", "HARD", [{ conceptId: "c-1", weight: 1 }]),
            q("q-c1-easy", "EASY", [{ conceptId: "c-1", weight: 1 }]),
        ],
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
    });
    assert.equal(res.selectionTier, "TARGET_CONCEPT_DIFFICULTY_FALLBACK");
    assert.equal(res.selectedQuestion?.id, "q-c1-easy");
    assert.equal(res.matchedConceptId, "c-1");
});

// 4. Multi-concept question handling prefers higher normalized weight for matched concept
test("prefers higher normalized weight for matched concept in multi-concept questions", () => {
    const res = selectNextQuestion({
        questions: [
            q("q-weak-match", "MEDIUM", [
                { conceptId: "c-1", weight: 1 },
                { conceptId: "c-3", weight: 3 },
            ]), // normalized weight for c-1 = 0.25
            q("q-strong-match", "MEDIUM", [
                { conceptId: "c-1", weight: 3 },
                { conceptId: "c-3", weight: 1 },
            ]), // normalized weight for c-1 = 0.75
        ],
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
    });
    assert.equal(res.selectedQuestion?.id, "q-strong-match");
    assert.equal(res.selectedQuestion?.conceptMappings.length, 2);
});

// 5. Previously attempted & non-ACTIVE questions excluded
test("excludes previously attempted, DRAFT, and RETIRED questions", () => {
    const res = selectNextQuestion({
        questions: [
            q("q-draft", "MEDIUM", [{ conceptId: "c-1", weight: 1 }], "DRAFT"),
            q("q-retired", "MEDIUM", [{ conceptId: "c-1", weight: 1 }], "RETIRED"),
            q("q-used", "MEDIUM", [{ conceptId: "c-1", weight: 1 }], "ACTIVE"),
            q("q-fresh", "MEDIUM", [{ conceptId: "c-2", weight: 1 }], "ACTIVE"),
        ],
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: ["q-used"],
    });
    assert.equal(res.selectedQuestion?.id, "q-fresh");
});

// 6. Course-level fallback when target concepts are exhausted
test("uses course-level fallback when target concepts have no available questions", () => {
    const res = selectNextQuestion({
        questions: [
            q("q-c3-hard", "HARD", [{ conceptId: "c-3", weight: 1 }]),
        ],
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
        targetConceptIds: ["c-1", "c-2"],
    });
    assert.equal(res.selectionTier, "COURSE_FALLBACK");
    assert.equal(res.matchedConceptId, null);
    assert.equal(res.selectedQuestion?.id, "q-c3-hard");
});

// 7. Empty question pool & exhausted pool
test("returns safe NONE result when pool is empty or all questions attempted", () => {
    const empty = selectNextQuestion({
        questions: [],
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "EASY",
        attemptedQuestionIds: [],
    });
    assert.equal(empty.selectionTier, "NONE");
    assert.equal(empty.selectedQuestion, null);

    const exhausted = selectNextQuestion({
        questions: [q("q-1", "EASY", [{ conceptId: "c-1", weight: 1 }])],
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "EASY",
        attemptedQuestionIds: ["q-1"],
    });
    assert.equal(exhausted.selectionTier, "NONE");
    assert.equal(exhausted.selectedQuestion, null);
});

// 8. Validation: duplicate IDs, invalid mappings, invalid weights
test("rejects duplicate IDs, unknown concepts, duplicate mappings, and invalid weights", () => {
    assert.throws(
        () =>
            selectNextQuestion({
                questions: [
                    q("q-dup", "EASY", [{ conceptId: "c-1", weight: 1 }]),
                    q("q-dup", "MEDIUM", [{ conceptId: "c-2", weight: 1 }]),
                ],
                concepts,
                knowledgeGaps: gaps,
                preferredDifficulty: "EASY",
                attemptedQuestionIds: [],
            }),
        /Duplicate question id/,
    );
    assert.throws(
        () =>
            selectNextQuestion({
                questions: [q("q-bad", "EASY", [{ conceptId: "c-missing", weight: 1 }])],
                concepts,
                knowledgeGaps: gaps,
                preferredDifficulty: "EASY",
                attemptedQuestionIds: [],
            }),
        /unknown conceptId/,
    );
    assert.throws(
        () =>
            selectNextQuestion({
                questions: [
                    q("q-dup-map", "EASY", [
                        { conceptId: "c-1", weight: 1 },
                        { conceptId: "c-1", weight: 2 },
                    ]),
                ],
                concepts,
                knowledgeGaps: gaps,
                preferredDifficulty: "EASY",
                attemptedQuestionIds: [],
            }),
        /Duplicate concept mapping/,
    );
    assert.throws(
        () =>
            selectNextQuestion({
                questions: [q("q-bad-w", "EASY", [{ conceptId: "c-1", weight: 0 }])],
                concepts,
                knowledgeGaps: gaps,
                preferredDifficulty: "EASY",
                attemptedQuestionIds: [],
            }),
        RangeError,
    );
});

// 9. Determinism, immutability, and correctAnswer never exposed
test("is deterministic, preserves input immutability, and never exposes correctAnswer", () => {
    const questions = [
        q("q-b", "MEDIUM", [{ conceptId: "c-1", weight: 1 }]),
        q("q-a", "MEDIUM", [{ conceptId: "c-1", weight: 1 }]),
    ];
    const snapshot = structuredClone(questions);
    const r1 = selectNextQuestion({
        questions,
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
    });
    const r2 = selectNextQuestion({
        questions: [...questions].reverse(),
        concepts: [...concepts].reverse(),
        knowledgeGaps: [...gaps].reverse(),
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
    });

    assert.deepEqual(r1, r2);
    assert.equal(r1.selectedQuestion?.id, "q-a");
    assert.equal("correctAnswer" in (r1.selectedQuestion ?? {}), false);
    assert.deepEqual(questions, snapshot);
});

// 10. Invalid question type rejected
test("rejects unsupported question type", () => {
    const badQuestion: SelectableQuestion = {
        ...q("q-bad-type", "EASY", [{ conceptId: "c-1", weight: 1 }]),
        type: "ESSAY" as unknown as SelectableQuestion["type"],
    };
    assert.throws(
        () =>
            selectNextQuestion({
                questions: [badQuestion],
                concepts,
                knowledgeGaps: gaps,
                preferredDifficulty: "EASY",
                attemptedQuestionIds: [],
            }),
        RangeError,
    );
});

// 11. Invalid hasSufficientEvidence rejected
test("rejects non-boolean hasSufficientEvidence", () => {
    const badGap: KnowledgeGap = {
        ...gaps[0]!,
        hasSufficientEvidence: "true" as unknown as boolean,
    };
    assert.throws(
        () =>
            selectNextQuestion({
                questions: [q("q-1", "EASY", [{ conceptId: "c-1", weight: 1 }])],
                concepts,
                knowledgeGaps: [badGap],
                preferredDifficulty: "EASY",
                attemptedQuestionIds: [],
            }),
        TypeError,
    );
});

// 12. Explicit null mastery vs zero mastery ranking
test("ranks observed 0.0 mastery ahead of null mastery within same severity", () => {
    const sameSeverityGaps: KnowledgeGap[] = [
        {
            conceptId: "c-1",
            masteryProbability: null,
            gapSeverity: "INSUFFICIENT_EVIDENCE",
            evidenceCount: 0,
            hasSufficientEvidence: false,
        },
        {
            conceptId: "c-2",
            masteryProbability: 0,
            gapSeverity: "INSUFFICIENT_EVIDENCE",
            evidenceCount: 1,
            hasSufficientEvidence: false,
        },
    ];
    const res = selectNextQuestion({
        questions: [
            q("q-null", "EASY", [{ conceptId: "c-1", weight: 1 }]),
            q("q-zero", "EASY", [{ conceptId: "c-2", weight: 1 }]),
        ],
        concepts,
        knowledgeGaps: sameSeverityGaps,
        preferredDifficulty: "EASY",
        attemptedQuestionIds: [],
    });
    assert.equal(res.matchedConceptId, "c-2");
    assert.equal(res.selectedQuestion?.id, "q-zero");
});

// 13. Course-level fallback determinism (proximity -> lower difficulty -> question.id)
test("course-level fallback is deterministic across input orders", () => {
    const pool = [
        q("q-z-easy", "EASY", [{ conceptId: "c-3", weight: 1 }]),
        q("q-a-hard", "HARD", [{ conceptId: "c-3", weight: 1 }]),
        q("q-a-easy", "EASY", [{ conceptId: "c-3", weight: 1 }]),
    ];
    const r1 = selectNextQuestion({
        questions: pool,
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
        targetConceptIds: ["c-1", "c-2"],
    });
    const r2 = selectNextQuestion({
        questions: [...pool].reverse(),
        concepts,
        knowledgeGaps: gaps,
        preferredDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
        targetConceptIds: ["c-1", "c-2"],
    });
    assert.equal(r1.selectionTier, "COURSE_FALLBACK");
    assert.equal(r1.selectedQuestion?.id, "q-a-easy");
    assert.deepEqual(r1, r2);
});

console.log(`\nQuestion Selector Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
