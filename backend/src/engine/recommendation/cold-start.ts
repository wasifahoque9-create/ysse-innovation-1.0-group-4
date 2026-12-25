/**
 * Cold-Start Detection & Diagnostic Concept Recommendation Module (Problem 07).
 *
 * Deterministic, rule-based cold-start analyzer aligned with the existing
 * `ColdStartStatus` contract and `COLD_START_PARAMS` configuration.
 *
 * Decision policy (AND-based, matching `adaptive-engine.ts`):
 * - `NO_HISTORY`: no in-scope concepts exist, OR zero observed answers and zero
 *   evidenced prior knowledge records (`isColdStart = true`).
 * - `LOW_CONCEPT_COVERAGE`: `coverageRatio < minConceptCoverageRatio` AND
 *   `sufficientRatio < minEvidenceSufficientConceptRatio` (`isColdStart = true`).
 * - `INSUFFICIENT_EVIDENCE`: coverage meets threshold while evidence sufficiency
 *   ratio is still below threshold (`isColdStart = false`, matching existing
 *   AND-based policy; low-evidence concepts remain flagged honestly).
 * - `SUFFICIENT_HISTORY`: both coverage and evidence sufficiency ratios meet
 *   configured thresholds (`isColdStart = false`, no diagnostic recommendations).
 *
 * Multi-concept evidence safety:
 * - Multi-concept questions count toward concept *coverage* (a student has seen
 *   the concept) but do NOT count as full independent evidence toward every mapped
 *   concept's `minEvidencePerConcept` threshold, consistent with single-skill BKT.
 *
 * Pure TypeScript — no Prisma, database, Express, network, ML, or AI calls.
 */

import { assertValidBKTModel } from "../bkt/bkt-initialize";
import { COLD_START_PARAMS, GAP_DETECTION_PARAMS } from "../config/algorithm-params";
import { buildPrerequisiteGraph } from "../knowledge/prerequisite-graph";
import type {
    ColdStartReasonCode,
    ColdStartStatus,
    Concept,
    Question,
    StudentAnswer,
    StudentKnowledge,
} from "../types/engine.types";

/**
 * Input contract for deterministic cold-start detection.
 */
export interface DetectColdStartInput {
    studentId: string;
    concepts: readonly Concept[];
    questions: readonly Question[];
    answers: readonly StudentAnswer[];
    previousKnowledge?: readonly StudentKnowledge[] | undefined;
    /** Optional explicit concept scope; throws `RangeError` when provided as `[]`. */
    targetConceptIds?: readonly string[] | undefined;
}

const compareIds = (a: string, b: string): number =>
    a < b ? -1 : a > b ? 1 : 0;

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

const assertValidColdStartConfig = (): void => {
    const {
        minConceptCoverageRatio,
        minEvidenceSufficientConceptRatio,
        maxDiagnosticConcepts,
    } = COLD_START_PARAMS;

    if (
        !Number.isFinite(minConceptCoverageRatio) ||
        minConceptCoverageRatio < 0 ||
        minConceptCoverageRatio > 1
    ) {
        throw new RangeError(
            `Invalid COLD_START_PARAMS.minConceptCoverageRatio: expected finite number in [0, 1], received ${minConceptCoverageRatio}`,
        );
    }

    if (
        !Number.isFinite(minEvidenceSufficientConceptRatio) ||
        minEvidenceSufficientConceptRatio < 0 ||
        minEvidenceSufficientConceptRatio > 1
    ) {
        throw new RangeError(
            `Invalid COLD_START_PARAMS.minEvidenceSufficientConceptRatio: expected finite number in [0, 1], received ${minEvidenceSufficientConceptRatio}`,
        );
    }

    if (!Number.isInteger(maxDiagnosticConcepts) || maxDiagnosticConcepts < 1) {
        throw new RangeError(
            `Invalid COLD_START_PARAMS.maxDiagnosticConcepts: expected integer >= 1, received ${maxDiagnosticConcepts}`,
        );
    }

    if (
        !Number.isInteger(GAP_DETECTION_PARAMS.minEvidencePerConcept) ||
        GAP_DETECTION_PARAMS.minEvidencePerConcept < 1
    ) {
        throw new RangeError(
            `Invalid GAP_DETECTION_PARAMS.minEvidencePerConcept: expected integer >= 1, received ${GAP_DETECTION_PARAMS.minEvidencePerConcept}`,
        );
    }
};

