import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { parseUuidParam } from "../../utils/request";
import {
  getApprovedResourceById,
  listApprovedResources,
} from "./resources.service";

export const getResources = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const filters: { courseId?: string; conceptId?: string } = {};

    if (req.query.courseId !== undefined) {
      if (typeof req.query.courseId !== "string") {
        throw new AppError(400, "Validation Error", [
          { field: "courseId", message: "Invalid courseId" },
        ]);
      }
      filters.courseId = parseUuidParam(req.query.courseId, "courseId");
    }

    if (req.query.conceptId !== undefined) {
      if (typeof req.query.conceptId !== "string") {
        throw new AppError(400, "Validation Error", [
          { field: "conceptId", message: "Invalid conceptId" },
        ]);
      }
      filters.conceptId = parseUuidParam(req.query.conceptId, "conceptId");
    }

    const resources = await listApprovedResources(filters);
    res.status(200).json({
      success: true,
      data: { resources },
    });
  } catch (err) {
    next(err);
  }
};

export const getResourceById = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const resourceId = parseUuidParam(req.params.resourceId, "resourceId");
    const resource = await getApprovedResourceById(resourceId);
    res.status(200).json({
      success: true,
      data: { resource },
    });
  } catch (err) {
    next(err);
  }
};
