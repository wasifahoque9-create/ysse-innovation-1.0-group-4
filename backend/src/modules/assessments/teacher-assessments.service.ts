import type { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { AppError } from "../../utils/AppError";
import type {
  CreateAssessmentBody,
  UpdateAssessmentBody,
} from "./teacher-assessments.validation";

export interface AssessmentQuestionDto {
  id: string;
  questionId: string;
  orderIndex: number;
}

export interface AssessmentConceptDto {
  id: string;
  conceptId: string;
}

export interface TeacherAssessmentDto {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  type: string;
  maxItems: number;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
  questions: AssessmentQuestionDto[];
  concepts: AssessmentConceptDto[];
}

/**
 * Create an assessment with selected questions in a transaction.
 * Validates course existence, question validity (active, same course),
 * and maxItems <= selected question count.
 */
const assertAssessmentCourseOwner = (
  ownerId: string | null,
  requestingUserId?: string,
  requestingUserRole?: string,
): void => {
  if (
    requestingUserId !== undefined &&
    requestingUserRole !== "ADMIN" &&
    ownerId !== requestingUserId
  ) {
    throw new AppError(403, "Forbidden access: you do not own this course");
  }
};

export const createTeacherAssessment = async (
  courseId: string,
  body: CreateAssessmentBody,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<TeacherAssessmentDto> => {
  // Validate course exists
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, ownerId: true },
  });
  if (!course) {
    throw new AppError(404, "Course not found");
  }
  assertAssessmentCourseOwner(course.ownerId, requestingUserId, requestingUserRole);

  // Validate all questions exist, are active, and belong to this course
  const questions = await prisma.question.findMany({
    where: {
      id: { in: body.questionIds },
      courseId,
      status: "ACTIVE",
    },
    select: { id: true },
  });
  if (questions.length !== body.questionIds.length) {
    throw new AppError(
      400,
      "One or more questions are invalid, not active, or do not belong to this course",
      [{ field: "questionIds", message: "Invalid question selection" }],
    );
  }

  // maxItems <= selected questions
  if (body.maxItems > body.questionIds.length) {
    throw new AppError(
      400,
      "maxItems cannot exceed the number of selected questions",
      [{ field: "maxItems", message: "maxItems exceeds available questions" }],
    );
  }

  // Validate all concepts exist, are active, and belong to this course
  const conceptIds = body.conceptIds ?? [];
  if (conceptIds.length > 0) {
    const concepts = await prisma.concept.findMany({
      where: {
        id: { in: conceptIds },
        courseId,
        isActive: true,
      },
      select: { id: true },
    });
    if (concepts.length !== conceptIds.length) {
      throw new AppError(
        400,
        "One or more concepts are invalid, inactive, or do not belong to this course",
        [{ field: "conceptIds", message: "Invalid concept selection" }],
      );
    }
  }

  const assessment = await prisma.$transaction(async (tx) => {
    const created = await tx.assessment.create({
      data: {
        courseId,
        title: body.title,
        description: body.description ?? null,
        type: body.type as any,
        maxItems: body.maxItems,
        isPublished: body.isPublished ?? false,
      },
      include: {
        assessmentQuestions: {
          select: { id: true, questionId: true, orderIndex: true },
          orderBy: { orderIndex: "asc" },
        },
      },
    });

    if (body.questionIds.length > 0) {
      await tx.assessmentQuestion.createMany({
        data: body.questionIds.map((questionId, index) => ({
          assessmentId: created.id,
          questionId,
          orderIndex: index,
        })),
        skipDuplicates: true,
      });
    }

    if (conceptIds.length > 0) {
      await tx.assessmentConcept.createMany({
        data: conceptIds.map((conceptId) => ({
          assessmentId: created.id,
          conceptId,
        })),
        skipDuplicates: true,
      });
    }

    return tx.assessment.findUnique({
      where: { id: created.id },
      include: {
        assessmentQuestions: {
          select: { id: true, questionId: true, orderIndex: true },
          orderBy: { orderIndex: "asc" },
        },
        assessmentConcepts: {
          select: { id: true, conceptId: true },
        },
      },
    });
  });

  return mapAssessmentToDto(assessment!);
};

/**
 * List assessments. TEACHER sees their course assessments; ADMIN sees all.
 */
export const listTeacherAssessments = async (
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<TeacherAssessmentDto[]> => {
  const where =
    requestingUserId !== undefined && requestingUserRole !== "ADMIN"
      ? { course: { ownerId: requestingUserId } }
      : {};
  const assessments = await prisma.assessment.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      assessmentQuestions: {
        select: { id: true, questionId: true, orderIndex: true },
        orderBy: { orderIndex: "asc" },
      },
      assessmentConcepts: {
        select: { id: true, conceptId: true },
      },
    },
  });

  return assessments.map(mapAssessmentToDto);
};

/**
 * Get assessment details by ID.
 */
export const getTeacherAssessmentById = async (
  assessmentId: string,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<TeacherAssessmentDto> => {
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: {
      course: { select: { ownerId: true } },
      assessmentQuestions: {
        select: { id: true, questionId: true, orderIndex: true },
        orderBy: { orderIndex: "asc" },
      },
      assessmentConcepts: {
        select: { id: true, conceptId: true },
      },
    },
  });

  if (!assessment) {
    throw new AppError(404, "Assessment not found");
  }
  assertAssessmentCourseOwner(
    assessment.course.ownerId,
    requestingUserId,
    requestingUserRole,
  );

  return mapAssessmentToDto(assessment);
};

/**
 * Update an assessment. If publishing, validates that it has valid questions.
 */
