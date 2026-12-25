import type { Request } from "express";
import { AppError } from "../../utils/AppError";
import { parseUuidParam } from "../../utils/request";

const MAX_CODE_LENGTH = 50;
const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

export interface CreateConceptBody {
  code: string;
  title: string;
  description: string;
  learningObjective?: string | null;
  orderIndex?: number;
  priorityWeight?: number;
  isActive?: boolean;
}

export interface UpdateConceptBody {
  code?: string;
  title?: string;
  description?: string;
  learningObjective?: string | null;
  orderIndex?: number;
  priorityWeight?: number;
  isActive?: boolean;
}

export interface SetPrerequisitesBody {
  prerequisiteConceptIds: string[];
}

export const validateCreateConceptBody = (body: unknown): CreateConceptBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: { field: string; message: string }[] = [];

  const code = data.code;
  if (!isNonEmptyString(code)) {
    errors.push({
      field: "code",
      message: "code is required and must be a non-empty string",
    });
  } else if (code.length > MAX_CODE_LENGTH) {
    errors.push({
      field: "code",
      message: `code must not exceed ${MAX_CODE_LENGTH} characters`,
    });
  }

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
  if (!isNonEmptyString(description)) {
    errors.push({
      field: "description",
      message: "description is required and must be a non-empty string",
    });
  } else if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.push({
      field: "description",
      message: `description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`,
    });
  }

  const learningObjective = data.learningObjective;
  if (
    learningObjective !== undefined &&
    learningObjective !== null &&
    (typeof learningObjective !== "string" ||
      learningObjective.length > MAX_DESCRIPTION_LENGTH)
  ) {
    errors.push({
      field: "learningObjective",
      message: "learningObjective must be a string",
    });
  }

  const orderIndex = data.orderIndex;
  if (orderIndex !== undefined) {
    if (typeof orderIndex !== "number" || !Number.isInteger(orderIndex)) {
      errors.push({
        field: "orderIndex",
        message: "orderIndex must be an integer",
      });
    }
  }

  const priorityWeight = data.priorityWeight;
  if (priorityWeight !== undefined) {
    if (
      typeof priorityWeight !== "number" ||
      !Number.isFinite(priorityWeight) ||
      priorityWeight <= 0
    ) {
      errors.push({
        field: "priorityWeight",
        message: "priorityWeight must be a positive number",
      });
    }
  }

  const isActive = data.isActive;
  if (isActive !== undefined && typeof isActive !== "boolean") {
    errors.push({
      field: "isActive",
      message: "isActive must be a boolean",
    });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return {
    code: String(code).trim(),
    title: String(title).trim(),
    description: String(description).trim(),
    learningObjective:
      learningObjective !== undefined && learningObjective !== null
        ? String(learningObjective).trim() || null
        : null,
    orderIndex: typeof orderIndex === "number" ? orderIndex : 0,
    priorityWeight:
      typeof priorityWeight === "number" ? priorityWeight : 1.0,
    isActive: typeof isActive === "boolean" ? isActive : true,
  };
};

export const validateUpdateConceptBody = (body: unknown): UpdateConceptBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: { field: string; message: string }[] = [];

  const code = data.code;
  if (code !== undefined) {
    if (!isNonEmptyString(code)) {
      errors.push({
        field: "code",
        message: "code must be a non-empty string",
      });
    } else if (code.length > MAX_CODE_LENGTH) {
      errors.push({
        field: "code",
        message: `code must not exceed ${MAX_CODE_LENGTH} characters`,
      });
    }
  }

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
  if (description !== undefined) {
    if (!isNonEmptyString(description)) {
      errors.push({
        field: "description",
        message: "description must be a non-empty string",
      });
    } else if (description.length > MAX_DESCRIPTION_LENGTH) {
      errors.push({
        field: "description",
        message: `description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`,
      });
    }
  }

  const learningObjective = data.learningObjective;
  if (
    learningObjective !== undefined &&
    learningObjective !== null &&
    (typeof learningObjective !== "string" ||
      learningObjective.length > MAX_DESCRIPTION_LENGTH)
  ) {
    errors.push({
      field: "learningObjective",
      message: "learningObjective must be a string",
    });
  }

  const orderIndex = data.orderIndex;
  if (orderIndex !== undefined) {
    if (typeof orderIndex !== "number" || !Number.isInteger(orderIndex)) {
      errors.push({
        field: "orderIndex",
        message: "orderIndex must be an integer",
      });
    }
  }

  const priorityWeight = data.priorityWeight;
  if (priorityWeight !== undefined) {
    if (
      typeof priorityWeight !== "number" ||
      !Number.isFinite(priorityWeight) ||
      priorityWeight <= 0
    ) {
      errors.push({
        field: "priorityWeight",
        message: "priorityWeight must be a positive number",
      });
    }
  }

  const isActive = data.isActive;
  if (isActive !== undefined && typeof isActive !== "boolean") {
    errors.push({
      field: "isActive",
      message: "isActive must be a boolean",
    });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  const result: UpdateConceptBody = {};
  if (typeof code === "string") result.code = code.trim();
  if (typeof title === "string") result.title = title.trim();
  if (typeof description === "string") result.description = description.trim();
  if (typeof learningObjective === "string")
    result.learningObjective = learningObjective.trim() || null;
  else if (learningObjective === null) result.learningObjective = null;
  if (typeof orderIndex === "number") result.orderIndex = orderIndex;
  if (typeof priorityWeight === "number") result.priorityWeight = priorityWeight;
  if (typeof isActive === "boolean") result.isActive = isActive;

  return result;
};

export const validateSetPrerequisitesBody = (
  body: unknown,
): SetPrerequisitesBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: { field: string; message: string }[] = [];

  const prerequisiteConceptIds = data.prerequisiteConceptIds;
  if (!Array.isArray(prerequisiteConceptIds)) {
    errors.push({
      field: "prerequisiteConceptIds",
      message: "prerequisiteConceptIds must be an array of concept IDs",
    });
  } else {
    for (let i = 0; i < prerequisiteConceptIds.length; i += 1) {
      const id = prerequisiteConceptIds[i];
      if (typeof id !== "string" || !UUID_REGEX.test(id)) {
        errors.push({
          field: `prerequisiteConceptIds[${i}]`,
          message: "Invalid concept ID",
        });
      }
    }

    // Check for duplicates
    const seen = new Set<string>();
    for (const id of prerequisiteConceptIds) {
      if (seen.has(id)) {
        errors.push({
          field: "prerequisiteConceptIds",
          message: "Duplicate prerequisite concept ID",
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
    prerequisiteConceptIds: prerequisiteConceptIds as string[],
  };
};

export const validateConceptIdParam = (req: Request): string => {
  return parseUuidParam(req.params.conceptId, "conceptId");
};

export const validateCourseIdParam = (req: Request): string => {
  return parseUuidParam(req.params.courseId, "courseId");
};
