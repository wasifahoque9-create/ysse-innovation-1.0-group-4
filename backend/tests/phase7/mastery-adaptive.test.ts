import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../src/app";
import config from "../../src/config";
import { prisma } from "../../src/db";

const RUN_TAG = `phase7-${Date.now()}`;

describe("Phase 7 — BKT Mastery Integration, Adaptive Selection & Mastery API", () => {
  let studentId = "";
  let otherStudentId = "";
  let teacherId = "";
  let studentToken = "";
  let otherStudentToken = "";
  let teacherToken = "";

  let courseId = "";
  let c1Id = "";
  let c2Id = "";
  let assessmentId = "";
  let qEasyId = "";
  let qMediumId = "";
  let qHardId = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("TestPass123!", 10);

    const student = await prisma.user.create({
      data: {
        name: "Phase7 Student",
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
        name: "Phase7 Other Student",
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
        name: "Phase7 Teacher",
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
        title: `${RUN_TAG} Adaptive Course`,
        classLevel: "SSC",
        subject: "Mathematics",
        isPublished: true,
      },
    });
    courseId = course.id;

    const c1 = await prisma.concept.create({
      data: {
        courseId,
        code: `${RUN_TAG}-C1`,
        title: "Core Concept",
        description: "Primary concept",
        orderIndex: 1,
        priorityWeight: 1.5,
      },
    });
    c1Id = c1.id;

    const c2 = await prisma.concept.create({
      data: {
        courseId,
        code: `${RUN_TAG}-C2`,
        title: "Secondary Concept",
        description: "Mapped together on Easy item",
        orderIndex: 2,
        priorityWeight: 1.0,
      },
    });
    c2Id = c2.id;

    const qEasy = await prisma.question.create({
      data: {
        courseId,
        questionType: "MCQ",
        difficulty: "EASY",
        stem: `${RUN_TAG} Easy`,
        options: [
          { id: "A", text: "1" },
          { id: "B", text: "2" },
        ],
        answerKey: "A",
        explanation: "Easy explanation",
        status: "ACTIVE",
      },
    });
    qEasyId = qEasy.id;

    const qMedium = await prisma.question.create({
      data: {
        courseId,
        questionType: "MCQ",
        difficulty: "MEDIUM",
        stem: `${RUN_TAG} Medium`,
        options: [
          { id: "A", text: "1" },
          { id: "B", text: "2" },
        ],
        answerKey: "B",
        explanation: "Medium explanation",
        status: "ACTIVE",
      },
    });
    qMediumId = qMedium.id;

    const qHard = await prisma.question.create({
      data: {
        courseId,
        questionType: "MCQ",
        difficulty: "HARD",
        stem: `${RUN_TAG} Hard`,
        options: [
          { id: "A", text: "1" },
          { id: "B", text: "2" },
        ],
        answerKey: "A",
        explanation: "Hard explanation",
        status: "ACTIVE",
      },
    });
    qHardId = qHard.id;

    // qEasy maps to BOTH c1 and c2; qMedium & qHard map to c1
    await prisma.questionConcept.createMany({
      data: [
        { questionId: qEasyId, conceptId: c1Id },
        { questionId: qEasyId, conceptId: c2Id },
        { questionId: qMediumId, conceptId: c1Id },
        { questionId: qHardId, conceptId: c1Id },
      ],
    });

    const assessment = await prisma.assessment.create({
      data: {
        courseId,
        title: `${RUN_TAG} Adaptive Assessment`,
        type: "PRACTICE",
        maxItems: 3,
        isPublished: true,
      },
    });
    assessmentId = assessment.id;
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
      where: { id: assessmentId },
    });
    await prisma.questionConcept.deleteMany({
      where: { questionId: { in: [qEasyId, qMediumId, qHardId] } },
    });
    await prisma.question.deleteMany({
      where: { id: { in: [qEasyId, qMediumId, qHardId] } },
    });
    await prisma.concept.deleteMany({
      where: { courseId },
    });
    await prisma.course.deleteMany({
      where: { id: courseId },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [studentId, otherStudentId, teacherId] } },
    });
    await prisma.$disconnect();
  });

  it("enforces auth and isolation on GET /api/v1/mastery and returns cold-start NOT_ASSESSED defaults", async () => {
    expect((await request(app).get("/api/v1/mastery")).status).toBe(401);
    expect(
      (
        await request(app)
          .get("/api/v1/mastery")
          .set("Authorization", `Bearer ${teacherToken}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get("/api/v1/mastery?courseId=bad-uuid")
          .set("Authorization", `Bearer ${studentToken}`)
      ).status,
    ).toBe(400);

    const res = await request(app)
      .get(`/api/v1/mastery?courseId=${courseId}`)
      .set("Authorization", `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.mastery).toHaveLength(2);
    expect(res.body.data.mastery[0].pKnown).toBe(0.2);
    expect(res.body.data.mastery[0].attemptCount).toBe(0);
    expect(res.body.data.mastery[0].confidenceStatus).toBe("NOT_ASSESSED");
    expect(res.body.data.mastery[0].isInsufficientEvidence).toBe(true);
  });

  it("executes full adaptive loop: EASY -> BKT update (multi-concept) -> MEDIUM -> HARD -> PROVISIONAL_ESTIMATE", async () => {
    const createRes = await request(app)
      .post(`/api/v1/assessments/${assessmentId}/sessions`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(createRes.status).toBe(201);
    const sessionId = createRes.body.data.session.id;

    // 1. Cold-start student -> selects EASY question for c1 (priorityWeight 1.5)
    const next1 = await request(app)
      .get(`/api/v1/sessions/${sessionId}/next-question`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(next1.status).toBe(200);
    expect(next1.body.data.question.id).toBe(qEasyId);
    expect(next1.body.data.question.difficulty).toBe("EASY");

    // Submit correct answer -> updates BOTH c1 and c2 using canonical src/engine BKT
    // (probMastery=0.2, probSlip=0.1, probGuess=0.2, probTransit=0.15 => 0.6000)
    const sub1 = await request(app)
      .post(`/api/v1/sessions/${sessionId}/answers`)
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ questionId: qEasyId, selectedOption: "A", responseTimeMs: 900 });
    expect(sub1.status).toBe(201);
    expect(sub1.body.data.isCorrect).toBe(true);
    expect(sub1.body.data.masteryUpdates).toHaveLength(2);
    for (const m of sub1.body.data.masteryUpdates) {
      expect(m.priorKnown).toBeCloseTo(0.2, 6);
      expect(m.nextKnown).toBeCloseTo(9 / 17 + (8 / 17) * 0.15, 6);
      expect(m.attemptCount).toBe(1);
      expect(m.confidenceStatus).toBe("INSUFFICIENT_EVIDENCE");
    }

    // 2. Now c1 pKnown = 0.60 (0.45..0.75) -> adaptive selector chooses MEDIUM
    const next2 = await request(app)
      .get(`/api/v1/sessions/${sessionId}/next-question`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(next2.status).toBe(200);
    expect(next2.body.data.question.id).toBe(qMediumId);
    expect(next2.body.data.question.difficulty).toBe("MEDIUM");

    const sub2 = await request(app)
      .post(`/api/v1/sessions/${sessionId}/answers`)
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ questionId: qMediumId, selectedOption: "B" });
    expect(sub2.status).toBe(201);
    expect(sub2.body.data.masteryUpdates).toHaveLength(1);
    expect(sub2.body.data.masteryUpdates[0].attemptCount).toBe(2);
    expect(sub2.body.data.masteryUpdates[0].confidenceStatus).toBe(
      "INSUFFICIENT_EVIDENCE",
    );
    expect(sub2.body.data.masteryUpdates[0].nextKnown).toBeGreaterThan(0.75);

    // 3. Now c1 pKnown > 0.75 -> adaptive selector chooses HARD
    const next3 = await request(app)
      .get(`/api/v1/sessions/${sessionId}/next-question`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(next3.status).toBe(200);
    expect(next3.body.data.question.id).toBe(qHardId);
    expect(next3.body.data.question.difficulty).toBe("HARD");

    const sub3 = await request(app)
      .post(`/api/v1/sessions/${sessionId}/answers`)
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ questionId: qHardId, selectedOption: "A" });
    expect(sub3.status).toBe(201);
    expect(sub3.body.data.sessionStatus).toBe("COMPLETED");
    expect(sub3.body.data.masteryUpdates[0].attemptCount).toBe(3);
    expect(sub3.body.data.masteryUpdates[0].confidenceStatus).toBe(
      "PROVISIONAL_ESTIMATE",
    );

    // Verify GET /api/v1/mastery reflects updated mastery for student, while otherStudent remains NOT_ASSESSED
    const myMastery = await request(app)
      .get(`/api/v1/mastery?courseId=${courseId}`)
      .set("Authorization", `Bearer ${studentToken}`);
    expect(myMastery.status).toBe(200);
    const c1Mastery = myMastery.body.data.mastery.find(
      (m: { conceptId: string }) => m.conceptId === c1Id,
    );
    expect(c1Mastery.attemptCount).toBe(3);
    expect(c1Mastery.confidenceStatus).toBe("PROVISIONAL_ESTIMATE");
    expect(c1Mastery.isInsufficientEvidence).toBe(false);

    const otherMastery = await request(app)
      .get(`/api/v1/mastery?courseId=${courseId}`)
      .set("Authorization", `Bearer ${otherStudentToken}`);
    expect(otherMastery.body.data.mastery[0].attemptCount).toBe(0);
    expect(otherMastery.body.data.mastery[0].confidenceStatus).toBe(
      "NOT_ASSESSED",
    );
  });

  it("rolls back Attempt if a mastery update fails inside transaction", async () => {
    const beforeAttempts = await prisma.attempt.count({
      where: { userId: otherStudentId },
    });

    await expect(
      prisma.$transaction(async (tx) => {
        const s = await tx.assessmentSession.create({
          data: {
            assessmentId,
            userId: otherStudentId,
            status: "ACTIVE",
            currentQuestionId: qEasyId,
          },
        });
        await tx.attempt.create({
          data: {
            sessionId: s.id,
            userId: otherStudentId,
            questionId: qEasyId,
            attemptOrder: 1,
            submittedAnswer: { selectedOption: "A" },
            isCorrect: true,
          },
        });
        // Violates student_mastery_p_known_range_chk CHECK constraint (> 1.0)
        await tx.$executeRaw`
          INSERT INTO student_mastery (id, user_id, concept_id, p_known, attempt_count, bkt_params, confidence_status, last_updated_at)
          VALUES (gen_random_uuid(), ${otherStudentId}::uuid, ${c1Id}::uuid, 1.5, 1, '{}'::jsonb, 'INSUFFICIENT_EVIDENCE', NOW())
        `;
      }),
    ).rejects.toThrow();

    const afterAttempts = await prisma.attempt.count({
      where: { userId: otherStudentId },
    });
    expect(afterAttempts).toBe(beforeAttempts);
  });
});
