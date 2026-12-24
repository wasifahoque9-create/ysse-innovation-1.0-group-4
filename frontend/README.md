# LearnX Intelligence — Frontend

Next.js 16 (App Router) + TypeScript + Tailwind CSS + shadcn/ui frontend for **LearnX Intelligence**, connected to the Express backend at `http://localhost:5000/api/v1`.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `frontend/.env` (see `.env.example`):
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
   ```
3. Start the development server on `http://localhost:3000`:
   ```bash
   npm run dev
   ```

## Commands

- `npm run dev` — Start Next.js dev server (`http://localhost:3000`)
- `npm run build` — Build production bundle
- `npm start` — Start production Next.js server
- `npm run lint` — Run ESLint

## Implemented Pages

- `/` — Landing page
- `/login`, `/register` — Student registration and JWT login
- `/dashboard` — Student mastery overview, performance baseline, recommendations, and courses
- `/courses`, `/courses/[courseId]` — Published courses, concepts, and assessment launcher
- `/sessions/[sessionId]` — Adaptive assessment runner, server-side grading feedback, and results
- `/resources` — Teacher-approved learning resources library
- `/teacher` — Teacher/Admin overview and pending resource moderation (approve / reject with reason)
