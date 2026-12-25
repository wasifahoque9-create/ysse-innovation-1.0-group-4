import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { getRequestUserId, parseUuidParam } from "../../utils/request";
import {
  getStudentIntelligenceSummary,
  getStudentMasteryList,
} from "./mastery.service";

export const getMyIntelligence = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    let courseId: string | undefined;

    if (req.query.courseId !== undefined) {
      if (typeof req.query.courseId !== "string") {
        throw new AppError(400, "Validation Error", [
          { field: "courseId", message: "Invalid courseId" },
        ]);
      }
      courseId = parseUuidParam(req.query.courseId, "courseId");
    }

    const intelligence = await getStudentIntelligenceSummary(userId, courseId);
    res.status(200).json({
      success: true,
      data: intelligence,
    });
  } catch (err) {
    next(err);
  }
};

export const getMyMastery = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    let courseId: string | undefined;

    if (req.query.courseId !== undefined) {
      if (typeof req.query.courseId !== "string") {
        throw new AppError(400, "Validation Error", [
          { field: "courseId", message: "Invalid courseId" },
        ]);
      }
      courseId = parseUuidParam(req.query.courseId, "courseId");
    }

    const mastery = await getStudentMasteryList(userId, courseId);
    res.status(200).json({
      success: true,
      data: { mastery },
    });
  } catch (err) {
    next(err);
  }
};
