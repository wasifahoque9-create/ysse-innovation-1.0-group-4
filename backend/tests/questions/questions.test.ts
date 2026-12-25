import { describe, expect, it, afterAll, beforeAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../src/app";
import config from "../../src/config";
import { prisma } from "../../src/db";

const RUN_TAG = `test-questions-${Date.now()}`;

const createdUserIds: string[] = [];
const createdCourseIds: string[] = [];
const createdConceptIds: string[] = [];
const createdQuestionIds: string[] = [];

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

describe("Teacher Question Bank Management", () => {
  let teacherToken = "";
  let studentToken = "";
  let courseId = "";
  let conceptId = "";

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
        title: "Question Test Course",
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
        code: "Q-1",
        title: "Concept Q-1",
        description: "Description for Q-1",
      });
    expect(conceptRes.status).toBe(201);
    conceptId = conceptRes.body.data.concept.id;
    createdConceptIds.push(conceptId);
  });

  describe("POST /api/v1/teacher/courses/:courseId/questions", () => {
    it("creates an MCQ question with concept mapping", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/questions`)
        .set(authHeaders(teacherToken))
        .send({
          questionType: "MCQ",
          difficulty: "EASY",
          stem: "What is 2 + 2?",
          options: [
            { id: "A", text: "3" },
            { id: "B", text: "4" },
            { id: "C", text: "5" },
            { id: "D", text: "6" },
          ],
          answerKey: "B",
          explanation: "2 + 2 = 4",
          conceptIds: [conceptId],
        });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.question.questionType).toBe("MCQ");
      expect(res.body.data.question.difficulty).toBe("EASY");
      expect(res.body.data.question.answerKey).toBe("B");
      expect(res.body.data.question.concepts).toHaveLength(1);
      createdQuestionIds.push(res.body.data.question.id);
    });

    it("rejects unsupported question type", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/questions`)
        .set(authHeaders(teacherToken))
        .send({
          questionType: "TRUE_FALSE",
          difficulty: "EASY",
          stem: "True or false?",
          options: [{ id: "A", text: "True" }, { id: "B", text: "False" }],
          answerKey: "A",
          explanation: "Explanation",
          conceptIds: [conceptId],
        });
      expect(res.status).toBe(400);
    });

    it("rejects question creation by STUDENT with 403", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/questions`)
        .set(authHeaders(studentToken))
        .send({
          questionType: "MCQ",
          difficulty: "EASY",
          stem: "Student question?",
          options: [{ id: "A", text: "A" }, { id: "B", text: "B" }],
          answerKey: "A",
          explanation: "Exp",
          conceptIds: [conceptId],
        });
      expect(res.status).toBe(403);
    });

    it("validates concept IDs belong to the course", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/questions`)
        .set(authHeaders(teacherToken))
        .send({
          questionType: "MCQ",
          difficulty: "EASY",
          stem: "Bad concept?",
          options: [{ id: "A", text: "A" }, { id: "B", text: "B" }],
          answerKey: "A",
          explanation: "Exp",
          conceptIds: [NONEXISTENT_UUID],
        });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /api/v1/teacher/questions", () => {
    it("lists questions with filters", async () => {
      const res = await request(app)
        .get("/api/v1/teacher/questions")
        .set(authHeaders(teacherToken))
        .query({ courseId });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.questions)).toBe(true);
    });

    it("filters by difficulty", async () => {
      const res = await request(app)
        .get("/api/v1/teacher/questions")
        .set(authHeaders(teacherToken))
        .query({ courseId, difficulty: "EASY" });
      expect(res.status).toBe(200);
      for (const q of res.body.data.questions) {
        expect(q.difficulty).toBe("EASY");
      }
    });

    it("filters by status", async () => {
      const res = await request(app)
        .get("/api/v1/teacher/questions")
        .set(authHeaders(teacherToken))
        .query({ courseId, status: "DRAFT" });
      expect(res.status).toBe(200);
    });
  });

  describe("GET /api/v1/teacher/questions/:questionId", () => {
    let questionId = "";

    beforeAll(async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/questions`)
        .set(authHeaders(teacherToken))
        .send({
          questionType: "MCQ",
          difficulty: "MEDIUM",
          stem: "Detail question?",
          options: [{ id: "A", text: "A" }, { id: "B", text: "B" }],
          answerKey: "A",
          explanation: "Explanation",
          conceptIds: [conceptId],
        });
      questionId = res.body.data.question.id;
      createdQuestionIds.push(questionId);
    });

    it("gets question details including answerKey (teacher view)", async () => {
      const res = await request(app)
        .get(`/api/v1/teacher/questions/${questionId}`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(200);
      expect(res.body.data.question.answerKey).toBe("A");
      expect(res.body.data.question.explanation).toBe("Explanation");
    });

    it("returns 404 for non-existent question", async () => {
      const res = await request(app)
        .get(`/api/v1/teacher/questions/${NONEXISTENT_UUID}`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(404);
    });
  });

  describe("PATCH /api/v1/teacher/questions/:questionId", () => {
    let questionId = "";

    beforeAll(async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/questions`)
        .set(authHeaders(teacherToken))
        .send({
          questionType: "MCQ",
          difficulty: "EASY",
          stem: "Original?",
          options: [{ id: "A", text: "A" }, { id: "B", text: "B" }],
          answerKey: "A",
          explanation: "Original",
          conceptIds: [conceptId],
        });
      questionId = res.body.data.question.id;
      createdQuestionIds.push(questionId);
    });

    it("updates a question", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/questions/${questionId}`)
        .set(authHeaders(teacherToken))
        .send({
          stem: "Updated stem?",
          difficulty: "HARD",
        });
      expect(res.status).toBe(200);
      expect(res.body.data.question.stem).toBe("Updated stem?");
      expect(res.body.data.question.difficulty).toBe("HARD");
    });

    it("returns 404 for non-existent question", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/questions/${NONEXISTENT_UUID}`)
        .set(authHeaders(teacherToken))
        .send({ stem: "X" });
      expect(res.status).toBe(404);
    });
  });

  describe("PATCH /api/v1/teacher/questions/:questionId/status", () => {
    let questionId = "";

    beforeAll(async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/questions`)
        .set(authHeaders(teacherToken))
        .send({
          questionType: "MCQ",
          difficulty: "EASY",
          stem: "Status question?",
          options: [{ id: "A", text: "A" }, { id: "B", text: "B" }],
          answerKey: "A",
          explanation: "Exp",
          conceptIds: [conceptId],
          status: "DRAFT",
        });
      questionId = res.body.data.question.id;
      createdQuestionIds.push(questionId);
    });

    it("activates a question", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/questions/${questionId}/status`)
        .set(authHeaders(teacherToken))
        .send({ status: "ACTIVE" });
      expect(res.status).toBe(200);
      expect(res.body.data.question.status).toBe("ACTIVE");
    });

    it("retires a question", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/questions/${questionId}/status`)
        .set(authHeaders(teacherToken))
        .send({ status: "RETIRED" });
      expect(res.status).toBe(200);
      expect(res.body.data.question.status).toBe("RETIRED");
    });

    it("rejects invalid status", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/questions/${questionId}/status`)
        .set(authHeaders(teacherToken))
        .send({ status: "INVALID" });
      expect(res.status).toBe(400);
    });
  });

  describe("DELETE /api/v1/teacher/questions/:questionId", () => {
    it("deletes a question with no dependents", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/questions`)
        .set(authHeaders(teacherToken))
        .send({
          questionType: "MCQ",
          difficulty: "EASY",
          stem: "To delete?",
          options: [{ id: "A", text: "A" }, { id: "B", text: "B" }],
          answerKey: "A",
          explanation: "Exp",
          conceptIds: [conceptId],
        });
      expect(res.status).toBe(201);
      const questionId = res.body.data.question.id;

      const delRes = await request(app)
        .delete(`/api/v1/teacher/questions/${questionId}`)
        .set(authHeaders(teacherToken));
      expect(delRes.status).toBe(200);
    });

    it("returns 404 for non-existent question", async () => {
      const res = await request(app)
        .delete(`/api/v1/teacher/questions/${NONEXISTENT_UUID}`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(404);
    });
  });

  describe("Teacher API exposes answerKey", () => {
    it("teacher API exposes answerKey", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/questions`)
        .set(authHeaders(teacherToken))
        .send({
          questionType: "MCQ",
          difficulty: "EASY",
          stem: "Security question?",
          options: [{ id: "A", text: "A" }, { id: "B", text: "B" }],
          answerKey: "SECRET",
          explanation: "Exp",
          conceptIds: [conceptId],
        });
      expect(res.status).toBe(201);
      expect(res.body.data.question.answerKey).toBe("SECRET");
      createdQuestionIds.push(res.body.data.question.id);
    });
  });
});
