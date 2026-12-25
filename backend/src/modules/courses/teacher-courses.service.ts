import { prisma } from "../../db";
import { AppError } from "../../utils/AppError";
import type {
  CreateCourseBody,
  UpdateCourseBody,
} from "./teacher-courses.validation";

export interface TeacherCourseDto {
  id: string;
  title: string;
  description: string | null;
  classLevel: string;
  subject: string;
  curriculum: string;
  language: string;
  isPublished: boolean;
  ownerId: string | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: {
    concepts: number;
    questions: number;
    assessments: number;
  };
}

/**
 * Create a new course for the authenticated teacher.
 * Teachers can only create courses they own; ADMIN can create on behalf of any
 * owner (but ownership is recorded as the creating user).
 */
export const createTeacherCourse = async (
  userId: string,
  body: CreateCourseBody,
): Promise<TeacherCourseDto> => {
  const course = await prisma.course.create({
    data: {
      title: body.title,
      description: body.description ?? null,
      classLevel: body.classLevel,
      subject: body.subject,
      curriculum: body.curriculum ?? "NCTB",
      language: body.language ?? "bn-en",
      isPublished: body.isPublished ?? false,
      ownerId: userId,
    },
    select: {
      id: true,
      title: true,
      description: true,
      classLevel: true,
      subject: true,
      curriculum: true,
      language: true,
      isPublished: true,
      ownerId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    classLevel: course.classLevel,
    subject: course.subject,
    curriculum: course.curriculum,
    language: course.language,
    isPublished: course.isPublished,
    ownerId: course.ownerId,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
};

/**
 * List courses that the authenticated teacher is authorized to manage.
 * TEACHER: only their own courses. ADMIN: all courses.
 */
export const listTeacherCourses = async (
  userId: string,
  role: string,
): Promise<TeacherCourseDto[]> => {
  const where =
    role === "ADMIN"
      ? {}
      : { ownerId: userId };
  const courses = await prisma.course.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      classLevel: true,
      subject: true,
      curriculum: true,
      language: true,
      isPublished: true,
      ownerId: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          concepts: { where: { isActive: true } },
          questions: { where: { status: "ACTIVE" } },
          assessments: { where: { isPublished: true } },
        },
      },
    },
  });

  return courses.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    classLevel: c.classLevel,
    subject: c.subject,
    curriculum: c.curriculum,
    language: c.language,
    isPublished: c.isPublished,
    ownerId: c.ownerId,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    _count: c._count,
  }));
};

/**
 * Get course details for a teacher. Validates the course exists.
 */
export const getTeacherCourseById = async (
  courseId: string,
  requestingUserId: string,
  requestingUserRole: string,
): Promise<TeacherCourseDto> => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      title: true,
      description: true,
      classLevel: true,
      subject: true,
      curriculum: true,
      language: true,
      isPublished: true,
      ownerId: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          concepts: { where: { isActive: true } },
          questions: { where: { status: "ACTIVE" } },
          assessments: { where: { isPublished: true } },
        },
      },
    },
  });

  if (!course) {
    throw new AppError(404, "Course not found");
  }

  if (requestingUserRole !== "ADMIN" && course.ownerId !== requestingUserId) {
    throw new AppError(403, "Forbidden access: you do not own this course");
  }

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    classLevel: course.classLevel,
    subject: course.subject,
    curriculum: course.curriculum,
    language: course.language,
    isPublished: course.isPublished,
    ownerId: course.ownerId,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
    _count: course._count,
  };
};

/**
 * Validate that a course exists and return it. Used for ownership checks.
 */
export const validateCourseExists = async (courseId: string) => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, title: true, isPublished: true, ownerId: true },
  });

  if (!course) {
    throw new AppError(404, "Course not found");
  }

  return course;
};

/**
 * Update course details. If publishing (isPublished: true), validates that the
 * course has at least one active concept (minimum required valid content).
 */
export const updateTeacherCourse = async (
  courseId: string,
  body: UpdateCourseBody,
  requestingUserId: string,
  requestingUserRole: string,
): Promise<TeacherCourseDto> => {
  const existing = await validateCourseExists(courseId);

  // Ownership check: TEACHER can only update their own courses; ADMIN can update any
  if (requestingUserRole !== "ADMIN" && existing.ownerId !== requestingUserId) {
    throw new AppError(
      403,
      "Forbidden access: you do not own this course",
    );
  }

  // If publishing, validate minimum content
  if (body.isPublished === true && existing.isPublished !== true) {
    const activeConceptCount = await prisma.concept.count({
      where: { courseId, isActive: true },
    });
    if (activeConceptCount === 0) {
      throw new AppError(
        400,
        "Cannot publish course: course must have at least one active concept",
        [{ field: "isPublished", message: "Course has no active concepts" }],
      );
    }
  }

  const data: Record<string, unknown> = {};
  if (body.title !== undefined) data.title = body.title;
  if (body.description !== undefined) data.description = body.description;
  if (body.classLevel !== undefined) data.classLevel = body.classLevel;
  if (body.subject !== undefined) data.subject = body.subject;
  if (body.curriculum !== undefined) data.curriculum = body.curriculum;
  if (body.language !== undefined) data.language = body.language;
  if (body.isPublished !== undefined) data.isPublished = body.isPublished;

  const course = await prisma.course.update({
    where: { id: courseId },
    data,
    select: {
      id: true,
      title: true,
      description: true,
      classLevel: true,
      subject: true,
      curriculum: true,
      language: true,
      isPublished: true,
      ownerId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    classLevel: course.classLevel,
    subject: course.subject,
    curriculum: course.curriculum,
    language: course.language,
    isPublished: course.isPublished,
    ownerId: course.ownerId,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
};

/**
 * Delete a course. Safe deletion: rejects if the course has dependent student
 * records (enrollments, attempts, sessions, mastery, classes).
 */
export const deleteTeacherCourse = async (
  courseId: string,
  requestingUserId: string,
  requestingUserRole: string,
): Promise<void> => {
  const existing = await validateCourseExists(courseId);

  // Ownership check: TEACHER can only delete their own courses; ADMIN can delete any
  if (requestingUserRole !== "ADMIN" && existing.ownerId !== requestingUserId) {
    throw new AppError(
      403,
      "Forbidden access: you do not own this course",
    );
  }

  // Check for dependent records that would make deletion unsafe
  const [enrollmentCount, classCount, attemptCount, sessionCount, masteryCount] =
    await Promise.all([
      prisma.enrollment.count({
        where: { teacherClass: { courseId } },
      }),
      prisma.teacherClass.count({ where: { courseId } }),
      prisma.attempt.count({
        where: { question: { courseId } },
      }),
      prisma.assessmentSession.count({
        where: { assessment: { courseId } },
      }),
      prisma.studentMastery.count({ where: { concept: { courseId } } }),
    ]);

  if (
    enrollmentCount > 0 ||
    classCount > 0 ||
    attemptCount > 0 ||
    sessionCount > 0 ||
    masteryCount > 0
  ) {
    throw new AppError(
      409,
      "Cannot delete course: it has dependent student records (enrollments, classes, attempts, sessions, or mastery records). Unpublish the course instead.",
      [
        {
          field: "courseId",
          message: "Course has dependent records and cannot be deleted",
        },
      ],
    );
  }

  await prisma.course.delete({ where: { id: courseId } });
};
