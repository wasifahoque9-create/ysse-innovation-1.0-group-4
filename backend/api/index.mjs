import { createRequire } from "module";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { toNodeHandler, fromNodeHeaders } from "better-auth/node";

// Expose Better Auth ESM exports so the CommonJS Express app can use them
// without static require() (avoids ERR_REQUIRE_ESM) and so Vercel NFT traces
// better-auth and all transitive dependencies into the serverless bundle.
globalThis.__LEARNX_BETTER_AUTH__ = {
  betterAuth,
  prismaAdapter,
  toNodeHandler,
  fromNodeHeaders,
};

const require = createRequire(import.meta.url);
const app = require("../dist/app").default;

export default app;
