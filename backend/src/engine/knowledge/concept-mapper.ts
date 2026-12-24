/**
 * Concept Mapper Module.
 *
 * Bridges LearnX's many-to-many `Question <-> Concept` model (aligned with Prisma's
 * `QuestionConcept` join table) into deterministic, validated lookup structures.
 *
 * Design boundary (BKT safety):
 * This module ONLY maps questions and student answers to their tagged concepts and
 * weights. It does NOT update BKT mastery probabilities and does NOT arbitrarily
 * collapse multi-concept questions down to a single concept.
 *
 * Why separate mapping from mastery updates:
 * Standard BKT assumes each observation measures a single latent skill. Blindly
 * applying a full BKT update to every concept of a multi-concept question can
 * double-count evidence and distort mastery estimates. Any weighted or fractional
 * update policy must be decided explicitly at the orchestration layer.
 *
 * Pure TypeScript — no Prisma, Express, or database dependencies.
 */

import type {
    Concept,
    DifficultyLevel,
    Question,
    StudentAnswer,
} from "../types/engine.types";

/**
 * Validated link from a question to one concept with both raw and normalized weight.
 */
export interface QuestionConceptLink {
    conceptId: string;
    /** Raw positive weight from `QuestionConceptMapping.weight`. */
    weight: number;
    /** Proportional share within this question (`weight / totalQuestionWeight`). */
    normalizedWeight: number;
}

/**
 * Validated link from a concept back to a question assessing it.
 */
export interface ConceptQuestionLink {
    questionId: string;
    difficulty: DifficultyLevel;
    weight: number;
    normalizedWeight: number;
}

/**
 * Read-only bidirectional mapping index between questions and concepts.
 */
export interface ConceptMappingIndex {
    questionToConcepts: ReadonlyMap<string, readonly QuestionConceptLink[]>;
    conceptToQuestions: ReadonlyMap<string, readonly ConceptQuestionLink[]>;
    questionDifficulty: ReadonlyMap<string, DifficultyLevel>;
}

/**
 * A student answer enriched with its canonical difficulty and concept mappings
 * derived from `Question` via `questionId`.
 */
export interface MappedStudentAnswer {
    answer: StudentAnswer;
    difficulty: DifficultyLevel;
    conceptLinks: readonly QuestionConceptLink[];
}

function assertNonNullObject<T extends object>(
    label: string,
    value: T | null | undefined,
): asserts value is T {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new TypeError(`Invalid ${label}: expected a non-null object`);
    }
}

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

const assertValidPositiveWeight = (label: string, weight: unknown): number => {
    if (typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0) {
        throw new RangeError(
            `Invalid ${label}: expected a finite number > 0, received ${String(weight)}`,
        );
    }
    return weight;
};

/**
 * Builds a validated, deterministic bidirectional mapping index from `Question[]` and `Concept[]`.
 *
 * Validation guarantees:
 * - No duplicate concept IDs or question IDs.
 * - Every question has at least one concept mapping.
 * - Every `mapping.conceptId` exists in `concepts` (no dangling references).
 * - No duplicate `(questionId, conceptId)` pair within a question.
 * - Every mapping weight is finite and strictly greater than 0.
 *
 * Input arrays and objects are never mutated. Returned link arrays are frozen and
 * typed as `ReadonlyMap` at compile time, though standard JS `Map` instances are not
 * runtime-immutable.
 *
 * @param questions Canonical question definitions with weighted concept mappings.
 * @param concepts Canonical concept definitions.
 * @returns Read-only typed lookup maps for both `question -> concepts` and `concept -> questions`.
 * @throws {TypeError} If inputs are not arrays, contain non-objects, or have non-string IDs.
 * @throws {RangeError} If IDs are empty, weights are not finite positive numbers,
 *   or a question has no concept mappings.
 * @throws {Error} If duplicate IDs, duplicate mappings, or missing concept references exist.
 */
