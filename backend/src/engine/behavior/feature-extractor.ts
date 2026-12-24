/**
 * Learning Behavior Feature Extractor Module.
 *
 * Computes deterministic, statistical behavioral features from a student's
 * answered questions joined against canonical question metadata via
 * `concept-mapper.ts`.
 *
 * Honest scope & known limitations:
 * 1. `totalObservedResponseTimeMs`: Because `StudentAnswer` only carries per-question
 *    `responseTimeMs` (no session duration or study-time events), this metric sums
 *    observed question response times only. It does NOT represent full study, video,
 *    or reading session duration.
 * 2. `repeatedMistakeCount`: Because error categories and wrong-option content
 *    are not present in `StudentAnswer`, this uses a conservative heuristic:
 *    additional incorrect answers beyond the first mistake on the same
 *    *single-concept* skill. Multi-concept questions are excluded from per-concept
 *    mistake attribution to avoid falsely blaming every linked concept.
 * 3. `performanceTrend`: Simple equal-window earlier-vs-recent accuracy delta
 *    using `BEHAVIOR_PARAMS`; not a statistical time-series or predictive model.
 *
 * Pure TypeScript — no database, Prisma, Express, or external ML dependencies.
 * Input arrays and objects are never mutated.
 */

import { BEHAVIOR_PARAMS } from "../config/algorithm-params";
import {
    buildConceptMappingIndex,
    mapAnswersToConcepts,
    type ConceptMappingIndex,
    type MappedStudentAnswer,
} from "../knowledge/concept-mapper";
import type {
    Concept,
    DifficultyLevel,
    DifficultyPerformance,
    LearningBehavior,
    PerformanceByDifficulty,
    PerformanceTrend,
    Question,
    StudentAnswer,
} from "../types/engine.types";

/**
 * Input contract for extracting behavioral features for a single student.
 * Accepts either a pre-built `mappingIndex` or raw `questions` + `concepts`.
 */
export interface ExtractBehaviorFeaturesInput {
    /** Identifier of the student whose answers are being analyzed. */
    studentId: string;
    /** Student answer records (every record must match `studentId`). */
    answers: readonly StudentAnswer[];
    /** Canonical questions (required when `mappingIndex` is omitted). */
    questions?: readonly Question[] | undefined;
    /** Canonical concepts (required when `mappingIndex` is omitted). */
    concepts?: readonly Concept[] | undefined;
    /** Optional pre-built concept mapping index to avoid rebuilding per call. */
    mappingIndex?: ConceptMappingIndex | undefined;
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

const assertValidBehaviorParams = (): void => {
    const { minAttemptsForAnalysis, minAttemptsForTrend, trendDeltaThreshold } =
        BEHAVIOR_PARAMS;

    if (!Number.isInteger(minAttemptsForAnalysis) || minAttemptsForAnalysis < 1) {
        throw new RangeError(
            `Invalid BEHAVIOR_PARAMS.minAttemptsForAnalysis: expected integer >= 1, received ${minAttemptsForAnalysis}`,
        );
    }

    if (!Number.isInteger(minAttemptsForTrend) || minAttemptsForTrend < 2) {
        throw new RangeError(
            `Invalid BEHAVIOR_PARAMS.minAttemptsForTrend: expected integer >= 2, received ${minAttemptsForTrend}`,
        );
    }

    if (
        !Number.isFinite(trendDeltaThreshold) ||
        trendDeltaThreshold <= 0 ||
        trendDeltaThreshold > 1
    ) {
        throw new RangeError(
            `Invalid BEHAVIOR_PARAMS.trendDeltaThreshold: expected finite number in (0, 1], received ${trendDeltaThreshold}`,
        );
    }
};

const createEmptyDifficultyBucket = (): DifficultyPerformance => ({
    attempts: 0,
    correct: 0,
    accuracy: null,
});

const createEmptyPerformanceByDifficulty = (): PerformanceByDifficulty => ({
    EASY: createEmptyDifficultyBucket(),
    MEDIUM: createEmptyDifficultyBucket(),
    HARD: createEmptyDifficultyBucket(),
});

/**
 * Compares earlier vs recent equal-sized windows of chronologically sorted answers.
 * For odd sample counts, the middle observation is excluded so both windows have
 * the exact same size (`Math.floor(n / 2)`).
 * Returns `INSUFFICIENT_DATA` when total observations are below `minAttemptsForTrend`.
 */
const computePerformanceTrend = (
    chronologicalAnswers: readonly MappedStudentAnswer[],
): PerformanceTrend => {
    if (chronologicalAnswers.length < BEHAVIOR_PARAMS.minAttemptsForTrend) {
        return "INSUFFICIENT_DATA";
    }

    const windowSize = Math.floor(chronologicalAnswers.length / 2);
    const earlierWindow = chronologicalAnswers.slice(0, windowSize);
    const recentWindow = chronologicalAnswers.slice(
        chronologicalAnswers.length - windowSize,
    );

    const earlierCorrect = earlierWindow.filter((item) => item.answer.isCorrect).length;
    const recentCorrect = recentWindow.filter((item) => item.answer.isCorrect).length;

    const earlierAccuracy = earlierCorrect / windowSize;
    const recentAccuracy = recentCorrect / windowSize;
    const delta = recentAccuracy - earlierAccuracy;

    if (delta >= BEHAVIOR_PARAMS.trendDeltaThreshold) {
        return "IMPROVING";
    }

    if (delta <= -BEHAVIOR_PARAMS.trendDeltaThreshold) {
        return "DECLINING";
    }

    return "STABLE";
};

/**
 * Conservative repeated-mistake heuristic:
 * Counts *additional* incorrect attempts (beyond the first wrong attempt) on each
 * single-concept skill (`conceptLinks.length === 1`). Multi-concept incorrect
 * answers are intentionally excluded so one error is never attributed to every
 * tagged concept as a confirmed misconception.
 */
const computeRepeatedMistakeCount = (
    mappedAnswers: readonly MappedStudentAnswer[],
): number => {
    const incorrectBySingleConcept = new Map<string, number>();

    for (const item of mappedAnswers) {
        if (item.answer.isCorrect) {
            continue;
        }

        if (item.conceptLinks.length !== 1) {
            continue;
        }

        const conceptId = item.conceptLinks[0]?.conceptId;
        if (conceptId === undefined) {
            continue;
        }

        const count = (incorrectBySingleConcept.get(conceptId) ?? 0) + 1;
        incorrectBySingleConcept.set(conceptId, count);
    }

    let repeatedMistakes = 0;
    for (const count of incorrectBySingleConcept.values()) {
        if (count > 1) {
            repeatedMistakes += count - 1;
        }
    }

    return repeatedMistakes;
};

/**
 * Extracts validated `LearningBehavior` features for a single student.
 *
 * Uses `mapAnswersToConcepts` to join `questionId` to canonical difficulty and
 * concept mappings (reusing ID, boolean, responseTimeMs, Date, and reference
 * validation). Returns `null` for `accuracy`, `averageResponseTimeMs`, and any
 * difficulty bucket's `accuracy` when its attempt count is zero.
 *
 * Note on `totalObservedResponseTimeMs`: equals the sum of observed `responseTimeMs`
 * only; session-level learning duration is not available in `StudentAnswer`.
 *
 * @param input Student ID, answers, and either `mappingIndex` or `questions` + `concepts`.
 * @returns Deterministic `LearningBehavior` summary without mutating inputs.
 * @throws {TypeError} If inputs are malformed or contain invalid field types.
 * @throws {RangeError} If IDs are empty, response times are negative/non-finite,
 *   or config thresholds are invalid.
 * @throws {Error} If answers belong to another student, reference unknown questions,
 *   have invalid Dates, or mapping context is missing.
 */
export const extractBehaviorFeatures = (
    input: ExtractBehaviorFeaturesInput,
): LearningBehavior => {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new TypeError("Invalid input: expected a non-null object");
    }

