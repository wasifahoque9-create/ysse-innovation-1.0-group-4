/**
 * Prototype 2-Parameter Logistic (2PL) IRT utilities.
 * Note: Parameters (a, b) are hand-assigned prototype defaults, not empirically calibrated.
 */

export const probability2PL = (theta: number, a: number, b: number): number => {
  if (!Number.isFinite(theta) || !Number.isFinite(a) || !Number.isFinite(b)) {
    throw new Error("IRT 2PL inputs must be finite numbers");
  }
  if (a <= 0) {
    throw new Error("IRT 2PL discrimination parameter 'a' must be > 0");
  }
  const exponent = -a * (theta - b);
  return 1 / (1 + Math.exp(exponent));
};

export const fisherInformation2PL = (
  theta: number,
  a: number,
  b: number,
): number => {
  const p = probability2PL(theta, a, b);
  return a * a * p * (1 - p);
};

/**
 * Maps BKT p_known in [0, 1] to a bounded prototype ability estimate theta in [-3, 3].
 */
export const masteryToThetaApprox = (pKnown: number): number => {
  const bounded = Math.min(0.95, Math.max(0.05, pKnown));
  return Math.log(bounded / (1 - bounded));
};
