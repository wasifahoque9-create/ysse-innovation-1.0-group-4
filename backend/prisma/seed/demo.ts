import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { PILOT_IDS } from "./constants";

export interface DemoSeedSummary {
  skipped: boolean;
  reason?: string;
  usersCreated: number;
  usersPreserved: number;
  classesCreated: number;
  classesUpdated: number;
  enrollmentsCreated: number;
  enrollmentsPreserved: number;
}

/**
 * Seeds development-only demo student, teacher, class, and enrollment
 * only when DEMO_SEED_PASSWORD is provided via environment variables.
 * Never overwrites existing user credentials.
 */
export const seedDemoData = async (
  prisma: PrismaClient,
  courseId: string,
): Promise<DemoSeedSummary> => {
  const demoPassword = process.env.DEMO_SEED_PASSWORD?.trim();

  if (process.env.NODE_ENV === "production") {
    return {
      skipped: true,
      reason: "Skipped demo accounts in production environment.",
      usersCreated: 0,
      usersPreserved: 0,
      classesCreated: 0,
      classesUpdated: 0,
      enrollmentsCreated: 0,
      enrollmentsPreserved: 0,
    };
  }

  if (!demoPassword) {
    return {
      skipped: true,
      reason:
        "DEMO_SEED_PASSWORD not set in environment; skipped demo user/class/enrollment creation to avoid hardcoding credentials.",
      usersCreated: 0,
      usersPreserved: 0,
      classesCreated: 0,
      classesUpdated: 0,
      enrollmentsCreated: 0,
      enrollmentsPreserved: 0,
    };
  }

  const passwordHash = await bcrypt.hash(demoPassword, 10);

  let usersCreated = 0;
  let usersPreserved = 0;

  const existingStudent = await prisma.user.findUnique({
    where: { email: "student.demo@learnx.local" },
  });
  const student = existingStudent
    ? (usersPreserved++, existingStudent)
    : (usersCreated++,
      await prisma.user.create({
        data: {
          email: "student.demo@learnx.local",
          name: "Demo Student",
          passwordHash,
          role: "STUDENT",
          isActive: true,
        },
      }));

  const existingTeacher = await prisma.user.findUnique({
    where: { email: "teacher.demo@learnx.local" },
  });
  const teacher = existingTeacher
    ? (usersPreserved++, existingTeacher)
    : (usersCreated++,
      await prisma.user.create({
        data: {
          email: "teacher.demo@learnx.local",
          name: "Demo Teacher",
          passwordHash,
          role: "TEACHER",
          isActive: true,
        },
      }));

  const existingClass = await prisma.teacherClass.findUnique({
    where: { id: PILOT_IDS.teacherClass },
  });
  let classesCreated = 0;
  let classesUpdated = 0;

  if (existingClass) {
    await prisma.teacherClass.update({
      where: { id: PILOT_IDS.teacherClass },
      data: {
        name: "SSC Math — Linear Equations (Demo Class)",
        courseId,
        isActive: true,
      },
    });
    classesUpdated++;
  } else {
    await prisma.teacherClass.create({
      data: {
        id: PILOT_IDS.teacherClass,
        name: "SSC Math — Linear Equations (Demo Class)",
        description: "Development demo class for pilot unit",
        teacherId: teacher.id,
        courseId,
        isActive: true,
      },
    });
    classesCreated++;
  }

  const existingEnrollment = await prisma.enrollment.findUnique({
    where: {
      classId_studentId: {
        classId: PILOT_IDS.teacherClass,
        studentId: student.id,
      },
    },
  });

  let enrollmentsCreated = 0;
  let enrollmentsPreserved = 0;

  if (existingEnrollment) {
    enrollmentsPreserved++;
  } else {
    await prisma.enrollment.create({
      data: {
        classId: PILOT_IDS.teacherClass,
        studentId: student.id,
      },
    });
    enrollmentsCreated++;
  }

  return {
    skipped: false,
    usersCreated,
    usersPreserved,
    classesCreated,
    classesUpdated,
    enrollmentsCreated,
    enrollmentsPreserved,
  };
};
