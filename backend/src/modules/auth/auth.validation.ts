import type { ValidationErrorItem } from "../../types";
import { AppError } from "../../utils/AppError";

export type PublicRegisterRole = "STUDENT" | "TEACHER";

export interface RegisterBody {
  name: string;
  email: string;
  password: string;
  role: PublicRegisterRole;
}

export interface LoginBody {
  email: string;
  password: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateRegisterBody = (body: unknown): RegisterBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;

  if (
    data.role !== undefined &&
    data.role !== "STUDENT" &&
    data.role !== "TEACHER"
  ) {
    throw new AppError(
      403,
      "Public registration is restricted to STUDENT and TEACHER accounts",
    );
  }

  const role: PublicRegisterRole =
    data.role === "TEACHER" ? "TEACHER" : "STUDENT";

  const errors: ValidationErrorItem[] = [];
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const email =
    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data.password === "string" ? data.password : "";

  if (name.length < 2) {
    errors.push({
      field: "name",
      message: "Name must be at least 2 characters",
    });
  }
  if (!email || !EMAIL_REGEX.test(email)) {
    errors.push({ field: "email", message: "Valid email is required" });
  }
  if (password.length < 8) {
    errors.push({
      field: "password",
      message: "Password must be at least 8 characters",
    });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return { name, email, password, role };
};

export const validateLoginBody = (body: unknown): LoginBody => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: ValidationErrorItem[] = [];

  const email =
    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data.password === "string" ? data.password : "";

  if (!email || !EMAIL_REGEX.test(email)) {
    errors.push({ field: "email", message: "Valid email is required" });
  }
  if (!password) {
    errors.push({ field: "password", message: "Password is required" });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return { email, password };
};

export const validateUpdateProfileBody = (body: unknown) => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "Request body must be a JSON object" },
    ]);
  }

  const data = body as Record<string, unknown>;
  const errors: ValidationErrorItem[] = [];

  const name = data.name;
  if (name !== undefined) {
    if (typeof name !== "string" || name.trim().length < 2) {
      errors.push({
        field: "name",
        message: "Name must be at least 2 characters",
      });
    }
  }

  const email = data.email;
  if (email !== undefined) {
    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      errors.push({ field: "email", message: "Valid email is required" });
    }
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return {
    name: typeof name === "string" ? name.trim() : undefined,
    email: typeof email === "string" ? email.trim().toLowerCase() : undefined,
  };
};
