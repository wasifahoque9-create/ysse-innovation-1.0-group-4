import type { Request } from "express";
import { AppError } from "../../utils/AppError";
import { parseUuidParam } from "../../utils/request";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_CLASS_LEVEL_LENGTH = 50;
const MAX_SUBJECT_LENGTH = 100;
const MAX_CURRICULUM_LENGTH = 100;
const MAX_LANGUAGE_LENGTH = 20;

export interface CreateCourseBody {
  title: string;
  description?: string | null;
  classLevel: string;
  subject: string;
  curriculum?: string | null;
  language?: string | null;
  isPublished?: boolean;
}

export interface UpdateCourseBody {
  title?: string;
  description?: string | null;
  classLevel?: string;
  subject?: string;
  curriculum?: string | null;
  language?: string | null;
  isPublished?: boolean;
}

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

export const validateCreateCourseBody = (
  body: unknown,
): CreateCourseBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: { field: string; message: string }[] = [];

  const title = data.title;
  if (!isNonEmptyString(title)) {
    errors.push({
      field: "title",
      message: "title is required and must be a non-empty string",
    });
  } else if (title.length > MAX_TITLE_LENGTH) {
    errors.push({
      field: "title",
      message: `title must not exceed ${MAX_TITLE_LENGTH} characters`,
    });
  }

  const description = data.description;
  if (
    description !== undefined &&
    description !== null &&
    (!isNonEmptyString(description) || description.length > MAX_DESCRIPTION_LENGTH)
  ) {
    errors.push({
      field: "description",
      message: `description must be a non-empty string not exceeding ${MAX_DESCRIPTION_LENGTH} characters`,
    });
  }

  const classLevel = data.classLevel;
  if (!isNonEmptyString(classLevel)) {
    errors.push({
      field: "classLevel",
      message: "classLevel is required and must be a non-empty string",
    });
  } else if (classLevel.length > MAX_CLASS_LEVEL_LENGTH) {
    errors.push({
      field: "classLevel",
      message: `classLevel must not exceed ${MAX_CLASS_LEVEL_LENGTH} characters`,
    });
  }

  const subject = data.subject;
  if (!isNonEmptyString(subject)) {
    errors.push({
      field: "subject",
      message: "subject is required and must be a non-empty string",
    });
  } else if (subject.length > MAX_SUBJECT_LENGTH) {
    errors.push({
      field: "subject",
      message: `subject must not exceed ${MAX_SUBJECT_LENGTH} characters`,
    });
  }

  const curriculum = data.curriculum;
  if (
    curriculum !== undefined &&
    curriculum !== null &&
    (!isNonEmptyString(curriculum) || curriculum.length > MAX_CURRICULUM_LENGTH)
  ) {
    errors.push({
      field: "curriculum",
      message: `curriculum must be a non-empty string not exceeding ${MAX_CURRICULUM_LENGTH} characters`,
    });
  }

  const language = data.language;
  if (
    language !== undefined &&
    language !== null &&
    (!isNonEmptyString(language) || language.length > MAX_LANGUAGE_LENGTH)
  ) {
    errors.push({
      field: "language",
      message: `language must be a non-empty string not exceeding ${MAX_LANGUAGE_LENGTH} characters`,
    });
  }

  const isPublished = data.isPublished;
  if (isPublished !== undefined && typeof isPublished !== "boolean") {
    errors.push({
      field: "isPublished",
      message: "isPublished must be a boolean",
    });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return {
    title: String(title).trim(),
    description: description ? String(description).trim() || null : null,
    classLevel: String(classLevel).trim(),
    subject: String(subject).trim(),
    curriculum: curriculum ? String(curriculum).trim() || null : null,
    language: language ? String(language).trim() || null : null,
    isPublished: isPublished === true,
  };
};

