import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { getRequestUserId, parseUuidParam } from "../../utils/request";
import {
  approveResource,
  getTeacherCourseOverview,
  getTeacherResourceById,
  listPendingResources,
  rejectResource,
} from "./teacher.service";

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
