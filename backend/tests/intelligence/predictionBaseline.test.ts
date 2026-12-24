import { describe, expect, it } from "vitest";
import { predictPerformanceBaseline } from "../../src/intelligence/predictionBaseline";

describe("Prediction Baseline — Transparent Statistical Baseline", () => {
  it("returns NOT_ASSESSED with null estimate when history is empty", () => {
    const res = predictPerformanceBaseline([]);
    expect(res.evidenceStatus).toBe("NOT_ASSESSED");
    expect(res.recordCount).toBe(0);
    expect(res.predictedNormalizedScore).toBeNull();
    expect(res.predictedPercentage).toBeNull();
  });

  it("returns INSUFFICIENT_DATA with null estimate for 1 or 2 historical records", () => {
    const one = predictPerformanceBaseline([
      { score: 4, maxScore: 6, completedAt: "2026-12-24T10:00:00Z" },
    ]);
    expect(one.evidenceStatus).toBe("INSUFFICIENT_DATA");
    expect(one.recordCount).toBe(1);
    expect(one.predictedNormalizedScore).toBeNull();

    const two = predictPerformanceBaseline([
      { score: 3, maxScore: 6, completedAt: "2026-12-24T10:00:00Z" },
      { score: 5, maxScore: 6, completedAt: "2026-12-24T11:00:00Z" },
    ]);
    expect(two.evidenceStatus).toBe("INSUFFICIENT_DATA");
    expect(two.recordCount).toBe(2);
    expect(two.predictedNormalizedScore).toBeNull();
  });

  it("computes deterministic recency-weighted normalized score for 3+ records regardless of input order", () => {
    // Chronological:
    // 1) 2/10 = 0.2 (weight 1)
    // 2) 6/10 = 0.6 (weight 2)
    // 3) 9/10 = 0.9 (weight 3)
    // Weighted avg = (0.2*1 + 0.6*2 + 0.9*3) / (1+2+3) = (0.2 + 1.2 + 2.7) / 6 = 4.1 / 6 = 0.683333...
    const unordered = predictPerformanceBaseline([
      { score: 9, maxScore: 10, completedAt: "2026-12-24T12:00:00Z" },
      { score: 2, maxScore: 10, completedAt: "2026-12-24T10:00:00Z" },
      { score: 6, maxScore: 10, completedAt: "2026-12-24T11:00:00Z" },
    ]);

    expect(unordered.evidenceStatus).toBe("PROVISIONAL");
    expect(unordered.recordCount).toBe(3);
    expect(unordered.predictedNormalizedScore).toBeCloseTo(0.6833, 4);
    expect(unordered.predictedPercentage).toBeCloseTo(68.33, 2);
  });

  it("rejects invalid scores, non-positive maxScore, and invalid dates", () => {
    expect(() =>
      predictPerformanceBaseline([
        { score: -1, maxScore: 10, completedAt: "2026-12-24T10:00:00Z" },
      ]),
    ).toThrow();
    expect(() =>
      predictPerformanceBaseline([
        { score: 11, maxScore: 10, completedAt: "2026-12-24T10:00:00Z" },
      ]),
    ).toThrow();
    expect(() =>
      predictPerformanceBaseline([
        { score: 0, maxScore: 0, completedAt: "2026-12-24T10:00:00Z" },
      ]),
    ).toThrow();
    expect(() =>
      predictPerformanceBaseline([
        { score: 5, maxScore: 10, completedAt: "not-a-date" },
      ]),
    ).toThrow();
  });
});
