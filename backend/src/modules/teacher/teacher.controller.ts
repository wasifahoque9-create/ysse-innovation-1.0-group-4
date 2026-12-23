import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { getRequestUserId, parseUuidParam } from "../../utils/request";
import { getClassAnalytics, reviewRecommendation } from "./teacher.service";

export const getAnalytics = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const teacherId = getRequestUserId(req);
    const classId = parseUuidParam(req.params.id, "classId");
    const data = await getClassAnalytics(classId, teacherId);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const postRecommendationReview = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const teacherId = getRequestUserId(req);
    const targetId = parseUuidParam(req.params.id, "recommendationId");
    const body = (req.body ?? {}) as Record<string, unknown>;

    const decision = body.decision;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (
      decision !== "approved" &&
      decision !== "dismissed" &&
      decision !== "overridden"
    ) {
      throw new AppError(400, "Validation Error", [
        {
          field: "decision",
          message: "decision must be approved, dismissed, or overridden",
        },
      ]);
    }
    if (!reason) {
      throw new AppError(400, "Validation Error", [
        { field: "reason", message: "Review reason is required" },
      ]);
    }

    const event = await reviewRecommendation(targetId, teacherId, {
      decision,
      reason,
    });

    res.status(201).json({
      success: true,
      message: "Recommendation review recorded",
      data: event,
    });
  } catch (err) {
    next(err);
  }
};
