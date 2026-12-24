# AGENTS.md

This file provides guidance for AI coding agents working in the **LearnX Intelligence** frontend (`frontend/`).

## Stack & Configuration

- **Framework**: Next.js (App Router) with `src/` directory (`src/app/`)
- **Language**: TypeScript (`strict: true`, path alias `@/*` -> `./src/*`)
- **Compiler**: React Compiler enabled (`reactCompiler: true` in `next.config.ts`)
- **Styling**: Tailwind CSS v4 (`@import "tailwindcss";` in `src/app/globals.css`, `@tailwindcss/turbopack` configured in `next.config.ts`)
- **Linting**: ESLint (`eslint.config.mjs` using `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`)

## Project Structure

- `src/app/` — App Router pages, layouts, and global styles:
  - `src/app/layout.tsx` — Root layout wrapping pages with `Navbar` and `Footer`
  - `src/app/page.tsx` — Home landing page (`/`)
  - `src/app/login/page.tsx` — Sign-in page (`/login`)
  - `src/app/register/page.tsx` — Registration page (`/register`)
  - `src/app/globals.css` — Global styles and Tailwind CSS entry point
- `src/components/layout/` — Shared layout components (`Navbar.tsx`, `Footer.tsx`)
- `src/assets/` — Static image assets imported via `next/image`
- `public/` — Static public assets (`favicon.svg`, `icons.svg`)

## Common Commands

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint across the project
- `npx tsc --noEmit` — Run TypeScript typechecking

## Guidelines

- Use Next.js App Router conventions (`src/app/<route>/page.tsx`).
- Add `'use client'` only to components that use client-side hooks, browser APIs, or event handlers.
- Use `next/link` for internal navigation and `next/image` for local/static images.
- Expose client-side environment variables with the `NEXT_PUBLIC_` prefix (see `.env.example`).
- Verify changes with `npm run lint`, `npx tsc --noEmit`, and `npm run build`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