export const updateTeacherAssessment = async (
  assessmentId: string,
  body: UpdateAssessmentBody,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<TeacherAssessmentDto> => {
  const existing = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: {
      course: { select: { ownerId: true } },
      assessmentQuestions: { select: { questionId: true } },
      assessmentConcepts: { select: { conceptId: true } },
    },
  });

  if (!existing) {
    throw new AppError(404, "Assessment not found");
  }
  assertAssessmentCourseOwner(
    existing.course.ownerId,
    requestingUserId,
    requestingUserRole,
  );

  // If publishing, validate that assessment has questions and concepts
  if (body.isPublished === true && existing.isPublished !== true) {
    if (existing.assessmentQuestions.length === 0) {
      throw new AppError(
        400,
        "Cannot publish assessment: it must have at least one selected question",
        [{ field: "isPublished", message: "Assessment has no questions" }],
      );
    }
    if (existing.assessmentConcepts.length === 0) {
      throw new AppError(
        400,
        "Cannot publish assessment: it must be associated with at least one concept",
        [{ field: "isPublished", message: "Assessment has no concepts" }],
      );
    }
  }

  // If questionIds are provided, validate them
  if (body.questionIds !== undefined && body.questionIds.length > 0) {
    const questions = await prisma.question.findMany({
      where: {
        id: { in: body.questionIds },
        courseId: existing.courseId,
        status: "ACTIVE",
      },
      select: { id: true },
    });
    if (questions.length !== body.questionIds.length) {
      throw new AppError(
        400,
        "One or more questions are invalid, not active, or do not belong to this course",
        [{ field: "questionIds", message: "Invalid question selection" }],
      );
    }

    // maxItems validation if both provided
    const effectiveMaxItems =
      body.maxItems !== undefined ? body.maxItems : existing.maxItems;
    if (effectiveMaxItems > body.questionIds.length) {
      throw new AppError(
        400,
        "maxItems cannot exceed the number of selected questions",
        [{ field: "maxItems", message: "maxItems exceeds available questions" }],
      );
    }
  }

  // If conceptIds are provided, validate them
  if (body.conceptIds !== undefined && body.conceptIds.length > 0) {
    const concepts = await prisma.concept.findMany({
      where: {
        id: { in: body.conceptIds },
        courseId: existing.courseId,
        isActive: true,
      },
      select: { id: true },
    });
    if (concepts.length !== body.conceptIds.length) {
      throw new AppError(
        400,
        "One or more concepts are invalid, inactive, or do not belong to this course",
        [{ field: "conceptIds", message: "Invalid concept selection" }],
      );
    }
  }

  const assessment = await prisma.$transaction(async (tx) => {
    const data: Record<string, unknown> = {};
    if (body.title !== undefined) data.title = body.title;
    if (body.description !== undefined) data.description = body.description;
    if (body.type !== undefined) data.type = body.type as any;
    if (body.maxItems !== undefined) data.maxItems = body.maxItems;
    if (body.isPublished !== undefined) data.isPublished = body.isPublished;

    const updated = await tx.assessment.update({
      where: { id: assessmentId },
      data,
    });

    // Replace question mappings if provided
    if (body.questionIds !== undefined) {
      await tx.assessmentQuestion.deleteMany({
        where: { assessmentId },
      });

      if (body.questionIds.length > 0) {
        await tx.assessmentQuestion.createMany({
          data: body.questionIds.map((questionId, index) => ({
            assessmentId,
            questionId,
            orderIndex: index,
          })),
          skipDuplicates: true,
        });
      }
    }

    // Replace concept mappings if provided
    if (body.conceptIds !== undefined) {
      await tx.assessmentConcept.deleteMany({
        where: { assessmentId },
      });

      if (body.conceptIds.length > 0) {
        await tx.assessmentConcept.createMany({
          data: body.conceptIds.map((conceptId) => ({
            assessmentId,
            conceptId,
          })),
          skipDuplicates: true,
        });
      }
    }

    return tx.assessment.findUnique({
      where: { id: updated.id },
      include: {
        assessmentQuestions: {
          select: { id: true, questionId: true, orderIndex: true },
          orderBy: { orderIndex: "asc" },
        },
        assessmentConcepts: {
          select: { id: true, conceptId: true },
        },
      },
    });
  });

  return mapAssessmentToDto(assessment!);
};

/**
 * Delete an assessment. Checks for dependent sessions first.
 */
export const deleteTeacherAssessment = async (
  assessmentId: string,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<void> => {
  const existing = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: {
      id: true,
      course: { select: { ownerId: true } },
      _count: {
        select: { sessions: true },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Assessment not found");
  }
  assertAssessmentCourseOwner(
    existing.course.ownerId,
    requestingUserId,
    requestingUserRole,
  );

  if (existing._count.sessions > 0) {
    throw new AppError(
      409,
      "Cannot delete assessment: it has student sessions. Unpublish the assessment instead.",
      [{ field: "assessmentId", message: "Assessment has dependent sessions" }],
    );
  }

  await prisma.assessment.delete({ where: { id: assessmentId } });
};

const mapAssessmentToDto = (assessment: {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  type: string;
  maxItems: number;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
  assessmentQuestions: { id: string; questionId: string; orderIndex: number }[];
  assessmentConcepts: { id: string; conceptId: string }[];
}): TeacherAssessmentDto => ({
  id: assessment.id,
  courseId: assessment.courseId,
  title: assessment.title,
  description: assessment.description,
  type: assessment.type,
  maxItems: assessment.maxItems,
  isPublished: assessment.isPublished,
  createdAt: assessment.createdAt,
  updatedAt: assessment.updatedAt,
  questions: assessment.assessmentQuestions.map((aq) => ({
    id: aq.id,
    questionId: aq.questionId,
    orderIndex: aq.orderIndex,
  })),
  concepts: assessment.assessmentConcepts.map((ac) => ({
    id: ac.id,
    conceptId: ac.conceptId,
  })),
});
