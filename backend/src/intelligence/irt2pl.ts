/**
 * Two-Parameter Logistic (2PL) Item Response Theory — Prototype Module
 *
 * Note: Item parameters (a, b) stored in the pilot database are prototype defaults,
 * not empirically calibrated from a real student population.
 * IRT does not independently determine student mastery.
 */

export interface Irt2plAnalysis {
  theta: number;
  a: number;
  b: number;
  pCorrect: number;
  pIncorrect: number;
  information: number;
  parameterSource: string;
}

const assertFiniteNumber = (value: number, name: string): void => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Invalid IRT 2PL input '${name}': must be a finite number.`);
  }
};

export const validateIrt2plInputs = (theta: number, a: number, b: number): void => {
  assertFiniteNumber(theta, "theta");
  assertFiniteNumber(a, "a");
  assertFiniteNumber(b, "b");

  if (a <= 0) {
    throw new Error("Invalid IRT 2PL discrimination 'a': must be > 0.");
  }
};

/**
 * Computes P(theta) = 1 / (1 + exp(-a(theta - b))) in a numerically stable manner
 * to avoid overflow for extreme negative exponents.
 */
export const probabilityCorrect2PL = (theta: number, a: number, b: number): number => {
  validateIrt2plInputs(theta, a, b);

  const z = a * (theta - b);
  if (z >= 0) {
    return 1 / (1 + Math.exp(-z));
  }
  const expZ = Math.exp(z);
  return expZ / (1 + expZ);
};

export const probabilityIncorrect2PL = (theta: number, a: number, b: number): number => {
  const p = probabilityCorrect2PL(theta, a, b);
  return Math.min(1, Math.max(0, 1 - p));
};

/**
 * Computes Fisher Information: I(theta) = a^2 * P(theta) * (1 - P(theta)).
 */
export const fisherInformation2PL = (theta: number, a: number, b: number): number => {
  const p = probabilityCorrect2PL(theta, a, b);
  const info = a * a * p * (1 - p);
  return Math.max(0, info);
};

export const analyzeItem2PL = (
  theta: number,
  a: number,
  b: number,
  parameterSource = "prototype_default",
): Irt2plAnalysis => {
  const pCorrect = probabilityCorrect2PL(theta, a, b);
  const pIncorrect = Math.min(1, Math.max(0, 1 - pCorrect));
  const information = Math.max(0, a * a * pCorrect * (1 - pCorrect));

  return {
    theta,
    a,
    b,
    pCorrect,
    pIncorrect,
    information,
    parameterSource,
  };
};
