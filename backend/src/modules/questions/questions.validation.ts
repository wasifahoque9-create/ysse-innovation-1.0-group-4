import type { Request } from "express";
import { AppError } from "../../utils/AppError";
import { parseUuidParam } from "../../utils/request";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MAX_STEM_LENGTH = 2000;
const MAX_EXPLANATION_LENGTH = 2000;
const MAX_OPTIONS = 10;
const MIN_OPTIONS = 2;

const VALID_QUESTION_TYPES: ReadonlySet<string> = new Set(["MCQ", "SHORT_ANSWER"]);
const VALID_DIFFICULTIES: ReadonlySet<string> = new Set(["EASY", "MEDIUM", "HARD"]);
const VALID_QUESTION_STATUSES: ReadonlySet<string> = new Set(["DRAFT", "ACTIVE", "RETIRED"]);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

export interface McqOptionInput {
  id: string;
  text: string;
}

export interface CreateQuestionBody {
  questionType: string;
  difficulty: string;
  stem: string;
  options: unknown;
  answerKey: string;
  explanation: string;
  status?: string;
  conceptIds: string[];
}

export interface UpdateQuestionBody {
  questionType?: string;
  difficulty?: string;
  stem?: string;
  options?: unknown;
  answerKey?: string;
  explanation?: string;
  status?: string;
  conceptIds?: string[];
}

export interface SetQuestionStatusBody {
  status: string;
}

export const validateCreateQuestionBody = (body: unknown): CreateQuestionBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: { field: string; message: string }[] = [];

  const questionType = data.questionType;
  if (!isNonEmptyString(questionType) || !VALID_QUESTION_TYPES.has(questionType)) {
    errors.push({
      field: "questionType",
      message: `questionType must be one of: ${[...VALID_QUESTION_TYPES].join(", ")}`,
    });
  }

  const difficulty = data.difficulty;
  if (!isNonEmptyString(difficulty) || !VALID_DIFFICULTIES.has(difficulty)) {
    errors.push({
      field: "difficulty",
      message: `difficulty must be one of: ${[...VALID_DIFFICULTIES].join(", ")}`,
    });
  }

  const stem = data.stem;
  if (!isNonEmptyString(stem)) {
    errors.push({
      field: "stem",
      message: "stem is required and must be a non-empty string",
    });
  } else if (stem.length > MAX_STEM_LENGTH) {
    errors.push({
      field: "stem",
      message: `stem must not exceed ${MAX_STEM_LENGTH} characters`,
    });
  }

  const options = data.options;
  if (questionType === "SHORT_ANSWER") {
    if (options !== undefined && !Array.isArray(options)) {
      errors.push({
        field: "options",
        message: "options must be an array",
      });
    }
  } else if (!Array.isArray(options) || options.length < MIN_OPTIONS) {
    errors.push({
      field: "options",
      message: `options must be an array with at least ${MIN_OPTIONS} items`,
    });
  } else if (options.length > MAX_OPTIONS) {
    errors.push({
      field: "options",
      message: `options must not exceed ${MAX_OPTIONS} items`,
    });
  } else {
    for (let i = 0; i < options.length; i += 1) {
      const opt = options[i];
      if (
        typeof opt !== "object" ||
        opt === null ||
        typeof (opt as Record<string, unknown>).id !== "string" ||
        typeof (opt as Record<string, unknown>).text !== "string"
      ) {
        errors.push({
          field: `options[${i}]`,
          message: "Each option must have id (string) and text (string)",
        });
      }
    }
  }

  const answerKey = data.answerKey;
  if (!isNonEmptyString(answerKey)) {
    errors.push({
      field: "answerKey",
      message: "answerKey is required and must be a non-empty string",
    });
  }

  const explanation = data.explanation;
  if (!isNonEmptyString(explanation)) {
    errors.push({
      field: "explanation",
      message: "explanation is required and must be a non-empty string",
    });
  } else if (explanation.length > MAX_EXPLANATION_LENGTH) {
    errors.push({
      field: "explanation",
      message: `explanation must not exceed ${MAX_EXPLANATION_LENGTH} characters`,
    });
  }

  const status = data.status;
  if (status !== undefined && (!isNonEmptyString(status) || !VALID_QUESTION_STATUSES.has(status))) {
    errors.push({
      field: "status",
      message: `status must be one of: ${[...VALID_QUESTION_STATUSES].join(", ")}`,
    });
  }

  const conceptIds = data.conceptIds;
  if (!Array.isArray(conceptIds) || conceptIds.length === 0) {
    errors.push({
      field: "conceptIds",
      message: "conceptIds must be a non-empty array of concept IDs",
    });
  } else {
    for (let i = 0; i < conceptIds.length; i += 1) {
      const id = conceptIds[i];
      if (typeof id !== "string" || !UUID_REGEX.test(id)) {
        errors.push({
          field: `conceptIds[${i}]`,
          message: "Invalid concept ID",
        });
      }
    }
    const seen = new Set<string>();
    for (const id of conceptIds) {
      if (seen.has(id)) {
        errors.push({
          field: "conceptIds",
          message: "Duplicate concept ID",
        });
        break;
      }
      seen.add(id);
    }
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return {
    questionType: questionType as string,
    difficulty: difficulty as string,
    stem: String(stem).trim(),
    options: Array.isArray(options) ? options : [],
    answerKey: String(answerKey).trim(),
    explanation: String(explanation).trim(),
    status: (status as string) || "DRAFT",
    conceptIds: conceptIds as string[],
  };
};

