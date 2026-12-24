import { describe, expect, it } from "vitest";
import {
  DEFAULT_BKT_PARAMETERS,
  getBktEvidenceStatus,
  updateBkt,
  updateBktSequence,
} from "../../src/intelligence/bkt";

describe("BKT — Bayesian Knowledge Tracing", () => {
  it("computes exact posterior and transition for a correct response with default parameters", () => {
    // p=0.20, S=0.10, G=0.20, L=0.10
    // P(C) = 0.2*0.9 + 0.8*0.2 = 0.18 + 0.16 = 0.34
    // posterior = 0.18 / 0.34 = 9/17 ≈ 0.5294117647
    // next = posterior + (1 - posterior)*0.10 = 0.5294117647 + 0.0470588235 = 0.5764705882
    const res = updateBkt(0.2, true);

    expect(res.pCorrectPredicted).toBeCloseTo(0.34, 10);
    expect(res.posteriorKnown).toBeCloseTo(9 / 17, 10);
    expect(res.nextKnown).toBeCloseTo(9 / 17 + (8 / 17) * 0.1, 10);
    expect(res.parameterSource).toBe("prototype_default");
  });

  it("computes exact posterior and transition for an incorrect response with default parameters", () => {
    // p=0.20, S=0.10, G=0.20, L=0.10
    // P(I) = 0.2*0.1 + 0.8*0.8 = 0.02 + 0.64 = 0.66
    // posterior = 0.02 / 0.66 = 1/33 ≈ 0.0303030303
    // next = 1/33 + (32/33)*0.10
    const res = updateBkt(0.2, false);

    expect(res.posteriorKnown).toBeCloseTo(1 / 33, 10);
    expect(res.nextKnown).toBeCloseTo(1 / 33 + (32 / 33) * 0.1, 10);
    expect(res.nextKnown).toBeLessThan(0.2);
  });

  it("supports custom parameters", () => {
    const res = updateBkt(0.5, true, {
      pLearn: 0.2,
      pSlip: 0.05,
      pGuess: 0.15,
      parameterSource: "custom_test",
    });
    // P(C) = 0.5*0.95 + 0.5*0.15 = 0.55
    // posterior = 0.475 / 0.55 = 19/22
    // next = 19/22 + (3/22)*0.2 = 19/22 + 0.6/22 = 19.6/22
    expect(res.posteriorKnown).toBeCloseTo(19 / 22, 10);
    expect(res.nextKnown).toBeCloseTo(19.6 / 22, 10);
    expect(res.parameterSource).toBe("custom_test");
  });

  it("processes sequential observations and reports evidence status accurately", () => {
    const empty = updateBktSequence(DEFAULT_BKT_PARAMETERS.pKnown, []);
    expect(empty.finalKnown).toBe(0.2);
    expect(empty.attemptCount).toBe(0);
    expect(empty.evidenceStatus).toBe("NOT_ASSESSED");

    const two = updateBktSequence(0.2, [true, false]);
    expect(two.attemptCount).toBe(2);
    expect(two.evidenceStatus).toBe("INSUFFICIENT_EVIDENCE");
    expect(two.steps).toHaveLength(2);

    const three = updateBktSequence(0.2, [true, true, true]);
    expect(three.attemptCount).toBe(3);
    expect(three.evidenceStatus).toBe("PROVISIONAL_ESTIMATE");
    expect(three.finalKnown).toBeGreaterThan(0.8);
    expect(three.finalKnown).toBeLessThanOrEqual(1);
  });

  it("handles probability boundaries p=0 and p=1 with numerical stability", () => {
    const p0False = updateBkt(0, false);
    expect(p0False.posteriorKnown).toBe(0);
    expect(p0False.nextKnown).toBeCloseTo(0.1, 10);

    const p1True = updateBkt(1, true);
    expect(p1True.posteriorKnown).toBe(1);
    expect(p1True.nextKnown).toBe(1);

    expect(getBktEvidenceStatus(0)).toBe("NOT_ASSESSED");
    expect(getBktEvidenceStatus(1)).toBe("INSUFFICIENT_EVIDENCE");
    expect(getBktEvidenceStatus(2)).toBe("INSUFFICIENT_EVIDENCE");
    expect(getBktEvidenceStatus(3)).toBe("PROVISIONAL_ESTIMATE");
  });

  it("rejects invalid probabilities, NaN, Infinity, and degenerate slip+guess", () => {
    expect(() => updateBkt(-0.01, true)).toThrow();
    expect(() => updateBkt(1.01, true)).toThrow();
    expect(() => updateBkt(Number.NaN, true)).toThrow();
    expect(() => updateBkt(Number.POSITIVE_INFINITY, true)).toThrow();
    expect(() => updateBkt(0.5, true, { pLearn: Number.NaN })).toThrow();
    expect(() => updateBkt(0.5, true, { pSlip: 0.6, pGuess: 0.4 })).toThrow();
  });
});
