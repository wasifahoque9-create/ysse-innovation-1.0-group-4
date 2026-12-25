/**
 * Prerequisite Knowledge Graph Module.
 *
 * Models directed prerequisite relationships aligned with Prisma's
 * `Concept` and `ConceptPrerequisite` tables:
 * if `p` is in `concept.prerequisiteIds`, then `p` must be learned before `concept.id`.
 *
 * Uses Kahn's algorithm with deterministic lexicographical tie-breaking to:
 * - Detect circular dependencies (cycles) reliably.
 * - Produce an identical topological learning order regardless of input order.
 *
 * Pure TypeScript — no Prisma, Express, or database dependencies.
 * Input arrays and concept objects are never mutated. Returned link arrays are
 * frozen and typed as `ReadonlyMap` at compile time, though standard JS `Map`
 * instances are not runtime-immutable.
 */

import type { Concept } from "../types/engine.types";

/**
 * Validated directed acyclic prerequisite graph over a set of concepts.
 */
export interface PrerequisiteGraph {
    /** Cloned concepts keyed by `concept.id`. */
    conceptsById: ReadonlyMap<string, Concept>;
    /** Direct prerequisite IDs that must precede each concept (sorted, frozen). */
    prerequisitesByConcept: ReadonlyMap<string, readonly string[]>;
    /** Direct dependent concept IDs unlocked after each concept (sorted, frozen). */
    dependentsByConcept: ReadonlyMap<string, readonly string[]>;
    /** Deterministic topological order where every prerequisite precedes its dependents. */
    topologicalOrder: readonly string[];
}

function assertNonNullObject<T extends object>(
    label: string,
    value: T | null | undefined,
): asserts value is T {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new TypeError(`Invalid ${label}: expected a non-null object`);
    }
}

function assertValidNonEmptyId(
    label: string,
    value: unknown,
): asserts value is string {
    if (typeof value !== "string") {
        throw new TypeError(
            `Invalid ${label}: expected a non-empty string, received ${typeof value}`,
        );
    }

    if (value.trim().length === 0) {
        throw new RangeError(`Invalid ${label}: must be a non-empty string`);
    }
}

const cloneConcept = (concept: Concept, sortedPrereqs: string[]): Concept => ({
    id: concept.id,
    name: concept.name,
    ...(concept.description !== undefined ? { description: concept.description } : {}),
    prerequisiteIds: [...sortedPrereqs],
});

/**
 * Builds and validates a directed acyclic prerequisite graph from `Concept[]`.
 *
 * Validation guarantees:
 * - Rejects duplicate concept IDs and duplicate prerequisite entries per concept.
 * - Rejects self-dependencies (`prerequisiteId === concept.id`).
 * - Rejects unknown prerequisite references not present in `concepts`.
 * - Detects circular dependencies and throws an error naming the blocked concept IDs.
 *
 * Handles empty inputs and disconnected graphs cleanly.
 *
 * @param concepts Canonical concepts with `prerequisiteIds`.
 * @returns Validated `PrerequisiteGraph` with deterministic `topologicalOrder`.
 * @throws {TypeError} If `concepts` is not an array or contains malformed entries.
 * @throws {RangeError} If any concept ID or prerequisite ID is empty/whitespace.
 * @throws {Error} On duplicate IDs, self-dependencies, unknown references, or cycles.
 */
