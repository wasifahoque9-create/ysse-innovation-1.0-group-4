import type { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { AppError } from "../../utils/AppError";
import type {
  CreateQuestionBody,
  SetQuestionStatusBody,
  UpdateQuestionBody,
} from "./questions.validation";

export interface McqOptionDto {
  id: string;
  text: string;
}

export interface QuestionDto {
  id: string;
  courseId: string;
  questionType: string;
  difficulty: string;
  stem: string;
  options: McqOptionDto[];
  answerKey: string;
  explanation: string;
  status: string;
  irtA: number;
  irtB: number;
  parameterSource: string;
  createdAt: Date;
  updatedAt: Date;
  concepts: { id: string; conceptId: string; weight: number }[];
}

/**
 * Create a question with concept mappings in a transaction.
 */
const assertQuestionCourseOwner = (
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

export const createQuestion = async (
  courseId: string,
  body: CreateQuestionBody,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<QuestionDto> => {
  // Validate course exists
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, ownerId: true },
  });
  if (!course) {
    throw new AppError(404, "Course not found");
  }
  assertQuestionCourseOwner(course.ownerId, requestingUserId, requestingUserRole);

  // Validate all concept IDs exist in this course
  if (body.conceptIds.length > 0) {
    const concepts = await prisma.concept.findMany({
      where: {
        id: { in: body.conceptIds },
        courseId,
      },
      select: { id: true },
    });
    if (concepts.length !== body.conceptIds.length) {
      throw new AppError(
        400,
        "One or more concept IDs are invalid or do not belong to this course",
        [{ field: "conceptIds", message: "Invalid concept mapping" }],
      );
    }
  }

  const question = await prisma.$transaction(async (tx) => {
    const created = await tx.question.create({
      data: {
        courseId,
        questionType: body.questionType as any,
        difficulty: body.difficulty as any,
        stem: body.stem,
        options: body.options as unknown as Prisma.InputJsonValue,
        answerKey: body.answerKey,
        explanation: body.explanation,
        status: body.status as any,
      },
      include: {
        concepts: {
          select: { id: true, conceptId: true, weight: true },
        },
      },
    });

    if (body.conceptIds.length > 0) {
      await tx.questionConcept.createMany({
        data: body.conceptIds.map((conceptId) => ({
          questionId: created.id,
          conceptId,
          weight: 1.0,
        })),
        skipDuplicates: true,
      });
    }

    return tx.question.findUnique({
      where: { id: created.id },
      include: {
        concepts: {
          select: { id: true, conceptId: true, weight: true },
        },
      },
    });
  });

  return mapQuestionToDto(question!);
};

/**
 * Get question details (teacher view - includes answerKey).
 */
export const getQuestionById = async (
  questionId: string,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<QuestionDto> => {
  const question = await prisma.question.findUnique({
    where: { id: questionId },
    include: {
      course: { select: { ownerId: true } },
      concepts: {
        select: { id: true, conceptId: true, weight: true },
      },
    },
  });

  if (!question) {
    throw new AppError(404, "Question not found");
  }
  assertQuestionCourseOwner(
    question.course.ownerId,
    requestingUserId,
    requestingUserRole,
  );

  return mapQuestionToDto(question);
};

/**
 * List questions with optional filters.
 */
export const listTeacherQuestions = async (
  {
    courseId,
    conceptId,
    difficulty,
    status,
  }: {
    courseId?: string;
    conceptId?: string;
    difficulty?: string;
    status?: string;
  },
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<QuestionDto[]> => {
  const where: Record<string, unknown> = {};
  if (requestingUserId !== undefined && requestingUserRole !== "ADMIN") {
    where.course = { ownerId: requestingUserId };
  }
  if (courseId) where.courseId = courseId;
  if (conceptId) {
    where.concepts = { some: { conceptId } };
  }
  if (difficulty) where.difficulty = difficulty;
  if (status) where.status = status;

  const questions = await prisma.question.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      concepts: {
        select: { id: true, conceptId: true, weight: true },
      },
    },
  });

  return questions.map(mapQuestionToDto);
};

/**
 * Update a question and its concept mappings in a transaction.
 */
