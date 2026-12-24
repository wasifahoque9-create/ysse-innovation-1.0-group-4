import { describe, expect, it } from "vitest";
import {
  analyzeItem2PL,
  fisherInformation2PL,
  probabilityCorrect2PL,
  probabilityIncorrect2PL,
} from "../../src/intelligence/irt2pl";

describe("IRT 2PL — Prototype Item Response Theory", () => {
  it("computes P(theta) = 0.5 and maximum information a^2/4 when theta equals b", () => {
    const p = probabilityCorrect2PL(0.5, 1.4, 0.5);
    const q = probabilityIncorrect2PL(0.5, 1.4, 0.5);
    const info = fisherInformation2PL(0.5, 1.4, 0.5);

    expect(p).toBeCloseTo(0.5, 10);
    expect(q).toBeCloseTo(0.5, 10);
    expect(info).toBeCloseTo(1.4 * 1.4 * 0.25, 10);
  });

  it("increases correct probability with higher ability and decreases with higher difficulty", () => {
    const lowAbility = probabilityCorrect2PL(-1.5, 1.2, 0.0);
    const highAbility = probabilityCorrect2PL(1.5, 1.2, 0.0);
    expect(lowAbility).toBeLessThan(0.5);
    expect(highAbility).toBeGreaterThan(0.5);
    expect(lowAbility + highAbility).toBeCloseTo(1, 10);

    const easyItem = probabilityCorrect2PL(0.0, 1.2, -1.0);
    const hardItem = probabilityCorrect2PL(0.0, 1.2, 1.0);
    expect(easyItem).toBeGreaterThan(hardItem);
  });

  it("scales Fisher information with discrimination parameter a", () => {
    const lowDisc = fisherInformation2PL(0, 0.8, 0);
    const highDisc = fisherInformation2PL(0, 1.6, 0);
    expect(highDisc).toBeCloseTo(lowDisc * 4, 10);
  });

  it("handles extreme theta values without NaN or overflow", () => {
    const veryHigh = analyzeItem2PL(1000, 2.0, 0);
    expect(veryHigh.pCorrect).toBe(1);
    expect(veryHigh.pIncorrect).toBe(0);
    expect(veryHigh.information).toBe(0);
    expect(veryHigh.parameterSource).toBe("prototype_default");

    const veryLow = analyzeItem2PL(-1000, 2.0, 0);
    expect(veryLow.pCorrect).toBe(0);
    expect(veryLow.pIncorrect).toBe(1);
    expect(veryLow.information).toBe(0);
  });

  it("rejects non-positive discrimination (a <= 0) and non-finite inputs", () => {
    expect(() => probabilityCorrect2PL(0, 0, 0)).toThrow();
    expect(() => probabilityCorrect2PL(0, -1.2, 0)).toThrow();
    expect(() => probabilityCorrect2PL(Number.NaN, 1.0, 0)).toThrow();
    expect(() => probabilityCorrect2PL(0, Number.POSITIVE_INFINITY, 0)).toThrow();
    expect(() => fisherInformation2PL(0, 1.0, Number.NEGATIVE_INFINITY)).toThrow();
  });
});
