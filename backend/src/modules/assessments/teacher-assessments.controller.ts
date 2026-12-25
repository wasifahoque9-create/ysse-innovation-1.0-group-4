import type { NextFunction, Request, Response } from "express";
import { getRequestUserId } from "../../utils/request";
import {
  validateAssessmentIdParam,
  validateCreateAssessmentBody,
  validateCourseIdParam,
  validateUpdateAssessmentBody,
} from "./teacher-assessments.validation";
import {
  createTeacherAssessment,
  deleteTeacherAssessment,
  getTeacherAssessmentById,
  listTeacherAssessments,
  updateTeacherAssessment,
} from "./teacher-assessments.service";

export const listAssessments = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const assessments = await listTeacherAssessments(userId, role);
    res.status(200).json({
      success: true,
      data: { assessments },
    });
  } catch (err) {
    next(err);
  }
};

export const createAssessmentHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = validateCourseIdParam(req);
    const body = validateCreateAssessmentBody(req.body);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const assessment = await createTeacherAssessment(courseId, body, userId, role);
    res.status(201).json({
      success: true,
      message: "Assessment created successfully",
      data: { assessment },
    });
  } catch (err) {
    next(err);
  }
};

export const getAssessmentDetails = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const assessmentId = validateAssessmentIdParam(req);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const assessment = await getTeacherAssessmentById(assessmentId, userId, role);
    res.status(200).json({
      success: true,
      data: { assessment },
    });
  } catch (err) {
    next(err);
  }
};

export const updateAssessmentHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const assessmentId = validateAssessmentIdParam(req);
    const body = validateUpdateAssessmentBody(req.body);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const assessment = await updateTeacherAssessment(assessmentId, body, userId, role);
    res.status(200).json({
      success: true,
      message: "Assessment updated successfully",
      data: { assessment },
    });
  } catch (err) {
    next(err);
  }
};

export const deleteAssessmentHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const assessmentId = validateAssessmentIdParam(req);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    await deleteTeacherAssessment(assessmentId, userId, role);
    res.status(200).json({
      success: true,
      message: "Assessment deleted successfully",
    });
  } catch (err) {
    next(err);
  }
};
