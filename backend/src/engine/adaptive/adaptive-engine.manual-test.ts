import assert from "node:assert/strict";
import { DEFAULT_BKT_PARAMS } from "../config/algorithm-params";
import type {
    Concept,
    StudentAnswer,
    StudentKnowledge,
} from "../types/engine.types";
import { toPrismaQuestionType } from "../adapters/prisma-question-type";
import { runAdaptiveEngine } from "./adaptive-engine";
import type { SelectableQuestion } from "./question-selector";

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
const NOW_DATE = new Date("2026-12-24T12:30:00.000Z");

const concepts: Concept[] = [
    { id: "c-1", name: "Linear Equations", prerequisiteIds: [] },
    { id: "c-2", name: "Balancing", prerequisiteIds: ["c-1"] },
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

const baseQuestions: SelectableQuestion[] = [
    q("q-c1-easy", "EASY", [{ conceptId: "c-1", weight: 1 }]),
    q("q-c1-med", "MEDIUM", [{ conceptId: "c-1", weight: 1 }]),
    q("q-c1-hard", "HARD", [{ conceptId: "c-1", weight: 1 }]),
    q("q-c2-easy", "EASY", [{ conceptId: "c-2", weight: 1 }]),
    q("q-c2-med", "MEDIUM", [{ conceptId: "c-2", weight: 1 }]),
    q("q-c2-hard", "HARD", [{ conceptId: "c-2", weight: 1 }]),
    q("q-multi", "MEDIUM", [
        { conceptId: "c-1", weight: 1 },
        { conceptId: "c-2", weight: 2 },
    ]),
];

const makeKnowledge = (
    conceptId: string,
    probMastery: number,
    totalAttempts: number,
    correctAttempts: number,
): StudentKnowledge => ({
    studentId: "s-1",
    conceptId,
    bktModel: { ...DEFAULT_BKT_PARAMS, probMastery },
    totalAttempts,
    correctAttempts,
    updatedAt: new Date(FIXED_DATE.getTime()),
});

const makeAnswer = (
    questionId: string,
    isCorrect: boolean,
    minuteOffset: number,
    responseTimeMs = 1200,
): StudentAnswer => ({
    studentId: "s-1",
    questionId,
    isCorrect,
    responseTimeMs,
    answeredAt: new Date(FIXED_DATE.getTime() + minuteOffset * 60_000),
});

// 1. Cold-start student receives initial difficulty EASY
test("cold-start student receives initial difficulty EASY", () => {
    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        currentDifficulty: null,
        attemptedQuestionIds: [],
        now: FIXED_DATE,
    });
    assert.equal(res.decision.mode, "COLD_START");
    assert.equal(res.decision.currentDifficulty, null);
    assert.equal(res.decision.nextDifficulty, "EASY");
    assert.equal(res.difficultyDecision.stepDirection, "INITIAL");
});

// 2. Historical attempts alone cannot trigger adaptation (no new answers => STAY)
test("historical attempts alone cannot trigger adaptation when no new answers exist", () => {
    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        previousKnowledge: [
            makeKnowledge("c-1", 0.92, 5, 5),
            makeKnowledge("c-2", 0.9, 5, 5),
        ],
        currentDifficulty: "EASY",
        attemptedQuestionIds: [],
        now: FIXED_DATE,
    });
    assert.equal(res.decision.mode, "ADAPTIVE");
    assert.equal(res.decision.nextDifficulty, "EASY");
    assert.equal(res.difficultyDecision.stepDirection, "STAY");
    assert.match(res.difficultyDecision.reason, /0\/2 required/);
});

// 3. New answers trigger upward one-level transition once minAttemptsBeforeAdapt met
test("new answers trigger EASY -> MEDIUM (never jumps to HARD)", () => {
    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        previousKnowledge: [
            makeKnowledge("c-1", 0.85, 3, 3),
            makeKnowledge("c-2", 0.8, 3, 3),
        ],
        newAnswers: [
            makeAnswer("q-c1-easy", true, 1),
            makeAnswer("q-c2-easy", true, 2),
        ],
        currentDifficulty: "EASY",
        attemptedQuestionIds: [],
        now: NOW_DATE,
    });
    assert.equal(res.decision.mode, "ADAPTIVE");
    assert.equal(res.decision.nextDifficulty, "MEDIUM");
    assert.equal(res.difficultyDecision.stepDirection, "UP");
    assert.equal(res.questionSelection.selectedQuestion?.difficulty, "MEDIUM");
});

