# LearnX Intelligence Engine — Architecture & Reference

Canonical intelligence engine for **LearnX** (YSSE Innovation 1.0 Hackathon 2026), located at `backend/src/engine/`.

> **Honesty notice:** All modules in this engine are deterministic **rule-based algorithms**, **Bayesian / statistical methods**, or **seeded synthetic simulations**. They are **NOT** trained machine-learning models, and no claim of empirically validated real-world accuracy or fairness is made without real student outcome datasets.

---

## 1. Canonical Architecture

- Pure TypeScript, zero Prisma / Express / database / network dependencies inside algorithm modules.
- Unified public entry point: `src/engine/index.ts` exporting all modules and `runLearnXEngine(input: EngineInput): EngineOutput`.
- All 4 active backend services (`sessions.service.ts`, `mastery.service.ts`, `recommendations.service.ts`, `predictions.service.ts`) import from `src/engine/`.
- Legacy prototype directory `src/intelligence/` has **zero** remaining production imports (kept intact only for existing unit tests under `tests/intelligence/`).

---

## 2. Problem 01–08 Mapping

| # | Problem Statement | Approach | Canonical Files |
|---|---|---|---|
| 01 | Knowledge Gap Detection | BKT + many-to-many concept mapping + DAG prerequisites + evidence-gated gap severity | `bkt/*`, `knowledge/concept-mapper.ts`, `knowledge/prerequisite-graph.ts`, `knowledge/gap-detector.ts` |
| 02 | Learning Behavior Analysis | Statistical feature extraction + equal-window trend + single-concept repeated-mistake heuristic | `behavior/feature-extractor.ts`, `behavior/behavior-analyzer.ts` |
| 03 | Adaptive Difficulty | BKT-primary difficulty adapter (max ±1 step) + two-pass CAT-inspired question selector (no uncalibrated IRT ranking) | `adaptive/difficulty-adapter.ts`, `adaptive/question-selector.ts`, `adaptive/adaptive-engine.ts` |
| 04 | Performance Prediction | Exponential recency + difficulty-weighted baseline; optional OLS linear regression with fallback | `prediction/weighted-performance.ts`, `prediction/linear-regression.ts`, `prediction/prediction-engine.ts` |
| 05 | Personalized Learning | Priority-aware Kahn's topological learning path with supporting prerequisite expansion | `recommendation/learning-path.ts` |
| 06 | Learning Resource Matching | Explicit concept-tag matching, difficulty proximity fallback, intra-rank type diversity | `recommendation/resource-matcher.ts` |
| 07 | Cold-Start Problem | AND-based coverage + evidence-sufficiency detection + prerequisite-ready diagnostics | `recommendation/cold-start.ts` |
| 08 | Model Reliability | Historical MAE/RMSE (with leakage guard), equal-width ECE calibration bins, non-sensitive group MAE gap check | `reliability/prediction-evaluator.ts`, `reliability/calibration.ts`, `reliability/fairness-check.ts`, `simulation/synthetic-learner.ts` |

---

## 3. Key Policies & Assumptions

- **Multi-concept questions:** Mapped with raw `weight` and `normalizedWeight` (`concept-mapper.ts`). Counted toward concept *coverage* in `cold-start.ts`, excluded from standard single-skill BKT updates and single-concept repeated-mistake attribution to avoid double-counting evidence.
- **Cold-start (single source of truth):** `detectColdStart()` uses `COLD_START_PARAMS` (`minConceptCoverageRatio=0.5`, `minEvidenceSufficientConceptRatio=0.3`, `maxDiagnosticConcepts=3`) with the AND-based `isColdStart` rule. `adaptive-engine.ts` delegates directly to `detectColdStart()`.
- **Prisma `QuestionType` boundary:** Engine supports `MCQ | TRUE_FALSE | SHORT_ANSWER`; Prisma supports `MCQ | SHORT_ANSWER`. Use `toPrismaQuestionType()` (`src/engine/adapters/prisma-question-type.ts`) at every persistence boundary so `TRUE_FALSE` fails explicitly rather than being silently mapped to `MCQ`.
- **Correct-answer protection:** `correctAnswer` / `answerKey` are never returned by `question-selector.ts`, `adaptive-engine.ts`, or `runLearnXEngine()`.
- **Simulation safety:** `simulateLearnerHistory()` uses Mulberry32 seeded PRNG (no `Math.random()`), tags every output `isSynthetic: true`, and must never be persisted to real student tables.

---

## 4. Running Verification Commands

From `backend/`:

```bash
# Type-check & production build
npx tsc --noEmit
npm run build

# Existing non-DB Vitest suites
npx vitest run tests/intelligence/ tests/seed-validation.test.ts tests/health.test.ts

# Engine manual & integration test suites
npx tsx src/engine/bkt/manual-test.ts
npx tsx src/engine/knowledge/concept-mapper.manual-test.ts
npx tsx src/engine/knowledge/prerequisite-graph.manual-test.ts
npx tsx src/engine/knowledge/knowledge-test.ts
npx tsx src/engine/behavior/feature-extractor.manual-test.ts
npx tsx src/engine/behavior/behavior-analyzer.manual-test.ts
npx tsx src/engine/prediction/prediction.manual-test.ts
npx tsx src/engine/adaptive/difficulty-adapter.manual-test.ts
npx tsx src/engine/adaptive/question-selector.manual-test.ts
npx tsx src/engine/adaptive/adaptive-engine.manual-test.ts
npx tsx src/engine/recommendation/learning-path.manual-test.ts
npx tsx src/engine/recommendation/resource-matcher.manual-test.ts
npx tsx src/engine/recommendation/cold-start.manual-test.ts
npx tsx src/engine/reliability/reliability.manual-test.ts
npx tsx src/engine/simulation/simulation.manual-test.ts
npx tsx src/engine/engine-integration.manual-test.ts
```

---

## 5. Known Limitations

- All thresholds, weights, and BKT priors in `config/algorithm-params.ts` are configurable MVP heuristics, not empirically fitted parameters.
- `ColdStartReasonCode` has 4 values (`NO_HISTORY`, `LOW_CONCEPT_COVERAGE`, `INSUFFICIENT_EVIDENCE`, `SUFFICIENT_HISTORY`); callers should treat `isColdStart` as authoritative.
- `totalObservedResponseTimeMs` sums per-question response times only (no session-level study duration tracked).
- URL validation in `resource-matcher.ts` checks syntax and HTTP/HTTPS protocol only (no live reachability check).
- Reliability metrics (`MAE`, `RMSE`, `ECE`, group MAE gap) require real historical outcome data before making real-world claims; small group gaps do not prove fairness.
- Full DB-backed Vitest suites (`tests/auth/`, `tests/phase6/`, `tests/phase7/`, `tests/phase8/`) require a running PostgreSQL instance with migrated schema.
