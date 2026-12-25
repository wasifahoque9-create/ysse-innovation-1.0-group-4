/**
 * Adaptive Learning Engine Orchestrator Module.
 *
 * Integrates the existing LearnX engine modules into one deterministic,
 * side-effect-free adaptive step:
 * 1. Validate all inputs thoroughly before any BKT execution.
 * 2. Update concept mastery via `runBKT` (single-concept answers only).
 * 3. Detect concept-level gaps via `detectKnowledgeGaps` (scoped to target concepts).
 * 4. Decide next difficulty via `adaptDifficulty` (max +/- 1 level per step) using:
 *    - Primary mastery signal: mean BKT mastery over evidenced *in-scope* concepts.
 *    - Recent evidence window: ONLY the *in-scope single-concept* answers from `newAnswers`
 *      (never cumulative historical attempts, so old history alone cannot trigger adaptation).
 * 5. Select the next eligible ACTIVE unattempted question via `selectNextQuestion`.
 * 6. Return a structured `AdaptiveDecision` without exposing answer keys.
 *
 * Multi-concept BKT safety:
 * Standard BKT assumes each observation measures a single latent skill. Multi-concept
 * answers are preserved for question metadata and selection, excluded from standard
 * single-skill BKT updates and from single-concept recent accuracy to avoid double-counting
 * evidence. The count is surfaced via `skippedMultiConceptAnswerCount`.
 *
 * Cold-start note:
 * `src/engine/recommendation/cold-start.ts` is currently empty, so cold-start status
 * is evaluated locally using `COLD_START_PARAMS` thresholds and can delegate once that
 * module is implemented.
 *
 * Pure TypeScript — no Prisma, database, Express, or IRT 2PL integration.
 */

import { runBKT } from "../bkt/bkt-engine";
import { assertValidBKTModel } from "../bkt/bkt-initialize";
import { DIFFICULTY_ORDER } from "../config/algorithm-params";
import { detectKnowledgeGaps } from "../knowledge/gap-detector";
import { detectColdStart } from "../recommendation/cold-start";
import type {
    AdaptiveDecision,
    ColdStartStatus,
    Concept,
    DifficultyLevel,
    KnowledgeGap,
    Question,
    QuestionConceptMapping,
    QuestionType,
    StudentAnswer,
    StudentKnowledge,
} from "../types/engine.types";
import {
    adaptDifficulty,
    type DifficultyAdaptationResult,
} from "./difficulty-adapter";
import {
    selectNextQuestion,
    type QuestionPoolStatus,
    type QuestionSelectionResult,
    type SelectableQuestion,
} from "./question-selector";

/**
 * Input contract for a single adaptive engine decision step.
 */
export interface AdaptiveEngineInput {
    studentId: string;
    /** Course-scoped question pool (without answer keys). */
    questions: readonly SelectableQuestion[];
    /** Canonical concepts for the active course. */
    concepts: readonly Concept[];
    /** Optional persisted BKT knowledge states for this student. */
    previousKnowledge?: readonly StudentKnowledge[] | undefined;
    /** Optional new graded answers to apply sequentially via BKT. */
    newAnswers?: readonly StudentAnswer[] | undefined;
    /** Optional current session difficulty (`null` during cold start). */
    currentDifficulty: DifficultyLevel | null;
    /** Previously attempted question IDs to exclude from selection. */
    attemptedQuestionIds: readonly string[];
    /** Optional subset of concept IDs to scope gap detection, difficulty signals, and selection. */
    targetConceptIds?: readonly string[] | undefined;
    /** Optional injected timestamp for deterministic testing. */
    now?: Date | undefined;
}

/**
 * Structured output returned after running one adaptive learning step.
 * Never includes `correctAnswer` or answer keys.
 */
export interface AdaptiveEngineOutput {
    decision: AdaptiveDecision;
    updatedKnowledge: readonly StudentKnowledge[];
    knowledgeGaps: readonly KnowledgeGap[];
    coldStartStatus: ColdStartStatus;
    difficultyDecision: DifficultyAdaptationResult;
    questionSelection: QuestionSelectionResult;
    skippedMultiConceptAnswerCount: number;
}

const assertNonNullObject = (label: string, value: unknown): void => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new TypeError(`Invalid ${label}: expected a non-null object`);
    }
};

function assertValidNonEmptyId(
    label: string,
    value: unknown,
): asserts value is string {
    if (typeof value !== "string") {
        throw new TypeError(
            `Invalid ${label}: expected a non-empty string, received ${typeof value}`,
        );
    }
    if (value.trim().length === 0) {
        throw new RangeError(`Invalid ${label}: must be a non-empty string`);
    }
}