// 4. New answers trigger downward one-level transition
test("new answers trigger HARD -> MEDIUM (never jumps to EASY)", () => {
    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        previousKnowledge: [
            makeKnowledge("c-1", 0.2, 4, 0),
            makeKnowledge("c-2", 0.2, 4, 0),
        ],
        newAnswers: [
            makeAnswer("q-c1-hard", false, 1),
            makeAnswer("q-c2-hard", false, 2),
        ],
        currentDifficulty: "HARD",
        attemptedQuestionIds: [],
        now: NOW_DATE,
    });
    assert.equal(res.decision.mode, "ADAPTIVE");
    assert.equal(res.decision.nextDifficulty, "MEDIUM");
    assert.equal(res.difficultyDecision.stepDirection, "DOWN");
});

// 5. Out-of-scope concept history & answers do not influence scoped difficulty decision
test("out-of-scope concept answers do not trigger adaptation for targetConceptIds", () => {
    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        previousKnowledge: [
            makeKnowledge("c-1", 0.9, 5, 5),
            makeKnowledge("c-2", 0.1, 5, 0),
        ],
        newAnswers: [
            makeAnswer("q-c2-easy", false, 1), // out of scope!
            makeAnswer("q-c2-med", false, 2),  // out of scope!
        ],
        currentDifficulty: "EASY",
        attemptedQuestionIds: [],
        targetConceptIds: ["c-1"],
        now: NOW_DATE,
    });
    assert.equal(res.decision.mode, "ADAPTIVE");
    assert.equal(res.decision.nextDifficulty, "EASY");
    assert.equal(res.difficultyDecision.stepDirection, "STAY");
    assert.equal(res.knowledgeGaps.length, 1);
    assert.equal(res.knowledgeGaps[0]?.conceptId, "c-1");
});

// 6. Single new answer holds difficulty (insufficient recent evidence)
test("single new answer updates BKT but holds difficulty", () => {
    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        previousKnowledge: [makeKnowledge("c-1", 0.5, 0, 0)],
        newAnswers: [makeAnswer("q-c1-med", true, 1)],
        currentDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
        targetConceptIds: ["c-1"],
        now: NOW_DATE,
    });
    assert.equal(res.decision.nextDifficulty, "MEDIUM");
    assert.equal(res.difficultyDecision.stepDirection, "STAY");
    assert.equal(res.updatedKnowledge[0]?.totalAttempts, 1);
});

// 7. Validation: invalid responseTimeMs, conceptMappings, unknown concept, previousKnowledge
test("rejects invalid responseTimeMs, missing mappings, unknown concepts, and invalid previousKnowledge", () => {
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: baseQuestions,
                concepts,
                newAnswers: [makeAnswer("q-c1-easy", true, 1, -100)],
                currentDifficulty: "EASY",
                attemptedQuestionIds: [],
                now: FIXED_DATE,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: [q("q-empty", "EASY", [])],
                concepts,
                currentDifficulty: null,
                attemptedQuestionIds: [],
                now: FIXED_DATE,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: [q("q-bad", "EASY", [{ conceptId: "c-missing", weight: 1 }])],
                concepts,
                currentDifficulty: null,
                attemptedQuestionIds: [],
                now: FIXED_DATE,
            }),
        /unknown conceptId/,
    );
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: baseQuestions,
                concepts,
                previousKnowledge: [
                    {
                        ...makeKnowledge("c-1", 0.5, 2, 1),
                        bktModel: { ...DEFAULT_BKT_PARAMS, probMastery: 1.5 },
                    },
                ],
                currentDifficulty: "EASY",
                attemptedQuestionIds: [],
                now: FIXED_DATE,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: baseQuestions,
                concepts,
                currentDifficulty: null,
                attemptedQuestionIds: ["   "],
                now: FIXED_DATE,
            }),
        RangeError,
    );
});

// 8. Multi-concept answer safety
test("skips multi-concept answers from standard BKT updates and excludes them from selection", () => {
    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: [baseQuestions[6]!], // q-multi
        concepts,
        newAnswers: [makeAnswer("q-multi", true, 1)],
        currentDifficulty: null,
        attemptedQuestionIds: [],
        now: FIXED_DATE,
    });
    assert.equal(res.skippedMultiConceptAnswerCount, 1);
    assert.equal(res.updatedKnowledge.length, 0);
    assert.equal(res.questionSelection.selectedQuestion, null);
});

