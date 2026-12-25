/// <reference path="../types/express.d.ts" />
import type { Request } from "express";
import { AppError } from "./AppError";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Parses a route parameter as a UUID string, throwing 400 AppError if invalid.
 */
export const parseUuidParam = (
  rawId: string | string[] | undefined,
  field = "id",
): string => {
  const value = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!value || !UUID_REGEX.test(value)) {
    throw new AppError(400, "Validation Error", [
      { field, message: `Invalid ${field}` },
    ]);
  }
  return value;
};

/**
 * Resolves the authenticated user id from req.user set by auth middleware.
 */
export const getRequestUserId = (req: Request): string => {
  if (!req.user?.id) {
    throw new AppError(401, "Unauthorized access");
  }
  return req.user.id;
};
