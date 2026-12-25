import assert from "node:assert/strict";
import type { Concept } from "../types/engine.types";
import {
    buildPrerequisiteGraph,
    getTopologicalOrder,
} from "./prerequisite-graph";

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

// 1. Empty graph
test("handles empty graph cleanly", () => {
    const graph = buildPrerequisiteGraph([]);
    assert.equal(graph.conceptsById.size, 0);
    assert.equal(graph.prerequisitesByConcept.size, 0);
    assert.equal(graph.dependentsByConcept.size, 0);
    assert.deepEqual(graph.topologicalOrder, []);
});

// 2. Single concept
test("handles single concept graph", () => {
    const graph = buildPrerequisiteGraph([
        { id: "c-only", name: "Only Concept", prerequisiteIds: [] },
    ]);
    assert.deepEqual(graph.topologicalOrder, ["c-only"]);
    assert.deepEqual(graph.prerequisitesByConcept.get("c-only"), []);
    assert.deepEqual(graph.dependentsByConcept.get("c-only"), []);
});

// 3. Linear prerequisite chain
test("orders a valid linear prerequisite chain", () => {
    const concepts: Concept[] = [
        { id: "c-word", name: "Word Problems", prerequisiteIds: ["c-balance"] },
        { id: "c-linear", name: "Linear Equations", prerequisiteIds: [] },
        { id: "c-balance", name: "Equation Balancing", prerequisiteIds: ["c-linear"] },
    ];
    const graph = buildPrerequisiteGraph(concepts);
    assert.deepEqual(graph.topologicalOrder, ["c-linear", "c-balance", "c-word"]);
    assert.deepEqual(graph.dependentsByConcept.get("c-linear"), ["c-balance"]);
    assert.deepEqual(graph.prerequisitesByConcept.get("c-word"), ["c-balance"]);
});

// 4. Multiple prerequisites (diamond DAG)
test("handles multiple prerequisites in a diamond graph", () => {
    const concepts: Concept[] = [
        { id: "d", name: "D", prerequisiteIds: ["c", "b"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "c", name: "C", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    assert.deepEqual(getTopologicalOrder(concepts), ["a", "b", "c", "d"]);
});

// 5. Disconnected graph
test("handles disconnected concepts deterministically", () => {
    const concepts: Concept[] = [
        { id: "z", name: "Z", prerequisiteIds: [] },
        { id: "m", name: "M", prerequisiteIds: [] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    assert.deepEqual(getTopologicalOrder(concepts), ["a", "b", "m", "z"]);
});

// 6. Deterministic order with shuffled input
test("produces deterministic order across shuffled inputs", () => {
    const input1: Concept[] = [
        { id: "d", name: "D", prerequisiteIds: ["c", "b"] },
        { id: "c", name: "C", prerequisiteIds: ["a"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    const input2: Concept[] = [
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
        { id: "d", name: "D", prerequisiteIds: ["b", "c"] },
        { id: "c", name: "C", prerequisiteIds: ["a"] },
    ];
    assert.deepEqual(getTopologicalOrder(input1), getTopologicalOrder(input2));
});

// 7. Duplicate concept IDs
test("rejects duplicate concept IDs", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: [] },
        { id: "a", name: "A duplicate", prerequisiteIds: [] },
    ];
    assert.throws(() => buildPrerequisiteGraph(concepts), /Duplicate concept id/);
});

// 8. Unknown prerequisite
test("rejects unknown prerequisite references", () => {
    const concepts: Concept[] = [
        { id: "b", name: "B", prerequisiteIds: ["missing"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /unknown prerequisite "missing"/,
    );
});

// 9. Self-dependency
test("rejects self-dependency", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: ["a"] },
    ];
    assert.throws(() => buildPrerequisiteGraph(concepts), /Self-dependency/);
});

// 10. Duplicate prerequisite entries
test("rejects duplicate prerequisite entries on the same concept", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: [] },
        { id: "b", name: "B", prerequisiteIds: ["a", "a"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /Duplicate prerequisite/,
    );
});

// 11. Simple 2-node cycle
test("detects simple 2-node cycle", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: ["b"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /Circular prerequisite dependency detected; blocked concepts \(in cycle or depending on a cycle\): a, b/,
    );
});

// 12. Longer 4-node cycle
test("detects longer 4-node cycle", () => {
    const concepts: Concept[] = [
        { id: "root", name: "Root", prerequisiteIds: [] },
        { id: "a", name: "A", prerequisiteIds: ["d", "root"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "c", name: "C", prerequisiteIds: ["b"] },
        { id: "d", name: "D", prerequisiteIds: ["c"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /Circular prerequisite dependency detected; blocked concepts \(in cycle or depending on a cycle\): a, b, c, d/,
    );
});

// 13. Cycle with downstream dependent
test("reports both cycle members and downstream dependent as blocked", () => {
    const concepts: Concept[] = [
        { id: "a", name: "A", prerequisiteIds: ["b"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "downstream", name: "Downstream", prerequisiteIds: ["b"] },
    ];
    assert.throws(
        () => buildPrerequisiteGraph(concepts),
        /Circular prerequisite dependency detected; blocked concepts \(in cycle or depending on a cycle\): a, b, downstream/,
    );
});

// 14. Input mutation protection
test("does not mutate input array or concept objects", () => {
    const prereqs = ["c", "b"];
    const d: Concept = { id: "d", name: "D", prerequisiteIds: prereqs };
    const input: Concept[] = [
        d,
        { id: "c", name: "C", prerequisiteIds: ["a"] },
        { id: "b", name: "B", prerequisiteIds: ["a"] },
        { id: "a", name: "A", prerequisiteIds: [] },
    ];
    const graph = buildPrerequisiteGraph(input);

    // Input prerequisiteIds must remain in original unsorted order.
    assert.deepEqual(d.prerequisiteIds, ["c", "b"]);
    // Mutating original input after build must not affect stored graph concept.
    prereqs.push("x");
    assert.deepEqual(graph.conceptsById.get("d")?.prerequisiteIds, ["b", "c"]);
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
