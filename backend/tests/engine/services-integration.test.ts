import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_BKT_PARAMS } from "../../src/engine";

const mockPrisma = {
  course: { findFirst: vi.fn() },
  concept: { findMany: vi.fn() },
  studentMastery: { findMany: vi.fn(), findUnique: vi.fn(), upsert: vi.fn() },
  learningResource: { findMany: vi.fn() },
  assessment: { findFirst: vi.fn() },
  assessmentSession: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  question: { findFirst: vi.fn(), findMany: vi.fn() },
  attempt: { create: vi.fn() },
  $transaction: vi.fn(),
};

vi.mock("../../src/db", () => ({
  prisma: mockPrisma,
}));

const { getStudentMasteryList } = await import(
  "../../src/modules/mastery/mastery.service"
);
const { getStudentRecommendations } = await import(
  "../../src/modules/recommendations/recommendations.service"
);
const { getStudentPerformancePrediction } = await import(
  "../../src/modules/predictions/predictions.service"
);
const {
  createAssessmentSession,
  getNextQuestionForSession,
  submitAnswerForSession,
  getSessionResults,
} = await import("../../src/modules/sessions/sessions.service");

const COURSE_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const CONCEPT_1 = "33333333-3333-4333-8333-333333333331";
const CONCEPT_2 = "33333333-3333-4333-8333-333333333332";
const ASSESSMENT_ID = "44444444-4444-4444-8444-444444444444";
const SESSION_ID = "55555555-5555-4555-8555-555555555555";
const QUESTION_1 = "66666666-6666-4666-8666-666666666661";
const RESOURCE_1 = "77777777-7777-4777-8777-777777777771";

beforeEach(() => {
  vi.clearAllMocks();
  mockPrisma.$transaction.mockImplementation(
    async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
  );
});

describe("mastery.service (canonical src/engine/)", () => {
  it("returns default BKT prior for unassessed concept and persisted values for assessed concept", async () => {
    mockPrisma.course.findFirst.mockResolvedValue({ id: COURSE_ID });
    mockPrisma.concept.findMany.mockResolvedValue([
      { id: CONCEPT_1, courseId: COURSE_ID, code: "LIN-1", title: "Basics", orderIndex: 0 },
      { id: CONCEPT_2, courseId: COURSE_ID, code: "LIN-2", title: "Balance", orderIndex: 1 },
    ]);
    const updatedAt = new Date("2026-12-24T12:00:00.000Z");
    mockPrisma.studentMastery.findMany.mockResolvedValue([
      {
        conceptId: CONCEPT_1,
        pKnown: 0.72,
        attemptCount: 4,
        confidenceStatus: "PROVISIONAL_ESTIMATE",
        lastUpdatedAt: updatedAt,
      },
    ]);

    const result = await getStudentMasteryList(USER_ID, COURSE_ID);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      conceptId: CONCEPT_1,
      pKnown: 0.72,
      attemptCount: 4,
      isInsufficientEvidence: false,
      parameterSource: "prototype_default",
      lastUpdatedAt: updatedAt,
    });
    expect(result[1]).toMatchObject({
      conceptId: CONCEPT_2,
      pKnown: DEFAULT_BKT_PARAMS.probMastery,
      attemptCount: 0,
      confidenceStatus: "NOT_ASSESSED",
      isInsufficientEvidence: true,
      lastUpdatedAt: null,
    });
  });
});

