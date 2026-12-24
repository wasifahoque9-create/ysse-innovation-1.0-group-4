import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import config from "../config";
import { prisma } from "../db";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret: config.better_auth_secret,
  baseURL: config.better_auth_url,
  trustedOrigins: config.cors_origins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "STUDENT",
        required: false,
        input: true,
      },
      isActive: {
        type: "boolean",
        defaultValue: true,
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const requestedRole = (user as { role?: unknown }).role;
          const safeRole =
            requestedRole === "TEACHER" ? "TEACHER" : "STUDENT";
          return {
            data: {
              ...user,
              role: safeRole,
            },
          };
        },
      },
    },
  },
  advanced: {
    database: {
      generateId: "uuid",
    },
  },
});
