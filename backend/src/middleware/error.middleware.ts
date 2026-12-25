import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

interface ErrorWithCode extends Error {
  code?: string;
}

interface SyntaxErrorWithStatus extends SyntaxError {
  status?: number;
}

const errorMiddleware = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
    return;
  }

  const syntaxErr = err as SyntaxErrorWithStatus;
  if (syntaxErr instanceof SyntaxError && syntaxErr.status === 400) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
    return;
  }

  const dbErr = err as ErrorWithCode;
  if (dbErr?.code === "23505" || dbErr?.code === "P2002") {
    res.status(409).json({
      success: false,
      message: "Resource already exists",
    });
    return;
  }

  console.error("[UNHANDLED_SERVER_ERROR]", err);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};

export default errorMiddleware;
