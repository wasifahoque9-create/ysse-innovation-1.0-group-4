import type { NextFunction, Request, Response } from "express";
import { getRequestUserId } from "../../utils/request";
import {
  validateCreateCourseBody,
  validateCourseIdParam,
  validateUpdateCourseBody,
} from "./teacher-courses.validation";
import {
  createTeacherCourse,
  deleteTeacherCourse,
  getTeacherCourseById,
  listTeacherCourses,
  updateTeacherCourse,
} from "./teacher-courses.service";

export const createCourse = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const body = validateCreateCourseBody(req.body);
    const course = await createTeacherCourse(userId, body);
    res.status(201).json({
      success: true,
      message: "Course created successfully",
      data: { course },
    });
  } catch (err) {
    next(err);
  }
};

export const getTeacherCourses = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const courses = await listTeacherCourses(userId, role);
    res.status(200).json({
      success: true,
      data: { courses },
    });
  } catch (err) {
    next(err);
  }
};

export const getCourseDetails = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = validateCourseIdParam(req);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const course = await getTeacherCourseById(courseId, userId, role);
    res.status(200).json({
      success: true,
      data: { course },
    });
  } catch (err) {
    next(err);
  }
};

export const updateCourse = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = validateCourseIdParam(req);
    const body = validateUpdateCourseBody(req.body);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const course = await updateTeacherCourse(courseId, body, userId, role);
    res.status(200).json({
      success: true,
      message: "Course updated successfully",
      data: { course },
    });
  } catch (err) {
    next(err);
  }
};

export const deleteCourse = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = validateCourseIdParam(req);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    await deleteTeacherCourse(courseId, userId, role);
    res.status(200).json({
      success: true,
      message: "Course deleted successfully",
    });
  } catch (err) {
    next(err);
  }
};
