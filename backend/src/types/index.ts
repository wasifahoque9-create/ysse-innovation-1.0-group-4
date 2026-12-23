export type Role = "student" | "teacher" | "admin";

export interface JwtUserPayload {
  id: string;
  role: Role;
}

export interface ValidationErrorItem {
  field: string;
  message: string;
}