    assertValidNonEmptyId("input.studentId", input.studentId);
    assertValidBehaviorParams();

    if (!Array.isArray(input.answers)) {
        throw new TypeError("Invalid input.answers: expected an array");
    }

    const index =
        input.mappingIndex ??
        (() => {
            if (input.questions === undefined || input.concepts === undefined) {
                throw new Error(
                    "Invalid input: provide either mappingIndex or both questions and concepts",
                );
            }
            return buildConceptMappingIndex(input.questions, input.concepts);
        })();

    const mappedAnswers = mapAnswersToConcepts(input.answers, index);

    // Ensure every answer belongs strictly to the requested student.
    for (let i = 0; i < mappedAnswers.length; i += 1) {
        const item = mappedAnswers[i];
        if (item !== undefined && item.answer.studentId !== input.studentId) {
            throw new Error(
                `Mixed studentId in answers[${i}]: expected "${input.studentId}", received "${item.answer.studentId}"`,
            );
        }
    }

    const performanceByDifficulty = createEmptyPerformanceByDifficulty();

    if (mappedAnswers.length === 0) {
        return {
            studentId: input.studentId,
            totalObservedResponseTimeMs: 0,
            totalAttempts: 0,
            correctAttempts: 0,
            incorrectAttempts: 0,
            averageResponseTimeMs: null,
            repeatedMistakeCount: 0,
            accuracy: null,
            performanceByDifficulty,
            performanceTrend: "INSUFFICIENT_DATA",
            isDataSufficient: false,
        };
    }

    let totalObservedResponseTimeMs = 0;
    let correctAttempts = 0;

    for (const item of mappedAnswers) {
        totalObservedResponseTimeMs += item.answer.responseTimeMs;
        if (item.answer.isCorrect) {
            correctAttempts += 1;
        }

        const bucket: DifficultyPerformance =
            performanceByDifficulty[item.difficulty];
        bucket.attempts += 1;
        if (item.answer.isCorrect) {
            bucket.correct += 1;
        }
    }

    const levels: readonly DifficultyLevel[] = ["EASY", "MEDIUM", "HARD"];
    for (const level of levels) {
        const bucket = performanceByDifficulty[level];
        bucket.accuracy =
            bucket.attempts === 0 ? null : bucket.correct / bucket.attempts;
    }

    const totalAttempts = mappedAnswers.length;
    const incorrectAttempts = totalAttempts - correctAttempts;

    // Sort chronologically with deterministic questionId and correctness tie-breakers.
    const chronological = [...mappedAnswers].sort((a, b) => {
        const timeDiff =
            a.answer.answeredAt.getTime() - b.answer.answeredAt.getTime();
        if (timeDiff !== 0) {
            return timeDiff;
        }
        const idDiff = a.answer.questionId.localeCompare(b.answer.questionId);
        if (idDiff !== 0) {
            return idDiff;
        }
        return Number(a.answer.isCorrect) - Number(b.answer.isCorrect);
    });

    return {
        studentId: input.studentId,
        totalObservedResponseTimeMs,
        totalAttempts,
        correctAttempts,
        incorrectAttempts,
        averageResponseTimeMs: totalObservedResponseTimeMs / totalAttempts,
        repeatedMistakeCount: computeRepeatedMistakeCount(chronological),
        accuracy: correctAttempts / totalAttempts,
        performanceByDifficulty,
        performanceTrend: computePerformanceTrend(chronological),
        isDataSufficient:
            totalAttempts >= BEHAVIOR_PARAMS.minAttemptsForAnalysis,
    };
};
