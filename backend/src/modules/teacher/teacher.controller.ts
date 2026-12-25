import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { getRequestUserId, parseUuidParam } from "../../utils/request";
import {
  approveResource,
  createTeacherResource,
  getTeacherCourseOverview,
  getTeacherResourceById,
  listPendingResources,
  rejectResource,
} from "./teacher.service";

const VALID_RESOURCE_TYPES = new Set([
  "ARTICLE",
  "WORKED_EXAMPLE",
  "VIDEO_LINK",
  "EXERCISE_SHEET",
]);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const createTeacherResourceHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const actorId = getRequestUserId(req);
    if (typeof req.body !== "object" || req.body === null || Array.isArray(req.body)) {
      throw new AppError(400, "Validation Error", [
        { field: "body", message: "Request body must be a JSON object" },
      ]);
    }

    const body = req.body as Record<string, unknown>;
    const errors: { field: string; message: string }[] = [];

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      errors.push({ field: "title", message: "title is required" });
    } else if (title.length > 200) {
      errors.push({ field: "title", message: "title must not exceed 200 characters" });
    }

    const description =
      body.description === undefined || body.description === null
        ? null
        : typeof body.description === "string"
          ? body.description.trim() || null
          : null;
    if (
      body.description !== undefined &&
      body.description !== null &&
      typeof body.description !== "string"
    ) {
      errors.push({ field: "description", message: "description must be a string" });
    }

    const resourceType =
      typeof body.resourceType === "string" ? body.resourceType.trim() : "";
    if (!VALID_RESOURCE_TYPES.has(resourceType)) {
      errors.push({
        field: "resourceType",
        message: `resourceType must be one of: ${[...VALID_RESOURCE_TYPES].join(", ")}`,
      });
    }

    const contentOrUrl =
      typeof body.contentOrUrl === "string" ? body.contentOrUrl.trim() : "";
    if (!contentOrUrl) {
      errors.push({ field: "contentOrUrl", message: "contentOrUrl is required" });
    }

    let language = "bn-en";
    if (body.language !== undefined && body.language !== null) {
      if (typeof body.language !== "string" || !body.language.trim()) {
        errors.push({ field: "language", message: "language must be a non-empty string" });
      } else {
        language = body.language.trim();
      }
    }

    let conceptIds: string[] = [];
    if (body.conceptIds !== undefined) {
      if (!Array.isArray(body.conceptIds)) {
        errors.push({ field: "conceptIds", message: "conceptIds must be an array" });
      } else {
        const seen = new Set<string>();
        for (let i = 0; i < body.conceptIds.length; i += 1) {
          const id = body.conceptIds[i];
          if (typeof id !== "string" || !UUID_REGEX.test(id)) {
            errors.push({ field: `conceptIds[${i}]`, message: "Invalid concept ID" });
          } else if (!seen.has(id)) {
            seen.add(id);
            conceptIds.push(id);
          }
        }
      }
    }

    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }

    const resource = await createTeacherResource(actorId, {
      title,
      description,
      resourceType: resourceType as "ARTICLE" | "WORKED_EXAMPLE" | "VIDEO_LINK" | "EXERCISE_SHEET",
      contentOrUrl,
      language,
      conceptIds,
    });

    res.status(201).json({
      success: true,
      message: "Learning resource submitted for review",
      data: { resource },
    });
  } catch (err) {
    next(err);
  }
};

export const getOverview = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const data = await getTeacherCourseOverview();
    res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const getPendingResources = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const resources = await listPendingResources();
    res.status(200).json({
      success: true,
      data: { resources },
    });
  } catch (err) {
    next(err);
  }
};

export const getResourceDetails = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const resourceId = parseUuidParam(req.params.resourceId, "resourceId");
    const resource = await getTeacherResourceById(resourceId);
    res.status(200).json({
      success: true,
      data: { resource },
    });
  } catch (err) {
    next(err);
  }
};

export const approveTeacherResource = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const reviewerId = getRequestUserId(req);
    const resourceId = parseUuidParam(req.params.resourceId, "resourceId");
    const resource = await approveResource(resourceId, reviewerId);
    res.status(200).json({
      success: true,
      message: "Learning resource approved",
      data: { resource },
    });
  } catch (err) {
    next(err);
  }
};

export const rejectTeacherResource = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const reviewerId = getRequestUserId(req);
    const resourceId = parseUuidParam(req.params.resourceId, "resourceId");

    const body = (req.body ?? {}) as Record<string, unknown>;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!reason) {
      throw new AppError(400, "Validation Error", [
        { field: "reason", message: "A non-empty rejection reason is required" },
      ]);
    }

    const resource = await rejectResource(resourceId, reviewerId, reason);
    res.status(200).json({
      success: true,
      message: "Learning resource rejected",
      data: { resource },
    });
  } catch (err) {
    next(err);
  }
};
