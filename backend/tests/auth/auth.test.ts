import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../src/app";
import config from "../../src/config";
import { prisma } from "../../src/db";
import auth from "../../src/middleware/auth.middleware";
import errorMiddleware from "../../src/middleware/error.middleware";

const RUN_TAG = `test-auth-${Date.now()}`;
const STUDENT_EMAIL = `${RUN_TAG}-student@example.test`;
const TEACHER_EMAIL = `${RUN_TAG}-teacher@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;
const DISABLED_EMAIL = `${RUN_TAG}-disabled@example.test`;

const createdUserIds: string[] = [];

// Isolated test harness app to verify RBAC middleware routes without polluting src/app.ts
const rbacTestApp = express();
rbacTestApp.use(express.json());
rbacTestApp.get("/rbac/teacher-only", auth("TEACHER"), (req, res) => {
  res.status(200).json({ success: true, user: req.user });
});
rbacTestApp.get("/rbac/admin-only", auth("ADMIN"), (req, res) => {
  res.status(200).json({ success: true, user: req.user });
});
rbacTestApp.get(
  "/rbac/teacher-or-admin",
  auth("TEACHER", "ADMIN"),
  (req, res) => {
    res.status(200).json({ success: true, user: req.user });
  },
);
rbacTestApp.use(errorMiddleware);

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
  await prisma.$disconnect();
});

describe("Phase 5 — Authentication & Authorization", () => {
  let studentId = "";
  let studentToken = "";
  let teacherId = "";
  let teacherToken = "";
  let adminId = "";
  let adminToken = "";
  let disabledId = "";

  describe("POST /api/v1/auth/register", () => {
    it("registers a new STUDENT, hashes password, normalizes email, and omits passwordHash", async () => {
      const res = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Test Student",
          email: `  ${STUDENT_EMAIL.toUpperCase()}  `,
          password: "StrongPassword123!",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(STUDENT_EMAIL);
      expect(res.body.data.user.role).toBe("STUDENT");
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(typeof res.body.data.token).toBe("string");

      studentId = res.body.data.user.id;
      studentToken = res.body.data.token;
      createdUserIds.push(studentId);

      const dbUser = await prisma.user.findUnique({ where: { id: studentId } });
      expect(dbUser).not.toBeNull();
      expect(dbUser!.passwordHash).not.toBe("StrongPassword123!");
      expect(
        await bcrypt.compare("StrongPassword123!", dbUser!.passwordHash),
      ).toBe(true);
    });

    it("rejects duplicate email with 409", async () => {
      const res = await request(app).post("/api/v1/auth/register").send({
        name: "Duplicate Student",
        email: STUDENT_EMAIL,
        password: "StrongPassword123!",
      });
      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it("rejects invalid email, missing fields, and weak password with 400", async () => {
      const invalidEmail = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Student",
          email: "not-an-email",
          password: "StrongPassword123!",
        });
      expect(invalidEmail.status).toBe(400);

      const missingFields = await request(app)
        .post("/api/v1/auth/register")
        .send({});
      expect(missingFields.status).toBe(400);

      const weakPassword = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Student",
          email: `${RUN_TAG}-weak@example.test`,
          password: "123",
        });
      expect(weakPassword.status).toBe(400);
    });

    it("allows public registration as TEACHER and prevents public registration as ADMIN", async () => {
      const teacherRes = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Public Teacher",
          email: `${RUN_TAG}-public-teacher@example.test`,
          password: "StrongPassword123!",
          role: "TEACHER",
        });
      expect(teacherRes.status).toBe(201);
      expect(teacherRes.body.data.user.role).toBe("TEACHER");
      createdUserIds.push(teacherRes.body.data.user.id);

      const adminAttempt = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Fake Admin",
          email: `${RUN_TAG}-fake-admin@example.test`,
          password: "StrongPassword123!",
          role: "ADMIN",
        });
      expect(adminAttempt.status).toBe(403);
    });
  });

  describe("POST /api/v1/auth/login", () => {
    it("logs in an existing student and returns a signed JWT with id, role, and exp", async () => {
      const res = await request(app).post("/api/v1/auth/login").send({
        email: STUDENT_EMAIL,
        password: "StrongPassword123!",
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(typeof res.body.data.token).toBe("string");

      const decoded = jwt.verify(
        res.body.data.token,
        config.jwt_secret,
      ) as jwt.JwtPayload;
      expect(decoded.id).toBe(studentId);
      expect(decoded.role).toBe("STUDENT");
      expect(typeof decoded.exp).toBe("number");
    });

    it("rejects wrong password and unknown email with identical generic 401 message", async () => {
      const wrongPass = await request(app).post("/api/v1/auth/login").send({
        email: STUDENT_EMAIL,
        password: "WrongPassword999!",
      });
      const unknownEmail = await request(app).post("/api/v1/auth/login").send({
        email: `${RUN_TAG}-unknown@example.test`,
        password: "StrongPassword123!",
      });

      expect(wrongPass.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPass.body.message).toBe("Invalid email or password");
      expect(unknownEmail.body.message).toBe("Invalid email or password");
    });

    it("rejects missing credentials and invalid input with 400", async () => {
      const missing = await request(app).post("/api/v1/auth/login").send({});
      expect(missing.status).toBe(400);

      const badEmail = await request(app).post("/api/v1/auth/login").send({
        email: "invalid",
        password: "StrongPassword123!",
      });
      expect(badEmail.status).toBe(400);
    });
  });

  describe("GET /api/v1/auth/me & Authentication Middleware", () => {
    it("returns safe profile for authenticated user without passwordHash", async () => {
      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.id).toBe(studentId);
      expect(res.body.data.user.email).toBe(STUDENT_EMAIL);
      expect(res.body.data.user.role).toBe("STUDENT");
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it("rejects missing, malformed, expired, and invalid-signature tokens with 401", async () => {
      const noHeader = await request(app).get("/api/v1/auth/me");
      expect(noHeader.status).toBe(401);

      const nonBearer = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", studentToken);
      expect(nonBearer.status).toBe(401);

      const malformed = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", "Bearer not.a.jwt");
      expect(malformed.status).toBe(401);

      const expired = jwt.sign(
        { id: studentId, role: "STUDENT" },
        config.jwt_secret,
        { expiresIn: -10 },
      );
      const expiredRes = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${expired}`);
      expect(expiredRes.status).toBe(401);

      const wrongSig = jwt.sign(
        { id: studentId, role: "STUDENT" },
        "wrong-secret-key",
        { expiresIn: "1h" },
      );
      const wrongSigRes = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${wrongSig}`);
      expect(wrongSigRes.status).toBe(401);
    });

    it("rejects disabled user accounts even with a valid JWT", async () => {
      const hash = await bcrypt.hash("StrongPassword123!", 10);
      const disabledUser = await prisma.user.create({
        data: {
          name: "Disabled User",
          email: DISABLED_EMAIL,
          passwordHash: hash,
          role: "STUDENT",
          isActive: false,
        },
      });
      disabledId = disabledUser.id;
      createdUserIds.push(disabledId);

      const token = jwt.sign(
        { id: disabledId, role: "STUDENT" },
        config.jwt_secret,
        { expiresIn: "1h" },
      );

      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(401);
    });
  });

  describe("Role-Based Authorization (RBAC)", () => {
    it("enforces STUDENT, TEACHER, and ADMIN boundaries and ignores stale token roles", async () => {
      const hash = await bcrypt.hash("StrongPassword123!", 10);

      const teacher = await prisma.user.create({
        data: {
          name: "Test Teacher",
          email: TEACHER_EMAIL,
          passwordHash: hash,
          role: "TEACHER",
          isActive: true,
        },
      });
      teacherId = teacher.id;
      createdUserIds.push(teacherId);
      teacherToken = jwt.sign(
        { id: teacherId, role: "TEACHER" },
        config.jwt_secret,
        { expiresIn: "1h" },
      );

      const admin = await prisma.user.create({
        data: {
          name: "Test Admin",
          email: ADMIN_EMAIL,
          passwordHash: hash,
          role: "ADMIN",
          isActive: true,
        },
      });
      adminId = admin.id;
      createdUserIds.push(adminId);
      adminToken = jwt.sign(
        { id: adminId, role: "ADMIN" },
        config.jwt_secret,
        { expiresIn: "1h" },
      );

      // Student denied teacher & admin
      expect(
        (
          await request(rbacTestApp)
            .get("/rbac/teacher-only")
            .set("Authorization", `Bearer ${studentToken}`)
        ).status,
      ).toBe(403);
      expect(
        (
          await request(rbacTestApp)
            .get("/rbac/admin-only")
            .set("Authorization", `Bearer ${studentToken}`)
        ).status,
      ).toBe(403);

      // Teacher allowed teacher, denied admin
      expect(
        (
          await request(rbacTestApp)
            .get("/rbac/teacher-only")
            .set("Authorization", `Bearer ${teacherToken}`)
        ).status,
      ).toBe(200);
      expect(
        (
          await request(rbacTestApp)
            .get("/rbac/admin-only")
            .set("Authorization", `Bearer ${teacherToken}`)
        ).status,
      ).toBe(403);

      // Admin allowed admin & teacher-or-admin
      expect(
        (
          await request(rbacTestApp)
            .get("/rbac/admin-only")
            .set("Authorization", `Bearer ${adminToken}`)
        ).status,
      ).toBe(200);
      expect(
        (
          await request(rbacTestApp)
            .get("/rbac/teacher-or-admin")
            .set("Authorization", `Bearer ${adminToken}`)
        ).status,
      ).toBe(200);

      // Token claiming ADMIN for a DB STUDENT cannot bypass DB role check
      const forgedRoleToken = jwt.sign(
        { id: studentId, role: "ADMIN" },
        config.jwt_secret,
        { expiresIn: "1h" },
      );
      const forgedRes = await request(rbacTestApp)
        .get("/rbac/admin-only")
        .set("Authorization", `Bearer ${forgedRoleToken}`);
      expect(forgedRes.status).toBe(403);
    });
  });
});
