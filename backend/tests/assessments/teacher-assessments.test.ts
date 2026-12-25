import { describe, expect, it, afterAll, beforeAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../src/app";
import config from "../../src/config";
import { prisma } from "../../src/db";

const RUN_TAG = `test-assessments-${Date.now()}`;

const createdUserIds: string[] = [];
const createdCourseIds: string[] = [];
const createdConceptIds: string[] = [];
const createdQuestionIds: string[] = [];
const createdAssessmentIds: string[] = [];

const createUserViaApi = async (
  email: string,
  role: "STUDENT" | "TEACHER",
  password = "StrongPassword123!",
) => {
  const res = await request(app).post("/api/v1/auth/register").send({
    name: `Test ${role}`,
    email,
    password,
    role,
  });
  expect(res.status).toBe(201);
  const userId = res.body.data.user.id;
  createdUserIds.push(userId);
  const token = jwt.sign(
    { id: userId, role },
    config.jwt_secret,
    { expiresIn: "1h" },
  );
  return { userId, token };
};

const authHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

const NONEXISTENT_UUID = "11111111-1111-4111-8111-111111111111";

afterAll(async () => {
  if (createdAssessmentIds.length > 0) {
    await prisma.assessmentConcept.deleteMany({
      where: { assessmentId: { in: createdAssessmentIds } },
    });
    await prisma.assessmentQuestion.deleteMany({
      where: { assessmentId: { in: createdAssessmentIds } },
    });
    await prisma.assessmentSession.deleteMany({
      where: { assessmentId: { in: createdAssessmentIds } },
    });
    await prisma.assessment.deleteMany({
      where: { id: { in: createdAssessmentIds } },
    });
  }
  if (createdQuestionIds.length > 0) {
    await prisma.attempt.deleteMany({
      where: { questionId: { in: createdQuestionIds } },
    });
    await prisma.questionConcept.deleteMany({
      where: { questionId: { in: createdQuestionIds } },
    });
    await prisma.question.deleteMany({
      where: { id: { in: createdQuestionIds } },
    });
  }
  if (createdConceptIds.length > 0) {
    await prisma.conceptPrerequisite.deleteMany({
      where: { OR: [
        { conceptId: { in: createdConceptIds } },
        { prerequisiteConceptId: { in: createdConceptIds } },
      ] },
    });
    await prisma.concept.deleteMany({
      where: { id: { in: createdConceptIds } },
    });
  }
  if (createdCourseIds.length > 0) {
    await prisma.course.deleteMany({
      where: { id: { in: createdCourseIds } },
    });
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
  await prisma.$disconnect();
});

describe("Teacher Assessment Management", () => {
  let teacherToken = "";
  let studentToken = "";
  let courseId = "";
  let conceptId = "";
  let questionIds: string[] = [];

  beforeAll(async () => {
    const teacher = await createUserViaApi(
      `${RUN_TAG}-teacher@example.test`,
      "TEACHER",
    );
    teacherToken = teacher.token;

    const student = await createUserViaApi(
      `${RUN_TAG}-student@example.test`,
      "STUDENT",
    );
    studentToken = student.token;

    const courseRes = await request(app)
      .post("/api/v1/teacher/courses")
      .set(authHeaders(teacherToken))
      .send({
        title: "Assessment Test Course",
        classLevel: "CLASS_9",
        subject: "MATHEMATICS",
      });
    expect(courseRes.status).toBe(201);
    courseId = courseRes.body.data.course.id;
    createdCourseIds.push(courseId);

    const conceptRes = await request(app)
      .post(`/api/v1/teacher/courses/${courseId}/concepts`)
      .set(authHeaders(teacherToken))
      .send({
        code: "ASSESS-1",
        title: "Concept Assess-1",
        description: "Description for Assess-1",
      });
    expect(conceptRes.status).toBe(201);
    conceptId = conceptRes.body.data.concept.id;
    createdConceptIds.push(conceptId);

    // Create 3 active questions
    questionIds = [
      await createQuestion(teacherToken, courseId, [conceptId]),
      await createQuestion(teacherToken, courseId, [conceptId], {
        difficulty: "MEDIUM",
      }),
      await createQuestion(teacherToken, courseId, [conceptId], {
        difficulty: "HARD",
      }),
    ];
  });

  const createQuestion = async (
    token: string,
    courseId: string,
    conceptIds: string[],
    overrides: Record<string, unknown> = {},
  ): Promise<string> => {
    const res = await request(app)
      .post(`/api/v1/teacher/courses/${courseId}/questions`)
      .set({ Authorization: `Bearer ${token}` })
      .send({
        questionType: "MCQ",
        difficulty: "EASY",
        stem: "Test question?",
        options: [
          { id: "A", text: "A" },
          { id: "B", text: "B" },
          { id: "C", text: "C" },
          { id: "D", text: "D" },
        ],
        answerKey: "A",
        explanation: "Explanation",
        conceptIds,
        status: "ACTIVE",
        ...overrides,
      });
    expect(res.status).toBe(201);
    const questionId = res.body.data.question.id;
    createdQuestionIds.push(questionId);
    return questionId;
  };

  describe("POST /api/v1/teacher/courses/:courseId/assessments", () => {
    it("creates a diagnostic assessment with selected questions", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Diagnostic Assessment",
          description: "Baseline diagnostic",
          type: "DIAGNOSTIC",
          maxItems: 2,
          questionIds,
          isPublished: false,
        });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assessment.type).toBe("DIAGNOSTIC");
      expect(res.body.data.assessment.maxItems).toBe(2);
      expect(res.body.data.assessment.questions).toHaveLength(3);
      createdAssessmentIds.push(res.body.data.assessment.id);
    });

    it("creates a practice assessment", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Practice Assessment",
          type: "PRACTICE",
          maxItems: 3,
          questionIds,
        });
      expect(res.status).toBe(201);
      expect(res.body.data.assessment.type).toBe("PRACTICE");
      createdAssessmentIds.push(res.body.data.assessment.id);
    });

    it("rejects maxItems exceeding selected questions", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Bad Assessment",
          type: "PRACTICE",
          maxItems: 10,
          questionIds: [questionIds[0]],
        });
      expect(res.status).toBe(400);
    });

    it("rejects assessment creation by STUDENT with 403", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(studentToken))
        .send({
          title: "Student Assessment",
          type: "PRACTICE",
          maxItems: 1,
          questionIds,
        });
      expect(res.status).toBe(403);
    });

    it("returns 404 for non-existent course", async () => {
      const res = await request(app)
        .post(
          `/api/v1/teacher/courses/${NONEXISTENT_UUID}/assessments`,
        )
        .set(authHeaders(teacherToken))
        .send({
          title: "Bad Course",
          type: "PRACTICE",
          maxItems: 1,
          questionIds,
        });
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/v1/teacher/assessments", () => {
    it("lists assessments", async () => {
      const res = await request(app)
        .get("/api/v1/teacher/assessments")
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.assessments)).toBe(true);
    });
  });

  describe("PATCH /api/v1/teacher/assessments/:assessmentId", () => {
    let assessmentId = "";

    beforeAll(async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(teacherToken))
        .send({
          title: "To Update",
          type: "PRACTICE",
          maxItems: 2,
          questionIds: [questionIds[0], questionIds[1]],
          conceptIds: [conceptId],
        });
      expect(res.status).toBe(201);
      assessmentId = res.body.data.assessment.id;
      createdAssessmentIds.push(assessmentId);
    });

    it("updates an assessment", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/assessments/${assessmentId}`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Updated Assessment",
          maxItems: 1,
        });
      expect(res.status).toBe(200);
      expect(res.body.data.assessment.title).toBe("Updated Assessment");
      expect(res.body.data.assessment.maxItems).toBe(1);
    });

    it("publishes an assessment", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/assessments/${assessmentId}`)
        .set(authHeaders(teacherToken))
        .send({ isPublished: true });
      expect(res.status).toBe(200);
      expect(res.body.data.assessment.isPublished).toBe(true);
    });

    it("unpublishes an assessment", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/assessments/${assessmentId}`)
        .set(authHeaders(teacherToken))
        .send({ isPublished: false });
      expect(res.status).toBe(200);
      expect(res.body.data.assessment.isPublished).toBe(false);
    });

    it("rejects publishing assessment without questions", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Empty Assessment",
          type: "PRACTICE",
          maxItems: 1,
          questionIds: [],
          isPublished: true,
        });
      expect(res.status).toBe(400);
    });

    it("returns 404 for non-existent assessment", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/assessments/${NONEXISTENT_UUID}`)
        .set(authHeaders(teacherToken))
        .send({ title: "X" });
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/v1/teacher/assessments/:assessmentId", () => {
    it("deletes an assessment with no sessions", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(teacherToken))
        .send({
          title: "To Delete",
          type: "PRACTICE",
          maxItems: 1,
          questionIds: [questionIds[0]],
        });
      expect(res.status).toBe(201);
      const assessmentId = res.body.data.assessment.id;
      createdAssessmentIds.push(assessmentId);

      const delRes = await request(app)
        .delete(`/api/v1/teacher/assessments/${assessmentId}`)
        .set(authHeaders(teacherToken));
      expect(delRes.status).toBe(200);
    });

    it("returns 404 for non-existent assessment", async () => {
      const res = await request(app)
        .delete(`/api/v1/teacher/assessments/${NONEXISTENT_UUID}`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(404);
    });
  });

  describe("Student-facing: GET /api/v1/assessments", () => {
    it("only returns published assessments in published courses", async () => {
      // First publish the course
      await request(app)
        .patch(`/api/v1/teacher/courses/${courseId}`)
        .set(authHeaders(teacherToken))
        .send({ isPublished: true });

      // Create and publish an assessment
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Published Student Assessment",
          type: "PRACTICE",
          maxItems: 1,
          questionIds: [questionIds[0]],
          isPublished: true,
        });
      expect(res.status).toBe(201);
      const assessmentId = res.body.data.assessment.id;
      createdAssessmentIds.push(assessmentId);

      // Fetch published assessments
      const listRes = await request(app)
        .get(`/api/v1/assessments?courseId=${courseId}`);
      expect(listRes.status).toBe(200);
      const published = listRes.body.data.assessments.find(
        (a: { id: string }) => a.id === assessmentId,
      );
      expect(published).toBeDefined();
    });
  });

  describe("Student-facing: POST /api/v1/assessments/:assessmentId/sessions", () => {
    it("creates a session for a published assessment", async () => {
      // Create a published assessment in a published course
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Session Test Assessment",
          type: "PRACTICE",
          maxItems: 1,
          questionIds: [questionIds[0]],
          isPublished: true,
        });
      expect(res.status).toBe(201);
      const assessmentId = res.body.data.assessment.id;
      createdAssessmentIds.push(assessmentId);

      // Create session as student
      const sessionRes = await request(app)
        .post(`/api/v1/assessments/${assessmentId}/sessions`)
        .set(authHeaders(studentToken));
      expect(sessionRes.status).toBe(201);
      expect(sessionRes.body.data.session.id).toBeDefined();
    });

    it("rejects session for unpublished assessment", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/assessments`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Unpublished Assessment",
          type: "PRACTICE",
          maxItems: 1,
          questionIds: [questionIds[0]],
          isPublished: false,
        });
      expect(res.status).toBe(201);
      const assessmentId = res.body.data.assessment.id;
      createdAssessmentIds.push(assessmentId);

      const sessionRes = await request(app)
        .post(`/api/v1/assessments/${assessmentId}/sessions`)
        .set(authHeaders(studentToken));
      expect(sessionRes.status).toBe(404);
    });
  });
});
