import type { Request } from "express";
import { AppError } from "../../utils/AppError";
import { parseUuidParam } from "../../utils/request";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_QUESTIONS = 100;

const VALID_ASSESSMENT_TYPES: ReadonlySet<string> = new Set(["DIAGNOSTIC", "PRACTICE"]);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

export interface CreateAssessmentBody {
  title: string;
  description?: string | null;
  type: string;
  maxItems: number;
  questionIds: string[];
  conceptIds?: string[];
  isPublished?: boolean;
}

export interface UpdateAssessmentBody {
  title?: string;
  description?: string | null;
  type?: string;
  maxItems?: number;
  questionIds?: string[];
  conceptIds?: string[];
  isPublished?: boolean;
}

export const validateCreateAssessmentBody = (
  body: unknown,
): CreateAssessmentBody => {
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
    (typeof description !== "string" || description.length > MAX_DESCRIPTION_LENGTH)
  ) {
    errors.push({
      field: "description",
      message: `description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`,
    });
  }

  const type = data.type;
  if (!isNonEmptyString(type) || !VALID_ASSESSMENT_TYPES.has(type)) {
    errors.push({
      field: "type",
      message: `type must be one of: ${[...VALID_ASSESSMENT_TYPES].join(", ")}`,
    });
  }

  const maxItems = data.maxItems;
  if (typeof maxItems !== "number" || !Number.isInteger(maxItems) || maxItems < 1) {
    errors.push({
      field: "maxItems",
      message: "maxItems must be a positive integer",
    });
  } else if (maxItems > MAX_QUESTIONS) {
    errors.push({
      field: "maxItems",
      message: `maxItems must not exceed ${MAX_QUESTIONS}`,
    });
  }

  const questionIds = data.questionIds;
  if (!Array.isArray(questionIds) || questionIds.length === 0) {
    errors.push({
      field: "questionIds",
      message: "questionIds must be a non-empty array of question IDs",
    });
  } else if (questionIds.length > MAX_QUESTIONS) {
    errors.push({
      field: "questionIds",
      message: `questionIds must not exceed ${MAX_QUESTIONS} items`,
    });
  } else {
    const seen = new Set<string>();
    for (let i = 0; i < questionIds.length; i += 1) {
      const id = questionIds[i];
      if (typeof id !== "string" || !UUID_REGEX.test(id)) {
        errors.push({ field: `questionIds[${i}]`, message: "Invalid question ID" });
      } else if (seen.has(id)) {
        errors.push({ field: "questionIds", message: "Duplicate question ID" });
        break;
      } else {
        seen.add(id);
      }
    }
  }

  // maxItems must not exceed the number of selected questions
  if (
    typeof maxItems === "number" &&
    Number.isInteger(maxItems) &&
    Array.isArray(questionIds) &&
    maxItems > questionIds.length
  ) {
    errors.push({
      field: "maxItems",
      message: "maxItems cannot exceed the number of selected questions",
    });
  }

  const conceptIds = data.conceptIds;
  if (conceptIds !== undefined) {
    if (!Array.isArray(conceptIds)) {
      errors.push({
        field: "conceptIds",
        message: "conceptIds must be an array of concept IDs",
      });
    } else if (conceptIds.length > MAX_QUESTIONS) {
      errors.push({
        field: "conceptIds",
        message: `conceptIds must not exceed ${MAX_QUESTIONS} items`,
      });
    } else {
      const seen = new Set<string>();
      for (let i = 0; i < conceptIds.length; i += 1) {
        const id = conceptIds[i];
        if (typeof id !== "string" || !UUID_REGEX.test(id)) {
          errors.push({ field: `conceptIds[${i}]`, message: "Invalid concept ID" });
        } else if (seen.has(id)) {
          errors.push({ field: "conceptIds", message: "Duplicate concept ID" });
          break;
        } else {
          seen.add(id);
        }
      }
    }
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
    description:
      description !== undefined && description !== null
        ? String(description).trim() || null
        : null,
    type: type as string,
    maxItems: maxItems as number,
    questionIds: questionIds as string[],
    ...(Array.isArray(conceptIds)
      ? { conceptIds: conceptIds as string[] }
      : {}),
    isPublished: isPublished === true,
  };
};

