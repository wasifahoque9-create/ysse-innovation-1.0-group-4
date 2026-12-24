/**
 * Bayesian Knowledge Tracing (BKT) — Pure Prototype Implementation
 *
 * Prototype defaults (not empirically calibrated from real learner populations):
 * - pKnown (L0): 0.20 (prior probability of knowing the concept)
 * - pLearn (T):  0.10 (probability of transitioning from unlearned to learned)
 * - pSlip  (S):  0.10 (probability of an incorrect response despite knowing)
 * - pGuess (G):  0.20 (probability of a correct response without knowing)
 */

export type BktEvidenceStatus =
  | "NOT_ASSESSED"
  | "INSUFFICIENT_EVIDENCE"
  | "PROVISIONAL_ESTIMATE";

export interface BktParameters {
  pKnown: number;
  pLearn: number;
  pSlip: number;
  pGuess: number;
  parameterSource?: string;
}

export interface BktUpdateResult {
  priorKnown: number;
  posteriorKnown: number;
  nextKnown: number;
  pCorrectPredicted: number;
  isCorrect: boolean;
  parameterSource: string;
}

export interface BktSequenceResult {
  finalKnown: number;
  attemptCount: number;
  evidenceStatus: BktEvidenceStatus;
  parameterSource: string;
  steps: BktUpdateResult[];
}

export const DEFAULT_BKT_PARAMETERS: Readonly<Required<BktParameters>> = {
  pKnown: 0.2,
  pLearn: 0.1,
  pSlip: 0.1,
  pGuess: 0.2,
  parameterSource: "prototype_default",
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const assertProbability = (value: number, name: string): void => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`Invalid BKT probability '${name}': must be a finite number in [0, 1].`);
  }
};

export const validateBktParameters = (params: BktParameters): Required<BktParameters> => {
  assertProbability(params.pKnown, "pKnown");
  assertProbability(params.pLearn, "pLearn");
  assertProbability(params.pSlip, "pSlip");
  assertProbability(params.pGuess, "pGuess");

  if (params.pSlip + params.pGuess >= 1) {
    throw new Error("Invalid BKT parameters: pSlip + pGuess must be < 1.");
  }

  return {
    pKnown: params.pKnown,
    pLearn: params.pLearn,
    pSlip: params.pSlip,
    pGuess: params.pGuess,
    parameterSource: params.parameterSource ?? "prototype_default",
  };
};

export const getBktEvidenceStatus = (attemptCount: number): BktEvidenceStatus => {
  if (!Number.isFinite(attemptCount) || attemptCount <= 0) {
    return "NOT_ASSESSED";
  }
  if (attemptCount <= 2) {
    return "INSUFFICIENT_EVIDENCE";
  }
  return "PROVISIONAL_ESTIMATE";
};

/**
 * Performs a single Bayesian Knowledge Tracing update for one binary observation.
 */
export const updateBkt = (
  priorKnown: number,
  isCorrect: boolean,
  customParams?: Partial<BktParameters>,
): BktUpdateResult => {
  if (typeof isCorrect !== "boolean") {
    throw new Error("Invalid observation 'isCorrect': must be a boolean.");
  }

  assertProbability(priorKnown, "priorKnown");

  const merged = validateBktParameters({
    ...DEFAULT_BKT_PARAMETERS,
    ...customParams,
    pKnown: priorKnown,
  });

  const p = clamp01(priorKnown);
  const { pLearn, pSlip, pGuess, parameterSource } = merged;

  const pCorrectPredicted = clamp01(p * (1 - pSlip) + (1 - p) * pGuess);

  let posteriorKnown: number;
  if (isCorrect) {
    const numerator = p * (1 - pSlip);
    posteriorKnown = pCorrectPredicted > 0 ? numerator / pCorrectPredicted : 0;
  } else {
    const pIncorrect = p * pSlip + (1 - p) * (1 - pGuess);
    const numerator = p * pSlip;
    posteriorKnown = pIncorrect > 0 ? numerator / pIncorrect : 0;
  }

  posteriorKnown = clamp01(posteriorKnown);
  const nextKnown = clamp01(posteriorKnown + (1 - posteriorKnown) * pLearn);

  return {
    priorKnown: p,
    posteriorKnown,
    nextKnown,
    pCorrectPredicted,
    isCorrect,
    parameterSource,
  };
};

/**
 * Applies BKT sequentially across an ordered list of observations.
 */
export const updateBktSequence = (
  initialKnown: number = DEFAULT_BKT_PARAMETERS.pKnown,
  observations: readonly boolean[],
  customParams?: Partial<BktParameters>,
): BktSequenceResult => {
  assertProbability(initialKnown, "initialKnown");

  let current = initialKnown;
  const steps: BktUpdateResult[] = [];

  for (const isCorrect of observations) {
    const step = updateBkt(current, isCorrect, customParams);
    steps.push(step);
    current = step.nextKnown;
  }

  return {
    finalKnown: current,
    attemptCount: observations.length,
    evidenceStatus: getBktEvidenceStatus(observations.length),
    parameterSource: customParams?.parameterSource ?? DEFAULT_BKT_PARAMETERS.parameterSource,
    steps,
  };
};
