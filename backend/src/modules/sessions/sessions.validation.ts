import { AppError } from "../../utils/AppError";
import type { ValidationErrorItem } from "../../types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface CreateSessionBody {
  assessmentId: string;
}

export interface SubmitAnswerBody {
  questionId: string;
  selectedOption: string;
  responseTimeMs: number | null;
}

export const validateCreateSessionBody = (body: unknown): CreateSessionBody => {
  const data = (body ?? {}) as Record<string, unknown>;
  const assessmentId =
    typeof data.assessmentId === "string" ? data.assessmentId.trim() : "";

  if (!UUID_REGEX.test(assessmentId)) {
    throw new AppError(400, "Validation Error", [
      { field: "assessmentId", message: "Valid assessmentId UUID is required" },
    ]);
  }

  return { assessmentId };
};

export const validateSubmitAnswerBody = (body: unknown): SubmitAnswerBody => {
  const data = (body ?? {}) as Record<string, unknown>;
  const errors: ValidationErrorItem[] = [];

  const questionId =
    typeof data.questionId === "string" ? data.questionId.trim() : "";
  const selectedOption =
    typeof data.selectedOption === "string" ? data.selectedOption.trim() : "";

  let responseTimeMs: number | null = null;
  if (data.responseTimeMs !== undefined && data.responseTimeMs !== null) {
    if (
      typeof data.responseTimeMs !== "number" ||
      !Number.isFinite(data.responseTimeMs) ||
      data.responseTimeMs < 0
    ) {
      errors.push({
        field: "responseTimeMs",
        message: "responseTimeMs must be a non-negative number",
      });
    } else {
      responseTimeMs = Math.round(data.responseTimeMs);
    }
  }

  if (!UUID_REGEX.test(questionId)) {
    errors.push({
      field: "questionId",
      message: "Valid questionId UUID is required",
    });
  }
  if (!selectedOption) {
    errors.push({
      field: "selectedOption",
      message: "selectedOption is required",
    });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return { questionId, selectedOption, responseTimeMs };
};
