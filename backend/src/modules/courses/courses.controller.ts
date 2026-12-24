import type { NextFunction, Request, Response } from "express";
import { parseUuidParam } from "../../utils/request";
import {
  getPublishedCourseById,
  listCourseConcepts,
  listPublishedCourses,
} from "./courses.service";

export const getCourses = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courses = await listPublishedCourses();
    res.status(200).json({
      success: true,
      data: { courses },
    });
  } catch (err) {
    next(err);
  }
};

export const getCourseById = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = parseUuidParam(req.params.courseId, "courseId");
    const course = await getPublishedCourseById(courseId);
    res.status(200).json({
      success: true,
      data: { course },
    });
  } catch (err) {
    next(err);
  }
};

export const getCourseConcepts = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = parseUuidParam(req.params.courseId, "courseId");
    const concepts = await listCourseConcepts(courseId);
    res.status(200).json({
      success: true,
      data: { concepts },
    });
  } catch (err) {
    next(err);
  }
};
