import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import config from "../../config";
import { prisma } from "../../db";
import { AppError } from "../../utils/AppError";
import type { LoginBody, RegisterBody } from "./auth.validation";

const signToken = (id: string, role: "student" | "teacher" | "admin"): string => {
  if (!config.jwt_secret) {
    throw new AppError(500, "JWT_SECRET is not configured");
  }
  const options: SignOptions = {
    expiresIn: config.jwt_expires_in as NonNullable<SignOptions["expiresIn"]>,
  };
  return jwt.sign({ id, role }, config.jwt_secret, options);
};

export const registerUser = async (input: RegisterBody) => {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, "Email already registered");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });

  const token = signToken(user.id, user.role);
  return { user, token };
};

export const loginUser = async (input: LoginBody) => {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      role: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }

  const matches = await bcrypt.compare(input.password, user.passwordHash);
  if (!matches) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = signToken(user.id, user.role);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    },
    token,
  };
};