const assertValidDate = (label: string, value: unknown): void => {
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
        throw new Error(
            `Invalid ${label}: expected a valid Date instance with a finite timestamp`,
        );
    }
};

const VALID_DIFFICULTIES: ReadonlySet<DifficultyLevel> = new Set(DIFFICULTY_ORDER);
const VALID_QUESTION_TYPES: ReadonlySet<QuestionType> = new Set([
    "MCQ",
    "TRUE_FALSE",
    "SHORT_ANSWER",
]);
const VALID_STATUSES: ReadonlySet<QuestionPoolStatus> = new Set([
    "DRAFT",
    "ACTIVE",
    "RETIRED",
]);

const cloneStudentKnowledge = (k: StudentKnowledge): StudentKnowledge => ({
    studentId: k.studentId,
    conceptId: k.conceptId,
    bktModel: {
        probMastery: k.bktModel.probMastery,
        probSlip: k.bktModel.probSlip,
        probGuess: k.bktModel.probGuess,
        probTransit: k.bktModel.probTransit,
    },
    totalAttempts: k.totalAttempts,
    correctAttempts: k.correctAttempts,
    updatedAt: new Date(k.updatedAt.getTime()),
});

/**
 * Runs one complete, deterministic adaptive learning decision step.
 *
 * Reuses `runBKT`, `assertValidBKTModel`, `detectKnowledgeGaps`, `adaptDifficulty`,
 * and `selectNextQuestion`. Does not mutate any input arrays or objects.
 */
