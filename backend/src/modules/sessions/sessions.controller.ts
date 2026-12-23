import type { NextFunction, Request, Response } from "express";
import { getRequestUserId, parseUuidParam } from "../../utils/request";
import {
  createAssessmentSession,
  getNextQuestionForSession,
  submitAnswerForSession,
} from "./sessions.service";
import {
  validateCreateSessionBody,
  validateSubmitAnswerBody,
} from "./sessions.validation";

export const createSession = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const body = validateCreateSessionBody(req.body);
    const session = await createAssessmentSession(userId, body);
    res.status(201).json({
      success: true,
      message: "Assessment session created",
      data: session,
    });
  } catch (err) {
    next(err);
  }
};

export const getNextQuestion = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const sessionId = parseUuidParam(req.params.id, "sessionId");
    const result = await getNextQuestionForSession(sessionId, userId);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

export const submitAnswer = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const sessionId = parseUuidParam(req.params.id, "sessionId");
    const body = validateSubmitAnswerBody(req.body);
    const result = await submitAnswerForSession(sessionId, userId, body);
    res.status(201).json({
      success: true,
      message: "Answer graded and mastery updated",
      data: result,
    });
  } catch (err) {
    next(err);
  }
};
