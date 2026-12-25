import { describe, expect, it } from "vitest";
import { runLearnXEngine, toPrismaQuestionType } from "../../src/engine";
import type { Concept, Question } from "../../src/engine";
import { buildPrerequisiteGraph } from "../../src/engine/knowledge/prerequisite-graph";
import { buildConceptMappingIndex } from "../../src/engine";

const COURSE_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const CONCEPT_1 = "33333333-3333-4333-8333-333333333331";
const CONCEPT_2 = "33333333-3333-4333-8333-333333333332";
const QUESTION_1 = "66666666-6666-4666-8666-666666666661";
const QUESTION_2 = "66666666-6666-4666-8666-666666666662";

describe("Engine Integration — Teacher-created content flows through student session workflow", () => {
  it("valid course concepts and prerequisite data are accessible to the engine via buildPrerequisiteGraph", () => {
    const engineConcepts: Concept[] = [
      { id: CONCEPT_1, name: "Linear Basics", prerequisiteIds: [] },
      { id: CONCEPT_2, name: "Balancing", prerequisiteIds: [CONCEPT_1] },
    ];

    const graph = buildPrerequisiteGraph(engineConcepts);
    expect(graph.topologicalOrder).toEqual([CONCEPT_1, CONCEPT_2]);
  });

  it("rejects cyclic prerequisite relationships via engine cycle detection", () => {
    const engineConcepts: Concept[] = [
      { id: CONCEPT_1, name: "A", prerequisiteIds: [CONCEPT_2] },
      { id: CONCEPT_2, name: "B", prerequisiteIds: [CONCEPT_1] },
    ];

    expect(() => buildPrerequisiteGraph(engineConcepts)).toThrow(/Circular/);
  });

  it("teacher-created questions map to concepts via buildConceptMappingIndex", () => {
    const engineQuestions: Question[] = [
      {
        id: QUESTION_1,
        conceptMappings: [{ conceptId: CONCEPT_1, weight: 1 }],
        type: "MCQ",
        difficulty: "EASY",
        correctAnswer: "A",
      },
      {
        id: QUESTION_2,
        conceptMappings: [
          { conceptId: CONCEPT_1, weight: 1 },
          { conceptId: CONCEPT_2, weight: 2 },
        ],
        type: "MCQ",
        difficulty: "MEDIUM",
        correctAnswer: "B",
      },
    ];

    const index = buildConceptMappingIndex(engineQuestions, [
      { id: CONCEPT_1, name: "C1", prerequisiteIds: [] },
      { id: CONCEPT_2, name: "C2", prerequisiteIds: [] },
    ]);

    expect(index.questionToConcepts.get(QUESTION_1)).toHaveLength(1);
    expect(index.questionToConcepts.get(QUESTION_2)).toHaveLength(2);
  });

  it("runLearnXEngine processes teacher-created assessment data end-to-end", () => {
    const engineConcepts: Concept[] = [
      { id: CONCEPT_1, name: "Linear Basics", prerequisiteIds: [] },
      { id: CONCEPT_2, name: "Balancing", prerequisiteIds: [CONCEPT_1] },
    ];

    const engineQuestions: Question[] = [
      {
        id: QUESTION_1,
        conceptMappings: [{ conceptId: CONCEPT_1, weight: 1 }],
        type: "MCQ",
        difficulty: "EASY",
        correctAnswer: "A",
      },
      {
        id: QUESTION_2,
        conceptMappings: [{ conceptId: CONCEPT_2, weight: 1 }],
        type: "MCQ",
        difficulty: "MEDIUM",
        correctAnswer: "B",
      },
    ];

    const output = runLearnXEngine({
      studentId: USER_ID,
      answers: [],
      questions: engineQuestions,
      concepts: engineConcepts,
      resources: [],
      currentDifficulty: null,
    });

    expect(output.updatedKnowledge).toBeDefined();
    expect(output.knowledgeGaps).toHaveLength(2);
    expect(output.learningPath).toHaveLength(2);
    expect(output.adaptiveDecision.mode).toBe("COLD_START");
    expect(output.coldStartStatus.isColdStart).toBe(true);
    // Verify answerKey is never exposed in engine output
    expect(JSON.stringify(output)).not.toContain("correctAnswer");
    expect(JSON.stringify(output)).not.toContain("answerKey");
  });

  it("toPrismaQuestionType rejects unsupported question types at persistence boundary", () => {
    expect(toPrismaQuestionType("MCQ")).toBe("MCQ");
    expect(toPrismaQuestionType("SHORT_ANSWER")).toBe("SHORT_ANSWER");
    expect(() => toPrismaQuestionType("TRUE_FALSE")).toThrow(RangeError);
  });
});
