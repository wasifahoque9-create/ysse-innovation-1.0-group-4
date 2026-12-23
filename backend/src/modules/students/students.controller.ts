import type { NextFunction, Request, Response } from "express";
import { getRequestUserId } from "../../utils/request";
import {
  getStudentMasteryOverview,
  getStudentRecommendations,
} from "./students.service";

export const getMyMastery = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const data = await getStudentMasteryOverview(userId);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const getMyRecommendations = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const data = await getStudentRecommendations(userId);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
};
