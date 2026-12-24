# LearnX Intelligence — API Documentation

Base URL (local development): `http://localhost:5000/api/v1`

All responses use a consistent JSON envelope:

```json
{
  "success": true,
  "message": "Optional status message",
  "data": {}
}
```

Error responses:

```json
{
  "success": false,
  "message": "Error description",
  "errors": [{ "field": "fieldName", "message": "Validation detail" }]
}
```

---

## 1. Health

### `GET /api/v1/health`
- **Auth**: Public
- **Response (`200`)**: `{ "success": true, "message": "LearnX Intelligence API is healthy", "timestamp": "..." }`

---

## 2. Authentication

### `POST /api/v1/auth/register`
- **Auth**: Public (creates `STUDENT` accounts only; sending `TEACHER` or `ADMIN` returns `403`)
- **Body**: `{ "name": "Student Name", "email": "student@example.com", "password": "Password123!" }` (`password >= 8` chars)
- **Response (`201`)**: `{ "success": true, "message": "Student registered successfully", "data": { "user": { ... }, "token": "<jwt>" } }`

### `POST /api/v1/auth/login`
- **Auth**: Public
- **Body**: `{ "email": "student@example.com", "password": "Password123!" }`
- **Response (`200`)**: `{ "success": true, "message": "Login successful", "data": { "user": { ... }, "token": "<jwt>" } }`
- **Errors**: `401 Invalid email or password` (generic for unknown email, inactive account, or wrong password)

### `GET /api/v1/auth/me`
- **Auth**: Bearer JWT (`STUDENT` | `TEACHER` | `ADMIN`)
- **Response (`200`)**: `{ "success": true, "data": { "user": { "id", "name", "email", "role", "isActive", "createdAt", "updatedAt" } } }`

---

## 3. Course & Assessment Catalog

### `GET /api/v1/courses`
- **Auth**: Public
- **Response (`200`)**: `{ "success": true, "data": { "courses": [...] } }` (published courses only)

### `GET /api/v1/courses/:courseId`
- **Auth**: Public
- **Response (`200`)**: `{ "success": true, "data": { "course": { ... } } }` (`400` invalid UUID, `404` missing/unpublished)

### `GET /api/v1/courses/:courseId/concepts`
- **Auth**: Public
- **Response (`200`)**: `{ "success": true, "data": { "concepts": [{ "id", "courseId", "code", "title", "description", "learningObjective", "orderIndex", "prerequisiteConceptIds" }] } }`

### `GET /api/v1/assessments?courseId=<uuid>`
- **Auth**: Public
- **Response (`200`)**: `{ "success": true, "data": { "assessments": [{ "id", "courseId", "title", "description", "type", "maxItems" }] } }`

---

## 4. Assessment Sessions & Grading

### `POST /api/v1/assessments/:assessmentId/sessions`
- **Auth**: Bearer JWT (`STUDENT`)
- **Policy**: At most 1 `ACTIVE` session per student per assessment (`409` if one already exists).
- **Response (`201`)**: `{ "success": true, "message": "Assessment session created", "data": { "session": { ... } } }`

### `GET /api/v1/sessions/:sessionId`
- **Auth**: Bearer JWT (`STUDENT`, owner only)
- **Response (`200`)**: `{ "success": true, "data": { "session": { "id", "assessmentId", "status", "maxItems", "attemptedCount", "remainingCount", "currentQuestionId", "startedAt", "completedAt", "assessment" } } }`

### `GET /api/v1/sessions/:sessionId/next-question`
- **Auth**: Bearer JWT (`STUDENT`, owner only, `ACTIVE` session)
- **Behavior**: Idempotent if `currentQuestionId` is already set; otherwise selects next unattempted `ACTIVE` question via BKT-driven adaptive selector. Never exposes `answerKey`, `explanation`, `irtA`, `irtB`, or `parameterSource`.
- **Response (`200`)**: `{ "success": true, "data": { "sessionId", "progress": { "attemptedCount", "maxItems", "remainingCount" }, "question": { "id", "questionType", "difficulty", "stem", "options", "conceptIds" } } }`

