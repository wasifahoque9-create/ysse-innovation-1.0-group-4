import type { NextFunction, Request, Response } from "express";
import { getRequestUserId } from "../../utils/request";
import {
  validateConceptIdParam,
  validateCourseIdParam,
  validateCreateConceptBody,
  validateSetPrerequisitesBody,
  validateUpdateConceptBody,
} from "./concepts.validation";
import {
  createConcept,
  deleteConcept,
  listConceptsForCourse,
  setConceptPrerequisites,
  updateConcept,
} from "./concepts.service";

export const createConceptHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = validateCourseIdParam(req);
    const body = validateCreateConceptBody(req.body);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const concept = await createConcept(courseId, body, userId, role);
    res.status(201).json({
      success: true,
      message: "Concept created successfully",
      data: { concept },
    });
  } catch (err) {
    next(err);
  }
};

export const updateConceptHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const conceptId = validateConceptIdParam(req);
    const body = validateUpdateConceptBody(req.body);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const concept = await updateConcept(conceptId, body, userId, role);
    res.status(200).json({
      success: true,
      message: "Concept updated successfully",
      data: { concept },
    });
  } catch (err) {
    next(err);
  }
};

export const deleteConceptHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const conceptId = validateConceptIdParam(req);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    await deleteConcept(conceptId, userId, role);
    res.status(200).json({
      success: true,
      message: "Concept deleted successfully",
    });
  } catch (err) {
    next(err);
  }
};

export const setConceptPrerequisitesHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const conceptId = validateConceptIdParam(req);
    const body = validateSetPrerequisitesBody(req.body);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const concept = await setConceptPrerequisites(conceptId, body, userId, role);
    res.status(200).json({
      success: true,
      message: "Concept prerequisites updated successfully",
      data: { concept },
    });
  } catch (err) {
    next(err);
  }
};

export const getCourseConceptsTeacher = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = validateCourseIdParam(req);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const concepts = await listConceptsForCourse(courseId, true, userId, role);
    res.status(200).json({
      success: true,
      data: { concepts },
    });
  } catch (err) {
    next(err);
  }
};