// 9. Attempted, DRAFT, RETIRED exclusion & empty pool
test("excludes attempted/DRAFT/RETIRED questions and handles empty pool", () => {
    const pool = [
        q("q-draft", "EASY", [{ conceptId: "c-1", weight: 1 }], "DRAFT"),
        q("q-retired", "EASY", [{ conceptId: "c-1", weight: 1 }], "RETIRED"),
        q("q-used", "EASY", [{ conceptId: "c-1", weight: 1 }], "ACTIVE"),
        q("q-fresh", "EASY", [{ conceptId: "c-1", weight: 1 }], "ACTIVE"),
    ];
    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: pool,
        concepts,
        currentDifficulty: null,
        attemptedQuestionIds: ["q-used"],
        now: FIXED_DATE,
    });
    assert.equal(res.decision.selectedQuestionId, "q-fresh");

    const empty = runAdaptiveEngine({
        studentId: "s-1",
        questions: [],
        concepts,
        currentDifficulty: null,
        attemptedQuestionIds: [],
        now: FIXED_DATE,
    });
    assert.equal(empty.decision.selectedQuestionId, undefined);
    assert.equal(empty.questionSelection.selectionTier, "NONE");
});

// 10. Determinism, immutability, no correctAnswer leak
test("is deterministic, preserves input immutability, and never leaks correctAnswer", () => {
    const answers = [makeAnswer("q-c1-easy", true, 1), makeAnswer("q-c1-med", true, 2)];
    const questions = [...baseQuestions];
    const answersSnap = structuredClone(answers);
    const questionsSnap = structuredClone(questions);

    const r1 = runAdaptiveEngine({
        studentId: "s-1",
        questions,
        concepts,
        newAnswers: answers,
        currentDifficulty: "EASY",
        attemptedQuestionIds: [],
        now: NOW_DATE,
    });
    const r2 = runAdaptiveEngine({
        studentId: "s-1",
        questions: [...questions].reverse(),
        concepts: [...concepts].reverse(),
        newAnswers: [...answers].reverse(),
        currentDifficulty: "EASY",
        attemptedQuestionIds: [],
        now: NOW_DATE,
    });

    assert.deepEqual(r1, r2);
    assert.deepEqual(answers, answersSnap);
    assert.deepEqual(questions, questionsSnap);
    assert.equal("correctAnswer" in (r1.questionSelection.selectedQuestion ?? {}), false);
    assert.equal("correctAnswer" in r1.decision, false);
});

// 11. Pre-BKT validation for question type, difficulty, status, totalWeight, currentDifficulty
test("rejects invalid question type, difficulty, status, totalWeight, and currentDifficulty before BKT", () => {
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: [
                    {
                        ...q("q-bad-type", "EASY", [{ conceptId: "c-1", weight: 1 }]),
                        type: "ESSAY" as unknown as SelectableQuestion["type"],
                    },
                ],
                concepts,
                currentDifficulty: null,
                attemptedQuestionIds: [],
                now: FIXED_DATE,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: [
                    {
                        ...q("q-bad-diff", "EASY", [{ conceptId: "c-1", weight: 1 }]),
                        difficulty: "EXTREME" as unknown as SelectableQuestion["difficulty"],
                    },
                ],
                concepts,
                currentDifficulty: null,
                attemptedQuestionIds: [],
                now: FIXED_DATE,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: [
                    {
                        ...q("q-bad-status", "EASY", [{ conceptId: "c-1", weight: 1 }]),
                        status: "ARCHIVED" as unknown as SelectableQuestion["status"],
                    },
                ],
                concepts,
                currentDifficulty: null,
                attemptedQuestionIds: [],
                now: FIXED_DATE,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: [
                    q("q-overflow-w", "EASY", [
                        { conceptId: "c-1", weight: Number.MAX_VALUE },
                        { conceptId: "c-2", weight: Number.MAX_VALUE },
                    ]),
                ],
                concepts,
                currentDifficulty: null,
                attemptedQuestionIds: [],
                now: FIXED_DATE,
            }),
        RangeError,
    );
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: baseQuestions,
                concepts,
                currentDifficulty: "EXTREME" as unknown as "EASY",
                attemptedQuestionIds: [],
                now: FIXED_DATE,
            }),
        RangeError,
    );
});

// 12. Identical inputs without `now` produce deterministic updatedAt timestamps
test("produces deterministic updatedAt timestamps without injected now", () => {
    const answers = [makeAnswer("q-c1-easy", true, 1), makeAnswer("q-c1-med", true, 5)];
    const expectedTimestamp = answers[1]!.answeredAt.getTime();

    const r1 = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        newAnswers: answers,
        currentDifficulty: "EASY",
        attemptedQuestionIds: [],
    });
    const r2 = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        newAnswers: answers,
        currentDifficulty: "EASY",
        attemptedQuestionIds: [],
    });

    assert.deepEqual(r1, r2);
    assert.equal(r1.updatedKnowledge[0]?.updatedAt.getTime(), expectedTimestamp);
    assert.equal(
        r1.updatedKnowledge[0]?.updatedAt.getTime(),
        r2.updatedKnowledge[0]?.updatedAt.getTime(),
    );
});

