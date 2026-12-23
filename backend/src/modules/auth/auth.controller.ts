import type { NextFunction, Request, Response } from "express";
import { loginUser, registerUser } from "./auth.service";
import { validateLoginBody, validateRegisterBody } from "./auth.validation";

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const payload = validateRegisterBody(req.body);
    const result = await registerUser(payload);
    res.status(201).json({
      success: true,
      message: "User registered successfully",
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
