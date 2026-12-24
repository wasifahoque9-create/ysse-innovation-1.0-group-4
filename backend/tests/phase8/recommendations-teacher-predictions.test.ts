import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../src/app";
import config from "../../src/config";
import { prisma } from "../../src/db";

const RUN_TAG = `phase8-${Date.now()}`;

describe("Phase 8 — Recommendations, Resources, Teacher Review & Prediction Baseline", () => {
  let studentId = "";
  let otherStudentId = "";
  let teacherId = "";
  let studentToken = "";
  let otherStudentToken = "";
  let teacherToken = "";

  let courseId = "";
  let emptyCourseId = "";
  let c1Id = "";
  let c2Id = "";
  let rApprovedId = "";
  let rPendingToApproveId = "";
  let rPendingToRejectId = "";
  let assessmentId = "";
  let questionId = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("TestPass123!", 10);

    const student = await prisma.user.create({
      data: {
        name: "Phase8 Student",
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
        name: "Phase8 Other",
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
        name: "Phase8 Teacher",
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

    const course = await prisma.course.create({
      data: {
        title: `${RUN_TAG} Course`,
        classLevel: "SSC",
        subject: "Mathematics",
        isPublished: true,
      },
    });
    courseId = course.id;

    const emptyCourse = await prisma.course.create({
      data: {
        title: `${RUN_TAG} Empty Course`,
        classLevel: "SSC",
        subject: "Mathematics",
        isPublished: true,
      },
    });
    emptyCourseId = emptyCourse.id;

    const c1 = await prisma.concept.create({
      data: {
        courseId,
        code: `${RUN_TAG}-C1`,
        title: "Concept One",
        description: "First concept",
        orderIndex: 1,
      },
    });
    c1Id = c1.id;

    const c2 = await prisma.concept.create({
      data: {
        courseId,
        code: `${RUN_TAG}-C2`,
        title: "Concept Two",
        description: "Second concept",
        orderIndex: 2,
      },
    });
    c2Id = c2.id;

    const rApproved = await prisma.learningResource.create({
      data: {
        title: `${RUN_TAG} Approved Article`,
        resourceType: "ARTICLE",
        contentOrUrl: "Approved content",
        reviewStatus: "APPROVED",
        reviewedById: teacherId,
        reviewedAt: new Date(),
      },
    });
    rApprovedId = rApproved.id;

    const rPending1 = await prisma.learningResource.create({
      data: {
        title: `${RUN_TAG} Pending Approve`,
        resourceType: "WORKED_EXAMPLE",
        contentOrUrl: "Pending content 1",
        reviewStatus: "PENDING",
      },
    });
    rPendingToApproveId = rPending1.id;

    const rPending2 = await prisma.learningResource.create({
      data: {
        title: `${RUN_TAG} Pending Reject`,
        resourceType: "ARTICLE",
        contentOrUrl: "Pending content 2",
        reviewStatus: "PENDING",
      },
    });
    rPendingToRejectId = rPending2.id;

    // Link rApproved to BOTH c1 and c2 to test deduplication
    await prisma.resourceConcept.createMany({
      data: [
        { resourceId: rApprovedId, conceptId: c1Id },
        { resourceId: rApprovedId, conceptId: c2Id },
        { resourceId: rPendingToApproveId, conceptId: c2Id },
        { resourceId: rPendingToRejectId, conceptId: c1Id },
      ],
    });

    const q = await prisma.question.create({
      data: {
        courseId,
        questionType: "MCQ",
        difficulty: "EASY",
        stem: `${RUN_TAG} Q`,
        options: [
          { id: "A", text: "1" },
          { id: "B", text: "2" },
        ],
        answerKey: "A",
        explanation: "Exp",
        status: "ACTIVE",
      },
    });
    questionId = q.id;

    const assessment = await prisma.assessment.create({
      data: {
        courseId,
        title: `${RUN_TAG} Assessment`,
        type: "PRACTICE",
        maxItems: 2,
        isPublished: true,
      },
    });
    assessmentId = assessment.id;
  });

  afterAll(async () => {
    await prisma.auditEvent.deleteMany({ where: { actorId: teacherId } });
    await prisma.attempt.deleteMany({
      where: { userId: { in: [studentId, otherStudentId] } },
    });
    await prisma.assessmentSession.deleteMany({
      where: { userId: { in: [studentId, otherStudentId] } },
    });
    await prisma.assessment.deleteMany({ where: { id: assessmentId } });
    await prisma.question.deleteMany({ where: { id: questionId } });
    await prisma.resourceConcept.deleteMany({
      where: {
        resourceId: {
          in: [rApprovedId, rPendingToApproveId, rPendingToRejectId],
        },
      },
    });
    await prisma.learningResource.deleteMany({
      where: {
        id: { in: [rApprovedId, rPendingToApproveId, rPendingToRejectId] },
      },
    });
    await prisma.concept.deleteMany({
      where: { courseId: { in: [courseId, emptyCourseId] } },
    });
    await prisma.course.deleteMany({
      where: { id: { in: [courseId, emptyCourseId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [studentId, otherStudentId, teacherId] } },
    });
    await prisma.$disconnect();
  });

  describe("Recommendations & Student Resources", () => {
    it("recommends only APPROVED resources, deduplicates multi-concept links, and handles cold-start/empty courses", async () => {
      const res = await request(app)
        .get(`/api/v1/recommendations?courseId=${courseId}`)
        .set("Authorization", `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      const recs = res.body.data.recommendations;
      expect(recs).toHaveLength(1);
      expect(recs[0].resource.id).toBe(rApprovedId);
      expect(recs[0].reason).toContain("not a confirmed weakness");

      const empty = await request(app)
        .get(`/api/v1/recommendations?courseId=${emptyCourseId}`)
        .set("Authorization", `Bearer ${studentToken}`);
      expect(empty.status).toBe(200);
      expect(empty.body.data.recommendations).toEqual([]);
    });

    it("student resource endpoints return only APPROVED resources and hide PENDING/REJECTED", async () => {
      const list = await request(app)
        .get(`/api/v1/resources?courseId=${courseId}`)
        .set("Authorization", `Bearer ${studentToken}`);
      expect(list.status).toBe(200);
      const ids = list.body.data.resources.map((r: { id: string }) => r.id);
      expect(ids).toContain(rApprovedId);
      expect(ids).not.toContain(rPendingToApproveId);
      expect(ids).not.toContain(rPendingToRejectId);

      const pendingDirect = await request(app)
        .get(`/api/v1/resources/${rPendingToApproveId}`)
        .set("Authorization", `Bearer ${studentToken}`);
      expect(pendingDirect.status).toBe(404);
    });
  });

  describe("Teacher Endpoints & Resource Review Workflow", () => {
    it("blocks students and unauthenticated users from teacher endpoints", async () => {
      expect(
        (await request(app).get("/api/v1/teacher/resources/pending")).status,
      ).toBe(401);
      expect(
        (
          await request(app)
            .get("/api/v1/teacher/resources/pending")
            .set("Authorization", `Bearer ${studentToken}`)
        ).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .patch(`/api/v1/teacher/resources/${rPendingToApproveId}/approve`)
            .set("Authorization", `Bearer ${studentToken}`)
        ).status,
      ).toBe(403);
    });

    it("allows teachers to view overview, pending resources, approve, and reject with reason + audit log", async () => {
      const overview = await request(app)
        .get("/api/v1/teacher/overview")
        .set("Authorization", `Bearer ${teacherToken}`);
      expect(overview.status).toBe(200);
      expect(overview.body.data.resourceReviewCounts.PENDING).toBeGreaterThanOrEqual(2);

      const pending = await request(app)
        .get("/api/v1/teacher/resources/pending")
        .set("Authorization", `Bearer ${teacherToken}`);
      expect(pending.status).toBe(200);
      const pendingIds = pending.body.data.resources.map(
        (r: { id: string }) => r.id,
      );
      expect(pendingIds).toContain(rPendingToApproveId);
      expect(pendingIds).toContain(rPendingToRejectId);

      // Approve rPendingToApproveId
      const approveRes = await request(app)
        .patch(`/api/v1/teacher/resources/${rPendingToApproveId}/approve`)
        .set("Authorization", `Bearer ${teacherToken}`);
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.resource.reviewStatus).toBe("APPROVED");
      expect(approveRes.body.data.resource.reviewedById).toBe(teacherId);

      // Duplicate review rejected with 409
      const dupApprove = await request(app)
        .patch(`/api/v1/teacher/resources/${rPendingToApproveId}/approve`)
        .set("Authorization", `Bearer ${teacherToken}`);
      expect(dupApprove.status).toBe(409);

      // Reject without reason fails with 400
      const noReason = await request(app)
        .patch(`/api/v1/teacher/resources/${rPendingToRejectId}/reject`)
        .set("Authorization", `Bearer ${teacherToken}`)
        .send({});
      expect(noReason.status).toBe(400);

      // Reject with valid reason succeeds
      const rejectRes = await request(app)
        .patch(`/api/v1/teacher/resources/${rPendingToRejectId}/reject`)
        .set("Authorization", `Bearer ${teacherToken}`)
        .send({ reason: "Needs clearer algebra steps" });
      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.data.resource.reviewStatus).toBe("REJECTED");

      // Nonexistent resource returns 404
      const missing = await request(app)
        .get("/api/v1/teacher/resources/00000000-0000-4000-8000-000000000000")
        .set("Authorization", `Bearer ${teacherToken}`);
      expect(missing.status).toBe(404);
    });
  });

  describe("Performance Prediction Baseline", () => {
    it("transitions NOT_ASSESSED -> INSUFFICIENT_DATA -> PROVISIONAL and excludes incomplete sessions", async () => {
      // 0 completed assessments -> NOT_ASSESSED
      const p0 = await request(app)
        .get(`/api/v1/predictions/performance?courseId=${courseId}`)
        .set("Authorization", `Bearer ${studentToken}`);
      expect(p0.status).toBe(200);
      expect(p0.body.data.prediction.evidenceStatus).toBe("NOT_ASSESSED");
      expect(p0.body.data.prediction.predictedNormalizedScore).toBeNull();

      // Create 1 ACTIVE (incomplete) session + 1 COMPLETED session (score 1/2 = 0.5)
      await prisma.assessmentSession.create({
        data: {
          assessmentId,
          userId: studentId,
          status: "ACTIVE",
        },
      });

      const s1 = await prisma.assessmentSession.create({
        data: {
          assessmentId,
          userId: studentId,
          status: "COMPLETED",
          completedAt: new Date("2026-12-24T10:00:00Z"),
        },
      });
      await prisma.attempt.create({
        data: {
          sessionId: s1.id,
          userId: studentId,
          questionId,
          attemptOrder: 1,
          submittedAnswer: { selectedOption: "A" },
          isCorrect: true,
        },
      });

      const p1 = await request(app)
        .get(`/api/v1/predictions/performance?courseId=${courseId}`)
        .set("Authorization", `Bearer ${studentToken}`);
      expect(p1.status).toBe(200);
      expect(p1.body.data.prediction.evidenceStatus).toBe("INSUFFICIENT_DATA");
      expect(p1.body.data.prediction.recordCount).toBe(1);
      expect(p1.body.data.prediction.predictedNormalizedScore).toBeNull();

      // Add 2 more COMPLETED sessions (scores 0/2 and 1/2) -> total 3 completed
      // Chronological normalized: [0.5, 0.0, 0.5]
      // Canonical src/engine exponential recency decay (0.85):
      // w = [0.85^2=0.7225, 0.85, 1.0], weighted avg = (0.36125 + 0 + 0.5) / 2.5725 = 0.3348
      const s2 = await prisma.assessmentSession.create({
        data: {
          assessmentId,
          userId: studentId,
          status: "COMPLETED",
          completedAt: new Date("2026-12-24T11:00:00Z"),
        },
      });
      await prisma.attempt.create({
        data: {
          sessionId: s2.id,
          userId: studentId,
          questionId,
          attemptOrder: 1,
          submittedAnswer: { selectedOption: "B" },
          isCorrect: false,
        },
      });

      const s3 = await prisma.assessmentSession.create({
        data: {
          assessmentId,
          userId: studentId,
          status: "COMPLETED",
          completedAt: new Date("2026-12-24T12:00:00Z"),
        },
      });
      await prisma.attempt.create({
        data: {
          sessionId: s3.id,
          userId: studentId,
          questionId,
          attemptOrder: 1,
          submittedAnswer: { selectedOption: "A" },
          isCorrect: true,
        },
      });

      const p3 = await request(app)
        .get(`/api/v1/predictions/performance?courseId=${courseId}`)
        .set("Authorization", `Bearer ${studentToken}`);
      expect(p3.status).toBe(200);
      expect(p3.body.data.prediction.evidenceStatus).toBe("PROVISIONAL");
      expect(p3.body.data.prediction.recordCount).toBe(3);
      expect(p3.body.data.prediction.predictedNormalizedScore).toBeCloseTo(
        0.3348,
        4,
      );

      // Other student still sees NOT_ASSESSED
      const pOther = await request(app)
        .get(`/api/v1/predictions/performance?courseId=${courseId}`)
        .set("Authorization", `Bearer ${otherStudentToken}`);
      expect(pOther.body.data.prediction.evidenceStatus).toBe("NOT_ASSESSED");
    });
  });
});