export const validateUpdateQuestionBody = (body: unknown): UpdateQuestionBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: { field: string; message: string }[] = [];

  const questionType = data.questionType;
  if (questionType !== undefined) {
    if (!isNonEmptyString(questionType) || !VALID_QUESTION_TYPES.has(questionType)) {
      errors.push({
        field: "questionType",
        message: `questionType must be one of: ${[...VALID_QUESTION_TYPES].join(", ")}`,
      });
    }
  }

  const difficulty = data.difficulty;
  if (difficulty !== undefined) {
    if (!isNonEmptyString(difficulty) || !VALID_DIFFICULTIES.has(difficulty)) {
      errors.push({
        field: "difficulty",
        message: `difficulty must be one of: ${[...VALID_DIFFICULTIES].join(", ")}`,
      });
    }
  }

  const stem = data.stem;
  if (stem !== undefined) {
    if (!isNonEmptyString(stem)) {
      errors.push({ field: "stem", message: "stem must be a non-empty string" });
    } else if (stem.length > MAX_STEM_LENGTH) {
      errors.push({ field: "stem", message: `stem must not exceed ${MAX_STEM_LENGTH} characters` });
    }
  }

  const options = data.options;
  if (options !== undefined) {
    if (!Array.isArray(options) || options.length < MIN_OPTIONS) {
      errors.push({
        field: "options",
        message: `options must be an array with at least ${MIN_OPTIONS} items`,
      });
    } else if (options.length > MAX_OPTIONS) {
      errors.push({ field: "options", message: `options must not exceed ${MAX_OPTIONS} items` });
    } else {
      for (let i = 0; i < options.length; i += 1) {
        const opt = options[i];
        if (
          typeof opt !== "object" ||
          opt === null ||
          typeof (opt as Record<string, unknown>).id !== "string" ||
          typeof (opt as Record<string, unknown>).text !== "string"
        ) {
          errors.push({
            field: `options[${i}]`,
            message: "Each option must have id (string) and text (string)",
          });
        }
      }
    }
  }

  const answerKey = data.answerKey;
  if (answerKey !== undefined && !isNonEmptyString(answerKey)) {
    errors.push({ field: "answerKey", message: "answerKey must be a non-empty string" });
  }

  const explanation = data.explanation;
  if (explanation !== undefined) {
    if (!isNonEmptyString(explanation)) {
      errors.push({ field: "explanation", message: "explanation must be a non-empty string" });
    } else if (explanation.length > MAX_EXPLANATION_LENGTH) {
      errors.push({ field: "explanation", message: `explanation must not exceed ${MAX_EXPLANATION_LENGTH} characters` });
    }
  }

  const status = data.status;
  if (status !== undefined) {
    if (!isNonEmptyString(status) || !VALID_QUESTION_STATUSES.has(status)) {
      errors.push({
        field: "status",
        message: `status must be one of: ${[...VALID_QUESTION_STATUSES].join(", ")}`,
      });
    }
  }

  const conceptIds = data.conceptIds;
  if (conceptIds !== undefined) {
    if (!Array.isArray(conceptIds) || conceptIds.length === 0) {
      errors.push({
        field: "conceptIds",
        message: "conceptIds must be a non-empty array of concept IDs",
      });
    } else {
      for (let i = 0; i < conceptIds.length; i += 1) {
        const id = conceptIds[i];
        if (typeof id !== "string" || !UUID_REGEX.test(id)) {
          errors.push({ field: `conceptIds[${i}]`, message: "Invalid concept ID" });
        }
      }
    }
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  const result: UpdateQuestionBody = {};
  if (typeof questionType === "string") result.questionType = questionType;
  if (typeof difficulty === "string") result.difficulty = difficulty;
  if (typeof stem === "string") result.stem = stem.trim();
  if (options !== undefined) result.options = options;
  if (typeof answerKey === "string") result.answerKey = answerKey.trim();
  if (typeof explanation === "string") result.explanation = explanation.trim();
  if (typeof status === "string") result.status = status;
  if (Array.isArray(conceptIds)) result.conceptIds = conceptIds;

  return result;
};

export const validateSetQuestionStatusBody = (
  body: unknown,
): SetQuestionStatusBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: { field: string; message: string }[] = [];

  const status = data.status;
  if (!isNonEmptyString(status) || !VALID_QUESTION_STATUSES.has(status)) {
    errors.push({
      field: "status",
      message: `status must be one of: ${[...VALID_QUESTION_STATUSES].join(", ")}`,
    });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return { status: status as string };
};

export const validateQuestionIdParam = (req: Request): string => {
  return parseUuidParam(req.params.questionId, "questionId");
};

export const validateCourseIdParam = (req: Request): string => {
  return parseUuidParam(req.params.courseId, "courseId");
};
