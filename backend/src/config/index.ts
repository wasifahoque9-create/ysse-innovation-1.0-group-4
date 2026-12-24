import dotenv from "dotenv";
import path from "path";

dotenv.config({
  path: path.join(process.cwd(), ".env"),
});

const parseCorsOrigins = (raw: string | undefined): string[] => {
  const value = raw?.trim() || "http://localhost:3000";
  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const config = {
  port: Number(process.env.PORT) || 5000,
  node_env: process.env.NODE_ENV || "development",
  database_url: process.env.DATABASE_URL || "",
  jwt_secret: process.env.JWT_SECRET || "",
  jwt_expires_in: process.env.JWT_EXPIRES_IN || "7d",
  better_auth_secret:
    process.env.BETTER_AUTH_SECRET || process.env.JWT_SECRET || "",
  better_auth_url: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  cors_origins: parseCorsOrigins(process.env.CORS_ORIGIN),
};

export const validateRequiredConfig = (): void => {
  const missing: string[] = [];
  if (!config.database_url) missing.push("DATABASE_URL");
  if (!config.jwt_secret) missing.push("JWT_SECRET");

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment configuration: ${missing.join(", ")}`,
    );
  }
};

export default config;
