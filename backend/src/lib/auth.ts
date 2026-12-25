import type { IncomingHttpHeaders } from "http";
import type { Request, Response } from "express";
import config from "../config";
import { prisma } from "../db";

const dynamicImport = new Function(
  "specifier",
  "return import(specifier)",
) as <T>(specifier: string) => Promise<T>;

type BetterAuthBundle = {
  auth: {
    api: {
      getSession: (args: { headers: Headers }) => Promise<{
        user?: { id?: string } | null;
      } | null>;
    };
  };
  handler: (req: Request, res: Response) => unknown;
  fromNodeHeaders: (headers: IncomingHttpHeaders) => Headers;
};

let cachedPromise: Promise<BetterAuthBundle> | null = null;

type BetterAuthModules = {
  betterAuth: typeof import("better-auth")["betterAuth"];
  prismaAdapter: typeof import("better-auth/adapters/prisma")["prismaAdapter"];
  toNodeHandler: typeof import("better-auth/node")["toNodeHandler"];
  fromNodeHeaders: typeof import("better-auth/node")["fromNodeHeaders"];
};

const getBetterAuthModules = async (): Promise<BetterAuthModules> => {
  const preloaded = (
    globalThis as { __LEARNX_BETTER_AUTH__?: BetterAuthModules }
  ).__LEARNX_BETTER_AUTH__;
  if (preloaded) {
    return preloaded;
  }

  const [{ betterAuth }, { prismaAdapter }, { toNodeHandler, fromNodeHeaders }] =
    await Promise.all([
      dynamicImport<typeof import("better-auth")>("better-auth"),
      dynamicImport<typeof import("better-auth/adapters/prisma")>(
        "better-auth/adapters/prisma",
      ),
      dynamicImport<typeof import("better-auth/node")>("better-auth/node"),
    ]);

  return { betterAuth, prismaAdapter, toNodeHandler, fromNodeHeaders };
};

export const getBetterAuthBundle = (): Promise<BetterAuthBundle> => {
  if (!cachedPromise) {
    cachedPromise = (async () => {
      const { betterAuth, prismaAdapter, toNodeHandler, fromNodeHeaders } =
        await getBetterAuthModules();

      const authInstance = betterAuth({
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
            update: {
              before: async (data) => {
                const safeData = { ...data } as Record<string, unknown>;
                delete safeData.role;
                delete safeData.isActive;
                return {
                  data: safeData,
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

      return {
        auth: authInstance as unknown as BetterAuthBundle["auth"],
        handler: toNodeHandler(authInstance) as unknown as BetterAuthBundle["handler"],
        fromNodeHeaders,
      };
    })();
  }

  return cachedPromise;
};
