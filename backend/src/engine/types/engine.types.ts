/* =========================================
   1. COMMON TYPES
========================================= */

export type DifficultyLevel =
    | "EASY"
    | "MEDIUM"
    | "HARD";

export type QuestionType =
    | "MCQ"
    | "TRUE_FALSE"
    | "SHORT_ANSWER";

export type PerformanceTrend =
    | "IMPROVING"
    | "STABLE"
    | "DECLINING"
    | "INSUFFICIENT_DATA";

export type AdaptiveMode =
    | "COLD_START"
    | "ADAPTIVE";

export type GapSeverity =
    | "LOW"
    | "MEDIUM"
    | "HIGH"
    | "INSUFFICIENT_EVIDENCE";

export type PriorityLevel =
    | "LOW"
    | "MEDIUM"
    | "HIGH";

export type PredictionMethod =
    | "WEIGHTED_AVERAGE"
    | "LINEAR_REGRESSION"
    | "NONE";

export type ColdStartReasonCode =
    | "NO_HISTORY"
    | "LOW_CONCEPT_COVERAGE"
    | "INSUFFICIENT_EVIDENCE"
    | "SUFFICIENT_HISTORY";


/* =========================================
   2. CONCEPT
========================================= */

export interface Concept {
    id: string;
    name: string;
    description?: string | undefined;

    // Concepts that should be learned first
    prerequisiteIds: string[];
}


/* =========================================
   3. QUESTION
========================================= */

export interface QuestionConceptMapping {
    conceptId: string;
    weight: number;
}

export interface Question {
    id: string;

    // Many-to-many weighted concept mappings aligned with Prisma QuestionConcept
    conceptMappings: QuestionConceptMapping[];

    type: QuestionType;
    difficulty: DifficultyLevel;

    // Used for assessment grading (do not expose to student-facing responses)
    correctAnswer: string;
}


/* =========================================
   4. STUDENT ANSWER
========================================= */

export interface StudentAnswer {
    studentId: string;
    questionId: string;

    // conceptId and difficulty are intentionally omitted here and derived
    // from Question via questionId to prevent inconsistent duplicate data.
    isCorrect: boolean;

    // Time taken to answer (milliseconds)
    responseTimeMs: number;

    answeredAt: Date;
}


/* =========================================
   5. BKT MODEL
========================================= */

/**
 * Runtime validation requirements (enforced in BKT modules, not type-level):
 * - All four probabilities must be finite numbers in [0, 1] (no NaN/Infinity).
 * - To avoid degenerate Bayes updates and identifiability inversion:
 *   - probSlip + probGuess < 1 (i.e. P(correct | known) > P(correct | unknown)).
 *   - probMastery strictly bounded away from 0/1 in updates if clamping is configured.
 *   - probSlip and probGuess strictly < 1 when division by posterior terms occurs.
 * - Reject or throw explicitly on invalid inputs; never silently clamp invalid external configs.
 */
export interface BKTModel {
    // Probability that student already knows the concept
    probMastery: number;

    // Probability of making a mistake despite mastery
    probSlip: number;

    // Probability of guessing correctly without mastery
    probGuess: number;

    // Probability of learning after an opportunity
    probTransit: number;
}


/* =========================================
   6. STUDENT KNOWLEDGE
========================================= */

export interface StudentKnowledge {
    studentId: string;
    conceptId: string;

    bktModel: BKTModel;

    // Number of attempts for this concept
    totalAttempts: number;

    correctAttempts: number;

    updatedAt: Date;
}


/* =========================================
   7. LEARNING BEHAVIOR
========================================= */

export interface DifficultyPerformance {
    attempts: number;
    correct: number;

    // null when attempts === 0 so unobserved difficulty is never treated as 0% accuracy
    accuracy: number | null;
}

export type PerformanceByDifficulty = Record<DifficultyLevel, DifficultyPerformance>;

export interface LearningBehavior {
    studentId: string;

    // Sum of observed per-question responseTimeMs only (not full session/study duration)
    totalObservedResponseTimeMs: number;

    totalAttempts: number;
    correctAttempts: number;
    incorrectAttempts: number;

    // null when totalAttempts === 0
    averageResponseTimeMs: number | null;

    repeatedMistakeCount: number;

    // null when totalAttempts === 0
    accuracy: number | null;

    // Breakdown derived by joining StudentAnswer.questionId -> Question.difficulty
    performanceByDifficulty: PerformanceByDifficulty;

