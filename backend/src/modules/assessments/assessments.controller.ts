import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { parseUuidParam } from "../../utils/request";
import { listPublishedAssessments } from "./assessments.service";

export const getAssessments = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    let courseId: string | undefined;
    const rawCourseId = req.query.courseId;

    if (rawCourseId !== undefined) {
      if (typeof rawCourseId !== "string") {
        throw new AppError(400, "Validation Error", [
          { field: "courseId", message: "Invalid courseId" },
        ]);
      }
      courseId = parseUuidParam(rawCourseId, "courseId");
    }

    const assessments = await listPublishedAssessments(courseId);
    res.status(200).json({
      success: true,
      data: { assessments },
    });
  } catch (err) {
    next(err);
  }
};
