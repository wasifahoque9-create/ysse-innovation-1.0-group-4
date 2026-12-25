import { describe, expect, it, afterAll, beforeAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../src/app";
import config from "../../src/config";
import { prisma } from "../../src/db";

const RUN_TAG = `test-courses-${Date.now()}`;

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

const createAdminUser = async (email: string) => {
  const hash = await (await import("bcryptjs")).default.hash(
    "StrongPassword123!",
    10,
  );
  const user = await prisma.user.create({
    data: {
      name: "Test Admin",
      email,
      passwordHash: hash,
      role: "ADMIN",
      isActive: true,
    },
  });
  createdUserIds.push(user.id);
  const token = jwt.sign(
    { id: user.id, role: "ADMIN" },
    config.jwt_secret,
    { expiresIn: "1h" },
  );
  return { userId: user.id, token };
};

const authHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

const NONEXISTENT_UUID = "11111111-1111-4111-8111-111111111111";

afterAll(async () => {
  if (createdCourseIds.length > 0) {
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

describe("Teacher Course Management", () => {
  let teacherId = "";
  let teacherToken = "";
  let adminId = "";
  let adminToken = "";
  let studentId = "";
  let studentToken = "";

  beforeAll(async () => {
    const teacher = await createUserViaApi(
      `${RUN_TAG}-teacher@example.test`,
      "TEACHER",
    );
    teacherId = teacher.userId;
    teacherToken = teacher.token;

    const admin = await createAdminUser(`${RUN_TAG}-admin@example.test`);
    adminId = admin.userId;
    adminToken = admin.token;

    const student = await createUserViaApi(
      `${RUN_TAG}-student@example.test`,
      "STUDENT",
    );
    studentId = student.userId;
    studentToken = student.token;
  });

  describe("POST /api/v1/teacher/courses", () => {
    it("creates a course as TEACHER", async () => {
      const res = await request(app)
        .post("/api/v1/teacher/courses")
        .set(authHeaders(teacherToken))
        .send({
          title: "Class 9 Mathematics",
          description: "Mathematics course for Class 9",
          classLevel: "CLASS_9",
          subject: "MATHEMATICS",
          curriculum: "NATIONAL_CURRICULUM",
          language: "ENGLISH",
          isPublished: false,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.course.title).toBe("Class 9 Mathematics");
      expect(res.body.data.course.isPublished).toBe(false);
      createdCourseIds.push(res.body.data.course.id);
    });

    it("rejects course creation by STUDENT with 403", async () => {
      const res = await request(app)
        .post("/api/v1/teacher/courses")
        .set(authHeaders(studentToken))
        .send({
          title: "Student Course",
          classLevel: "CLASS_9",
          subject: "MATHEMATICS",
        });
      expect(res.status).toBe(403);
    });

    it("rejects missing authentication with 401", async () => {
      const res = await request(app)
        .post("/api/v1/teacher/courses")
        .send({
          title: "No Auth Course",
          classLevel: "CLASS_9",
          subject: "MATHEMATICS",
        });
      expect(res.status).toBe(401);
    });

    it("validates required fields", async () => {
      const res = await request(app)
        .post("/api/v1/teacher/courses")
        .set(authHeaders(teacherToken))
        .send({});
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toBeDefined();
    });
  });

  describe("GET /api/v1/teacher/courses", () => {
    let courseId = "";

    beforeAll(async () => {
      const res = await request(app)
        .post("/api/v1/teacher/courses")
        .set(authHeaders(teacherToken))
        .send({
          title: "Course for Listing",
          classLevel: "CLASS_9",
          subject: "MATHEMATICS",
        });
      courseId = res.body.data.course.id;
      createdCourseIds.push(courseId);
    });

    it("lists teacher's courses", async () => {
      const res = await request(app)
        .get("/api/v1/teacher/courses")
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.courses)).toBe(true);
    });

    it("allows ADMIN to list all courses", async () => {
      const res = await request(app)
        .get("/api/v1/teacher/courses")
        .set(authHeaders(adminToken));
      expect(res.status).toBe(200);
    });

    it("rejects STUDENT with 403", async () => {
      const res = await request(app)
        .get("/api/v1/teacher/courses")
        .set(authHeaders(studentToken));
      expect(res.status).toBe(403);
    });
  });

  describe("GET /api/v1/teacher/courses/:courseId", () => {
    let courseId = "";

    beforeAll(async () => {
      const res = await request(app)
        .post("/api/v1/teacher/courses")
        .set(authHeaders(teacherToken))
        .send({
          title: "Course for Detail",
          classLevel: "CLASS_9",
          subject: "MATHEMATICS",
        });
      courseId = res.body.data.course.id;
      createdCourseIds.push(courseId);
    });

    it("gets course details by ID", async () => {
      const res = await request(app)
        .get(`/api/v1/teacher/courses/${courseId}`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(200);
      expect(res.body.data.course.id).toBe(courseId);
      expect(res.body.data.course.title).toBe("Course for Detail");
    });

    it("returns 404 for non-existent course ID", async () => {
      const res = await request(app)
        .get(`/api/v1/teacher/courses/${NONEXISTENT_UUID}`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(404);
    });
  });

  describe("PATCH /api/v1/teacher/courses/:courseId", () => {
    let courseId = "";

    beforeAll(async () => {
      const res = await request(app)
        .post("/api/v1/teacher/courses")
        .set(authHeaders(teacherToken))
        .send({
          title: "Original Title",
          classLevel: "CLASS_9",
          subject: "MATHEMATICS",
        });
      courseId = res.body.data.course.id;
      createdCourseIds.push(courseId);
    });

    it("updates course details", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/courses/${courseId}`)
        .set(authHeaders(teacherToken))
        .send({
          title: "Updated Title",
          description: "Updated description",
        });
      expect(res.status).toBe(200);
      expect(res.body.data.course.title).toBe("Updated Title");
      expect(res.body.data.course.description).toBe("Updated description");
    });

    it("publishes course (isPublished: true)", async () => {
      // First add a concept so publishing is valid
      await request(app)
        .post(`/api/v1/teacher/courses/${courseId}/concepts`)
        .set(authHeaders(teacherToken))
        .send({
          code: "PUB-1",
          title: "Publish Concept",
          description: "Concept for publishing",
        });

      const res = await request(app)
        .patch(`/api/v1/teacher/courses/${courseId}`)
        .set(authHeaders(teacherToken))
        .send({ isPublished: true });
      expect(res.status).toBe(200);
      expect(res.body.data.course.isPublished).toBe(true);
    });

    it("unpublishes course (isPublished: false)", async () => {
      const res = await request(app)
        .patch(`/api/v1/teacher/courses/${courseId}`)
        .set(authHeaders(teacherToken))
        .send({ isPublished: false });
      expect(res.status).toBe(200);
      expect(res.body.data.course.isPublished).toBe(false);
    });

    it("rejects publishing a course with no concepts", async () => {
      const res = await request(app)
        .post("/api/v1/teacher/courses")
        .set(authHeaders(teacherToken))
        .send({
          title: "Empty Course",
          classLevel: "CLASS_9",
          subject: "MATHEMATICS",
        });
      expect(res.status).toBe(201);
      const emptyCourseId = res.body.data.course.id;
      createdCourseIds.push(emptyCourseId);

      const publishRes = await request(app)
        .patch(`/api/v1/teacher/courses/${emptyCourseId}`)
        .set(authHeaders(teacherToken))
        .send({ isPublished: true });
      expect(publishRes.status).toBe(400);
    });
  });

  describe("DELETE /api/v1/teacher/courses/:courseId", () => {
    it("deletes a course with no dependents", async () => {
      const res = await request(app)
        .post("/api/v1/teacher/courses")
        .set(authHeaders(teacherToken))
        .send({
          title: "Course to Delete",
          classLevel: "CLASS_9",
          subject: "MATHEMATICS",
        });
      expect(res.status).toBe(201);
      const courseId = res.body.data.course.id;

      const delRes = await request(app)
        .delete(`/api/v1/teacher/courses/${courseId}`)
        .set(authHeaders(teacherToken));
      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);
    });

    it("returns 404 for non-existent course", async () => {
      const res = await request(app)
        .delete(`/api/v1/teacher/courses/${NONEXISTENT_UUID}`)
        .set(authHeaders(teacherToken));
      expect(res.status).toBe(404);
    });
  });

  describe("Student-facing: GET /api/v1/courses", () => {
    it("only returns published courses to students", async () => {
      const res = await request(app).get("/api/v1/courses");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      for (const course of res.body.data.courses) {
        expect(course.isPublished).toBe(true);
      }
    });
  });
});
