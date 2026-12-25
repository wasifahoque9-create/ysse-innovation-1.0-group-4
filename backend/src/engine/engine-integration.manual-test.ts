/**
 * End-to-End LearnX Intelligence Engine Integration Tests (SYNTHETIC DATA).
 *
 * Clearly labeled synthetic verification covering the unified `runLearnXEngine`
 * pipeline across Problems 01–08. Does NOT represent real-world empirical validation.
 */

import assert from "node:assert/strict";
import {
    DEFAULT_BKT_PARAMS,
    detectColdStart,
    evaluateCalibration,
    evaluateGroupFairness,
    evaluatePredictions,
    predictPerformance,
    runLearnXEngine,
    simulateLearnerHistory,
    toPrismaQuestionType,
    type Concept,
    type LearningResource,
    type Question,
    type StudentAnswer,
    type StudentKnowledge,
} from "./index";

let passed = 0;
let failed = 0;

const test = (name: string, fn: () => void): void => {
    try {
        fn();
        console.log(`PASS [E2E-SYNTH]: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL [E2E-SYNTH]: ${name}`);
        console.error(err);
        failed += 1;
    }
};

const T0 = new Date("2026-12-24T10:00:00.000Z");

const concepts: Concept[] = [
    { id: "c-1", name: "Linear Basics", prerequisiteIds: [] },
    { id: "c-2", name: "Balancing", prerequisiteIds: ["c-1"] },
    { id: "c-3", name: "Word Problems", prerequisiteIds: ["c-2"] },
];

const questions: Question[] = [
    {
        id: "q-1e",
        conceptMappings: [{ conceptId: "c-1", weight: 1 }],
        type: "MCQ",
        difficulty: "EASY",
        correctAnswer: "A",
    },
    {
        id: "q-1m",
        conceptMappings: [{ conceptId: "c-1", weight: 1 }],
        type: "MCQ",
        difficulty: "MEDIUM",
        correctAnswer: "B",
    },
    {
        id: "q-2e",
        conceptMappings: [{ conceptId: "c-2", weight: 1 }],
        type: "MCQ",
        difficulty: "EASY",
        correctAnswer: "C",
    },
    {
        id: "q-2h",
        conceptMappings: [{ conceptId: "c-2", weight: 1 }],
        type: "MCQ",
        difficulty: "HARD",
        correctAnswer: "D",
    },
    {
        id: "q-multi",
        conceptMappings: [
            { conceptId: "c-2", weight: 1 },
            { conceptId: "c-3", weight: 3 },
        ],
        type: "MCQ",
        difficulty: "HARD",
        correctAnswer: "A",
    },
];

const resources: LearningResource[] = [
    {
        id: "r-1e",
        title: "Intro to Linear Basics",
        conceptIds: ["c-1"],
        type: "VIDEO",
        difficulty: "EASY",
        url: "https://example.com/r-1e",
    },
    {
        id: "r-2m",
        title: "Balancing Practice",
        conceptIds: ["c-2"],
        type: "EXERCISE",
        difficulty: "MEDIUM",
        url: "https://example.com/r-2m",
    },
    {
        id: "r-3h",
        title: "Word Problems Guide",
        conceptIds: ["c-3"],
        type: "ARTICLE",
        difficulty: "HARD",
        url: "https://example.com/r-3h",
    },
];

const ans = (questionId: string, isCorrect: boolean, min: number, studentId = "s-1"): StudentAnswer => ({
    studentId,
    questionId,
    isCorrect,
    responseTimeMs: 2500,
    answeredAt: new Date(T0.getTime() + min * 60_000),
});

const know = (
    conceptId: string,
    probMastery: number,
    totalAttempts: number,
    correctAttempts: number,
    studentId = "s-1",
): StudentKnowledge => ({
    studentId,
    conceptId,
    bktModel: { ...DEFAULT_BKT_PARAMS, probMastery },
    totalAttempts,
    correctAttempts,
    updatedAt: new Date(T0.getTime()),
});

test("1. full pipeline cold-start: no answers and no previous knowledge", () => {
    const out = runLearnXEngine({
        studentId: "s-new",
        answers: [],
        questions,
        concepts,
        resources,
    });
    assert.equal(out.coldStartStatus.isColdStart, true);
    assert.equal(out.coldStartStatus.reasonCode, "NO_HISTORY");
    assert.equal(out.adaptiveDecision.mode, "COLD_START");
    assert.equal(out.adaptiveDecision.currentDifficulty, null);
    assert.equal(out.adaptiveDecision.nextDifficulty, "EASY");
    assert.equal(out.performancePrediction.method, "NONE");
    assert.equal(out.performancePrediction.predictedScore, null);
    assert.equal(out.learningBehavior.accuracy, null);
    assert.deepEqual(out.learningPath.map((s) => s.conceptId), ["c-1", "c-2", "c-3"]);
});

test("2. previous knowledge without new answers does not double-count history", () => {
    const out = runLearnXEngine({
        studentId: "s-1",
        answers: [],
        questions,
        concepts,
        resources,
        previousKnowledge: [know("c-1", 0.85, 4, 4), know("c-2", 0.8, 3, 3)],
        currentDifficulty: "EASY",
    });
    assert.equal(out.updatedKnowledge.find((k) => k.conceptId === "c-1")?.totalAttempts, 4);
    assert.equal(out.adaptiveDecision.nextDifficulty, "EASY"); // no new answers => STAY
});

