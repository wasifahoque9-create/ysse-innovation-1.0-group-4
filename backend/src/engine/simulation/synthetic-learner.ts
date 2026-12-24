/**
 * Synthetic Learner Simulation Module (Simulation-Only).
 *
 * Generates reproducible, seeded synthetic student histories for algorithm
 * testing, edge-case checks, adaptive difficulty verification, cold-start
 * testing, and reliability pipeline testing.
 *
 * IMPORTANT SAFETY NOTE:
 * - Synthetic learners are NOT real students and MUST NEVER be persisted into
 *   production student tables.
 * - Uses an explicit seeded PRNG (Mulberry32) — zero global `Math.random()`.
 * - Results from synthetic learners demonstrate internal consistency, NOT
 *   empirical real-world model accuracy or fairness.
 *
 * Pure TypeScript — no database, Prisma, or Express dependencies.
 */

import type {
    Concept,
    DifficultyLevel,
    Question,
    StudentAnswer,
} from "../types/engine.types";

/**
 * Supported reproducible synthetic learner behavioral profiles.
 */
export type SyntheticLearnerProfile =
    | "FAST_LEARNER"
    | "SLOW_LEARNER"
    | "STRUGGLING_LEARNER"
    | "INCONSISTENT_LEARNER"
    | "COLD_START_LEARNER"
    | "IMPROVING_LEARNER"
    | "DECLINING_LEARNER";

/**
 * Profile parameter table documenting exact simulation assumptions.
 */
interface ProfileSpec {
    initialMastery: number;
    learningRate: number;
    slipRate: number;
    guessRate: number;
    baseResponseTimeMs: number;
    responseTimeJitterMs: number;
    difficultyPenalty: Record<DifficultyLevel, number>;
    trendShiftPerStep: number;
    maxAttemptsRatio: number;
}

const PROFILE_SPECS: Record<SyntheticLearnerProfile, ProfileSpec> = {
    FAST_LEARNER: {
        initialMastery: 0.35,
        learningRate: 0.32,
        slipRate: 0.05,
        guessRate: 0.2,
        baseResponseTimeMs: 4000,
        responseTimeJitterMs: 1500,
        difficultyPenalty: { EASY: 0.0, MEDIUM: 0.08, HARD: 0.16 },
        trendShiftPerStep: 0.02,
        maxAttemptsRatio: 1.0,
    },
    SLOW_LEARNER: {
        initialMastery: 0.18,
        learningRate: 0.08,
        slipRate: 0.1,
        guessRate: 0.2,
        baseResponseTimeMs: 9000,
        responseTimeJitterMs: 3000,
        difficultyPenalty: { EASY: 0.0, MEDIUM: 0.12, HARD: 0.25 },
        trendShiftPerStep: 0.005,
        maxAttemptsRatio: 1.0,
    },
    STRUGGLING_LEARNER: {
        initialMastery: 0.1,
        learningRate: 0.04,
        slipRate: 0.18,
        guessRate: 0.2,
        baseResponseTimeMs: 11000,
        responseTimeJitterMs: 4000,
        difficultyPenalty: { EASY: 0.05, MEDIUM: 0.2, HARD: 0.35 },
        trendShiftPerStep: -0.005,
        maxAttemptsRatio: 1.0,
    },
    INCONSISTENT_LEARNER: {
        initialMastery: 0.45,
        learningRate: 0.12,
        slipRate: 0.25,
        guessRate: 0.3,
        baseResponseTimeMs: 6500,
        responseTimeJitterMs: 5000,
        difficultyPenalty: { EASY: 0.0, MEDIUM: 0.1, HARD: 0.2 },
        trendShiftPerStep: 0.0,
        maxAttemptsRatio: 1.0,
    },
    COLD_START_LEARNER: {
        initialMastery: 0.2,
        learningRate: 0.15,
        slipRate: 0.1,
        guessRate: 0.2,
        baseResponseTimeMs: 6000,
        responseTimeJitterMs: 2000,
        difficultyPenalty: { EASY: 0.0, MEDIUM: 0.1, HARD: 0.2 },
        trendShiftPerStep: 0.0,
        maxAttemptsRatio: 0.0,
    },
    IMPROVING_LEARNER: {
        initialMastery: 0.15,
        learningRate: 0.22,
        slipRate: 0.08,
        guessRate: 0.2,
        baseResponseTimeMs: 7500,
        responseTimeJitterMs: 2000,
        difficultyPenalty: { EASY: 0.0, MEDIUM: 0.1, HARD: 0.2 },
        trendShiftPerStep: 0.04,
        maxAttemptsRatio: 1.0,
    },
    DECLINING_LEARNER: {
        initialMastery: 0.78,
        learningRate: 0.02,
        slipRate: 0.12,
        guessRate: 0.15,
        baseResponseTimeMs: 5500,
        responseTimeJitterMs: 2500,
        difficultyPenalty: { EASY: 0.0, MEDIUM: 0.12, HARD: 0.22 },
        trendShiftPerStep: -0.05,
        maxAttemptsRatio: 1.0,
    },
};

/**
 * Input contract for generating a deterministic synthetic learner history.
 */
export interface SimulateLearnerInput {
    studentId: string;
    profile: SyntheticLearnerProfile;
    concepts: readonly Concept[];
    questions: readonly Question[];
    /** Explicit integer seed for reproducible pseudo-random draws. */
    seed: number;
    /** Maximum number of answers to generate. */
    attemptCount: number;
    /** Deterministic starting timestamp. */
    startTime: Date;
    /** Fixed interval between attempts in milliseconds (default: 60_000 ms). */
    stepIntervalMs?: number | undefined;
}

/**
 * Output of a simulation run (explicitly marked `isSynthetic: true`).
 */
