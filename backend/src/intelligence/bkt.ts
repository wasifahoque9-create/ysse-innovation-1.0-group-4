export type ConfidenceStatus =
  | "not_assessed"
  | "insufficient_evidence"
  | "provisional_estimate"
  | "higher_confidence";

export interface BktParams {
  L0: number;
  T: number;
  S: number;
  G: number;
  parameterSource: string;
}

export interface BktUpdateResult {
  priorMastery: number;
  posteriorMastery: number;
  nextMastery: number;
  pCorrect: number;
  isPossibleSlip: boolean;
  parameterSource: string;
}

export const DEFAULT_BKT_PARAMS: Readonly<BktParams> = {
  L0: 0.2,
  T: 0.12,
  S: 0.1,
  G: 0.2,
  parameterSource: "prototype_default",
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const assertValidUnitProb = (value: number, name: string): void => {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`Invalid BKT parameter ${name}: must be finite in [0, 1]`);
  }
};

export const validateBktParams = (params: BktParams): void => {
  assertValidUnitProb(params.L0, "L0");
  assertValidUnitProb(params.T, "T");
  assertValidUnitProb(params.S, "S");
  assertValidUnitProb(params.G, "G");
  if (params.S + params.G >= 1) {
    throw new Error("Invalid BKT parameters: S + G must be < 1");
  }
};

/**
 * Updates concept mastery using standard 4-parameter Bayesian Knowledge Tracing (BKT).
 * Pure function with prototype defaults; clamps outputs to [0, 1].
 */
export const updateBktMastery = (
  priorMastery: number,
  isCorrect: boolean,
  params: BktParams = DEFAULT_BKT_PARAMS,
): BktUpdateResult => {
  assertValidUnitProb(priorMastery, "priorMastery");
  validateBktParams(params);

  const p = clamp01(priorMastery);
  const { T, S, G, parameterSource } = params;

  const pCorrect = p * (1 - S) + (1 - p) * G;

  let posterior: number;
  if (isCorrect) {
    posterior = pCorrect > 0 ? (p * (1 - S)) / pCorrect : 0;
  } else {
    const pIncorrect = p * S + (1 - p) * (1 - G);
    posterior = pIncorrect > 0 ? (p * S) / pIncorrect : 0;
  }

  posterior = clamp01(posterior);
  const nextMastery = clamp01(posterior + (1 - posterior) * T);

  return {
    priorMastery: p,
    posteriorMastery: posterior,
    nextMastery,
    pCorrect: clamp01(pCorrect),
    isPossibleSlip: isPossibleSlipError(p, isCorrect),
    parameterSource,
  };
};

/**
 * Flags an unusual error by a high-mastery learner without damping the BKT update.
 */
export const isPossibleSlipError = (
  priorMastery: number,
  isCorrect: boolean,
): boolean => !isCorrect && priorMastery >= 0.75;

/**
 * MVP evidence-count policy (display rule, not a calibrated confidence interval).
 */
export const getConfidenceStatus = (evidenceCount: number): ConfidenceStatus => {
  if (!Number.isFinite(evidenceCount) || evidenceCount <= 0) {
    return "not_assessed";
  }
  if (evidenceCount <= 2) {
    return "insufficient_evidence";
  }
  if (evidenceCount <= 5) {
    return "provisional_estimate";
  }
  return "higher_confidence";
};
