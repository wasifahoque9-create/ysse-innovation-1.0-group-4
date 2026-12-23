import assert from "node:assert/strict";
import test from "node:test";
import { selectNextQuestion } from "../src/intelligence/adaptiveSelector";
import {
  DEFAULT_BKT_PARAMS,
  getConfidenceStatus,
  updateBktMastery,
} from "../src/intelligence/bkt";
import { rankLearningGaps } from "../src/intelligence/gapRanking";
import {
  fisherInformation2PL,
  probability2PL,
} from "../src/intelligence/irt2pl";
import { computePerformanceTrend } from "../src/intelligence/predictionBaseline";

test("BKT: handles correct, incorrect, slip, guess, and boundary p=0 / p=1", () => {
  const p0 = updateBktMastery(0, false, DEFAULT_BKT_PARAMS);
  assert.ok(p0.nextMastery >= 0 && p0.nextMastery <= 1);
  assert.equal(p0.isPossibleSlip, false);

  const p1 = updateBktMastery(1, true, DEFAULT_BKT_PARAMS);
  assert.equal(p1.nextMastery, 1);

  // Slip case: high mastery + incorrect flags possible slip without crashing
  const slip = updateBktMastery(0.85, false, DEFAULT_BKT_PARAMS);
  assert.equal(slip.isPossibleSlip, true);
  assert.ok(slip.nextMastery >= 0 && slip.nextMastery <= 1);
  assert.ok(slip.nextMastery < 0.85);

  // Guess case: low mastery + correct increases mastery within [0,1]
  const guess = updateBktMastery(0.2, true, DEFAULT_BKT_PARAMS);
  assert.equal(guess.isPossibleSlip, false);
  assert.ok(guess.nextMastery > 0.2 && guess.nextMastery <= 1);
});

test("BKT: rejects invalid parameters", () => {
  assert.throws(() =>
    updateBktMastery(0.5, true, { ...DEFAULT_BKT_PARAMS, S: 0.6, G: 0.5 }),
  );
  assert.throws(() => updateBktMastery(1.2, true, DEFAULT_BKT_PARAMS));
  assert.throws(() => updateBktMastery(Number.NaN, true, DEFAULT_BKT_PARAMS));
});

test("BKT: evidence confidence policy", () => {
  assert.equal(getConfidenceStatus(0), "not_assessed");
  assert.equal(getConfidenceStatus(1), "insufficient_evidence");
  assert.equal(getConfidenceStatus(2), "insufficient_evidence");
  assert.equal(getConfidenceStatus(3), "provisional_estimate");
  assert.equal(getConfidenceStatus(6), "higher_confidence");
});

test("Adaptive Selector: no repeat, concept coverage, fallback when only hard items exist, and all items used", () => {
  const candidates = [
    {
      id: "q-1",
      difficulty: "hard" as const,
      conceptIds: ["c-1"],
      irtA: 1.4,
      irtB: 1.0,
      active: true,
    },
    {
      id: "q-2",
      difficulty: "easy" as const,
      conceptIds: ["c-2"],
      irtA: 1.1,
      irtB: -0.8,
      active: true,
    },
  ];

  // Low mastery on c-1 wants easy, but only hard exists -> fallbackUsed = true
  const first = selectNextQuestion({
    candidates,
    administeredQuestionIds: [],
    conceptStates: [
      { conceptId: "c-1", pKnown: 0.2, evidenceCount: 0, priorityWeight: 1.5 },
      { conceptId: "c-2", pKnown: 0.8, evidenceCount: 4, priorityWeight: 1.0 },
    ],
  });
  assert.equal(first.selectedQuestionId, "q-1");
  assert.equal(first.fallbackUsed, true);

  // Administer q-1 -> never repeats q-1
  const second = selectNextQuestion({
    candidates,
    administeredQuestionIds: ["q-1"],
    conceptStates: [
      { conceptId: "c-1", pKnown: 0.2, evidenceCount: 1, priorityWeight: 1.5 },
      { conceptId: "c-2", pKnown: 0.8, evidenceCount: 4, priorityWeight: 1.0 },
    ],
  });
  assert.equal(second.selectedQuestionId, "q-2");

  // All items used -> returns null gracefully
  const exhausted = selectNextQuestion({
    candidates,
    administeredQuestionIds: ["q-1", "q-2"],
    conceptStates: [
      { conceptId: "c-1", pKnown: 0.2, evidenceCount: 1, priorityWeight: 1.5 },
    ],
  });
  assert.equal(exhausted.selectedQuestionId, null);
});

test("Gap Ranking: low evidence is marked needs_more_assessment, not weak", () => {
  const ranked = rankLearningGaps([
    {
      conceptId: "c-1",
      code: "LE-01",
      title: "Concept 1",
      pKnown: 0.1,
      evidenceCount: 2,
      priorityWeight: 1.5,
    },
    {
      conceptId: "c-2",
      code: "LE-02",
      title: "Concept 2",
      pKnown: 0.35,
      evidenceCount: 4,
      priorityWeight: 1.2,
    },
  ]);

  assert.equal(ranked[0]!.conceptId, "c-2");
  assert.equal(ranked[0]!.statusLabel, "weak");
  assert.equal(ranked[1]!.conceptId, "c-1");
  assert.equal(ranked[1]!.statusLabel, "needs_more_assessment");
});

test("IRT 2PL & Prediction Baseline: finite probabilities and min data threshold", () => {
  const p = probability2PL(0, 1.2, 0);
  assert.ok(Math.abs(p - 0.5) < 1e-9);
  const info = fisherInformation2PL(0, 1.2, 0);
  assert.ok(info > 0);
  assert.throws(() => probability2PL(0, 0, 0));

  const insufficient = computePerformanceTrend([
    { isCorrect: true, submittedAt: new Date() },
    { isCorrect: false, submittedAt: new Date() },
  ]);
  assert.equal(insufficient.status, "not_enough_data");

  const sim = computePerformanceTrend([
    { isCorrect: false, submittedAt: "2026-12-24T00:00:00Z" },
    { isCorrect: true, submittedAt: "2026-12-24T00:01:00Z" },
    { isCorrect: true, submittedAt: "2026-12-24T00:02:00Z" },
  ]);
  assert.equal(sim.status, "simulation");
  assert.ok(sim.movingAverage !== null);
});