// 13. Output nested objects do not share mutable references with previousKnowledge
test("clones previousKnowledge nested objects so outputs are isolated from input mutation", () => {
    const prev = makeKnowledge("c-1", 0.6, 2, 1);
    const originalTime = prev.updatedAt.getTime();

    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        previousKnowledge: [prev],
        currentDifficulty: "MEDIUM",
        attemptedQuestionIds: [],
        now: FIXED_DATE,
    });

    // Mutate input after engine call
    prev.bktModel.probMastery = 0.01;
    prev.updatedAt.setTime(0);

    assert.equal(res.updatedKnowledge[0]?.bktModel.probMastery, 0.6);
    assert.equal(res.updatedKnowledge[0]?.updatedAt.getTime(), originalTime);
});

// 14. Latest multi-concept answer does not override BKT updatedAt timestamp
test("uses latest single-concept answer timestamp when latest answer overall is multi-concept", () => {
    const singleAns = makeAnswer("q-c1-easy", true, 2);
    const multiAns = makeAnswer("q-multi", true, 15); // later, but skipped from BKT!

    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        newAnswers: [singleAns, multiAns],
        currentDifficulty: "EASY",
        attemptedQuestionIds: [],
    });

    assert.equal(res.skippedMultiConceptAnswerCount, 1);
    assert.equal(
        res.updatedKnowledge[0]?.updatedAt.getTime(),
        singleAns.answeredAt.getTime(),
    );
});

// 15. Rejects input.now earlier than the latest processed single-concept answer
test("rejects input.now earlier than latest processed single-concept answer", () => {
    const laterAnswer = makeAnswer("q-c1-easy", true, 10);
    const earlierNow = new Date(FIXED_DATE.getTime() + 5 * 60_000);

    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: baseQuestions,
                concepts,
                newAnswers: [laterAnswer],
                currentDifficulty: "EASY",
                attemptedQuestionIds: [],
                now: earlierNow,
            }),
        RangeError,
    );
});

// 16. Empty explicit targetConceptIds throws RangeError (never reaches COURSE_FALLBACK)
test("rejects explicit empty targetConceptIds with RangeError", () => {
    assert.throws(
        () =>
            runAdaptiveEngine({
                studentId: "s-1",
                questions: baseQuestions,
                concepts,
                currentDifficulty: "EASY",
                attemptedQuestionIds: [],
                targetConceptIds: [],
                now: FIXED_DATE,
            }),
        RangeError,
    );
});

// 17. Prisma QuestionType boundary guard rejects TRUE_FALSE without silent mapping
test("toPrismaQuestionType accepts MCQ/SHORT_ANSWER and rejects TRUE_FALSE", () => {
    assert.equal(toPrismaQuestionType("MCQ"), "MCQ");
    assert.equal(toPrismaQuestionType("SHORT_ANSWER"), "SHORT_ANSWER");
    assert.throws(
        () => toPrismaQuestionType("TRUE_FALSE"),
        /Unsupported Prisma QuestionType "TRUE_FALSE"/,
    );
});

// 18. Multi-concept coverage consistency with detectColdStart() (single source of truth)
test("uses detectColdStart as single source of truth for multi-concept coverage", () => {
    const res = runAdaptiveEngine({
        studentId: "s-1",
        questions: baseQuestions,
        concepts,
        newAnswers: [makeAnswer("q-multi", true, 1)], // covers both c-1 & c-2 (100% coverage!)
        currentDifficulty: "EASY",
        attemptedQuestionIds: [],
        now: NOW_DATE,
    });
    assert.equal(res.skippedMultiConceptAnswerCount, 1);
    assert.equal(res.updatedKnowledge.length, 0); // NOT used as independent BKT evidence
    assert.equal(res.coldStartStatus.coveredConceptCount, 2);
    assert.equal(res.coldStartStatus.evidenceSufficientConceptCount, 0);
    assert.equal(res.coldStartStatus.isColdStart, false); // coverage 2/2 >= 0.5
    assert.equal(res.decision.mode, "ADAPTIVE");
    assert.equal(res.difficultyDecision.stepDirection, "STAY");
});

console.log(`\nAdaptive Engine Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
