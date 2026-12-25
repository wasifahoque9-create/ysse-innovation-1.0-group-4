/**
 * LearnX Intelligence Engine — Canonical Public Entry Point.
 *
 * Orchestrates Problems 01–07 in a single deterministic, side-effect-free
 * pipeline with ZERO duplicate BKT updates:
 *   Input validation & concept mapping
 *   → BKT mastery update (single-concept answers only) & gap detection
 *   → Cold-start evaluation (`detectColdStart` — single source of truth)
 *   → Difficulty adaptation (`adaptDifficulty`) & question selection (`selectNextQuestion`)
 *   → Learning behavior feature extraction (`extractBehaviorFeatures`)
 *   → Performance prediction (`predictPerformance`)
 *   → Learning path generation (`generateLearningPath`)
 *   → Resource matching (`matchLearningResources`)
 *   → Unified `EngineOutput`
 *
 * Reliability evaluators (Problem 08) and synthetic learner simulation are
 * exported separately so historical/synthetic evaluation never mixes with
 * live student-facing recommendation outputs.
 *
 * Pure TypeScript — no Prisma, Express, database, or network dependencies.
 */

import { runAdaptiveEngine } from "./adaptive/adaptive-engine";
import { extractBehaviorFeatures } from "./behavior/feature-extractor";
import { buildConceptMappingIndex } from "./knowledge/concept-mapper";
import { predictPerformance } from "./prediction/prediction-engine";
import { generateLearningPath } from "./recommendation/learning-path";
import { matchLearningResources } from "./recommendation/resource-matcher";
import type {
    EngineInput,
    EngineOutput,
} from "./types/engine.types";
import type { PerformanceObservation } from "./prediction/weighted-performance";
import type { SelectableQuestion } from "./adaptive/question-selector";

/* =========================================
   CANONICAL MODULE EXPORTS
========================================= */

export * from "./types/engine.types";
export * from "./config/algorithm-params";
export * from "./adapters/prisma-question-type";

export {
    assertValidBKTModel,
    initializeBKTKnowledge,
    type InitializeBKTInput,
} from "./bkt/bkt-initialize";
export {
    updateBKTModel,
    updateStudentKnowledge,
} from "./bkt/bkt-update";
export {
    predictCorrectProbability,
    predictStudentPerformance,
} from "./bkt/bkt-predict";
export {
    runBKT,
    type RunBKTInput,
    type RunBKTOutput,
} from "./bkt/bkt-engine";

export {
    buildConceptMappingIndex,
    mapAnswersToConcepts,
    type ConceptMappingIndex,
    type ConceptQuestionLink,
    type MappedStudentAnswer,
    type QuestionConceptLink,
} from "./knowledge/concept-mapper";
export {
    buildPrerequisiteGraph,
    getTopologicalOrder,
    type PrerequisiteGraph,
} from "./knowledge/prerequisite-graph";
export { detectKnowledgeGaps } from "./knowledge/gap-detector";

export {
    extractBehaviorFeatures,
    type ExtractBehaviorFeaturesInput,
} from "./behavior/feature-extractor";
export {
    analyzeBehavior,
    interpretLearningBehavior,
    type BehaviorAnalysisResult,
    type BehaviorInsight,
    type BehaviorInsightCategory,
} from "./behavior/behavior-analyzer";

export {
    assertValidPredictionParams,
    predictWeightedPerformance,
    validateAndSortObservations,
    type PerformanceObservation,
    type WeightedPerformanceResult,
} from "./prediction/weighted-performance";
export {
    predictLinearRegression,
    type LinearRegressionResult,
} from "./prediction/linear-regression";
export {
    predictPerformance,
    type PredictPerformanceInput,
} from "./prediction/prediction-engine";

export {
    adaptDifficulty,
    type AdaptDifficultyInput,
    type DifficultyAdaptationResult,
    type DifficultyStepDirection,
} from "./adaptive/difficulty-adapter";
export {
    selectNextQuestion,
    type QuestionPoolStatus,
    type QuestionSelectionResult,
    type QuestionSelectionTier,
    type SelectableQuestion,
    type SelectedQuestionSummary,
    type SelectQuestionInput,
} from "./adaptive/question-selector";
export {
    runAdaptiveEngine,
    type AdaptiveEngineInput,
    type AdaptiveEngineOutput,
} from "./adaptive/adaptive-engine";