test("3. multi-concept-only answers count coverage without independent BKT updates", () => {
    const out = runLearnXEngine({
        studentId: "s-1",
        answers: [ans("q-multi", true, 1)],
        questions,
        concepts,
        resources,
        currentDifficulty: "EASY",
    });
    assert.equal(out.updatedKnowledge.length, 0);
    assert.equal(out.coldStartStatus.coveredConceptCount, 2);
    assert.equal(out.coldStartStatus.evidenceSufficientConceptCount, 0);
});

test("4. full pipeline with synthetic improving learner updates BKT, gaps, path, recs, and prediction", () => {
    const sim = simulateLearnerHistory({
        studentId: "sim-imp",
        profile: "IMPROVING_LEARNER",
        concepts,
        questions,
        seed: 77,
        attemptCount: 10,
        startTime: T0,
    });
    const out = runLearnXEngine({
        studentId: sim.studentId,
        answers: [...sim.answers],
        questions,
        concepts,
        resources,
        currentDifficulty: "EASY",
    });
    assert.equal(out.learningBehavior.totalAttempts, 10);
    assert.equal(out.performancePrediction.isDataSufficient, true);
    assert.equal(out.performancePrediction.method, "WEIGHTED_AVERAGE");
    assert.equal(out.learningPath.length, 3);
    assert.equal("correctAnswer" in out.adaptiveDecision, false);
});

test("5. student isolation prevents cross-student leakage", () => {
    assert.throws(
        () =>
            runLearnXEngine({
                studentId: "s-1",
                answers: [ans("q-1e", true, 1, "s-2")],
                questions,
                concepts,
                resources,
            }),
        /Mixed studentId/,
    );
});

test("6. unsupported TRUE_FALSE rejected at Prisma persistence boundary", () => {
    assert.equal(toPrismaQuestionType("MCQ"), "MCQ");
    assert.equal(toPrismaQuestionType("SHORT_ANSWER"), "SHORT_ANSWER");
    assert.throws(() => toPrismaQuestionType("TRUE_FALSE"), RangeError);
});

test("7. empty concepts & empty resources handled safely", () => {
    const emptyConcepts = runLearnXEngine({
        studentId: "s-1",
        answers: [],
        questions: [],
        concepts: [],
        resources: [],
    });
    assert.deepEqual(emptyConcepts.learningPath, []);
    assert.deepEqual(emptyConcepts.recommendations, []);
    assert.equal(emptyConcepts.coldStartStatus.reasonCode, "NO_HISTORY");
});

test("8. out-of-scope unobserved prerequisite blocks cold-start diagnostic recommendation", () => {
    const cs = detectColdStart({
        studentId: "s-1",
        concepts,
        questions,
        answers: [],
        targetConceptIds: ["c-2", "c-3"],
    });
    assert.deepEqual(cs.recommendedDiagnosticConceptIds, []);
});

test("9. unreliable regression falls back cleanly to weighted baseline", () => {
    const pred = predictPerformance({
        studentId: "s-1",
        observations: [
            { score: 0.1, difficulty: "EASY", observedAt: new Date(T0.getTime() + 1000) },
            { score: 0.9, difficulty: "EASY", observedAt: new Date(T0.getTime() + 2000) },
            { score: 0.2, difficulty: "EASY", observedAt: new Date(T0.getTime() + 3000) },
            { score: 0.8, difficulty: "EASY", observedAt: new Date(T0.getTime() + 4000) },
            { score: 0.1, difficulty: "EASY", observedAt: new Date(T0.getTime() + 5000) },
        ],
        preferredMethod: "LINEAR_REGRESSION",
    });
    assert.equal(pred.method, "WEIGHTED_AVERAGE");
    assert.match(pred.reliabilityReason, /unreliable/i);
});

test("10. Problem 08 reliability suite integrates cleanly on synthetic outcomes", () => {
    const evalRes = evaluatePredictions({
        records: [
            { predictedScore: 0.6, actualScore: 0.7, predictedAt: T0, outcomeObservedAt: new Date(T0.getTime() + 60_000) },
            { predictedScore: 0.5, actualScore: 0.4, predictedAt: T0, outcomeObservedAt: new Date(T0.getTime() + 60_000) },
            { predictedScore: 0.8, actualScore: 0.9, predictedAt: T0, outcomeObservedAt: new Date(T0.getTime() + 60_000) },
        ],
        dataSource: "SYNTHETIC",
    });
    assert.equal(evalRes.isDataSufficient, true);
    assert.equal(evalRes.dataSource, "SYNTHETIC");

    const cal = evaluateCalibration({ records: [], binCount: 5 });
    assert.equal(cal.isDataSufficient, false);
    assert.equal(cal.ece, null);

    const fair = evaluateGroupFairness({
        records: [{ groupId: "g-1", predictedScore: 0.5, actualScore: 0.5 }],
        minGroupSize: 10,
    });
    assert.equal(fair.isEvaluable, false);
});

console.log(`\nEnd-to-End Integration Summary (SYNTHETIC): ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
