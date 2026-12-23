import { AppError } from "../../utils/AppError";
import type { ValidationErrorItem } from "../../types";

export interface RegisterBody {
  name: string;
  email: string;
  password: string;
  role: "student" | "teacher";
}

export interface LoginBody {
  email: string;
  password: string;
}

export const validateRegisterBody = (body: unknown): RegisterBody => {
  const data = (body ?? {}) as Record<string, unknown>;
  const errors: ValidationErrorItem[] = [];

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const email =
    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data.password === "string" ? data.password : "";
  const rawRole = data.role;
  const role: "student" | "teacher" =
    rawRole === "teacher" ? "teacher" : "student";

  if (!name) errors.push({ field: "name", message: "Name is required" });
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push({ field: "email", message: "Valid email is required" });
  }
  if (password.length < 6) {
    errors.push({
      field: "password",
      message: "Password must be at least 6 characters",
    });
  }
  if (rawRole !== undefined && rawRole !== "student" && rawRole !== "teacher") {
    errors.push({
      field: "role",
      message: "Role must be student or teacher",
    });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return { name, email, password, role };
};

export const validateLoginBody = (body: unknown): LoginBody => {
  const data = (body ?? {}) as Record<string, unknown>;
  const errors: ValidationErrorItem[] = [];

  const email =
    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data.password === "string" ? data.password : "";

  if (!email) errors.push({ field: "email", message: "Email is required" });
  if (!password) {
    errors.push({ field: "password", message: "Password is required" });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return { email, password };
};