export const validateUpdateAssessmentBody = (
  body: unknown,
): UpdateAssessmentBody => {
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
      errors.push({ field: "title", message: "title must be a non-empty string" });
    } else if (title.length > MAX_TITLE_LENGTH) {
      errors.push({ field: "title", message: `title must not exceed ${MAX_TITLE_LENGTH} characters` });
    }
  }

  const description = data.description;
  if (
    description !== undefined &&
    description !== null &&
    (typeof description !== "string" || description.length > MAX_DESCRIPTION_LENGTH)
  ) {
    errors.push({
      field: "description",
      message: `description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`,
    });
  }

  const type = data.type;
  if (type !== undefined) {
    if (!isNonEmptyString(type) || !VALID_ASSESSMENT_TYPES.has(type)) {
      errors.push({
        field: "type",
        message: `type must be one of: ${[...VALID_ASSESSMENT_TYPES].join(", ")}`,
      });
    }
  }

  const maxItems = data.maxItems;
  if (maxItems !== undefined) {
    if (typeof maxItems !== "number" || !Number.isInteger(maxItems) || maxItems < 1) {
      errors.push({ field: "maxItems", message: "maxItems must be a positive integer" });
    } else if (maxItems > MAX_QUESTIONS) {
      errors.push({ field: "maxItems", message: `maxItems must not exceed ${MAX_QUESTIONS}` });
    }
  }

  const questionIds = data.questionIds;
  if (questionIds !== undefined) {
    if (!Array.isArray(questionIds) || questionIds.length === 0) {
      errors.push({
        field: "questionIds",
        message: "questionIds must be a non-empty array of question IDs",
      });
    } else {
      const seen = new Set<string>();
      for (let i = 0; i < questionIds.length; i += 1) {
        const id = questionIds[i];
        if (typeof id !== "string" || !UUID_REGEX.test(id)) {
          errors.push({ field: `questionIds[${i}]`, message: "Invalid question ID" });
        } else if (seen.has(id)) {
          errors.push({ field: "questionIds", message: "Duplicate question ID" });
          break;
        } else {
          seen.add(id);
        }
      }
    }
  }

  const isPublished = data.isPublished;
  if (isPublished !== undefined && typeof isPublished !== "boolean") {
    errors.push({
      field: "isPublished",
      message: "isPublished must be a boolean",
    });
  }

  const conceptIds = data.conceptIds;
  if (conceptIds !== undefined) {
    if (!Array.isArray(conceptIds)) {
      errors.push({
        field: "conceptIds",
        message: "conceptIds must be an array of concept IDs",
      });
    } else if (conceptIds.length > MAX_QUESTIONS) {
      errors.push({
        field: "conceptIds",
        message: `conceptIds must not exceed ${MAX_QUESTIONS} items`,
      });
    } else {
      const seen = new Set<string>();
      for (let i = 0; i < conceptIds.length; i += 1) {
        const id = conceptIds[i];
        if (typeof id !== "string" || !UUID_REGEX.test(id)) {
          errors.push({ field: `conceptIds[${i}]`, message: "Invalid concept ID" });
        } else if (seen.has(id)) {
          errors.push({ field: "conceptIds", message: "Duplicate concept ID" });
          break;
        } else {
          seen.add(id);
        }
      }
    }
  }

  // At least one field must be provided
  const hasAnyField =
    title !== undefined ||
    description !== undefined ||
    type !== undefined ||
    maxItems !== undefined ||
    questionIds !== undefined ||
    conceptIds !== undefined ||
    isPublished !== undefined;

  if (!hasAnyField) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "At least one field must be provided for update" },
    ]);
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  const result: UpdateAssessmentBody = {};
  if (typeof title === "string") result.title = title.trim();
  if (typeof description === "string")
    result.description = description.trim() || null;
  else if (description === null) result.description = null;
  if (typeof type === "string") result.type = type;
  if (typeof maxItems === "number") result.maxItems = maxItems;
  if (Array.isArray(questionIds)) result.questionIds = questionIds;
  if (Array.isArray(conceptIds)) result.conceptIds = conceptIds;
  if (typeof isPublished === "boolean") result.isPublished = isPublished;

  return result;
};

export const validateAssessmentIdParam = (req: Request): string => {
  return parseUuidParam(req.params.assessmentId, "assessmentId");
};

export const validateCourseIdParam = (req: Request): string => {
  return parseUuidParam(req.params.courseId, "courseId");
};