export const validateUpdateCourseBody = (
  body: unknown,
): UpdateCourseBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: { field: string; message: string }[] = [];

  const title = data.title;
  if (title !== undefined) {
    if (!isNonEmptyString(title)) {
      errors.push({
        field: "title",
        message: "title must be a non-empty string",
      });
    } else if (title.length > MAX_TITLE_LENGTH) {
      errors.push({
        field: "title",
        message: `title must not exceed ${MAX_TITLE_LENGTH} characters`,
      });
    }
  }

  const description = data.description;
  if (
    description !== undefined &&
    description !== null &&
    (!isNonEmptyString(description) || description.length > MAX_DESCRIPTION_LENGTH)
  ) {
    errors.push({
      field: "description",
      message: `description must be a non-empty string not exceeding ${MAX_DESCRIPTION_LENGTH} characters`,
    });
  }

  const classLevel = data.classLevel;
  if (classLevel !== undefined) {
    if (!isNonEmptyString(classLevel)) {
      errors.push({
        field: "classLevel",
        message: "classLevel must be a non-empty string",
      });
    } else if (classLevel.length > MAX_CLASS_LEVEL_LENGTH) {
      errors.push({
        field: "classLevel",
        message: `classLevel must not exceed ${MAX_CLASS_LEVEL_LENGTH} characters`,
      });
    }
  }

  const subject = data.subject;
  if (subject !== undefined) {
    if (!isNonEmptyString(subject)) {
      errors.push({
        field: "subject",
        message: "subject must be a non-empty string",
      });
    } else if (subject.length > MAX_SUBJECT_LENGTH) {
      errors.push({
        field: "subject",
        message: `subject must not exceed ${MAX_SUBJECT_LENGTH} characters`,
      });
    }
  }

  const curriculum = data.curriculum;
  if (
    curriculum !== undefined &&
    curriculum !== null &&
    (!isNonEmptyString(curriculum) || curriculum.length > MAX_CURRICULUM_LENGTH)
  ) {
    errors.push({
      field: "curriculum",
      message: `curriculum must be a non-empty string not exceeding ${MAX_CURRICULUM_LENGTH} characters`,
    });
  }

  const language = data.language;
  if (
    language !== undefined &&
    language !== null &&
    (!isNonEmptyString(language) || language.length > MAX_LANGUAGE_LENGTH)
  ) {
    errors.push({
      field: "language",
      message: `language must be a non-empty string not exceeding ${MAX_LANGUAGE_LENGTH} characters`,
    });
  }

  const isPublished = data.isPublished;
  if (isPublished !== undefined && typeof isPublished !== "boolean") {
    errors.push({
      field: "isPublished",
      message: "isPublished must be a boolean",
    });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  // At least one field must be provided for an update
  const hasAnyField =
    title !== undefined ||
    description !== undefined ||
    classLevel !== undefined ||
    subject !== undefined ||
    curriculum !== undefined ||
    language !== undefined ||
    isPublished !== undefined;

  if (!hasAnyField) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "At least one field must be provided for update" },
    ]);
  }

  const result: UpdateCourseBody = {};
  if (title !== undefined) result.title = String(title).trim();
  if (typeof description === "string")
    result.description = description.trim() || null;
  if (classLevel !== undefined) result.classLevel = String(classLevel).trim();
  if (subject !== undefined) result.subject = String(subject).trim();
  if (typeof curriculum === "string")
    result.curriculum = curriculum.trim() || null;
  if (typeof language === "string")
    result.language = language.trim() || null;
  if (typeof isPublished === "boolean") result.isPublished = isPublished;

  return result;
};

export const validateCourseIdParam = (req: Request): string => {
  return parseUuidParam(req.params.courseId, "courseId");
};

export const validateIsUUID = (value: unknown, field = "id"): string => {
  if (typeof value !== "string" || !UUID_REGEX.test(value)) {
    throw new AppError(400, "Validation Error", [
      { field, message: `Invalid ${field}` },
    ]);
  }
  return value;
};
