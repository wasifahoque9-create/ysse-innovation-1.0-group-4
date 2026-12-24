import type { NextFunction, Request, Response } from "express";
import { getRequestUserId, parseUuidParam } from "../../utils/request";
import {
  createAssessmentSession,
  getNextQuestionForSession,
  getSessionProgress,
  getSessionResults,
  submitAnswerForSession,
} from "./sessions.service";
import { validateSubmitAnswerBody } from "./sessions.validation";

export const createSession = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const assessmentId = parseUuidParam(
      req.params.assessmentId,
      "assessmentId",
    );
    const session = await createAssessmentSession(userId, assessmentId);
    res.status(201).json({
      success: true,
      message: "Assessment session created",
      data: { session },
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
    const sessionId = parseUuidParam(req.params.sessionId, "sessionId");
    const data = await getNextQuestionForSession(sessionId, userId);
    res.status(200).json({
      success: true,
      data,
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
    const sessionId = parseUuidParam(req.params.sessionId, "sessionId");
    const body = validateSubmitAnswerBody(req.body);
    const result = await submitAnswerForSession(sessionId, userId, body);
    res.status(201).json({
      success: true,
      message: "Answer graded successfully",
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

export const getSession = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const sessionId = parseUuidParam(req.params.sessionId, "sessionId");
    const session = await getSessionProgress(sessionId, userId);
    res.status(200).json({
      success: true,
      data: { session },
    });
  } catch (err) {
    next(err);
  }
};

export const getResults = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const sessionId = parseUuidParam(req.params.sessionId, "sessionId");
    const results = await getSessionResults(sessionId, userId);
    res.status(200).json({
      success: true,
      data: results,
    });
  } catch (err) {
    next(err);
  }
};
