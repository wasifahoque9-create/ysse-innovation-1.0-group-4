import type { NextFunction, Request, Response } from "express";
import { getRequestUserId } from "../../utils/request";
import {
  getCurrentUserProfile,
  loginUser,
  registerStudent,
} from "./auth.service";
import { validateLoginBody, validateRegisterBody } from "./auth.validation";

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const payload = validateRegisterBody(req.body);
    const result = await registerStudent(payload);
    res.status(201).json({
      success: true,
      message: "Student registered successfully",
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const payload = validateLoginBody(req.body);
    const result = await loginUser(payload);
    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getRequestUserId(req);
    const user = await getCurrentUserProfile(userId);
    res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};