export interface SimulatedLearnerHistory {
    readonly isSynthetic: true;
    studentId: string;
    profile: SyntheticLearnerProfile;
    seed: number;
    answers: readonly StudentAnswer[];
    finalLatentMasteryByConcept: Readonly<Record<string, number>>;
}

/**
 * Deterministic 32-bit seeded PRNG (Mulberry32).
 */
const createSeededRng = (seed: number): (() => number) => {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

const VALID_PROFILES: ReadonlySet<SyntheticLearnerProfile> = new Set(
    Object.keys(PROFILE_SPECS) as SyntheticLearnerProfile[],
);

/**
 * Generates a reproducible synthetic learner answer history.
 *
 * Same `seed` + same inputs always produces the exact same answers and
 * latent mastery trajectory. Input arrays and objects are never mutated.
 */
export const simulateLearnerHistory = (
    input: SimulateLearnerInput,
): SimulatedLearnerHistory => {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new TypeError("Invalid input: expected a non-null object");
    }
    if (typeof input.studentId !== "string" || input.studentId.trim().length === 0) {
        throw new RangeError("Invalid studentId: must be a non-empty string");
    }
    if (!VALID_PROFILES.has(input.profile)) {
        throw new RangeError(
            `Invalid profile: unexpected value "${String(input.profile)}"`,
        );
    }
    if (!Number.isInteger(input.seed)) {
        throw new RangeError(`Invalid seed: expected an integer, received ${String(input.seed)}`);
    }
    if (!Number.isInteger(input.attemptCount) || input.attemptCount < 0) {
        throw new RangeError(
            `Invalid attemptCount: expected a non-negative integer, received ${String(input.attemptCount)}`,
        );
    }
    if (!(input.startTime instanceof Date) || !Number.isFinite(input.startTime.getTime())) {
        throw new Error("Invalid startTime: expected a valid Date instance");
    }
    const stepIntervalMs = input.stepIntervalMs ?? 60_000;
    if (!Number.isFinite(stepIntervalMs) || stepIntervalMs <= 0) {
        throw new RangeError(
            `Invalid stepIntervalMs: expected finite number > 0, received ${stepIntervalMs}`,
        );
    }
    if (!Array.isArray(input.concepts) || !Array.isArray(input.questions)) {
        throw new TypeError("Invalid concepts or questions: expected arrays");
    }

    const validConceptIds = new Set<string>();
    for (const c of input.concepts) {
        if (validConceptIds.has(c.id)) {
            throw new Error(`Duplicate concept id "${c.id}"`);
        }
        validConceptIds.add(c.id);
    }

    for (const q of input.questions) {
        if (!Array.isArray(q.conceptMappings) || q.conceptMappings.length === 0) {
            throw new RangeError(
                `Invalid question "${q.id}": must have at least one concept mapping`,
            );
        }
        for (const m of q.conceptMappings) {
            if (!validConceptIds.has(m.conceptId)) {
                throw new Error(
                    `Question "${q.id}" references unknown conceptId "${m.conceptId}"`,
                );
            }
        }
    }

    const spec = PROFILE_SPECS[input.profile];
    const rng = createSeededRng(input.seed);

    const latentMastery: Record<string, number> = {};
    for (const concept of input.concepts) {
        latentMastery[concept.id] = spec.initialMastery;
    }

    const targetAttempts = Math.floor(input.attemptCount * spec.maxAttemptsRatio);
    const answers: StudentAnswer[] = [];

    if (targetAttempts > 0 && input.questions.length > 0) {
        const startMs = input.startTime.getTime();
        const sortedQuestions = [...input.questions].sort((a, b) =>
            a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
        );

        for (let step = 0; step < targetAttempts; step += 1) {
            const q: Question | undefined = sortedQuestions[step % sortedQuestions.length];
            if (q === undefined) {
                continue;
            }

            // Combine mapped concept latent masteries weighted by mapping weight.
            let weightedMastery = 0;
            let totalWeight = 0;
            for (const mapping of q.conceptMappings) {
                const m = latentMastery[mapping.conceptId] ?? spec.initialMastery;
                weightedMastery += m * mapping.weight;
                totalWeight += mapping.weight;
            }
            const effectiveMastery = totalWeight > 0 ? weightedMastery / totalWeight : spec.initialMastery;

            const diffPenalty = spec.difficultyPenalty[q.difficulty];
            const trendShift = spec.trendShiftPerStep * step;
            const pCorrectBase =
                effectiveMastery * (1 - spec.slipRate) +
                (1 - effectiveMastery) * spec.guessRate;
            const pCorrect = clamp01(pCorrectBase - diffPenalty + trendShift);

            const isCorrect = rng() < pCorrect;
            const jitter = Math.floor((rng() - 0.5) * 2 * spec.responseTimeJitterMs);
            const responseTimeMs = Math.max(250, spec.baseResponseTimeMs + jitter);

            answers.push({
                studentId: input.studentId,
                questionId: q.id,
                isCorrect,
                responseTimeMs,
                answeredAt: new Date(startMs + step * stepIntervalMs),
            });

            // Apply simulated latent learning transition on mapped concepts.
            for (const mapping of q.conceptMappings) {
                const current = latentMastery[mapping.conceptId] ?? spec.initialMastery;
                const weightFraction = totalWeight > 0 ? mapping.weight / totalWeight : 0;
                const next = clamp01(
                    current + (1 - current) * spec.learningRate * weightFraction,
                );
                latentMastery[mapping.conceptId] = next;
            }
        }
    }

    return {
        isSynthetic: true,
        studentId: input.studentId,
        profile: input.profile,
        seed: input.seed,
        answers: Object.freeze(answers),
        finalLatentMasteryByConcept: Object.freeze(latentMastery),
    };
};
