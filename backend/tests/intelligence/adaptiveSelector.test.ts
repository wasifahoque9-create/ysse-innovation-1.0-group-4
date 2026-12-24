import { describe, expect, it } from "vitest";
import {
  selectNextAdaptiveQuestion,
  type SelectorQuestion,
} from "../../src/intelligence/adaptiveSelector";

const COURSE_ID = "course-pilot-1";

const buildPool = (): SelectorQuestion[] => [
  {
    id: "q-01",
    courseId: COURSE_ID,
    status: "ACTIVE",
    difficulty: "EASY",
    conceptIds: ["c-1"],
    irtA: 1.0,
    irtB: -1.0,
  },
  {
    id: "q-02",
    courseId: COURSE_ID,
    status: "ACTIVE",
    difficulty: "MEDIUM",
    conceptIds: ["c-1"],
    irtA: 1.5,
    irtB: 0.0,
  },
  {
    id: "q-03",
    courseId: COURSE_ID,
    status: "ACTIVE",
    difficulty: "MEDIUM",
    conceptIds: ["c-1"],
    irtA: 0.8,
    irtB: 2.0,
  },
  {
    id: "q-04",
    courseId: COURSE_ID,
    status: "ACTIVE",
    difficulty: "HARD",
    conceptIds: ["c-2"],
    irtA: 1.4,
    irtB: 1.1,
  },
  {
    id: "q-05",
    courseId: COURSE_ID,
    status: "DRAFT",
    difficulty: "EASY",
    conceptIds: ["c-1"],
    irtA: 1.2,
    irtB: -1.0,
  },
  {
    id: "q-06",
    courseId: "other-course",
    status: "ACTIVE",
    difficulty: "EASY",
    conceptIds: ["c-1"],
    irtA: 1.2,
    irtB: -1.0,
  },
];

describe("Adaptive Selector — Deterministic Next Question Selection", () => {
  it("excludes DRAFT/RETIRED, wrong-course, and already attempted questions", () => {
    const res = selectNextAdaptiveQuestion({
      courseId: COURSE_ID,
      questions: buildPool(),
      conceptMasteries: [{ conceptId: "c-1", pKnown: 0.2, attemptCount: 1 }],
      attemptedQuestionIds: ["q-01"],
      currentAttemptCount: 1,
      maxItems: 6,
    });

    // q-05 is DRAFT, q-06 is other-course, q-01 is attempted -> relaxes EASY to MEDIUM on c-1
    expect(res.completed).toBe(false);
    expect(res.selectedQuestionId).not.toBe("q-01");
    expect(res.selectedQuestionId).not.toBe("q-05");
    expect(res.selectedQuestionId).not.toBe("q-06");
    expect(res.fallbackApplied).toBe(true);
    expect(res.selectedDifficulty).toBe("MEDIUM");
  });

  it("uses IRT 2PL Fisher information when reliable ability and parameters exist", () => {
    // theta=0.0 -> q-02 (a=1.5, b=0.0) has much higher Fisher info than q-03 (a=0.8, b=2.0)
    const res = selectNextAdaptiveQuestion({
      courseId: COURSE_ID,
      questions: buildPool(),
      conceptMasteries: [{ conceptId: "c-1", pKnown: 0.55, attemptCount: 3 }],
      attemptedQuestionIds: [],
      currentAttemptCount: 0,
      maxItems: 6,
      estimatedAbilityTheta: 0.0,
    });

    expect(res.selectedQuestionId).toBe("q-02");
    expect(res.usedIrtRanking).toBe(true);
    expect(res.preferredDifficulty).toBe("MEDIUM");
    expect(res.fallbackApplied).toBe(false);
  });

  it("falls back to deterministic ID tie-breaking when ability theta is unavailable", () => {
    const res = selectNextAdaptiveQuestion({
      courseId: COURSE_ID,
      questions: buildPool(),
      conceptMasteries: [{ conceptId: "c-1", pKnown: 0.55, attemptCount: 3 }],
      attemptedQuestionIds: [],
      currentAttemptCount: 0,
      maxItems: 6,
      estimatedAbilityTheta: null,
    });

    expect(res.usedIrtRanking).toBe(false);
    expect(res.selectedQuestionId).toBe("q-02"); // "q-02" < "q-03"
  });

  it("prioritizes lower-mastery concept and selects matching difficulty band", () => {
    const res = selectNextAdaptiveQuestion({
      courseId: COURSE_ID,
      questions: buildPool(),
      conceptMasteries: [
        { conceptId: "c-1", pKnown: 0.85, attemptCount: 4 },
        { conceptId: "c-2", pKnown: 0.2, attemptCount: 1 },
      ],
      attemptedQuestionIds: [],
      currentAttemptCount: 0,
      maxItems: 6,
    });

    // c-2 is lowest mastery (prefers EASY), only HARD q-04 exists for c-2 -> relaxes to q-04
    expect(res.targetConceptId).toBe("c-2");
    expect(res.preferredDifficulty).toBe("EASY");
    expect(res.selectedQuestionId).toBe("q-04");
    expect(res.fallbackApplied).toBe(true);
  });

  it("enforces assessment maxItems limit and handles empty eligible pools", () => {
    const maxed = selectNextAdaptiveQuestion({
      courseId: COURSE_ID,
      questions: buildPool(),
      conceptMasteries: [{ conceptId: "c-1", pKnown: 0.2, attemptCount: 0 }],
      attemptedQuestionIds: ["q-01"],
      currentAttemptCount: 6,
      maxItems: 6,
    });
    expect(maxed.completed).toBe(true);
    expect(maxed.selectedQuestionId).toBeNull();

    const empty = selectNextAdaptiveQuestion({
      courseId: COURSE_ID,
      questions: buildPool(),
      conceptMasteries: [{ conceptId: "c-1", pKnown: 0.2, attemptCount: 0 }],
      attemptedQuestionIds: ["q-01", "q-02", "q-03", "q-04"],
      currentAttemptCount: 4,
      maxItems: 10,
    });
    expect(empty.completed).toBe(true);
    expect(empty.selectedQuestionId).toBeNull();
  });
});
