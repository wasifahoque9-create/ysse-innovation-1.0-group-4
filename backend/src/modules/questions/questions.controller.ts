import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { getRequestUserId, parseUuidParam } from "../../utils/request";
import {
  validateCreateQuestionBody,
  validateCourseIdParam,
  validateQuestionIdParam,
  validateSetQuestionStatusBody,
  validateUpdateQuestionBody,
} from "./questions.validation";
import {
  createQuestion,
  deleteQuestion,
  getQuestionById,
  listTeacherQuestions,
  setQuestionStatus,
  updateQuestion,
} from "./questions.service";

export const listQuestions = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = req.query.courseId;
    const conceptId = req.query.conceptId;
    const difficulty = req.query.difficulty;
    const status = req.query.status;

    const filters: {
      courseId?: string;
      conceptId?: string;
      difficulty?: string;
      status?: string;
    } = {};

    if (courseId !== undefined) {
      if (typeof courseId !== "string") {
        throw new AppError(400, "Validation Error", [
          { field: "courseId", message: "Invalid courseId" },
        ]);
      }
      filters.courseId = parseUuidParam(courseId, "courseId");
    }
    if (conceptId !== undefined) {
      if (typeof conceptId !== "string") {
        throw new AppError(400, "Validation Error", [
          { field: "conceptId", message: "Invalid conceptId" },
        ]);
      }
      filters.conceptId = parseUuidParam(conceptId, "conceptId");
    }
    if (difficulty !== undefined) {
      if (typeof difficulty !== "string") {
        throw new AppError(400, "Validation Error", [
          { field: "difficulty", message: "Invalid difficulty" },
        ]);
      }
      filters.difficulty = difficulty;
    }
    if (status !== undefined) {
      if (typeof status !== "string") {
        throw new AppError(400, "Validation Error", [
          { field: "status", message: "Invalid status" },
        ]);
      }
      filters.status = status;
    }

    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const questions = await listTeacherQuestions(filters, userId, role);
    res.status(200).json({
      success: true,
      data: { questions },
    });
  } catch (err) {
    next(err);
  }
};

export const createQuestionHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courseId = validateCourseIdParam(req);
    const body = validateCreateQuestionBody(req.body);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const question = await createQuestion(courseId, body, userId, role);
    res.status(201).json({
      success: true,
      message: "Question created successfully",
      data: { question },
    });
  } catch (err) {
    next(err);
  }
};

export const getQuestionDetails = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const questionId = validateQuestionIdParam(req);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const question = await getQuestionById(questionId, userId, role);
    res.status(200).json({
      success: true,
      data: { question },
    });
  } catch (err) {
    next(err);
  }
};

export const updateQuestionHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const questionId = validateQuestionIdParam(req);
    const body = validateUpdateQuestionBody(req.body);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const question = await updateQuestion(questionId, body, userId, role);
    res.status(200).json({
      success: true,
      message: "Question updated successfully",
      data: { question },
    });
  } catch (err) {
    next(err);
  }
};

export const deleteQuestionHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const questionId = validateQuestionIdParam(req);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    await deleteQuestion(questionId, userId, role);
    res.status(200).json({
      success: true,
      message: "Question deleted successfully",
    });
  } catch (err) {
    next(err);
  }
};

export const setQuestionStatusHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const questionId = validateQuestionIdParam(req);
    const body = validateSetQuestionStatusBody(req.body);
    const userId = getRequestUserId(req);
    const role = req.user?.role ?? "STUDENT";
    const question = await setQuestionStatus(questionId, body, userId, role);
    res.status(200).json({
      success: true,
      message: "Question status updated successfully",
      data: { question },
    });
  } catch (err) {
    next(err);
  }
};