describe("recommendations.service (canonical src/engine/)", () => {
  it("orders lower-mastery concepts first and marks low-evidence items as not confirmed weakness", async () => {
    mockPrisma.course.findFirst.mockResolvedValue({ id: COURSE_ID });
    mockPrisma.concept.findMany.mockResolvedValue([
      { id: CONCEPT_1, courseId: COURSE_ID, code: "LIN-1", title: "Basics", orderIndex: 0 },
      { id: CONCEPT_2, courseId: COURSE_ID, code: "LIN-2", title: "Balance", orderIndex: 1 },
    ]);
    mockPrisma.studentMastery.findMany.mockResolvedValue([
      { conceptId: CONCEPT_1, pKnown: 0.85, attemptCount: 4, confidenceStatus: "PROVISIONAL_ESTIMATE" },
      { conceptId: CONCEPT_2, pKnown: 0.25, attemptCount: 1, confidenceStatus: "INSUFFICIENT_EVIDENCE" },
    ]);
    mockPrisma.learningResource.findMany.mockResolvedValue([
      {
        id: RESOURCE_1,
        title: "Balance Guide",
        description: "Guide",
        resourceType: "ARTICLE",
        contentOrUrl: "https://example.com/guide",
        language: "bn-en",
        reviewedAt: new Date("2026-12-24T10:00:00.000Z"),
        concepts: [{ conceptId: CONCEPT_2 }],
      },
    ]);

    const recs = await getStudentRecommendations(USER_ID, COURSE_ID);
    expect(recs).toHaveLength(1);
    expect(recs[0]?.concept.id).toBe(CONCEPT_2);
    expect(recs[0]?.resource.id).toBe(RESOURCE_1);
    expect(recs[0]?.reason).toMatch(/not a confirmed weakness/i);
  });

  it("returns empty array when no approved resources exist", async () => {
    mockPrisma.course.findFirst.mockResolvedValue({ id: COURSE_ID });
    mockPrisma.concept.findMany.mockResolvedValue([
      { id: CONCEPT_1, courseId: COURSE_ID, code: "LIN-1", title: "Basics", orderIndex: 0 },
    ]);
    mockPrisma.studentMastery.findMany.mockResolvedValue([]);
    mockPrisma.learningResource.findMany.mockResolvedValue([]);

    const recs = await getStudentRecommendations(USER_ID, COURSE_ID);
    expect(recs).toEqual([]);
  });
});

describe("predictions.service (canonical src/engine/)", () => {
  it("returns NOT_ASSESSED with null estimates when history is empty", async () => {
    mockPrisma.course.findFirst.mockResolvedValue({ id: COURSE_ID });
    mockPrisma.assessmentSession.findMany = vi.fn().mockResolvedValue([]);

    const res = await getStudentPerformancePrediction(USER_ID, COURSE_ID);
    expect(res).toMatchObject({
      evidenceStatus: "NOT_ASSESSED",
      recordCount: 0,
      predictedNormalizedScore: null,
      predictedPercentage: null,
      method: "weighted_historical_performance",
      history: [],
    });
  });

  it("returns PROVISIONAL weighted estimate preserving exact API contract shape for >= 3 sessions", async () => {
    mockPrisma.course.findFirst.mockResolvedValue({ id: COURSE_ID });
    mockPrisma.assessmentSession.findMany = vi.fn().mockResolvedValue([
      {
        id: "s1",
        completedAt: new Date("2026-12-20T10:00:00.000Z"),
        assessment: { id: "a1", title: "Quiz 1", type: "PRACTICE", maxItems: 4, courseId: COURSE_ID },
        attempts: [{ isCorrect: true }, { isCorrect: false }, { isCorrect: false }, { isCorrect: false }],
      },
      {
        id: "s2",
        completedAt: new Date("2026-12-21T10:00:00.000Z"),
        assessment: { id: "a2", title: "Quiz 2", type: "PRACTICE", maxItems: 4, courseId: COURSE_ID },
        attempts: [{ isCorrect: true }, { isCorrect: true }, { isCorrect: false }, { isCorrect: false }],
      },
      {
        id: "s3",
        completedAt: new Date("2026-12-22T10:00:00.000Z"),
        assessment: { id: "a3", title: "Quiz 3", type: "PRACTICE", maxItems: 4, courseId: COURSE_ID },
        attempts: [{ isCorrect: true }, { isCorrect: true }, { isCorrect: true }, { isCorrect: true }],
      },
    ]);

    const res = await getStudentPerformancePrediction(USER_ID, COURSE_ID);
    expect(res.evidenceStatus).toBe("PROVISIONAL");
    expect(res.recordCount).toBe(3);
    expect(res.predictedNormalizedScore).not.toBeNull();
    expect(res.predictedPercentage).not.toBeNull();
    expect(res.method).toBe("weighted_historical_performance");
    expect(res.history).toHaveLength(3);
    expect(typeof res.disclaimer).toBe("string");
  });
});

