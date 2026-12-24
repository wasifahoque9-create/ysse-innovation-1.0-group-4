import type { Role as PrismaRole } from "@prisma/client";

export type Role = PrismaRole;

export interface JwtUserPayload {
  id: string;
  role: Role;
}

export interface ValidationErrorItem {
  field: string;
  message: string;
}
