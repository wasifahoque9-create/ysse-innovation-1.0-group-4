/// <reference path="../types/express.d.ts" />
import type { NextFunction, Request, Response } from "express";
import { jwtVerify, type JWTPayload } from "jose-cjs";
import config from "../config";
import { prisma } from "../db";
import { getBetterAuthBundle } from "../lib/auth";
import type { Role } from "../types";
import { AppError } from "../utils/AppError";

const VALID_ROLES: ReadonlySet<Role> = new Set(["STUDENT", "TEACHER"]);

const isRole = (value: unknown): value is Role =>
  typeof value === "string" && VALID_ROLES.has(value as Role);

/**
 * Verifies Better Auth session (cookie/token) or Bearer JWT, loads current
 * user state from DB, and enforces optional role-based authorization.
 */
export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { auth: betterAuthInstance, fromNodeHeaders } =
      await getBetterAuthBundle();
    const session = await betterAuthInstance.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (session?.user?.id) {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, role: true, isActive: true },
      });

      if (!user || !user.isActive) {
        next(new AppError(401, "Unauthorized access"));
        return;
      }

      req.user = {
        id: user.id,
        role: user.role,
      };
      next();
      return;
    }
  } catch {
    // Fall through to Bearer JWT check if no Better Auth session is present
  }

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next(new AppError(401, "Unauthorized access"));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new AppError(401, "Unauthorized access"));
    return;
  }

  if (!config.jwt_secret) {
    next(new AppError(500, "Server authentication configuration error"));
    return;
  }

  let decoded: JWTPayload;
  try {
    const secretKey = new TextEncoder().encode(config.jwt_secret);
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });
    decoded = payload;
  } catch {
    next(new AppError(401, "Unauthorized access"));
    return;
  }

  if (
    typeof decoded.id !== "string" ||
    decoded.id.length === 0 ||
    !isRole(decoded.role)
  ) {
    next(new AppError(401, "Unauthorized access"));
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, role: true, isActive: true },
    });

    if (!user || !user.isActive) {
      next(new AppError(401, "Unauthorized access"));
      return;
    }

    req.user = {
      id: user.id,
      role: user.role,
    };

    next();
  } catch (err) {
    next(err);
  }
};

export const authorize = (...roles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "Unauthorized access"));
      return;
    }

    if (roles.length > 0 && !roles.includes(req.user.role)) {
      next(new AppError(403, "Forbidden access"));
      return;
    }

    next();
  };
};

const auth = (...roles: Role[]) => {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    await authenticate(req, res, (err?: unknown) => {
      if (err) {
        next(err);
        return;
      }
      authorize(...roles)(req, res, next);
    });
  };
};

export default auth;