### `POST /api/v1/sessions/:sessionId/answers`
- **Auth**: Bearer JWT (`STUDENT`, owner only, `ACTIVE` session)
- **Body**: `{ "questionId": "<uuid>", "selectedOption": "A", "responseTimeMs": 1200 }` (`responseTimeMs` optional)
- **Behavior**: Transactional — verifies `currentQuestionId === questionId`, uses atomic compare-and-clear against concurrent submissions, grades MCQ server-side, creates append-only `Attempt`, updates `StudentMastery` via BKT for all mapped concepts, and completes session at `maxItems`.
- **Response (`201`)**: `{ "success": true, "message": "Answer graded successfully", "data": { "attemptId", "questionId", "attemptOrder", "isCorrect", "explanation", "responseTimeMs", "submittedAt", "sessionStatus", "progress", "masteryUpdates" } }`

### `GET /api/v1/sessions/:sessionId/results`
- **Auth**: Bearer JWT (`STUDENT`, owner only)
- **Response (`200`)**: `{ "success": true, "data": { "sessionId", "status", "assessment", "summary": { "maxItems", "attemptedCount", "remainingCount", "correctCount", "scorePercentage" }, "startedAt", "completedAt", "attempts": [...] } }` (omits `answerKey`)

---

## 5. Mastery, Recommendations, Resources & Predictions

### `GET /api/v1/mastery?courseId=<uuid>`
- **Auth**: Bearer JWT (`STUDENT`)
- **Response (`200`)**: `{ "success": true, "data": { "mastery": [{ "conceptId", "courseId", "code", "title", "orderIndex", "pKnown", "attemptCount", "confidenceStatus", "isInsufficientEvidence", "parameterSource", "lastUpdatedAt" }] } }`

### `GET /api/v1/recommendations?courseId=<uuid>`
- **Auth**: Bearer JWT (`STUDENT`)
- **Behavior**: Deterministic, deduplicated recommendations of `APPROVED` resources ordered by lower estimated mastery first; low-evidence concepts (`< 3` attempts) are framed as learning support rather than confirmed weaknesses.
- **Response (`200`)**: `{ "success": true, "data": { "recommendations": [{ "resource", "concept", "reason" }] } }`

### `GET /api/v1/resources?courseId=<uuid>&conceptId=<uuid>`
- **Auth**: Bearer JWT (`STUDENT` | `TEACHER` | `ADMIN`)
- **Behavior**: Returns `APPROVED` resources only (`PENDING`/`REJECTED` excluded).

### `GET /api/v1/resources/:resourceId`
- **Auth**: Bearer JWT (`STUDENT` | `TEACHER` | `ADMIN`)
- **Behavior**: Returns a single `APPROVED` resource (`404` otherwise).

### `GET /api/v1/predictions/performance?courseId=<uuid>`
- **Auth**: Bearer JWT (`STUDENT`)
- **Behavior**: Recency-weighted moving average over `COMPLETED` server-graded sessions only. Returns `NOT_ASSESSED` (`0`), `INSUFFICIENT_DATA` (`1–2`, `null` estimate), or `PROVISIONAL` (`3+`) with explicit disclaimer.

---

## 6. Teacher Moderation

All endpoints require Bearer JWT with role `TEACHER` or `ADMIN`.

- `GET /api/v1/teacher/overview` — published courses, active concept/question counts, and resource review counts.
- `GET /api/v1/teacher/resources/pending` — pending resources with mapped concepts.
- `GET /api/v1/teacher/resources/:resourceId` — resource details and mapped concepts.
- `PATCH /api/v1/teacher/resources/:resourceId/approve` — approves a `PENDING` resource and logs `AuditEvent`.
- `PATCH /api/v1/teacher/resources/:resourceId/reject` — requires `{ "reason": "..." }`, rejects a `PENDING` resource, and logs `AuditEvent`.

---

## Intelligence Model Notes & Limitations
- **BKT**: Uses prototype defaults (`pKnown=0.20`, `pLearn=0.10`, `pSlip=0.10`, `pGuess=0.20`, `parameterSource="prototype_default"`). Not empirically calibrated.
- **IRT 2PL**: Prototype `irtA`/`irtB` parameters exist in the schema/selector; live sessions currently pass `theta = null` and fall back to mastery-based difficulty banding (`EASY < 0.45`, `MEDIUM 0.45–0.75`, `HARD > 0.75`).
- **Prediction Baseline**: Simple recency-weighted normalized score baseline; not a calibrated exam-score forecast.