const validateQuestions = (
    questions: readonly Question[],
    validConceptIds: ReadonlySet<string>,
): Map<string, Question> => {
    if (!Array.isArray(questions)) {
        throw new TypeError("Invalid input.questions: expected an array");
    }

    const questionMap = new Map<string, Question>();
    for (let i = 0; i < questions.length; i += 1) {
        const q: Question | undefined = questions[i];
        assertNonNullObject(`questions[${i}]`, q);
        if (q === undefined) {
            throw new TypeError(`Invalid questions[${i}]: expected a non-null object`);
        }

        assertValidNonEmptyId(`questions[${i}].id`, q.id);
        if (questionMap.has(q.id)) {
            throw new Error(`Duplicate question id "${q.id}"`);
        }

        if (!Array.isArray(q.conceptMappings) || q.conceptMappings.length === 0) {
            throw new RangeError(
                `Invalid questions[${i}].conceptMappings: question "${q.id}" must map to at least one concept`,
            );
        }

        const seenConcepts = new Set<string>();
        let totalWeight = 0;
        for (let j = 0; j < q.conceptMappings.length; j += 1) {
            const mapping = q.conceptMappings[j];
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
            if (seenConcepts.has(mapping.conceptId)) {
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

            seenConcepts.add(mapping.conceptId);
            totalWeight += mapping.weight;
        }

        if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
            throw new RangeError(
                `Invalid total mapping weight for question "${q.id}": received ${totalWeight}`,
            );
        }

        questionMap.set(q.id, q);
    }

    return questionMap;
};

/**
 * Selects up to `COLD_START_PARAMS.maxDiagnosticConcepts` prerequisite-ready
 * in-scope concepts needing diagnostic assessment.
 */
const selectDiagnosticConcepts = (
    scopeConceptIds: readonly string[],
    prerequisitesByConcept: ReadonlyMap<string, readonly string[]>,
    allCoveredConcepts: ReadonlySet<string>,
    coveredConcepts: ReadonlySet<string>,
    evidenceCountByConcept: ReadonlyMap<string, number>,
): string[] => {
    const minEvidence = GAP_DETECTION_PARAMS.minEvidencePerConcept;
    const candidates = scopeConceptIds.filter(
        (id) => (evidenceCountByConcept.get(id) ?? 0) < minEvidence,
    );

    if (candidates.length === 0) {
        return [];
    }

    // A concept is prerequisite-ready only when ALL of its prerequisites (including
    // out-of-scope prerequisites) have observed evidence. Never recommend a blocked
    // downstream concept even when no ready candidate exists.
    const isPrerequisiteReady = (conceptId: string): boolean => {
        const prereqs = prerequisitesByConcept.get(conceptId) ?? [];
        for (const prereqId of prereqs) {
            if (!allCoveredConcepts.has(prereqId)) {
                return false;
            }
        }
        return true;
    };

    const readyCandidates = candidates.filter(isPrerequisiteReady);
    if (readyCandidates.length === 0) {
        return [];
    }

    const sorted = [...readyCandidates].sort((a, b) => {
        const covA = coveredConcepts.has(a);
        const covB = coveredConcepts.has(b);
        if (covA !== covB) {
            return covA ? 1 : -1; // Unobserved concepts first
        }

        const evA = evidenceCountByConcept.get(a) ?? 0;
        const evB = evidenceCountByConcept.get(b) ?? 0;
        if (evA !== evB) {
            return evA - evB;
        }

        return compareIds(a, b);
    });

    return sorted.slice(0, COLD_START_PARAMS.maxDiagnosticConcepts);
};

/**
 * Evaluates whether a student is in cold-start mode and selects deterministic,
 * prerequisite-aware diagnostic concepts when more evidence is needed.
 *
 * Uses `buildPrerequisiteGraph` for DAG validation (duplicates, unknown prereqs,
 * self-dependencies, and cycles) and never mutates input arrays or objects.
 */
