import assert from "node:assert/strict";
import type { Concept, KnowledgeGap } from "../types/engine.types";
import { generateLearningPath } from "./learning-path";

let passed = 0;
let failed = 0;

const test = (name: string, fn: () => void): void => {
    try {
        fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        failed += 1;
    }
};

const makeGap = (
    conceptId: string,
    gapSeverity: KnowledgeGap["gapSeverity"],
    masteryProbability: number | null,
    evidenceCount: number,
    hasSufficientEvidence = gapSeverity !== "INSUFFICIENT_EVIDENCE",
): KnowledgeGap => ({
    conceptId,
    gapSeverity,
    masteryProbability,
    evidenceCount,
    hasSufficientEvidence,
});

const assertPrerequisitesPrecedeDependents = (
    steps: ReturnType<typeof generateLearningPath>,
): void => {
    const position = new Map<string, number>();
    for (const step of steps) {
        assert.equal(position.has(step.conceptId), false, `Duplicate concept ${step.conceptId}`);
        position.set(step.conceptId, step.order);
    }
    for (const step of steps) {
        const stepPos = position.get(step.conceptId);
        assert.ok(stepPos !== undefined);
        for (const prereqId of step.prerequisiteIds) {
            const prereqPos = position.get(prereqId);
            assert.ok(prereqPos !== undefined, `Missing prerequisite ${prereqId}`);
            assert.ok(
                prereqPos < stepPos,
                `Prerequisite ${prereqId} (${prereqPos}) must precede ${step.conceptId} (${stepPos})`,
            );
        }
    }
};

// 1. Simple prerequisite chain
test("orders a simple prerequisite chain starting from 1", () => {
    const concepts: Concept[] = [
        { id: "c-word", name: "Word Problems", prerequisiteIds: ["c-balance"] },
        { id: "c-linear", name: "Linear Equations", prerequisiteIds: [] },
        { id: "c-balance", name: "Balancing", prerequisiteIds: ["c-linear"] },
    ];
    const path = generateLearningPath({ concepts, knowledgeGaps: [] });
    assert.deepEqual(
        path.map((s) => s.conceptId),
        ["c-linear", "c-balance", "c-word"],
    );
    assert.deepEqual(
        path.map((s) => s.order),
        [1, 2, 3],
    );
    assertPrerequisitesPrecedeDependents(path);
});

// 2. Multiple independent concepts prioritized by severity -> mastery -> conceptId
test("prioritizes independent concepts by severity, known mastery, then id", () => {
    const concepts: Concept[] = [
        { id: "c-low", name: "Low", prerequisiteIds: [] },
        { id: "c-med", name: "Med", prerequisiteIds: [] },
        { id: "c-high-b", name: "High B", prerequisiteIds: [] },
        { id: "c-high-a", name: "High A", prerequisiteIds: [] },
        { id: "c-insuff", name: "Insuff", prerequisiteIds: [] },
    ];
    const gaps: KnowledgeGap[] = [
        makeGap("c-low", "LOW", 0.9, 4),
        makeGap("c-med", "MEDIUM", 0.55, 3),
        makeGap("c-high-b", "HIGH", 0.35, 3),
        makeGap("c-high-a", "HIGH", 0.2, 3),
        makeGap("c-insuff", "INSUFFICIENT_EVIDENCE", null, 0),
    ];
    const path = generateLearningPath({ concepts, knowledgeGaps: gaps });
    assert.deepEqual(
        path.map((s) => s.conceptId),
        ["c-high-a", "c-high-b", "c-med", "c-low", "c-insuff"],
    );
});