describe("sessions.service (canonical src/engine/)", () => {
  it("creates a new session when none is active", async () => {
    mockPrisma.assessment.findFirst.mockResolvedValue({
      id: ASSESSMENT_ID,
      title: "Diagnostic",
      type: "DIAGNOSTIC",
      maxItems: 5,
      courseId: COURSE_ID,
    });
    mockPrisma.assessmentSession.findFirst.mockResolvedValue(null);
    const now = new Date("2026-12-24T12:00:00.000Z");
    mockPrisma.assessmentSession.create.mockResolvedValue({
      id: SESSION_ID,
      assessmentId: ASSESSMENT_ID,
      userId: USER_ID,
      status: "ACTIVE",
      currentItemIndex: 0,
      currentQuestionId: null,
      startedAt: now,
      completedAt: null,
    });

    const session = await createAssessmentSession(USER_ID, ASSESSMENT_ID);
    expect(session.id).toBe(SESSION_ID);
    expect(session.maxItems).toBe(5);
    expect(session.attemptedCount).toBe(0);
    expect(session.remainingCount).toBe(5);
  });

  it("selects next question without exposing answerKey", async () => {
    mockPrisma.assessmentSession.findUnique.mockResolvedValue({
      id: SESSION_ID,
      userId: USER_ID,
      status: "ACTIVE",
      currentQuestionId: null,
      assessment: { id: ASSESSMENT_ID, courseId: COURSE_ID, maxItems: 5 },
      attempts: [],
    });
    mockPrisma.concept.findMany.mockResolvedValue([
      { id: CONCEPT_1, priorityWeight: 1.0 },
    ]);
    mockPrisma.studentMastery.findMany.mockResolvedValue([]);
    mockPrisma.question.findMany.mockResolvedValue([
      {
        id: QUESTION_1,
        courseId: COURSE_ID,
        status: "ACTIVE",
        questionType: "MCQ",
        difficulty: "EASY",
        stem: "Solve x + 2 = 5",
        options: [{ id: "A", text: "3" }, { id: "B", text: "4" }],
        irtA: 1.0,
        irtB: 0.0,
        parameterSource: "prototype_default",
        concepts: [{ conceptId: CONCEPT_1 }],
      },
    ]);
    mockPrisma.assessmentSession.update.mockResolvedValue({});

    const res = await getNextQuestionForSession(SESSION_ID, USER_ID);
    expect(res.question.id).toBe(QUESTION_1);
    expect("answerKey" in res.question).toBe(false);
    expect("correctAnswer" in res.question).toBe(false);
    expect(res.progress).toEqual({
      attemptedCount: 0,
      maxItems: 5,
      remainingCount: 5,
    });
  });

  it("grades correct answer, updates BKT mastery canonically, and persists inside transaction", async () => {
    const submittedAt = new Date("2026-12-24T12:05:00.000Z");
    mockPrisma.assessmentSession.findUnique.mockResolvedValue({
      id: SESSION_ID,
      userId: USER_ID,
      status: "ACTIVE",
      currentQuestionId: QUESTION_1,
      assessment: { id: ASSESSMENT_ID, courseId: COURSE_ID, maxItems: 5 },
      attempts: [],
    });
    mockPrisma.question.findFirst.mockResolvedValue({
      id: QUESTION_1,
      questionType: "MCQ",
      options: [{ id: "A", text: "3" }, { id: "B", text: "4" }],
      answerKey: "A",
      explanation: "Subtract 2 from both sides.",
      concepts: [
        { conceptId: CONCEPT_1, concept: { id: CONCEPT_1, code: "LIN-1", title: "Basics" } },
      ],
    });
    mockPrisma.assessmentSession.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.attempt.create.mockResolvedValue({
      id: "att-1",
      attemptOrder: 1,
      isCorrect: true,
      responseTimeMs: 1200,
      submittedAt,
    });
    mockPrisma.studentMastery.findUnique.mockResolvedValue(null);
    mockPrisma.studentMastery.upsert.mockImplementation(
      async ({ create }: { create: { pKnown: number; attemptCount: number; confidenceStatus: string } }) => ({
        pKnown: create.pKnown,
        attemptCount: create.attemptCount,
        confidenceStatus: create.confidenceStatus,
      }),
    );

    const res = await submitAnswerForSession(SESSION_ID, USER_ID, {
      questionId: QUESTION_1,
      selectedOption: "A",
      responseTimeMs: 1200,
    });

    expect(res.isCorrect).toBe(true);
    expect(res.masteryUpdates).toHaveLength(1);
    expect(res.masteryUpdates[0]!.nextKnown).toBeGreaterThan(
      res.masteryUpdates[0]!.priorKnown,
    );
    expect(res.masteryUpdates[0]!.attemptCount).toBe(1);
    expect(res.masteryUpdates[0]!.confidenceStatus).toBe("INSUFFICIENT_EVIDENCE");
    expect("answerKey" in res).toBe(false);
  });

  it("rejects duplicate submission cleanly with 409", async () => {
    mockPrisma.assessmentSession.findUnique.mockResolvedValue({
      id: SESSION_ID,
      userId: USER_ID,
      status: "ACTIVE",
      currentQuestionId: QUESTION_1,
      assessment: { id: ASSESSMENT_ID, courseId: COURSE_ID, maxItems: 5 },
      attempts: [{ questionId: QUESTION_1 }],
    });

    await expect(
      submitAnswerForSession(SESSION_ID, USER_ID, {
        questionId: QUESTION_1,
        selectedOption: "A",
        responseTimeMs: 1000,
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects unsupported TRUE_FALSE questionType explicitly via toPrismaQuestionType", async () => {
    mockPrisma.assessmentSession.findUnique.mockResolvedValue({
      id: SESSION_ID,
      userId: USER_ID,
      status: "ACTIVE",
      currentQuestionId: QUESTION_1,
      assessment: { id: ASSESSMENT_ID, courseId: COURSE_ID, maxItems: 5 },
      attempts: [],
    });
    mockPrisma.question.findFirst.mockResolvedValue({
      id: QUESTION_1,
      questionType: "TRUE_FALSE",
      options: [{ id: "A", text: "True" }],
      answerKey: "A",
      explanation: "Test",
      concepts: [],
    });

    await expect(
      submitAnswerForSession(SESSION_ID, USER_ID, {
        questionId: QUESTION_1,
        selectedOption: "A",
        responseTimeMs: 1000,
      }),
    ).rejects.toThrow(/Unsupported Prisma QuestionType "TRUE_FALSE"/);
  });

  it("returns session results without exposing answerKey", async () => {
    mockPrisma.assessmentSession.findUnique.mockResolvedValue({
      id: SESSION_ID,
      userId: USER_ID,
      status: "COMPLETED",
      startedAt: new Date("2026-12-24T12:00:00.000Z"),
      completedAt: new Date("2026-12-24T12:10:00.000Z"),
      assessment: { id: ASSESSMENT_ID, title: "Quiz", type: "PRACTICE", maxItems: 1, courseId: COURSE_ID },
      attempts: [
        {
          id: "att-1",
          attemptOrder: 1,
          questionId: QUESTION_1,
          submittedAnswer: { selectedOption: "A" },
          isCorrect: true,
          responseTimeMs: 1200,
          submittedAt: new Date("2026-12-24T12:05:00.000Z"),
          question: { stem: "Solve x + 2 = 5", difficulty: "EASY", explanation: "x = 3" },
        },
      ],
    });

    const results = await getSessionResults(SESSION_ID, USER_ID);
    expect(results.summary.scorePercentage).toBe(100);
    expect(results.attempts[0]).not.toHaveProperty("answerKey");
    expect(results.attempts[0]).not.toHaveProperty("correctAnswer");
  });
});