export const buildPrerequisiteGraph = (
    concepts: readonly Concept[],
): PrerequisiteGraph => {
    if (!Array.isArray(concepts)) {
        throw new TypeError("Invalid concepts: expected an array");
    }

    const rawConceptsById = new Map<string, Concept>();

    // Pass 1: validate concept objects and collect unique IDs.
    for (let i = 0; i < concepts.length; i += 1) {
        const concept: Concept | undefined = concepts[i];
        assertNonNullObject(`concepts[${i}]`, concept);
        assertValidNonEmptyId(`concepts[${i}].id`, concept.id);

        if (!Array.isArray(concept.prerequisiteIds)) {
            throw new TypeError(
                `Invalid concepts[${i}].prerequisiteIds: expected an array`,
            );
        }

        if (rawConceptsById.has(concept.id)) {
            throw new Error(`Duplicate concept id "${concept.id}"`);
        }

        rawConceptsById.set(concept.id, concept);
    }

    const conceptsById = new Map<string, Concept>();
    const prerequisitesByConcept = new Map<string, readonly string[]>();
    const dependentBuckets = new Map<string, string[]>();
    const inDegree = new Map<string, number>();

    for (const id of rawConceptsById.keys()) {
        dependentBuckets.set(id, []);
        inDegree.set(id, 0);
    }

    // Pass 2: validate prerequisite edges (unknown, self, duplicate) and build adjacency.
    for (const [conceptId, concept] of rawConceptsById.entries()) {
        const seenPrereqs = new Set<string>();
        const sortedPrereqs: string[] = [];

        for (let j = 0; j < concept.prerequisiteIds.length; j += 1) {
            const prereqId = concept.prerequisiteIds[j];
            assertValidNonEmptyId(
                `concept "${conceptId}".prerequisiteIds[${j}]`,
                prereqId,
            );

            if (prereqId === conceptId) {
                throw new Error(
                    `Self-dependency detected: concept "${conceptId}" cannot depend on itself`,
                );
            }

            if (!rawConceptsById.has(prereqId)) {
                throw new Error(
                    `Concept "${conceptId}" references unknown prerequisite "${prereqId}"`,
                );
            }

            if (seenPrereqs.has(prereqId)) {
                throw new Error(
                    `Duplicate prerequisite "${prereqId}" declared on concept "${conceptId}"`,
                );
            }

            seenPrereqs.add(prereqId);
            sortedPrereqs.push(prereqId);
        }

        sortedPrereqs.sort((a, b) => a.localeCompare(b));
        conceptsById.set(conceptId, cloneConcept(concept, sortedPrereqs));
        prerequisitesByConcept.set(conceptId, Object.freeze(sortedPrereqs));
        inDegree.set(conceptId, sortedPrereqs.length);

        for (const prereqId of sortedPrereqs) {
            const dependents = dependentBuckets.get(prereqId);
            if (dependents !== undefined) {
                dependents.push(conceptId);
            }
        }
    }

    const dependentsByConcept = new Map<string, readonly string[]>();
    for (const [conceptId, dependents] of dependentBuckets.entries()) {
        dependents.sort((a, b) => a.localeCompare(b));
        dependentsByConcept.set(conceptId, Object.freeze(dependents));
    }

    // Pass 3: deterministic Kahn's topological sort (lexicographically smallest ready ID first).
    const ready: string[] = [];
    for (const [conceptId, degree] of inDegree.entries()) {
        if (degree === 0) {
            ready.push(conceptId);
        }
    }
    ready.sort((a, b) => a.localeCompare(b));

    const topologicalOrder: string[] = [];
    while (ready.length > 0) {
        const current = ready.shift();
        if (current === undefined) {
            break;
        }

        topologicalOrder.push(current);

        const dependents = dependentsByConcept.get(current) ?? [];
        for (const dependentId of dependents) {
            const nextDegree = (inDegree.get(dependentId) ?? 0) - 1;
            inDegree.set(dependentId, nextDegree);
            if (nextDegree === 0) {
                ready.push(dependentId);
                ready.sort((a, b) => a.localeCompare(b));
            }
        }
    }

    if (topologicalOrder.length !== rawConceptsById.size) {
        const blockedConcepts = [...inDegree.entries()]
            .filter(([, degree]) => degree > 0)
            .map(([id]) => id)
            .sort((a, b) => a.localeCompare(b));

        throw new Error(
            `Circular prerequisite dependency detected; blocked concepts (in cycle or depending on a cycle): ${blockedConcepts.join(", ")}`,
        );
    }

    return {
        conceptsById,
        prerequisitesByConcept,
        dependentsByConcept,
        topologicalOrder: Object.freeze(topologicalOrder),
    };
};

/**
 * Convenience helper returning only the deterministic topological ordering of `concepts`.
 */
export const getTopologicalOrder = (
    concepts: readonly Concept[],
): readonly string[] => buildPrerequisiteGraph(concepts).topologicalOrder;
