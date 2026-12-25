import { describe, expect, it, afterAll, beforeAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../src/app";
import config from "../../src/config";
import { prisma } from "../../src/db";

const RUN_TAG = `test-concepts-${Date.now()}`;

const createdUserIds: string[] = [];
const createdCourseIds: string[] = [];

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
  if (createdCourseIds.length > 0) {
    await prisma.assessmentQuestion.deleteMany({
      where: { assessment: { courseId: { in: createdCourseIds } } },
    });
    await prisma.assessment.deleteMany({
      where: { courseId: { in: createdCourseIds } },
    });
    await prisma.questionConcept.deleteMany({
      where: { question: { courseId: { in: createdCourseIds } } },
    });
    await prisma.question.deleteMany({
      where: { courseId: { in: createdCourseIds } },
    });
    await prisma.conceptPrerequisite.deleteMany({
      where: { concept: { courseId: { in: createdCourseIds } } },
    });
    await prisma.concept.deleteMany({
      where: { courseId: { in: createdCourseIds } },
    });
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

describe("Teacher Concept Management", () => {
  let teacherToken = "";
  let studentToken = "";
  let courseId = "";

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

    const res = await request(app)
      .post("/api/v1/teacher/courses")
      .set(authHeaders(teacherToken))
      .send({
        title: "Concept Test Course",
        classLevel: "CLASS_9",
        subject: "MATHEMATICS",
      });
    expect(res.status).toBe(201);
    courseId = res.body.data.course.id;
    createdCourseIds.push(courseId);
  });

  describe("POST /api/v1/teacher/courses/:courseId/concepts", () => {
    it("creates a concept", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken))
        .send({
          code: "LIN-1",
          title: "Linear Equations",
          description: "Introduction to linear equations",
          orderIndex: 0,
        });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.concept.code).toBe("LIN-1");
      expect(res.body.data.concept.courseId).toBe(courseId);
    });

    it("rejects duplicate code in same course", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken))
        .send({
          code: "LIN-1",
          title: "Duplicate",
          description: "Duplicate code",
        });
      expect(res.status).toBe(409);
    });

    it("rejects concept creation by STUDENT with 403", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(studentToken))
        .send({
          code: "LIN-2",
          title: "Student Concept",
          description: "Should fail",
        });
      expect(res.status).toBe(403);
    });

    it("validates required fields", async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken))
        .send({});
      expect(res.status).toBe(400);
    });

    it("returns 404 for non-existent course", async () => {
      const res = await request(app)
        .post(
          `/api/v1/teacher/courses/${NONEXISTENT_UUID}/concepts`,
        )
        .set(authHeaders(teacherToken))
        .send({
          code: "X-1",
          title: "X",
          description: "Y",
        });
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/v1/teacher/courses/:courseId/concepts", () => {
    beforeAll(async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken))
        .send({
          code: "LIN-2",
          title: "Equations",
          description: "Solving equations",
          orderIndex: 1,
        });
      expect(res.status).toBe(201);
    });

    it("lists concepts for a course (teacher view)", async () => {
      const res = await request(app)
        .get(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.concepts.length).toBeGreaterThanOrEqual(2);
    });

    it("returns 404 for non-existent course", async () => {
      const res = await request(app)
        .get(
          `/api/v1/teacher/courses/${NONEXISTENT_UUID}/concepts`,
        )
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(404);
    });
  });

  describe("PATCH /api/v1/teacher/concepts/:conceptId", () => {
    let conceptId = "";

    beforeAll(async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken))
        .send({
          code: "LIN-3",
          title: "Original",
          description: "Original desc",
        });
      conceptId = res.body.data.concept.id;
    });

    it("updates a concept", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/concepts/${conceptId}`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Updated Title",
          description: "Updated desc",
        });
      expect(res.status).toBe(200);
      expect(res.body.data.concept.title).toBe("Updated Title");
    });

    it("returns 404 for non-existent concept", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/concepts/${NONEXISTENT_UUID}`)
        .set(authHeaders(teacherToken))
        .send({ title: "X" });
      expect(res.status).toBe(404);
    });
  });

  describe("PUT /api/v1/teacher/concepts/:conceptId/prerequisites", () => {
    let conceptAId = "";
    let conceptBId = "";

    beforeAll(async () => {
      const resA = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken))
        .send({
          code: "PRE-A",
          title: "Concept A",
          description: "First concept",
        });
      conceptAId = resA.body.data.concept.id;

      const resB = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken))
        .send({
          code: "PRE-B",
          title: "Concept B",
          description: "Second concept",
        });
      conceptBId = resB.body.data.concept.id;
    });

    it("sets prerequisites for a concept", async () => {
      const res = await request(app)
        .put(`/api/v1/teacher/concepts/${conceptBId}/prerequisites`)
        .set(authHeaders(teacherToken))
        .send({
          prerequisiteConceptIds: [conceptAId],
        });
      expect(res.status).toBe(200);
      expect(res.body.data.concept.prerequisiteConceptIds).toContain(
        conceptAId,
      );
    });

    it("rejects self-dependency", async () => {
      const res = await request(app)
        .put(`/api/v1/teacher/concepts/${conceptAId}/prerequisites`)
        .set(authHeaders(teacherToken))
        .send({
          prerequisiteConceptIds: [conceptAId],
        });
      expect(res.status).toBe(400);
    });

    it("rejects unknown prerequisite concept ID", async () => {
      const res = await request(app)
        .put(`/api/v1/teacher/concepts/${conceptAId}/prerequisites`)
        .set(authHeaders(teacherToken))
        .send({
          prerequisiteConceptIds: [NONEXISTENT_UUID],
        });
      expect(res.status).toBe(400);
    });

    it("returns 404 for non-existent concept", async () => {
      const res = await request(app)
        .put(`/api/v1/teacher/concepts/${NONEXISTENT_UUID}/prerequisites`)
        .set(authHeaders(teacherToken))
        .send({ prerequisiteConceptIds: [] });
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/v1/teacher/concepts/:conceptId", () => {
    let conceptToDeleteId = "";

    beforeAll(async () => {
      const res = await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken))
        .send({
          code: "DEL-1",
          title: "To Delete",
          description: "Will be deleted",
        });
      conceptToDeleteId = res.body.data.concept.id;
    });

    it("deletes a concept", async () => {
      const res = await request(app)
        .delete(`/api/v1/teacher/concepts/${conceptToDeleteId}`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it("returns 404 for non-existent concept", async () => {
      const res = await request(app)
        .delete(`/api/v1/teacher/concepts/${NONEXISTENT_UUID}`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(404);
    });
  });
});