export const detectColdStart = (input: DetectColdStartInput): ColdStartStatus => {
    assertNonNullObject("input", input);
    assertValidNonEmptyId("input.studentId", input.studentId);
    assertValidColdStartConfig();

    // 1. Validate canonical concepts & prerequisite DAG.
    const graph = buildPrerequisiteGraph(input.concepts);
    const validConceptIds = new Set<string>(graph.conceptsById.keys());

    // 2. Validate questions and concept mappings.
    const questionMap = validateQuestions(input.questions, validConceptIds);

    // 3. Validate explicit target scope (never silently broadened).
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
            if (seenScope.has(id)) {
                throw new Error(`Duplicate conceptId "${id}" in targetConceptIds`);
            }
            seenScope.add(id);
            scopeConceptIds.push(id);
        }
    } else {
        scopeConceptIds.push(...validConceptIds);
    }
    scopeConceptIds.sort(compareIds);
    const scopeSet = new Set<string>(scopeConceptIds);

    // 4. Validate previousKnowledge (optional).
    // Track `allCoveredConcepts` (including out-of-scope prerequisites) solely for
    // prerequisite readiness; keep `coveredConcepts` and `evidenceCountByConcept`
    // strictly scoped to `scopeSet` for coverage/sufficiency denominators.
    const allCoveredConcepts = new Set<string>();
    const coveredConcepts = new Set<string>();
    const evidenceCountByConcept = new Map<string, number>();

    if (input.previousKnowledge !== undefined) {
        if (!Array.isArray(input.previousKnowledge)) {
            throw new TypeError("Invalid input.previousKnowledge: expected an array");
        }
        const seenKnowledgeConcepts = new Set<string>();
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
            if (seenKnowledgeConcepts.has(k.conceptId)) {
                throw new Error(
                    `Duplicate previousKnowledge record for conceptId "${k.conceptId}"`,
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

            seenKnowledgeConcepts.add(k.conceptId);
            if (k.totalAttempts > 0) {
                allCoveredConcepts.add(k.conceptId);
                if (scopeSet.has(k.conceptId)) {
                    coveredConcepts.add(k.conceptId);
                    evidenceCountByConcept.set(k.conceptId, k.totalAttempts);
                }
            }
        }
    }

    // 5. Validate answers, reject exact duplicate answer records, and tally coverage/evidence.
    if (!Array.isArray(input.answers)) {
        throw new TypeError("Invalid input.answers: expected an array");
    }

    const answerSignatures = new Set<string>();
    let observedAnswerCount = 0;

    for (let i = 0; i < input.answers.length; i += 1) {
        const ans: StudentAnswer | undefined = input.answers[i];
        assertNonNullObject(`answers[${i}]`, ans);
        if (ans === undefined) {
            throw new TypeError(`Invalid answers[${i}]: expected a non-null object`);
        }

        assertValidNonEmptyId(`answers[${i}].studentId`, ans.studentId);
        if (ans.studentId !== input.studentId) {
            throw new Error(
                `Mixed studentId in answers[${i}]: expected "${input.studentId}", received "${ans.studentId}"`,
            );
        }

        assertValidNonEmptyId(`answers[${i}].questionId`, ans.questionId);
        const question = questionMap.get(ans.questionId);
        if (question === undefined) {
            throw new Error(
                `answers[${i}] references unknown questionId "${ans.questionId}"`,
            );
        }

        if (typeof ans.isCorrect !== "boolean") {
            throw new TypeError(
                `Invalid answers[${i}].isCorrect: expected a boolean, received ${typeof ans.isCorrect}`,
            );
        }

        if (
            typeof ans.responseTimeMs !== "number" ||
            !Number.isFinite(ans.responseTimeMs) ||
            ans.responseTimeMs < 0
        ) {
            throw new RangeError(
                `Invalid answers[${i}].responseTimeMs: expected finite number >= 0, received ${String(ans.responseTimeMs)}`,
            );
        }

        assertValidDate(`answers[${i}].answeredAt`, ans.answeredAt);

        const signature = JSON.stringify([
            ans.studentId,
            ans.questionId,
            ans.answeredAt.getTime(),
            ans.isCorrect,
            ans.responseTimeMs,
        ]);
        if (answerSignatures.has(signature)) {
            throw new Error(
                `Duplicate answer record detected for questionId "${ans.questionId}" at ${ans.answeredAt.toISOString()}`,
            );
        }
        answerSignatures.add(signature);

        // Track out-of-scope prerequisite coverage for readiness without altering scoped metrics.
        for (const mapping of question.conceptMappings) {
            allCoveredConcepts.add(mapping.conceptId);
        }

        const mappedInScope = question.conceptMappings.some((m) =>
            scopeSet.has(m.conceptId),
        );
        if (!mappedInScope) {
            continue;
        }

        observedAnswerCount += 1;

        // Multi-concept questions count toward coverage only, NOT independent per-concept evidence.
        for (const mapping of question.conceptMappings) {
            if (scopeSet.has(mapping.conceptId)) {
                coveredConcepts.add(mapping.conceptId);
            }
        }

        if (question.conceptMappings.length === 1) {
            const singleConceptId = question.conceptMappings[0]?.conceptId;
            if (singleConceptId !== undefined && scopeSet.has(singleConceptId)) {
                evidenceCountByConcept.set(
                    singleConceptId,
                    (evidenceCountByConcept.get(singleConceptId) ?? 0) + 1,
                );
            }
        }
    }

    const totalConceptCount = scopeConceptIds.length;
    const coveredConceptCount = coveredConcepts.size;
    const minEvidence = GAP_DETECTION_PARAMS.minEvidencePerConcept;

    let evidenceSufficientConceptCount = 0;
    for (const conceptId of scopeConceptIds) {
        if ((evidenceCountByConcept.get(conceptId) ?? 0) >= minEvidence) {
            evidenceSufficientConceptCount += 1;
        }
    }

    // Empty concept collection => NO_HISTORY cold start with no fabricated IDs.
    if (totalConceptCount === 0) {
        return {
            isColdStart: true,
            reasonCode: "NO_HISTORY",
            observedAnswerCount,
            coveredConceptCount: 0,
            evidenceSufficientConceptCount: 0,
            totalConceptCount: 0,
            recommendedDiagnosticConceptIds: [],
            reason: "No concepts are available for cold-start evaluation or diagnostic recommendations.",
        };
    }

    const coverageRatio = coveredConceptCount / totalConceptCount;
    const sufficientRatio = evidenceSufficientConceptCount / totalConceptCount;

    let isColdStart: boolean;
    let reasonCode: ColdStartReasonCode;

    if (observedAnswerCount === 0 && coveredConceptCount === 0) {
        isColdStart = true;
        reasonCode = "NO_HISTORY";
    } else if (
        coverageRatio < COLD_START_PARAMS.minConceptCoverageRatio &&
        sufficientRatio < COLD_START_PARAMS.minEvidenceSufficientConceptRatio
    ) {
        isColdStart = true;
        reasonCode = "LOW_CONCEPT_COVERAGE";
    } else if (
        sufficientRatio < COLD_START_PARAMS.minEvidenceSufficientConceptRatio
    ) {
        // Coverage meets threshold while evidence sufficiency is still below threshold;
        // preserves existing AND-based isColdStart semantics from adaptive-engine.ts.
        isColdStart = false;
        reasonCode = "INSUFFICIENT_EVIDENCE";
    } else if (coverageRatio < COLD_START_PARAMS.minConceptCoverageRatio) {
        // Evidence sufficiency meets threshold while concept coverage is still below threshold.
        // Do NOT report SUFFICIENT_HISTORY unless both configured thresholds are met.
        isColdStart = false;
        reasonCode = "LOW_CONCEPT_COVERAGE";
    } else {
        isColdStart = false;
        reasonCode = "SUFFICIENT_HISTORY";
    }

    const recommendedDiagnosticConceptIds = isColdStart
        ? selectDiagnosticConcepts(
              scopeConceptIds,
              graph.prerequisitesByConcept,
              allCoveredConcepts,
              coveredConcepts,
              evidenceCountByConcept,
          )
        : [];

    const statsSummary = `observedAnswers=${observedAnswerCount}, coveredConcepts=${coveredConceptCount}/${totalConceptCount} (${(coverageRatio * 100).toFixed(1)}%), evidenceSufficientConcepts=${evidenceSufficientConceptCount}/${totalConceptCount} (${(sufficientRatio * 100).toFixed(1)}%)`;

    let reason: string;
    if (reasonCode === "NO_HISTORY") {
        reason = `No assessment history observed (${statsSummary}). Recommend starting diagnostic assessment with: ${recommendedDiagnosticConceptIds.join(", ")}.`;
    } else if (reasonCode === "LOW_CONCEPT_COVERAGE" && isColdStart) {
        reason = `Cold-start active: both concept coverage (<${COLD_START_PARAMS.minConceptCoverageRatio * 100}%) and evidence sufficiency (<${COLD_START_PARAMS.minEvidenceSufficientConceptRatio * 100}%) are below configured thresholds (${statsSummary}). Recommended diagnostic concepts: ${recommendedDiagnosticConceptIds.join(", ")}.`;
    } else if (reasonCode === "LOW_CONCEPT_COVERAGE") {
        reason = `Evidence sufficiency meets the configured threshold, but concept coverage is still below ${COLD_START_PARAMS.minConceptCoverageRatio * 100}% (${statsSummary}). Under the AND-based policy, cold-start is exited, though history is not SUFFICIENT_HISTORY until coverage also meets the threshold.`;
    } else if (reasonCode === "INSUFFICIENT_EVIDENCE") {
        reason = `Concept coverage meets the configured threshold, but evidence sufficiency is still below ${COLD_START_PARAMS.minEvidenceSufficientConceptRatio * 100}% (${statsSummary}). Under the AND-based policy, cold-start is exited while low-evidence concepts remain flagged as INSUFFICIENT_EVIDENCE.`;
    } else {
        reason = `Sufficient assessment history observed across concepts (${statsSummary}). No diagnostic cold-start recommendations required.`;
    }

    return {
        isColdStart,
        reasonCode,
        observedAnswerCount,
        coveredConceptCount,
        evidenceSufficientConceptCount,
        totalConceptCount,
        recommendedDiagnosticConceptIds,
        reason,
    };
};