export const buildConceptMappingIndex = (
    questions: readonly Question[],
    concepts: readonly Concept[],
): ConceptMappingIndex => {
    if (!Array.isArray(questions)) {
        throw new TypeError("Invalid questions: expected an array");
    }

    if (!Array.isArray(concepts)) {
        throw new TypeError("Invalid concepts: expected an array");
    }

    const validConceptIds = new Set<string>();
    for (let i = 0; i < concepts.length; i += 1) {
        const concept: Concept | undefined = concepts[i];
        assertNonNullObject(`concepts[${i}]`, concept);
        assertValidNonEmptyId(`concepts[${i}].id`, concept.id);

        if (validConceptIds.has(concept.id)) {
            throw new Error(`Duplicate concept id "${concept.id}"`);
        }
        validConceptIds.add(concept.id);
    }

    const questionToConcepts = new Map<string, readonly QuestionConceptLink[]>();
    const conceptBuckets = new Map<string, ConceptQuestionLink[]>();
    const questionDifficulty = new Map<string, DifficultyLevel>();

    for (const conceptId of validConceptIds) {
        conceptBuckets.set(conceptId, []);
    }

    for (let i = 0; i < questions.length; i += 1) {
        const question: Question | undefined = questions[i];
        assertNonNullObject(`questions[${i}]`, question);
        assertValidNonEmptyId(`questions[${i}].id`, question.id);

        if (questionToConcepts.has(question.id)) {
            throw new Error(`Duplicate question id "${question.id}"`);
        }

        if (!Array.isArray(question.conceptMappings)) {
            throw new TypeError(
                `Invalid questions[${i}].conceptMappings: expected an array`,
            );
        }

        if (question.conceptMappings.length === 0) {
            throw new RangeError(
                `Invalid questions[${i}]: question "${question.id}" must map to at least one concept`,
            );
        }

        const seenConceptsForQuestion = new Set<string>();
        const validatedRawMappings: Array<{ conceptId: string; weight: number }> = [];
        let totalWeight = 0;

        for (let j = 0; j < question.conceptMappings.length; j += 1) {
            const mapping: Question["conceptMappings"][number] | undefined =
                question.conceptMappings[j];
            assertNonNullObject(
                `questions[${i}].conceptMappings[${j}]`,
                mapping,
            );
            assertValidNonEmptyId(
                `questions[${i}].conceptMappings[${j}].conceptId`,
                mapping.conceptId,
            );

            if (!validConceptIds.has(mapping.conceptId)) {
                throw new Error(
                    `Question "${question.id}" references unknown conceptId "${mapping.conceptId}"`,
                );
            }

            if (seenConceptsForQuestion.has(mapping.conceptId)) {
                throw new Error(
                    `Duplicate concept mapping ("${question.id}", "${mapping.conceptId}")`,
                );
            }

            const weight = assertValidPositiveWeight(
                `questions[${i}].conceptMappings[${j}].weight`,
                mapping.weight,
            );

            seenConceptsForQuestion.add(mapping.conceptId);
            validatedRawMappings.push({ conceptId: mapping.conceptId, weight });
            totalWeight += weight;
        }

        if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
            throw new RangeError(
                `Invalid total mapping weight for question "${question.id}": received ${totalWeight}`,
            );
        }

        // Preserve deterministic order sorted by conceptId.
        validatedRawMappings.sort((a, b) => a.conceptId.localeCompare(b.conceptId));

        const conceptLinks: QuestionConceptLink[] = validatedRawMappings.map(
            (entry) => ({
                conceptId: entry.conceptId,
                weight: entry.weight,
                normalizedWeight: entry.weight / totalWeight,
            }),
        );

        questionToConcepts.set(question.id, Object.freeze(conceptLinks));
        questionDifficulty.set(question.id, question.difficulty);

        for (const link of conceptLinks) {
            const bucket = conceptBuckets.get(link.conceptId);
            if (bucket !== undefined) {
                bucket.push({
                    questionId: question.id,
                    difficulty: question.difficulty,
                    weight: link.weight,
                    normalizedWeight: link.normalizedWeight,
                });
            }
        }
    }

    const conceptToQuestions = new Map<string, readonly ConceptQuestionLink[]>();
    for (const [conceptId, links] of conceptBuckets.entries()) {
        links.sort((a, b) => a.questionId.localeCompare(b.questionId));
        conceptToQuestions.set(conceptId, Object.freeze(links));
    }

    return {
        questionToConcepts,
        conceptToQuestions,
        questionDifficulty,
    };
};

/**
 * Enriches each `StudentAnswer` with its canonical difficulty and weighted concept
 * links using a validated `ConceptMappingIndex`.
 *
 * Does not mutate `answers` or perform any BKT mastery update.
 *
 * @param answers Student answer records referencing `questionId`.
 * @param index Validated index produced by `buildConceptMappingIndex`.
 * @returns Deterministically ordered array of `MappedStudentAnswer` records.
 * @throws {TypeError} If `answers` is not an array or contains invalid answer objects.
 * @throws {RangeError} If any answer has an empty `questionId`.
 * @throws {Error} If any answer references a `questionId` absent from `index`.
 */
export const mapAnswersToConcepts = (
    answers: readonly StudentAnswer[],
    index: ConceptMappingIndex,
): MappedStudentAnswer[] => {
    if (!Array.isArray(answers)) {
        throw new TypeError("Invalid answers: expected an array");
    }

    assertNonNullObject("index", index);

    const mapped: MappedStudentAnswer[] = [];

    for (let i = 0; i < answers.length; i += 1) {
        const answer: StudentAnswer | undefined = answers[i];
        assertNonNullObject(`answers[${i}]`, answer);
        assertValidNonEmptyId(`answers[${i}].studentId`, answer.studentId);
        assertValidNonEmptyId(`answers[${i}].questionId`, answer.questionId);

        if (typeof answer.isCorrect !== "boolean") {
            throw new TypeError(
                `Invalid answers[${i}].isCorrect: expected a boolean, received ${typeof answer.isCorrect}`,
            );
        }

        if (
            typeof answer.responseTimeMs !== "number" ||
            !Number.isFinite(answer.responseTimeMs) ||
            answer.responseTimeMs < 0
        ) {
            throw new RangeError(
                `Invalid answers[${i}].responseTimeMs: expected a finite number >= 0, received ${String(answer.responseTimeMs)}`,
            );
        }

        if (
            !(answer.answeredAt instanceof Date) ||
            !Number.isFinite(answer.answeredAt.getTime())
        ) {
            throw new Error(
                `Invalid answers[${i}].answeredAt: expected a valid Date instance with a finite timestamp`,
            );
        }

        const conceptLinks = index.questionToConcepts.get(answer.questionId);
        const difficulty = index.questionDifficulty.get(answer.questionId);

        if (conceptLinks === undefined || difficulty === undefined) {
            throw new Error(
                `Answer at index ${i} references unknown questionId "${answer.questionId}"`,
            );
        }

        mapped.push({
            answer: {
                studentId: answer.studentId,
                questionId: answer.questionId,
                isCorrect: answer.isCorrect,
                responseTimeMs: answer.responseTimeMs,
                answeredAt: new Date(answer.answeredAt.getTime()),
            },
            difficulty,
            conceptLinks,
        });
    }

    return mapped;
};