export const runAdaptiveEngine = (
    input: AdaptiveEngineInput,
): AdaptiveEngineOutput => {
    assertNonNullObject("input", input);
    assertValidNonEmptyId("input.studentId", input.studentId);

    if (input.now !== undefined) {
        assertValidDate("input.now", input.now);
    }

    if (
        input.currentDifficulty !== null &&
        !VALID_DIFFICULTIES.has(input.currentDifficulty)
    ) {
        throw new RangeError(
            `Invalid input.currentDifficulty: unexpected value "${String(input.currentDifficulty)}"`,
        );
    }

    if (!Array.isArray(input.concepts)) {
        throw new TypeError("Invalid input.concepts: expected an array");
    }
    if (!Array.isArray(input.questions)) {
        throw new TypeError("Invalid input.questions: expected an array");
    }
    if (!Array.isArray(input.attemptedQuestionIds)) {
        throw new TypeError("Invalid input.attemptedQuestionIds: expected an array");
    }

    // 1. Validate canonical concepts.
    const validConceptIds = new Set<string>();
    for (let i = 0; i < input.concepts.length; i += 1) {
        const concept: Concept | undefined = input.concepts[i];
        assertNonNullObject(`concepts[${i}]`, concept);
        if (concept === undefined) {
            throw new TypeError(`Invalid concepts[${i}]: expected a non-null object`);
        }
        assertValidNonEmptyId(`concepts[${i}].id`, concept.id);
        if (validConceptIds.has(concept.id)) {
            throw new Error(`Duplicate concept id "${concept.id}"`);
        }
        validConceptIds.add(concept.id);
    }

    // 2. Validate attemptedQuestionIds.
    const newAttemptedIds = new Set<string>();
    for (let i = 0; i < input.attemptedQuestionIds.length; i += 1) {
        const id: string | undefined = input.attemptedQuestionIds[i];
        assertValidNonEmptyId(`attemptedQuestionIds[${i}]`, id);
        newAttemptedIds.add(id);
    }

    // 3. Validate questions and their conceptMappings before any BKT execution.
    const questionMap = new Map<string, SelectableQuestion>();
    for (let i = 0; i < input.questions.length; i += 1) {
        const q: SelectableQuestion | undefined = input.questions[i];
        assertNonNullObject(`questions[${i}]`, q);
        if (q === undefined) {
            throw new TypeError(`Invalid questions[${i}]: expected a non-null object`);
        }
        assertValidNonEmptyId(`questions[${i}].id`, q.id);
        if (questionMap.has(q.id)) {
            throw new Error(`Duplicate question id "${q.id}"`);
        }

        if (!VALID_QUESTION_TYPES.has(q.type)) {
            throw new RangeError(
                `Invalid questions[${i}].type: unexpected value "${String(q.type)}"`,
            );
        }

        if (!VALID_DIFFICULTIES.has(q.difficulty)) {
            throw new RangeError(
                `Invalid questions[${i}].difficulty: unexpected value "${String(q.difficulty)}"`,
            );
        }

        if (!VALID_STATUSES.has(q.status)) {
            throw new RangeError(
                `Invalid questions[${i}].status: unexpected value "${String(q.status)}"`,
            );
        }

        if (!Array.isArray(q.conceptMappings) || q.conceptMappings.length === 0) {
            throw new RangeError(
                `Invalid questions[${i}].conceptMappings: question "${q.id}" must map to at least one concept`,
            );
        }

        const seenMappingConcepts = new Set<string>();
        let totalWeight = 0;
        for (let j = 0; j < q.conceptMappings.length; j += 1) {
            const mapping: QuestionConceptMapping | undefined = q.conceptMappings[j];
            assertNonNullObject(`questions[${i}].conceptMappings[${j}]`, mapping);
            if (mapping === undefined) {
                throw new TypeError(
                    `Invalid questions[${i}].conceptMappings[${j}]: expected a non-null object`,
                );
            }
            assertValidNonEmptyId(
                `questions[${i}].conceptMappings[${j}].conceptId`,
                mapping.conceptId,
            );
            if (!validConceptIds.has(mapping.conceptId)) {
                throw new Error(
                    `Question "${q.id}" references unknown conceptId "${mapping.conceptId}"`,
                );
            }
            if (seenMappingConcepts.has(mapping.conceptId)) {
                throw new Error(
                    `Duplicate concept mapping ("${q.id}", "${mapping.conceptId}")`,
                );
            }
            if (
                typeof mapping.weight !== "number" ||
                !Number.isFinite(mapping.weight) ||
                mapping.weight <= 0
            ) {
                throw new RangeError(
                    `Invalid questions[${i}].conceptMappings[${j}].weight: expected finite number > 0, received ${String(mapping.weight)}`,
                );
            }
            seenMappingConcepts.add(mapping.conceptId);
            totalWeight += mapping.weight;
        }

        if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
            throw new RangeError(
                `Invalid total mapping weight for question "${q.id}": received ${totalWeight}`,
            );
        }

        questionMap.set(q.id, q);
    }

    // 4. Validate targetConceptIds scope (sorted for deterministic output).
    const scopeConceptIds: string[] = [];
    if (input.targetConceptIds !== undefined) {
        if (!Array.isArray(input.targetConceptIds)) {
            throw new TypeError("Invalid input.targetConceptIds: expected an array");
        }
        if (input.targetConceptIds.length === 0) {
            throw new RangeError(
                "Invalid input.targetConceptIds: when provided, must contain at least one conceptId (omit to use all concepts)",
            );
        }
        const seenScope = new Set<string>();
        for (let i = 0; i < input.targetConceptIds.length; i += 1) {
            const id: string | undefined = input.targetConceptIds[i];
            assertValidNonEmptyId(`targetConceptIds[${i}]`, id);
            if (!validConceptIds.has(id)) {
                throw new Error(
                    `targetConceptIds[${i}] references unknown conceptId "${id}"`,
                );
            }
            if (!seenScope.has(id)) {
                seenScope.add(id);
                scopeConceptIds.push(id);
            }
        }
    } else {
        scopeConceptIds.push(...validConceptIds);
    }
    scopeConceptIds.sort((a, b) => a.localeCompare(b));
    const scopeSet = new Set<string>(scopeConceptIds);

    // 5. Validate previousKnowledge thoroughly before BKT execution.
    const previousByConcept = new Map<string, StudentKnowledge>();
    if (input.previousKnowledge !== undefined) {
        if (!Array.isArray(input.previousKnowledge)) {
            throw new TypeError("Invalid input.previousKnowledge: expected an array");
        }
        for (let i = 0; i < input.previousKnowledge.length; i += 1) {
            const k: StudentKnowledge | undefined = input.previousKnowledge[i];
            assertNonNullObject(`previousKnowledge[${i}]`, k);
            if (k === undefined) {
                throw new TypeError(
                    `Invalid previousKnowledge[${i}]: expected a non-null object`,
                );
            }
            assertValidNonEmptyId(`previousKnowledge[${i}].studentId`, k.studentId);
            if (k.studentId !== input.studentId) {
                throw new Error(
                    `Mixed studentId in previousKnowledge[${i}]: expected "${input.studentId}", received "${k.studentId}"`,
                );
            }
            assertValidNonEmptyId(`previousKnowledge[${i}].conceptId`, k.conceptId);
            if (!validConceptIds.has(k.conceptId)) {
                throw new Error(
                    `previousKnowledge[${i}] references unknown conceptId "${k.conceptId}"`,
                );
            }
            if (previousByConcept.has(k.conceptId)) {
                throw new Error(
                    `Duplicate previousKnowledge entry for conceptId "${k.conceptId}"`,
                );
            }
            assertNonNullObject(`previousKnowledge[${i}].bktModel`, k.bktModel);
            assertValidBKTModel(k.bktModel);
            if (
                typeof k.totalAttempts !== "number" ||
                !Number.isInteger(k.totalAttempts) ||
                k.totalAttempts < 0
            ) {
                throw new RangeError(
                    `Invalid previousKnowledge[${i}].totalAttempts: expected non-negative integer, received ${String(k.totalAttempts)}`,
                );
            }
            if (
                typeof k.correctAttempts !== "number" ||
                !Number.isInteger(k.correctAttempts) ||
                k.correctAttempts < 0 ||
                k.correctAttempts > k.totalAttempts
            ) {
                throw new RangeError(
                    `Invalid previousKnowledge[${i}].correctAttempts: expected integer in [0, ${k.totalAttempts}], received ${String(k.correctAttempts)}`,
                );
            }
            assertValidDate(`previousKnowledge[${i}].updatedAt`, k.updatedAt);

            previousByConcept.set(k.conceptId, k);
        }
    }

    // 6. Validate & sort newAnswers chronologically (preserve input order for equal timestamps).
    const indexedAnswers: Array<{ answer: StudentAnswer; inputIndex: number }> = [];
    if (input.newAnswers !== undefined) {
        if (!Array.isArray(input.newAnswers)) {
            throw new TypeError("Invalid input.newAnswers: expected an array");
        }
        for (let i = 0; i < input.newAnswers.length; i += 1) {
            const ans: StudentAnswer | undefined = input.newAnswers[i];
            assertNonNullObject(`newAnswers[${i}]`, ans);
            if (ans === undefined) {
                throw new TypeError(
                    `Invalid newAnswers[${i}]: expected a non-null object`,
                );
            }
            assertValidNonEmptyId(`newAnswers[${i}].studentId`, ans.studentId);
            if (ans.studentId !== input.studentId) {
                throw new Error(
                    `Mixed studentId in newAnswers[${i}]: expected "${input.studentId}", received "${ans.studentId}"`,
                );
            }
            assertValidNonEmptyId(`newAnswers[${i}].questionId`, ans.questionId);
            if (typeof ans.isCorrect !== "boolean") {
                throw new TypeError(
                    `Invalid newAnswers[${i}].isCorrect: expected a boolean`,
                );
            }
            if (
                typeof ans.responseTimeMs !== "number" ||
                !Number.isFinite(ans.responseTimeMs) ||
                ans.responseTimeMs < 0
            ) {
                throw new RangeError(
                    `Invalid newAnswers[${i}].responseTimeMs: expected a finite number >= 0, received ${String(ans.responseTimeMs)}`,
                );
            }
            assertValidDate(`newAnswers[${i}].answeredAt`, ans.answeredAt);
            if (!questionMap.has(ans.questionId)) {
                throw new Error(
                    `newAnswers[${i}] references unknown questionId "${ans.questionId}"`,
                );
            }
            indexedAnswers.push({ answer: ans, inputIndex: i });
        }
    }

    indexedAnswers.sort((a, b) => {
        const diff = a.answer.answeredAt.getTime() - b.answer.answeredAt.getTime();
        return diff !== 0 ? diff : a.inputIndex - b.inputIndex;
    });

    // Group single-concept answers for strict standard BKT updates.
    // Track in-scope single-concept recent window for difficulty adaptation.
    const singleConceptAnswers = new Map<string, boolean[]>();
    let latestSingleConceptAnswerAt: Date | undefined;
    let recentScopedAttempts = 0;
    let recentScopedCorrect = 0;
    let skippedMultiConceptAnswerCount = 0;

    for (const { answer } of indexedAnswers) {
        newAttemptedIds.add(answer.questionId);
        const question = questionMap.get(answer.questionId);
        if (question === undefined) {
            continue;
        }
        if (question.conceptMappings.length === 1) {
            const conceptId = question.conceptMappings[0]?.conceptId;
            if (conceptId !== undefined) {
                const list = singleConceptAnswers.get(conceptId) ?? [];
                list.push(answer.isCorrect);
                singleConceptAnswers.set(conceptId, list);
                latestSingleConceptAnswerAt = answer.answeredAt;

                if (scopeSet.has(conceptId)) {
                    recentScopedAttempts += 1;
                    if (answer.isCorrect) {
                        recentScopedCorrect += 1;
                    }
                }
            }
        } else if (question.conceptMappings.length > 1) {
            skippedMultiConceptAnswerCount += 1;
        }
    }

    // 7. Run BKT updates per concept using existing runBKT() orchestrator.
    // Derive deterministic timestamp from input.now or latest eligible single-concept answer.
    // Clone untouched previousKnowledge records so outputs share no mutable references with inputs.
    if (
        input.now !== undefined &&
        latestSingleConceptAnswerAt !== undefined &&
        input.now.getTime() < latestSingleConceptAnswerAt.getTime()
    ) {
        throw new RangeError(
            `Invalid input.now: timestamp (${input.now.toISOString()}) cannot be earlier than the latest processed single-concept answer (${latestSingleConceptAnswerAt.toISOString()})`,
        );
    }

    const effectiveNow =
        input.now !== undefined
            ? new Date(input.now.getTime())
            : latestSingleConceptAnswerAt !== undefined
              ? new Date(latestSingleConceptAnswerAt.getTime())
              : undefined;

    const updatedByConcept = new Map<string, StudentKnowledge>();
    for (const [conceptId, prev] of previousByConcept.entries()) {
        updatedByConcept.set(conceptId, cloneStudentKnowledge(prev));
    }

    for (const [conceptId, results] of singleConceptAnswers.entries()) {
        const bktResult = runBKT({
            studentId: input.studentId,
            conceptId,
            answers: results,
            previousKnowledge: previousByConcept.get(conceptId),
            now: effectiveNow,
        });
        updatedByConcept.set(conceptId, bktResult.knowledge);
    }

    const updatedKnowledge = [...updatedByConcept.values()].sort((a, b) =>
        a.conceptId.localeCompare(b.conceptId),
    );

    // 8. Detect knowledge gaps strictly across in-scope concepts.
    const knowledgeGaps = detectKnowledgeGaps(updatedKnowledge, scopeConceptIds);

    // 9. Compute difficulty adaptation signals strictly from in-scope state & new-answer window.
    const evidencedGaps = knowledgeGaps.filter(
        (g) => g.evidenceCount > 0 && g.masteryProbability !== null,
    );

    const aggregateMastery =
        evidencedGaps.length === 0
            ? null
            : evidencedGaps.reduce(
                  (sum, g) => sum + (g.masteryProbability ?? 0),
                  0,
              ) / evidencedGaps.length;

    const recentAccuracy =
        recentScopedAttempts === 0
            ? null
            : recentScopedCorrect / recentScopedAttempts;

    // Single source of truth: delegate cold-start evaluation to detectColdStart().
    // Pass previousKnowledge as historical state and newAnswers as new observations
    // so historical evidence is never double-counted, while multi-concept answers
    // contribute accurately to concept coverage (not independent BKT evidence).
    const questionsForColdStart: Question[] = input.questions.map((q) => ({
        id: q.id,
        conceptMappings: [...q.conceptMappings],
        type: q.type,
        difficulty: q.difficulty,
        correctAnswer: "",
    }));

    const coldStartStatus = detectColdStart({
        studentId: input.studentId,
        concepts: input.concepts,
        questions: questionsForColdStart,
        answers: input.newAnswers ?? [],
        previousKnowledge: input.previousKnowledge,
        targetConceptIds: input.targetConceptIds,
    });

    const isColdStart =
        input.currentDifficulty === null || coldStartStatus.isColdStart;

    const difficultyDecision = adaptDifficulty({
        currentDifficulty: input.currentDifficulty,
        masteryProbability: aggregateMastery,
        recentAttempts: recentScopedAttempts,
        recentAccuracy,
        isColdStart,
    });

    // 10. Select the next eligible ACTIVE unattempted question.
    const questionSelection = selectNextQuestion({
        questions: input.questions,
        concepts: input.concepts,
        knowledgeGaps,
        preferredDifficulty: difficultyDecision.nextDifficulty,
        attemptedQuestionIds: [...newAttemptedIds],
        targetConceptIds: input.targetConceptIds,
    });

    const decision: AdaptiveDecision = {
        studentId: input.studentId,
        mode: difficultyDecision.mode,
        currentDifficulty: difficultyDecision.currentDifficulty,
        nextDifficulty: difficultyDecision.nextDifficulty,
        ...(questionSelection.selectedQuestion !== null
            ? { selectedQuestionId: questionSelection.selectedQuestion.id }
            : {}),
        reason: `${difficultyDecision.reason} ${questionSelection.reason}`,
    };

    return {
        decision,
        updatedKnowledge: Object.freeze(updatedKnowledge),
        knowledgeGaps: Object.freeze(knowledgeGaps),
        coldStartStatus,
        difficultyDecision,
        questionSelection,
        skippedMultiConceptAnswerCount,
    };
};
