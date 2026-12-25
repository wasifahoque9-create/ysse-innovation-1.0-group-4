import bcrypt from "bcryptjs";
import { SignJWT } from "jose-cjs";
import config from "../../config";
import { prisma } from "../../db";
import type { Role } from "../../types";
import { AppError } from "../../utils/AppError";
import type { LoginBody, RegisterBody } from "./auth.validation";

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

const signAccessToken = async (id: string, role: Role): Promise<string> => {
  if (!config.jwt_secret) {
    throw new AppError(500, "Server authentication configuration error");
  }

  const secretKey = new TextEncoder().encode(config.jwt_secret);

  return new SignJWT({ id, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(config.jwt_expires_in)
    .sign(secretKey);
};

export const registerStudent = async (input: RegisterBody) => {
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
      isActive: true,
    },
    select: SAFE_USER_SELECT,
  });

  const token = await signAccessToken(user.id, user.role);

  return { user, token };
};

export const loginUser = async (input: LoginBody) => {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      ...SAFE_USER_SELECT,
      passwordHash: true,
    },
  });

  if (!user || !user.isActive || !user.passwordHash) {
    throw new AppError(401, "Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = await signAccessToken(user.id, user.role);

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  return { user: safeUser, token };
};

export const getCurrentUserProfile = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: SAFE_USER_SELECT,
  });

  if (!user || !user.isActive) {
    throw new AppError(401, "Unauthorized access");
  }

  return user;
};

export const updateUserProfile = async (
  userId: string,
  body: { name?: string; email?: string },
) => {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, isActive: true },
  });

  if (!existing || !existing.isActive) {
    throw new AppError(401, "Unauthorized access");
  }

  // If email is being changed, check it's not already taken
  if (body.email !== undefined && body.email !== existing.email) {
    const emailTaken = await prisma.user.findUnique({
      where: { email: body.email },
      select: { id: true },
    });
    if (emailTaken) {
      throw new AppError(409, "Email already registered");
    }
  }

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.email !== undefined) data.email = body.email;

  const user = await prisma.user.update({
    where: { id: userId },
    data,
    select: SAFE_USER_SELECT,
  });

  return user;
};
