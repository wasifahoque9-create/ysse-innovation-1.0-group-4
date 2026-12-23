import type { NextFunction, Request, Response } from "express";
import { getPilotCatalog } from "./catalog.service";

export const getCatalog = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const courses = await getPilotCatalog();
    res.status(200).json({
      success: true,
      data: { courses },
    });
  } catch (err) {
    next(err);
  }
};
