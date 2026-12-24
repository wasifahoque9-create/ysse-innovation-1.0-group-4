import { describe, expect, it } from "vitest";
import { PILOT_CONCEPTS } from "../prisma/seed/concepts";
import { PILOT_QUESTIONS } from "../prisma/seed/questions";
import { PILOT_RESOURCES } from "../prisma/seed/resources";

describe("Pilot Unit Seed Content Integrity", () => {
  it("defines 6 coherent concepts with acyclic prerequisites", () => {
    expect(PILOT_CONCEPTS).toHaveLength(6);
    const codes = new Set(PILOT_CONCEPTS.map((c) => c.code));
    expect(codes.size).toBe(6);

    const orderByCode = new Map(PILOT_CONCEPTS.map((c) => [c.code, c.orderIndex]));
    for (const c of PILOT_CONCEPTS) {
      for (const prereq of c.prerequisites) {
        expect(codes.has(prereq)).toBe(true);
        expect(prereq).not.toBe(c.code);
        // Prerequisite must appear earlier in the learning progression
        expect(orderByCode.get(prereq)!).toBeLessThan(c.orderIndex);
      }
    }
  });

  it("defines 27 unique questions balanced 9 EASY / 9 MEDIUM / 9 HARD across all concepts", () => {
    expect(PILOT_QUESTIONS).toHaveLength(27);

    const byDifficulty = { EASY: 0, MEDIUM: 0, HARD: 0 };
    const stems = new Set<string>();
    const ids = new Set<string>();
    const conceptCoverage = new Map<string, number>();

    for (const q of PILOT_QUESTIONS) {
      byDifficulty[q.difficulty]++;
      expect(stems.has(q.stem)).toBe(false);
      stems.add(q.stem);
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);

      expect(q.explanation.trim().length).toBeGreaterThan(10);
      expect(q.conceptCodes.length).toBeGreaterThanOrEqual(1);
      expect(q.parameterSource).toBe("prototype_default");

      const optionIds = q.options.map((o) => o.id);
      expect(new Set(optionIds).size).toBe(q.options.length);
      expect(optionIds).toContain(q.answerKey);

      for (const code of q.conceptCodes) {
        conceptCoverage.set(code, (conceptCoverage.get(code) ?? 0) + 1);
      }
    }

    expect(byDifficulty).toEqual({ EASY: 9, MEDIUM: 9, HARD: 9 });
    for (const c of PILOT_CONCEPTS) {
      expect(conceptCoverage.get(c.code) ?? 0).toBeGreaterThanOrEqual(4);
    }
  });

  it("verifies mathematical solutions for numeric equation questions", () => {
    const byCode = new Map(PILOT_QUESTIONS.map((q) => [q.code, q]));
    const selectedText = (code: string): string => {
      const q = byCode.get(code)!;
      return q.options.find((o) => o.id === q.answerKey)!.text;
    };

    expect(selectedText("Q-LE01-02")).toBe("5");
    expect(selectedText("Q-LE01-03")).toBe("3");
    expect(selectedText("Q-LE03-01")).toBe("7"); // x + 8 = 15 => x = 7
    expect(selectedText("Q-LE03-02")).toBe("7"); // 6x = 42 => x = 7
    expect(selectedText("Q-LE03-03")).toBe("7"); // x - 11 = -4 => x = 7
    expect(selectedText("Q-LE03-04")).toBe("-7"); // -5x = 35 => x = -7
    expect(selectedText("Q-LE03-05")).toBe("8"); // x/4 = -3 => x=-12 => x+20=8
    expect(selectedText("Q-LE04-01")).toBe("4"); // 2x + 5 = 13 => x = 4
    expect(selectedText("Q-LE04-02")).toBe("7"); // 3x - 7 = 14 => x = 7
    expect(selectedText("Q-LE04-03")).toBe("5"); // 5x + 2 = 3x + 12 => x = 5
    expect(selectedText("Q-LE04-04")).toBe("4"); // 9 - 2x = 3x - 11 => x = 4
    expect(selectedText("Q-LE04-05")).toBe("35"); // 4x - 5 = 2x + 7 => x=6 => 36-1=35
    expect(selectedText("Q-LE05-01")).toBe("4"); // 2(x+3) = 14 => x = 4
    expect(selectedText("Q-LE05-02")).toBe("9"); // 3(x-4) = 15 => x = 9
    expect(selectedText("Q-LE05-03")).toBe("4"); // 4(x+1) - 2x = 12 => x = 4
    expect(selectedText("Q-LE05-04")).toBe("8"); // 3(x-2) - 2(x-1) = 4 => x = 8
    expect(selectedText("Q-LE05-05")).toBe("5"); // 5 - 2(3-x) = 9 => x = 5
    expect(selectedText("Q-LE06-01")).toBe("4"); // 3(4) - 2 = 10
  });

  it("defines 2 prototype resources per concept (12 total)", () => {
    expect(PILOT_RESOURCES).toHaveLength(12);
    const byConcept = new Map<string, number>();
    for (const r of PILOT_RESOURCES) {
      byConcept.set(r.conceptCode, (byConcept.get(r.conceptCode) ?? 0) + 1);
      expect(r.title).toContain("[Prototype]");
    }
    for (const c of PILOT_CONCEPTS) {
      expect(byConcept.get(c.code)).toBe(2);
    }
  });
});