export {
    generateLearningPath,
    type GenerateLearningPathInput,
} from "./recommendation/learning-path";
export {
    matchLearningResources,
    type MatchLearningResourcesInput,
} from "./recommendation/resource-matcher";
export {
    detectColdStart,
    type DetectColdStartInput,
} from "./recommendation/cold-start";

export {
    evaluatePredictions,
    type EvaluatePredictionsInput,
    type PredictionEvaluationResult,
    type PredictionOutcomeRecord,
} from "./reliability/prediction-evaluator";
export {
    evaluateCalibration,
    type CalibrationBin,
    type CalibrationEvaluationResult,
    type CalibrationRecord,
    type EvaluateCalibrationInput,
} from "./reliability/calibration";
export {
    evaluateGroupFairness,
    type EvaluateFairnessInput,
    type FairnessCheckResult,
    type GroupErrorSummary,
    type GroupPredictionRecord,
} from "./reliability/fairness-check";

export {
    simulateLearnerHistory,
    type SimulatedLearnerHistory,
    type SimulateLearnerInput,
    type SyntheticLearnerProfile,
} from "./simulation/synthetic-learner";

/* =========================================
   UNIFIED PIPELINE ORCHESTRATOR
========================================= */

/**
 * Runs the complete LearnX Intelligence Engine pipeline for a single student.
 *
 * Reuses intermediate results so BKT updates, gap detection, and concept
 * mapping are never duplicated or allowed to diverge.
 * Never mutates caller input objects or exposes `correctAnswer` in outputs.
 */
export const runLearnXEngine = (input: EngineInput): EngineOutput => {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new TypeError("Invalid input: expected a non-null object");
    }

    // 1. Build validated concept mapping index once for downstream modules.
    const mappingIndex = buildConceptMappingIndex(input.questions, input.concepts);

    // 2. Project canonical questions into sanitized SelectableQuestion[] (omits correctAnswer).
    const selectableQuestions: SelectableQuestion[] = input.questions.map((q) => ({
        id: q.id,
        type: q.type,
        difficulty: q.difficulty,
        status: "ACTIVE",
        conceptMappings: q.conceptMappings.map((m) => ({
            conceptId: m.conceptId,
            weight: m.weight,
        })),
    }));

    // 3. Run adaptive step ONCE (BKT updates + gap detection + cold-start + difficulty + selection).
    const adaptive = runAdaptiveEngine({
        studentId: input.studentId,
        questions: selectableQuestions,
        concepts: input.concepts,
        previousKnowledge: input.previousKnowledge,
        newAnswers: input.answers,
        currentDifficulty: input.currentDifficulty ?? null,
        attemptedQuestionIds: input.answeredQuestionIds ?? [],
        targetConceptIds: input.targetConceptIds,
    });

    // 4. Extract learning behavior features reusing the pre-built mapping index.
    const learningBehavior = extractBehaviorFeatures({
        studentId: input.studentId,
        answers: input.answers,
        mappingIndex,
    });

    // 5. Build normalized performance observations for prediction (anti-leakage ordered).
    const observations: PerformanceObservation[] = input.answers.map((ans) => ({
        score: ans.isCorrect ? 1 : 0,
        difficulty: mappingIndex.questionDifficulty.get(ans.questionId) ?? "MEDIUM",
        observedAt: ans.answeredAt,
    }));

    const performancePrediction = predictPerformance({
        studentId: input.studentId,
        observations,
        preferredMethod: "WEIGHTED_AVERAGE",
    });

    // 6. Generate dependency-safe personalized learning path.
    const learningPath = generateLearningPath({
        concepts: input.concepts,
        knowledgeGaps: adaptive.knowledgeGaps,
        targetConceptIds: input.targetConceptIds,
    });

    // 7. Match educational resources to gaps using the learning path ordering.
    const recommendations = matchLearningResources({
        studentId: input.studentId,
        knowledgeGaps: adaptive.knowledgeGaps,
        resources: input.resources,
        targetConceptIds: input.targetConceptIds,
        learningPath,
    });

    return {
        updatedKnowledge: [...adaptive.updatedKnowledge],
        knowledgeGaps: [...adaptive.knowledgeGaps],
        learningBehavior,
        learningPath,
        recommendations,
        performancePrediction,
        adaptiveDecision: adaptive.decision,
        coldStartStatus: adaptive.coldStartStatus,
    };
};
