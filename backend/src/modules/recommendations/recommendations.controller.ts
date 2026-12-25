import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { getRequestUserId, parseUuidParam } from "../../utils/request";
import {
  getStudentLearningPath,
  getStudentRecommendations,
} from "./recommendations.service";

export const getLearningPath = async (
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

    const learningPath = await getStudentLearningPath(userId, courseId);
    res.status(200).json({
      success: true,
      data: { learningPath },
    });
  } catch (err) {
    next(err);
  }
};

export const getRecommendations = async (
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

    const recommendations = await getStudentRecommendations(userId, courseId);
    res.status(200).json({
      success: true,
      data: { recommendations },
    });
  } catch (err) {
    next(err);
  }
};
