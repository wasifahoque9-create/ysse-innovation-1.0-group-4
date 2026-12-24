import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../src/app";
import config from "../../src/config";
import { prisma } from "../../src/db";

const RUN_TAG = `phase6-${Date.now()}`;

describe("Phase 6 — Catalog, Assessment Sessions & Answer Submission", () => {
  let studentId = "";
  let otherStudentId = "";
  let teacherId = "";
  let studentToken = "";
  let otherStudentToken = "";
  let teacherToken = "";

  let publishedCourseId = "";
  let unpublishedCourseId = "";
  let assessmentId = "";
  let unpublishedAssessmentId = "";
  let q1Id = "";
  let q2Id = "";
  let draftQId = "";
  let otherCourseQId = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("TestPass123!", 10);

    const student = await prisma.user.create({
      data: {
        name: "Phase6 Student",
        email: `${RUN_TAG}-student@example.test`,
        passwordHash: hash,
        role: "STUDENT",
      },
    });
    studentId = student.id;
    studentToken = jwt.sign(
      { id: studentId, role: "STUDENT" },
      config.jwt_secret,
      { expiresIn: "1h" },
    );

    const otherStudent = await prisma.user.create({
      data: {
        name: "Phase6 Other Student",
        email: `${RUN_TAG}-other@example.test`,
        passwordHash: hash,
        role: "STUDENT",
      },
    });
    otherStudentId = otherStudent.id;
    otherStudentToken = jwt.sign(
      { id: otherStudentId, role: "STUDENT" },
      config.jwt_secret,
      { expiresIn: "1h" },
    );

    const teacher = await prisma.user.create({
      data: {
        name: "Phase6 Teacher",
        email: `${RUN_TAG}-teacher@example.test`,
        passwordHash: hash,
        role: "TEACHER",
      },
    });
    teacherId = teacher.id;
    teacherToken = jwt.sign(
      { id: teacherId, role: "TEACHER" },
      config.jwt_secret,
      { expiresIn: "1h" },
    );

    const pubCourse = await prisma.course.create({
      data: {
        title: `${RUN_TAG} Published Course`,
        classLevel: "SSC",
        subject: "Mathematics",
        isPublished: true,
      },
    });
    publishedCourseId = pubCourse.id;

    const unpubCourse = await prisma.course.create({
      data: {
        title: `${RUN_TAG} Unpublished Course`,
        classLevel: "SSC",
        subject: "Mathematics",
        isPublished: false,
      },
    });
    unpublishedCourseId = unpubCourse.id;

    const c1 = await prisma.concept.create({
      data: {
        courseId: publishedCourseId,
        code: `${RUN_TAG}-C1`,
        title: "Concept 1",
        description: "Desc 1",
        orderIndex: 1,
      },
    });

    const q1 = await prisma.question.create({
      data: {
        courseId: publishedCourseId,
        questionType: "MCQ",
        difficulty: "EASY",
        stem: `${RUN_TAG} Q1: x + 2 = 5`,
        options: [
          { id: "A", text: "2" },
          { id: "B", text: "3" },
        ],
        answerKey: "B",
        explanation: "x = 5 - 2 = 3",
        status: "ACTIVE",
      },
    });
    q1Id = q1.id;

    const q2 = await prisma.question.create({
      data: {
        courseId: publishedCourseId,
        questionType: "MCQ",
        difficulty: "MEDIUM",
        stem: `${RUN_TAG} Q2: 2x = 10`,
        options: [
          { id: "A", text: "5" },
          { id: "B", text: "8" },
        ],
        answerKey: "A",
        explanation: "x = 10 / 2 = 5",
        status: "ACTIVE",
      },
    });
    q2Id = q2.id;

    const draftQ = await prisma.question.create({
      data: {
        courseId: publishedCourseId,
        questionType: "MCQ",
        difficulty: "HARD",
        stem: `${RUN_TAG} Draft Q`,
        options: [{ id: "A", text: "1" }],
        answerKey: "A",
        explanation: "Draft",
        status: "DRAFT",
      },
    });
    draftQId = draftQ.id;

    const otherQ = await prisma.question.create({
      data: {
        courseId: unpublishedCourseId,
        questionType: "MCQ",
        difficulty: "EASY",
        stem: `${RUN_TAG} Other Course Q`,
        options: [{ id: "A", text: "1" }],
        answerKey: "A",
        explanation: "Other",
        status: "ACTIVE",
      },
    });
    otherCourseQId = otherQ.id;

    await prisma.questionConcept.createMany({
      data: [
        { questionId: q1Id, conceptId: c1.id },
        { questionId: q2Id, conceptId: c1.id },
      ],
    });

    const assessment = await prisma.assessment.create({
      data: {
        courseId: publishedCourseId,
        title: `${RUN_TAG} Diagnostic`,
        type: "DIAGNOSTIC",
        maxItems: 2,
        isPublished: true,
      },
    });
    assessmentId = assessment.id;

    const unpubAssessment = await prisma.assessment.create({
      data: {
        courseId: unpublishedCourseId,
        title: `${RUN_TAG} Unpublished Assessment`,
        type: "DIAGNOSTIC",
        maxItems: 2,
        isPublished: true,
      },
    });
    unpublishedAssessmentId = unpubAssessment.id;
  });

  afterAll(async () => {
    await prisma.studentMastery.deleteMany({
      where: { userId: { in: [studentId, otherStudentId] } },
    });
    await prisma.attempt.deleteMany({
      where: { userId: { in: [studentId, otherStudentId] } },
    });
    await prisma.assessmentSession.deleteMany({
      where: { userId: { in: [studentId, otherStudentId] } },
    });
    await prisma.assessment.deleteMany({
      where: { id: { in: [assessmentId, unpublishedAssessmentId] } },
    });
    await prisma.questionConcept.deleteMany({
      where: { questionId: { in: [q1Id, q2Id, draftQId, otherCourseQId] } },
    });
    await prisma.question.deleteMany({
      where: { id: { in: [q1Id, q2Id, draftQId, otherCourseQId] } },
    });
    await prisma.concept.deleteMany({
      where: { courseId: { in: [publishedCourseId, unpublishedCourseId] } },
    });
    await prisma.course.deleteMany({
      where: { id: { in: [publishedCourseId, unpublishedCourseId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [studentId, otherStudentId, teacherId] } },
    });
    await prisma.$disconnect();
  });

  describe("Catalog & Assessments", () => {
    it("returns published courses and excludes unpublished courses", async () => {
      const res = await request(app).get("/api/v1/courses");
      expect(res.status).toBe(200);
      const ids = res.body.data.courses.map((c: { id: string }) => c.id);
      expect(ids).toContain(publishedCourseId);
      expect(ids).not.toContain(unpublishedCourseId);
    });

    it("returns course details and scoped concepts, and rejects invalid/missing IDs", async () => {
      const detail = await request(app).get(
        `/api/v1/courses/${publishedCourseId}`,
      );
      expect(detail.status).toBe(200);
      expect(detail.body.data.course.id).toBe(publishedCourseId);

      const concepts = await request(app).get(
        `/api/v1/courses/${publishedCourseId}/concepts`,
      );
      expect(concepts.status).toBe(200);
      expect(concepts.body.data.concepts).toHaveLength(1);

      expect(
        (await request(app).get(`/api/v1/courses/${unpublishedCourseId}`))
          .status,
      ).toBe(404);
      expect(
        (await request(app).get("/api/v1/courses/not-a-uuid")).status,
      ).toBe(400);
    });

    it("lists published assessments filtered by courseId and excludes unpublished courses", async () => {
      const res = await request(app).get(
        `/api/v1/assessments?courseId=${publishedCourseId}`,
      );
      expect(res.status).toBe(200);
      const ids = res.body.data.assessments.map((a: { id: string }) => a.id);
      expect(ids).toContain(assessmentId);
      expect(ids).not.toContain(unpublishedAssessmentId);

      expect(
        (await request(app).get("/api/v1/assessments?courseId=bad-uuid"))
          .status,
      ).toBe(400);
    });
  });

  describe("Session Creation, Idempotent Question Delivery, Grading & Concurrency", () => {
    let sessionId = "";
    let firstQId = "";

    it("enforces STUDENT auth on session creation and rejects unpublished assessments", async () => {
      expect(
        (
          await request(app).post(
            `/api/v1/assessments/${assessmentId}/sessions`,
          )
        ).status,
      ).toBe(401);

      expect(
        (
          await request(app)
            .post(`/api/v1/assessments/${assessmentId}/sessions`)
            .set("Authorization", `Bearer ${teacherToken}`)
        ).status,
      ).toBe(403);

      expect(
        (
          await request(app)
            .post(`/api/v1/assessments/${unpublishedAssessmentId}/sessions`)
            .set("Authorization", `Bearer ${studentToken}`)
        ).status,
      ).toBe(404);
    });

    it("creates a session, enforces single active session, and protects ownership", async () => {
      const res = await request(app)
        .post(`/api/v1/assessments/${assessmentId}/sessions`)
        .set("Authorization", `Bearer ${studentToken}`);

      expect(res.status).toBe(201);
      expect(res.body.data.session.status).toBe("ACTIVE");
      expect(res.body.data.session.maxItems).toBe(2);
      sessionId = res.body.data.session.id;

      // Duplicate active session rejected
      const dup = await request(app)
        .post(`/api/v1/assessments/${assessmentId}/sessions`)
        .set("Authorization", `Bearer ${studentToken}`);
      expect(dup.status).toBe(409);

      // Other student cannot access session
      expect(
        (
          await request(app)
            .get(`/api/v1/sessions/${sessionId}`)
            .set("Authorization", `Bearer ${otherStudentToken}`)
        ).status,
      ).toBe(403);
    });

    it("delivers active question idempotently without exposing answerKey, explanation, or IRT fields", async () => {
      const first = await request(app)
        .get(`/api/v1/sessions/${sessionId}/next-question`)
        .set("Authorization", `Bearer ${studentToken}`);

      expect(first.status).toBe(200);
      const q = first.body.data.question;
      expect([q1Id, q2Id]).toContain(q.id);
      expect(q.id).not.toBe(draftQId);
      expect(q.id).not.toBe(otherCourseQId);
      expect(q.answerKey).toBeUndefined();
      expect(q.explanation).toBeUndefined();
      expect(q.irtA).toBeUndefined();
      expect(q.irtB).toBeUndefined();
      expect(q.parameterSource).toBeUndefined();
      firstQId = q.id;

      // Idempotent repeated call returns exact same question
      const second = await request(app)
        .get(`/api/v1/sessions/${sessionId}/next-question`)
        .set("Authorization", `Bearer ${studentToken}`);
      expect(second.status).toBe(200);
      expect(second.body.data.question.id).toBe(firstQId);
    });

    it("rejects cross-course/undelivered questions and invalid options, and handles concurrent submissions safely", async () => {
      // Undelivered / cross-course question rejected
      const cross = await request(app)
        .post(`/api/v1/sessions/${sessionId}/answers`)
        .set("Authorization", `Bearer ${studentToken}`)
        .send({ questionId: otherCourseQId, selectedOption: "A" });
      expect(cross.status).toBe(400);

      // Invalid option rejected
      const badOpt = await request(app)
        .post(`/api/v1/sessions/${sessionId}/answers`)
        .set("Authorization", `Bearer ${studentToken}`)
        .send({ questionId: firstQId, selectedOption: "Z" });
      expect(badOpt.status).toBe(400);

      // Concurrent submissions for the same delivered question: exactly 1 succeeds, 1 fails
      const correctOption = firstQId === q1Id ? "B" : "A";
      const [sub1, sub2] = await Promise.all([
        request(app)
          .post(`/api/v1/sessions/${sessionId}/answers`)
          .set("Authorization", `Bearer ${studentToken}`)
          .send({
            questionId: firstQId,
            selectedOption: correctOption,
            responseTimeMs: 1200,
            isCorrect: false, // must be ignored by server
          }),
        request(app)
          .post(`/api/v1/sessions/${sessionId}/answers`)
          .set("Authorization", `Bearer ${studentToken}`)
          .send({
            questionId: firstQId,
            selectedOption: correctOption,
            responseTimeMs: 1200,
          }),
      ]);

      const statuses = [sub1.status, sub2.status].sort();
      expect(statuses[0]).toBe(201);
      expect([400, 409]).toContain(statuses[1]);

      const winner = sub1.status === 201 ? sub1 : sub2;
      expect(winner.body.data.isCorrect).toBe(true);
      expect(winner.body.data.sessionStatus).toBe("ACTIVE");
      expect(winner.body.data.progress.attemptedCount).toBe(1);
    });

    it("delivers second non-repeated question, grades incorrect answer, completes session, and returns safe results", async () => {
      const next = await request(app)
        .get(`/api/v1/sessions/${sessionId}/next-question`)
        .set("Authorization", `Bearer ${studentToken}`);

      expect(next.status).toBe(200);
      const secondQId = next.body.data.question.id;
      expect(secondQId).not.toBe(firstQId);

      const wrongOption = secondQId === q1Id ? "A" : "B";
      const submit = await request(app)
        .post(`/api/v1/sessions/${sessionId}/answers`)
        .set("Authorization", `Bearer ${studentToken}`)
        .send({
          questionId: secondQId,
          selectedOption: wrongOption,
          responseTimeMs: 2500,
        });

      expect(submit.status).toBe(201);
      expect(submit.body.data.isCorrect).toBe(false);
      expect(submit.body.data.sessionStatus).toBe("COMPLETED");
      expect(submit.body.data.progress.attemptedCount).toBe(2);
      expect(submit.body.data.progress.remainingCount).toBe(0);

      // Completed session rejects next-question and further answers
      expect(
        (
          await request(app)
            .get(`/api/v1/sessions/${sessionId}/next-question`)
            .set("Authorization", `Bearer ${studentToken}`)
        ).status,
      ).toBe(409);

      expect(
        (
          await request(app)
            .post(`/api/v1/sessions/${sessionId}/answers`)
            .set("Authorization", `Bearer ${studentToken}`)
            .send({ questionId: secondQId, selectedOption: wrongOption })
        ).status,
      ).toBe(409);

      // Results endpoint returns summary without answerKey
      const results = await request(app)
        .get(`/api/v1/sessions/${sessionId}/results`)
        .set("Authorization", `Bearer ${studentToken}`);

      expect(results.status).toBe(200);
      expect(results.body.data.status).toBe("COMPLETED");
      expect(results.body.data.summary.attemptedCount).toBe(2);
      expect(results.body.data.summary.correctCount).toBe(1);
      expect(results.body.data.summary.scorePercentage).toBe(50);
      for (const a of results.body.data.attempts) {
        expect(a.answerKey).toBeUndefined();
      }
    });
  });
});