// 3. HIGH severity dependent concept MUST wait for LOW severity prerequisite
test("never violates prerequisite ordering for HIGH severity dependent concept", () => {
    const concepts: Concept[] = [
        { id: "prereq", name: "Prereq", prerequisiteIds: [] },
        { id: "dependent", name: "Dependent", prerequisiteIds: ["prereq"] },
    ];
    const gaps: KnowledgeGap[] = [
        makeGap("prereq", "LOW", 0.9, 5),
        makeGap("dependent", "HIGH", 0.15, 4),
    ];
    const path = generateLearningPath({ concepts, knowledgeGaps: gaps });
    assert.deepEqual(
        path.map((s) => s.conceptId),
        ["prereq", "dependent"],
    );
    assertPrerequisitesPrecedeDependents(path);
});

// 4. Multiple prerequisites (diamond DAG)
test("handles multiple prerequisites in a diamond graph", () => {
    const concepts: Concept[] = [
        { id: "d", name: "D", prerequisiteIds: ["b", "c"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "c", name: "C", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    const gaps: KnowledgeGap[] = [
        makeGap("a", "LOW", 0.85, 3),
        makeGap("b", "MEDIUM", 0.55, 3),
        makeGap("c", "HIGH", 0.25, 3),
        makeGap("d", "HIGH", 0.1, 3),
    ];
    const path = generateLearningPath({ concepts, knowledgeGaps: gaps });
    assert.deepEqual(
        path.map((s) => s.conceptId),
        ["a", "c", "b", "d"],
    );
    assertPrerequisitesPrecedeDependents(path);
});

// 5. Null mastery preservation & insufficient evidence reason
test("preserves null mastery and distinguishes insufficient evidence from weakness", () => {
    const concepts: Concept[] = [
        { id: "c-null", name: "Null Mastery", prerequisiteIds: [] },
        { id: "c-zero", name: "Zero Mastery", prerequisiteIds: [] },
    ];
    const gaps: KnowledgeGap[] = [
        makeGap("c-null", "INSUFFICIENT_EVIDENCE", null, 0),
        makeGap("c-zero", "INSUFFICIENT_EVIDENCE", 0, 1),
    ];
    const path = generateLearningPath({ concepts, knowledgeGaps: gaps });
    // Known numeric mastery (0.0) ranks ahead of null within same severity
    assert.equal(path[0]?.conceptId, "c-zero");
    assert.equal(path[0]?.masteryProbability, 0);
    assert.equal(path[1]?.conceptId, "c-null");
    assert.equal(path[1]?.masteryProbability, null);
    assert.match(path[1]?.reason ?? "", /not.*confirmed weakness|rather than treating/i);
});

// 6. Supporting prerequisite outside explicit target scope
test("includes required supporting prerequisites outside target scope and excludes unrelated concepts", () => {
    const concepts: Concept[] = [
        { id: "c-root", name: "Root", prerequisiteIds: [] },
        { id: "c-mid", name: "Mid", prerequisiteIds: ["c-root"] },
        { id: "c-target", name: "Target", prerequisiteIds: ["c-mid"] },
        { id: "c-unrelated", name: "Unrelated", prerequisiteIds: [] },
    ];
    const path = generateLearningPath({
        concepts,
        knowledgeGaps: [makeGap("c-target", "HIGH", 0.2, 3)],
        targetConceptIds: ["c-target"],
    });
    assert.deepEqual(
        path.map((s) => s.conceptId),
        ["c-root", "c-mid", "c-target"],
    );
    assert.match(path[0]?.reason ?? "", /supporting prerequisite/i);
    assert.match(path[1]?.reason ?? "", /supporting prerequisite/i);
    assertPrerequisitesPrecedeDependents(path);
});

// 7. Empty target scope throws RangeError
test("rejects explicit empty targetConceptIds with RangeError", () => {
    assert.throws(
        () =>
            generateLearningPath({
                concepts: [{ id: "a", name: "A", prerequisiteIds: [] }],
                knowledgeGaps: [],
                targetConceptIds: [],
            }),
        RangeError,
    );
});

// 8. Empty concepts & empty gaps
test("returns empty path for empty concepts and handles missing gap records", () => {
    assert.deepEqual(
        generateLearningPath({ concepts: [], knowledgeGaps: [] }),
        [],
    );

    const path = generateLearningPath({
        concepts: [{ id: "only", name: "Only", prerequisiteIds: [] }],
        knowledgeGaps: [],
    });
    assert.equal(path.length, 1);
    assert.equal(path[0]?.masteryProbability, null);
    assert.match(path[0]?.reason ?? "", /No assessment gap record/i);
});

// 9. Validation: unknown prereq, duplicate concept, duplicate gap, self-dep, cycle
test("rejects invalid prerequisite graphs and duplicate records", () => {
    assert.throws(
        () =>
            generateLearningPath({
                concepts: [{ id: "b", name: "B", prerequisiteIds: ["missing"] }],
                knowledgeGaps: [],
            }),
        /unknown prerequisite/,
    );
    assert.throws(
        () =>
            generateLearningPath({
                concepts: [
                    { id: "a", name: "A", prerequisiteIds: [] },
                    { id: "a", name: "Dup", prerequisiteIds: [] },
                ],
                knowledgeGaps: [],
            }),
        /Duplicate concept/,
    );
    assert.throws(
        () =>
            generateLearningPath({
                concepts: [{ id: "a", name: "A", prerequisiteIds: [] }],
                knowledgeGaps: [
                    makeGap("a", "LOW", 0.9, 3),
                    makeGap("a", "HIGH", 0.2, 3),
                ],
            }),
        /Duplicate knowledgeGap/,
    );
    assert.throws(
        () =>
            generateLearningPath({
                concepts: [{ id: "a", name: "A", prerequisiteIds: ["a"] }],
                knowledgeGaps: [],
            }),
        /Self-dependency/,
    );
    assert.throws(
        () =>
            generateLearningPath({
                concepts: [
                    { id: "a", name: "A", prerequisiteIds: ["b"] },
                    { id: "b", name: "B", prerequisiteIds: ["a"] },
                ],
                knowledgeGaps: [],
            }),
        /Circular prerequisite/,
    );
});

// 10. Validation: invalid mastery, evidence count, target concept IDs
test("rejects invalid mastery, evidenceCount, and targetConceptIds", () => {
    const concepts: Concept[] = [{ id: "a", name: "A", prerequisiteIds: [] }];

    assert.throws(
        () =>
            generateLearningPath({
                concepts,
                knowledgeGaps: [makeGap("a", "HIGH", 1.5, 3)],
            }),
        RangeError,
    );
    assert.throws(
        () =>
            generateLearningPath({
                concepts,
                knowledgeGaps: [makeGap("a", "HIGH", 0.2, -1)],
            }),
        RangeError,
    );
    assert.throws(
        () =>
            generateLearningPath({
                concepts,
                knowledgeGaps: [],
                targetConceptIds: ["missing"],
            }),
        /unknown conceptId/,
    );
});

// 11. Determinism and input immutability
test("produces identical output across repeated calls and shuffled inputs without mutation", () => {
    const concepts: Concept[] = [
        { id: "c", name: "C", prerequisiteIds: ["a"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    const gaps: KnowledgeGap[] = [
        makeGap("a", "LOW", 0.9, 3),
        makeGap("b", "HIGH", 0.2, 3),
        makeGap("c", "MEDIUM", 0.5, 3),
    ];
    const conceptsSnap = structuredClone(concepts);
    const gapsSnap = structuredClone(gaps);

    const p1 = generateLearningPath({ concepts, knowledgeGaps: gaps });
    const p2 = generateLearningPath({
        concepts: [...concepts].reverse(),
        knowledgeGaps: [...gaps].reverse(),
    });

    assert.deepEqual(p1, p2);
    assert.deepEqual(concepts, conceptsSnap);
    assert.deepEqual(gaps, gapsSnap);
    assertPrerequisitesPrecedeDependents(p1);
});

console.log(`\nLearning Path Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
