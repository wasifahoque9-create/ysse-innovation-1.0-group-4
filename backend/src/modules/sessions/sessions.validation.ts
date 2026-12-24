import type { ValidationErrorItem } from "../../types";
import { AppError } from "../../utils/AppError";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MAX_RESPONSE_TIME_MS = 3_600_000; // 1 hour upper bound for a single question

export interface SubmitAnswerBody {
  questionId: string;
  selectedOption: string;
  responseTimeMs: number | null;
}

export const validateSubmitAnswerBody = (body: unknown): SubmitAnswerBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: ValidationErrorItem[] = [];

  const questionId =
    typeof data.questionId === "string" ? data.questionId.trim() : "";
  const selectedOption =
    typeof data.selectedOption === "string" ? data.selectedOption.trim() : "";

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

  let responseTimeMs: number | null = null;
  if (data.responseTimeMs !== undefined && data.responseTimeMs !== null) {
    if (
      typeof data.responseTimeMs !== "number" ||
      !Number.isInteger(data.responseTimeMs) ||
      data.responseTimeMs < 0 ||
      data.responseTimeMs > MAX_RESPONSE_TIME_MS
    ) {
      errors.push({
        field: "responseTimeMs",
        message: `responseTimeMs must be an integer between 0 and ${MAX_RESPONSE_TIME_MS}`,
      });
    } else {
      responseTimeMs = data.responseTimeMs;
    }
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return { questionId, selectedOption, responseTimeMs };
};