export const updateQuestion = async (
  questionId: string,
  body: UpdateQuestionBody,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<QuestionDto> => {
  const existing = await prisma.question.findUnique({
    where: { id: questionId },
    include: {
      course: { select: { ownerId: true } },
      concepts: { select: { conceptId: true } },
    },
  });

  if (!existing) {
    throw new AppError(404, "Question not found");
  }
  assertQuestionCourseOwner(
    existing.course.ownerId,
    requestingUserId,
    requestingUserRole,
  );

  // If conceptIds are provided, validate them against the question's course
  if (body.conceptIds !== undefined && body.conceptIds.length > 0) {
    const concepts = await prisma.concept.findMany({
      where: {
        id: { in: body.conceptIds },
        courseId: existing.courseId,
      },
      select: { id: true },
    });
    if (concepts.length !== body.conceptIds.length) {
      throw new AppError(
        400,
        "One or more concept IDs are invalid or do not belong to this course",
        [{ field: "conceptIds", message: "Invalid concept mapping" }],
      );
    }
  }

  const question = await prisma.$transaction(async (tx) => {
    const data: Record<string, unknown> = {};
    if (body.questionType !== undefined) data.questionType = body.questionType as any;
    if (body.difficulty !== undefined) data.difficulty = body.difficulty as any;
    if (body.stem !== undefined) data.stem = body.stem;
    if (body.options !== undefined) data.options = body.options as unknown as Prisma.InputJsonValue;
    if (body.answerKey !== undefined) data.answerKey = body.answerKey;
    if (body.explanation !== undefined) data.explanation = body.explanation;
    if (body.status !== undefined) data.status = body.status as any;

    const updated = await tx.question.update({
      where: { id: questionId },
      data,
    });

    // Replace concept mappings if provided
    if (body.conceptIds !== undefined) {
      await tx.questionConcept.deleteMany({
        where: { questionId },
      });

      if (body.conceptIds.length > 0) {
        await tx.questionConcept.createMany({
          data: body.conceptIds.map((conceptId) => ({
            questionId,
            conceptId,
            weight: 1.0,
          })),
          skipDuplicates: true,
        });
      }
    }

    return tx.question.findUnique({
      where: { id: updated.id },
      include: {
        concepts: {
          select: { id: true, conceptId: true, weight: true },
        },
      },
    });
  });

  return mapQuestionToDto(question!);
};

/**
 * Delete a question. Checks for dependent attempts and sessions first.
 */
export const deleteQuestion = async (
  questionId: string,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<void> => {
  const existing = await prisma.question.findUnique({
    where: { id: questionId },
    select: {
      id: true,
      course: { select: { ownerId: true } },
      _count: {
        select: { attempts: true, activeInSessions: true },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Question not found");
  }
  assertQuestionCourseOwner(
    existing.course.ownerId,
    requestingUserId,
    requestingUserRole,
  );

  if (existing._count.attempts > 0) {
    throw new AppError(
      409,
      "Cannot delete question: it has student attempts. Retire the question instead.",
      [{ field: "questionId", message: "Question has dependent attempts" }],
    );
  }

  if (existing._count.activeInSessions > 0) {
    throw new AppError(
      409,
      "Cannot delete question: it is referenced by active sessions.",
      [{ field: "questionId", message: "Question is referenced by active sessions" }],
    );
  }

  await prisma.question.delete({ where: { id: questionId } });
};

/**
 * Set question status (activate/deactivate/retire).
 */
export const setQuestionStatus = async (
  questionId: string,
  body: SetQuestionStatusBody,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<QuestionDto> => {
  const existing = await prisma.question.findUnique({
    where: { id: questionId },
    include: {
      course: { select: { ownerId: true } },
      concepts: {
        select: { id: true, conceptId: true, weight: true },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Question not found");
  }
  assertQuestionCourseOwner(
    existing.course.ownerId,
    requestingUserId,
    requestingUserRole,
  );

  const question = await prisma.question.update({
    where: { id: questionId },
    data: { status: body.status as any },
    include: {
      concepts: {
        select: { id: true, conceptId: true, weight: true },
      },
    },
  });

  return mapQuestionToDto(question);
};

const mapQuestionToDto = (question: {
  id: string;
  courseId: string;
  questionType: string;
  difficulty: string;
  stem: string;
  options: unknown;
  answerKey: string;
  explanation: string;
  status: string;
  irtA: number;
  irtB: number;
  parameterSource: string;
  createdAt: Date;
  updatedAt: Date;
  concepts: { id: string; conceptId: string; weight: number }[];
}): QuestionDto => ({
  id: question.id,
  courseId: question.courseId,
  questionType: question.questionType,
  difficulty: question.difficulty,
  stem: question.stem,
  options:
    Array.isArray(question.options)
      ? (question.options as McqOptionDto[])
      : [],
  answerKey: question.answerKey,
  explanation: question.explanation,
  status: question.status,
  irtA: question.irtA,
  irtB: question.irtB,
  parameterSource: question.parameterSource,
  createdAt: question.createdAt,
  updatedAt: question.updatedAt,
  concepts: question.concepts,
});