    // Direction of performance over time (INSUFFICIENT_DATA when too few observations)
    performanceTrend: PerformanceTrend;

    // Whether enough observations exist to interpret behavior metrics meaningfully
    isDataSufficient: boolean;
}


/* =========================================
   8. LEARNING RESOURCE
========================================= */

export interface LearningResource {
    id: string;
    title: string;

    // Concepts covered by this resource
    conceptIds: string[];

    type: "VIDEO" | "ARTICLE" | "PDF" | "EXERCISE";

    difficulty: DifficultyLevel;

    url: string;
}


/* =========================================
   9. KNOWLEDGE GAP
========================================= */

export interface KnowledgeGap {
    conceptId: string;

    // null when no valid mastery evidence exists for this concept
    masteryProbability: number | null;

    // INSUFFICIENT_EVIDENCE when evidenceCount is below the configured minimum
    gapSeverity: GapSeverity;

    evidenceCount: number;

    hasSufficientEvidence: boolean;
}


/* =========================================
   10. LEARNING PATH
========================================= */

export interface LearningPathStep {
    conceptId: string;
    order: number;
    prerequisiteIds: string[];

    // null when no valid mastery evidence exists for this concept
    masteryProbability: number | null;

    reason: string;
}


/* =========================================
   11. LEARNING RECOMMENDATION
========================================= */

export interface LearningRecommendation {
    studentId: string;
    conceptId: string;

    resourceIds: string[];

    reason: string;

    priority: PriorityLevel;
}


/* =========================================
   12. PERFORMANCE PREDICTION
========================================= */

export interface PerformancePrediction {
    studentId: string;

    // null when insufficient data prevents producing a meaningful estimate
    predictedScore: number | null;

    // Heuristic certainty score in [0, 1] reflecting data support / model stability.
    // NOT a calibrated statistical confidence interval or guarantee of accuracy.
    // null when prediction cannot be computed.
    confidence: number | null;

    // Brief explanation of what drove confidence (or why it is null)
    confidenceBasis: string;

    // "NONE" when data is insufficient to run a prediction method
    method: PredictionMethod;

    // Number of valid observations used
    sampleSize: number;

    // Whether sampleSize meets the configured minimum for the method
    isDataSufficient: boolean;

    // Separate from confidence: whether the prediction passes minimum reliability checks
    isReliable: boolean;

    // Human-readable explanation of reliability status
    reliabilityReason: string;
}


/* =========================================
   13. ADAPTIVE ASSESSMENT
========================================= */

export interface AdaptiveDecision {
    studentId: string;

    mode: AdaptiveMode;

    // null during cold-start sessions when no prior difficulty level has been established
    currentDifficulty: DifficultyLevel | null;
    nextDifficulty: DifficultyLevel;

    selectedQuestionId?: string | undefined;

    reason: string;
}


/* =========================================
   14. COLD START STATUS
========================================= */

export interface ColdStartStatus {
    isColdStart: boolean;
    reasonCode: ColdStartReasonCode;

    // Total valid mapped answers observed
    observedAnswerCount: number;

    // Number of concepts with at least one observed attempt or prior knowledge record
    coveredConceptCount: number;

    // Number of concepts meeting the configured minimum evidence threshold
    evidenceSufficientConceptCount: number;

    // Total concepts in scope (targetConceptIds if provided, else all concepts)
    totalConceptCount: number;

    recommendedDiagnosticConceptIds: string[];

    reason: string;
}


/* =========================================
   15. ENGINE INPUT
========================================= */

export interface EngineInput {
    studentId: string;

    answers: StudentAnswer[];
    questions: Question[];
    concepts: Concept[];
    resources: LearningResource[];

    previousKnowledge?: StudentKnowledge[] | undefined;

    // Optional scoping for targeted practice or live adaptive sessions
    targetConceptIds?: string[] | undefined;
    currentDifficulty?: DifficultyLevel | undefined;
    answeredQuestionIds?: string[] | undefined;
}


/* =========================================
   16. ENGINE OUTPUT
========================================= */

export interface EngineOutput {
    updatedKnowledge: StudentKnowledge[];

    knowledgeGaps: KnowledgeGap[];

    learningBehavior: LearningBehavior;

    learningPath: LearningPathStep[];

    recommendations: LearningRecommendation[];

    performancePrediction: PerformancePrediction;

    adaptiveDecision: AdaptiveDecision;

    coldStartStatus: ColdStartStatus;
}
