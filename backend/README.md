# LearnX Intelligence — Backend

Modular monolith backend for **LearnX Intelligence** (YSSE Innovation 1.0 — EdTech, Problem 02), focused on the pilot unit **SSC Mathematics — Linear Equations in One Variable**.

## Technology Stack

- **Runtime**: Node.js 24
- **Framework**: Express 5 (`express`)
- **Language**: TypeScript (CommonJS build output)
- **Database & ORM**: PostgreSQL + Prisma ORM v7 (`@prisma/client`, `@prisma/adapter-pg`, `prisma`)
- **Auth & Security**: `bcryptjs`, `jsonwebtoken`, `cors`, `dotenv`
- **Testing**: Vitest + Supertest

## Prerequisites

- Node.js 20+ and `npm`
- PostgreSQL 15+ (local `learnx` database on `localhost:5432`)

## Installation & Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`, never commit `.env`):
   - `PORT=5000`
   - `NODE_ENV=development`
   - `DATABASE_URL=postgresql://postgres:<password>@localhost:5432/learnx?schema=public`
   - `JWT_SECRET=<strong-random-secret>`
   - `JWT_EXPIRES_IN=7d`
   - `CORS_ORIGIN=http://localhost:3000` (comma-separated for multiple origins)
3. Apply migrations and generate Prisma Client:
   ```bash
   npx prisma migrate deploy
   npm run prisma:generate
   ```
4. Seed the pilot unit (optional `DEMO_SEED_PASSWORD` in `.env` for dev demo accounts):
   ```bash
   npm run prisma:seed
   ```

## Available Commands

- `npm run dev` — Start development server (`tsx watch ./src/server.ts`)
- `npm run build` — Compile TypeScript to `dist/`
- `npm start` — Run compiled production server (`node dist/server.js`)
- `npm test` — Run all Vitest unit & integration tests
- `npx prisma validate` — Validate Prisma schema

## API Documentation

See [docs/API.md](./docs/API.md) for full endpoint specifications, auth/role rules, request/response formats, and intelligence model limitations.
