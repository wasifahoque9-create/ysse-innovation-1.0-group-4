import assert from "node:assert/strict";
import type {
    KnowledgeGap,
    LearningPathStep,
    LearningResource,
} from "../types/engine.types";
import { matchLearningResources } from "./resource-matcher";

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

const makeResource = (
    id: string,
    conceptIds: string[],
    difficulty: LearningResource["difficulty"],
    type: LearningResource["type"] = "ARTICLE",
    url = `https://example.com/${id}`,
): LearningResource => ({
    id,
    title: `Resource ${id}`,
    conceptIds,
    type,
    difficulty,
    url,
});

// 1. Exact concept and difficulty match (EASY, MEDIUM, HARD)
test("matches exact concept and heuristic difficulty for EASY, MEDIUM, HARD", () => {
    const gaps: KnowledgeGap[] = [
        makeGap("c-easy", "HIGH", 0.25, 3),   // < 0.40 => EASY
        makeGap("c-med", "MEDIUM", 0.55, 3),  // 0.40..0.70 => MEDIUM
        makeGap("c-hard", "LOW", 0.85, 3),    // > 0.70 => HARD
    ];
    const resources: LearningResource[] = [
        makeResource("r-easy-ok", ["c-easy"], "EASY", "VIDEO"),
        makeResource("r-easy-hard", ["c-easy"], "HARD", "ARTICLE"),
        makeResource("r-med-ok", ["c-med"], "MEDIUM", "PDF"),
        makeResource("r-hard-ok", ["c-hard"], "HARD", "EXERCISE"),
    ];

    const recs = matchLearningResources({ studentId: "s-1", knowledgeGaps: gaps, resources });
    assert.deepEqual(
        recs.map((r) => ({ id: r.conceptId, prio: r.priority, first: r.resourceIds[0] })),
        [
            { id: "c-easy", prio: "HIGH", first: "r-easy-ok" },
            { id: "c-med", prio: "MEDIUM", first: "r-med-ok" },
            { id: "c-hard", prio: "LOW", first: "r-hard-ok" },
        ],
    );
    assert.match(recs[0]!.reason, /match heuristic preferred difficulty EASY/);
});

// 2. Null mastery & insufficient evidence handling
test("handles null mastery and insufficient evidence as diagnostic (never confirmed weakness)", () => {
    const gaps: KnowledgeGap[] = [
        makeGap("c-null", "INSUFFICIENT_EVIDENCE", null, 0),
        makeGap("c-low-ev", "INSUFFICIENT_EVIDENCE", 0.2, 1),
    ];
    const resources: LearningResource[] = [
        makeResource("r-hard", ["c-null"], "HARD", "VIDEO"),
        makeResource("r-easy", ["c-null"], "EASY", "ARTICLE"),
        makeResource("r-low-ev-med", ["c-low-ev"], "MEDIUM", "EXERCISE"),
    ];
    const recs = matchLearningResources({ studentId: "s-1", knowledgeGaps: gaps, resources });
    assert.equal(recs.length, 2);
    assert.equal(recs[0]!.priority, "LOW");
    assert.equal(recs[1]!.priority, "LOW");
    // Conservative diagnostic ordering picks EASY before HARD for null mastery
    assert.equal(recs[1]!.conceptId, "c-null");
    assert.equal(recs[1]!.resourceIds[0], "r-easy");
    assert.match(recs[1]!.reason, /not treated as a confirmed weakness/i);
    assert.match(recs[1]!.reason, /No mastery-based difficulty inferred/i);
});

// 3. Closest difficulty fallback avoids unnecessarily hard resource on equidistant tie
test("prefers closer and easier difficulty fallback when exact match is missing", () => {
    const gaps: KnowledgeGap[] = [makeGap("c-1", "MEDIUM", 0.55, 3)]; // preferred: MEDIUM
    const resources: LearningResource[] = [
        makeResource("r-hard", ["c-1"], "HARD", "VIDEO"),
        makeResource("r-easy", ["c-1"], "EASY", "ARTICLE"),
    ];
    const recs = matchLearningResources({ studentId: "s-1", knowledgeGaps: gaps, resources });
    assert.equal(recs.length, 1);
    assert.equal(recs[0]!.resourceIds[0], "r-easy"); // EASY beats HARD on tie
    assert.match(recs[0]!.reason, /closest difficulty fallback/i);
});

// 4. Resource type diversity within same difficulty rank NEVER displaces better difficulty
test("diversifies resource types only within the same difficulty rank", () => {
    const gaps: KnowledgeGap[] = [makeGap("c-1", "HIGH", 0.2, 4)];
    const resources: LearningResource[] = [
        makeResource("r-easy-v1", ["c-1"], "EASY", "VIDEO"),
        makeResource("r-easy-v2", ["c-1"], "EASY", "VIDEO"),
        makeResource("r-easy-v3", ["c-1"], "EASY", "VIDEO"),
        makeResource("r-med-art", ["c-1"], "MEDIUM", "ARTICLE"), // more diverse, worse difficulty!
        makeResource("r-hard-exe", ["c-1"], "HARD", "EXERCISE"), // more diverse, worst difficulty!
    ];
    const recs = matchLearningResources({ studentId: "s-1", knowledgeGaps: gaps, resources });
    assert.deepEqual(recs[0]!.resourceIds, ["r-easy-v1", "r-easy-v2", "r-easy-v3"]);

    const mixedSameRank: LearningResource[] = [
        makeResource("r-vid-1", ["c-1"], "EASY", "VIDEO"),
        makeResource("r-vid-2", ["c-1"], "EASY", "VIDEO"),
        makeResource("r-art-1", ["c-1"], "EASY", "ARTICLE"),
        makeResource("r-exe-1", ["c-1"], "EASY", "EXERCISE"),
    ];
    const diverseRecs = matchLearningResources({
        studentId: "s-1",
        knowledgeGaps: gaps,
        resources: mixedSameRank,
    });
    assert.deepEqual(diverseRecs[0]!.resourceIds, ["r-art-1", "r-exe-1", "r-vid-1"]);
});

// 5. No matching resource & empty resource pool return empty list (never fabricate)
test("returns empty recommendations when pool is empty or no resource matches", () => {
    const gaps: KnowledgeGap[] = [makeGap("c-1", "HIGH", 0.2, 3)];
    assert.deepEqual(
        matchLearningResources({ studentId: "s-1", knowledgeGaps: gaps, resources: [] }),
        [],
    );
    assert.deepEqual(
        matchLearningResources({
            studentId: "s-1",
            knowledgeGaps: gaps,
            resources: [makeResource("r-other", ["c-other"], "EASY")],
        }),
        [],
    );
});

// 6. Explicit target filtering vs omitted scope vs empty rejection
test("strictly filters by targetConceptIds and rejects empty or duplicate targets", () => {
    const gaps: KnowledgeGap[] = [
        makeGap("c-1", "HIGH", 0.2, 3),
        makeGap("c-2", "MEDIUM", 0.5, 3),
    ];
    const resources: LearningResource[] = [
        makeResource("r-1", ["c-1"], "EASY"),
        makeResource("r-2", ["c-2"], "MEDIUM"),
    ];

    const filtered = matchLearningResources({
        studentId: "s-1",
        knowledgeGaps: gaps,
        resources,
        targetConceptIds: ["c-2"],
    });
    assert.deepEqual(
        filtered.map((r) => r.conceptId),
        ["c-2"],
    );

    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: gaps,
                resources,
                targetConceptIds: [],
            }),
        RangeError,
    );
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: gaps,
                resources,
                targetConceptIds: ["c-1", "c-1"],
            }),
        /Duplicate conceptId/,
    );
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: gaps,
                resources,
                targetConceptIds: ["c-missing"],
            }),
        /unknown conceptId/,
    );
});

// 7. Validation: duplicate resource ID, duplicate gap, duplicate concept mapping
test("rejects duplicate resource IDs, gaps, and concept mappings within a resource", () => {
    const gap = makeGap("c-1", "HIGH", 0.2, 3);
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: [gap],
                resources: [
                    makeResource("r-dup", ["c-1"], "EASY"),
                    makeResource("r-dup", ["c-1"], "MEDIUM"),
                ],
            }),
        /Duplicate resource id/,
    );
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: [gap, gap],
                resources: [],
            }),
        /Duplicate knowledgeGap/,
    );
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: [gap],
                resources: [makeResource("r-1", ["c-1", "c-1"], "EASY")],
            }),
        /Duplicate conceptId/,
    );
});

// 8. Validation: malformed URL & unsupported protocol
test("rejects malformed URLs and unsupported protocols", () => {
    const gap = makeGap("c-1", "HIGH", 0.2, 3);
    for (const badUrl of [
        "not-a-url",
        "javascript:alert(1)",
        "data:text/html,<h1>hi</h1>",
        "file:///etc/passwd",
        "ftp://example.com/file.pdf",
    ]) {
        assert.throws(
            () =>
                matchLearningResources({
                    studentId: "s-1",
                    knowledgeGaps: [gap],
                    resources: [makeResource("r-bad-url", ["c-1"], "EASY", "PDF", badUrl)],
                }),
            RangeError,
        );
    }
});

// 9. Validation: invalid resource type, difficulty, mastery, evidenceCount
test("rejects invalid resource type, difficulty, mastery, and evidenceCount", () => {
    const gap = makeGap("c-1", "HIGH", 0.2, 3);
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: [gap],
                resources: [
                    makeResource("r-1", ["c-1"], "EASY", "PODCAST" as unknown as LearningResource["type"]),
                ],
            }),
        RangeError,
    );
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: [gap],
                resources: [
                    makeResource("r-1", ["c-1"], "EXTREME" as unknown as LearningResource["difficulty"]),
                ],
            }),
        RangeError,
    );
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: [makeGap("c-1", "HIGH", 1.2, 3)],
                resources: [],
            }),
        RangeError,
    );
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: [makeGap("c-1", "HIGH", 0.2, -2)],
                resources: [],
            }),
        RangeError,
    );
});

// 10. Gap severity beats learning-path order; learning-path breaks ties & allows supporting prereqs
test("prioritizes gap severity ahead of learning-path order and allows supporting prerequisites", () => {
    const gaps: KnowledgeGap[] = [
        makeGap("c-low", "LOW", 0.85, 4),
        makeGap("c-high-a", "HIGH", 0.2, 4),
        makeGap("c-high-b", "HIGH", 0.2, 4),
    ];
    const resources: LearningResource[] = [
        makeResource("r-low", ["c-low"], "HARD"),
        makeResource("r-high-a", ["c-high-a"], "EASY"),
        makeResource("r-high-b", ["c-high-b"], "EASY"),
    ];
    // Includes supporting prereq "c-prereq-only" with NO gap record and NO matching resource!
    const validPath: LearningPathStep[] = [
        { conceptId: "c-prereq-only", order: 1, prerequisiteIds: [], masteryProbability: null, reason: "supporting" },
        { conceptId: "c-low", order: 2, prerequisiteIds: ["c-prereq-only"], masteryProbability: 0.85, reason: "ok" },
        { conceptId: "c-high-b", order: 3, prerequisiteIds: ["c-prereq-only"], masteryProbability: 0.2, reason: "ok" },
        { conceptId: "c-high-a", order: 4, prerequisiteIds: ["c-prereq-only"], masteryProbability: 0.2, reason: "ok" },
    ];

    const recs = matchLearningResources({
        studentId: "s-1",
        knowledgeGaps: gaps,
        resources,
        learningPath: validPath,
    });
    // HIGH beats LOW even though c-low is earlier in path; c-high-b beats c-high-a via path order!
    assert.deepEqual(
        recs.map((r) => r.conceptId),
        ["c-high-b", "c-high-a", "c-low"],
    );
    assert.match(recs[0]!.reason, /Learning-path step 3/);

    const brokenOrder: LearningPathStep[] = [
        { conceptId: "c-high-a", order: 1, prerequisiteIds: ["c-low"], masteryProbability: 0.2, reason: "bad" },
        { conceptId: "c-low", order: 2, prerequisiteIds: [], masteryProbability: 0.85, reason: "bad" },
    ];
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: gaps,
                resources,
                learningPath: brokenOrder,
            }),
        /must appear before/,
    );

    const selfDep: LearningPathStep[] = [
        { conceptId: "c-low", order: 1, prerequisiteIds: ["c-low"], masteryProbability: 0.85, reason: "self" },
    ];
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: gaps,
                resources,
                learningPath: selfDep,
            }),
        /Self-dependency/,
    );

    const dupOrder: LearningPathStep[] = [
        { conceptId: "c-low", order: 1, prerequisiteIds: [], masteryProbability: 0.85, reason: "dup" },
        { conceptId: "c-high-a", order: 1, prerequisiteIds: [], masteryProbability: 0.2, reason: "dup" },
    ];
    assert.throws(
        () =>
            matchLearningResources({
                studentId: "s-1",
                knowledgeGaps: gaps,
                resources,
                learningPath: dupOrder,
            }),
        /Duplicate order/,
    );
});

// 10b. Contradictory gap consistency combinations rejected
test("rejects contradictory gap severity / mastery / evidence combinations", () => {
    const contradictory: KnowledgeGap[] = [
        // HIGH with null mastery
        {
            conceptId: "c-1",
            gapSeverity: "HIGH",
            masteryProbability: null,
            evidenceCount: 3,
            hasSufficientEvidence: true,
        },
        // HIGH with hasSufficientEvidence=false
        {
            conceptId: "c-1",
            gapSeverity: "HIGH",
            masteryProbability: 0.2,
            evidenceCount: 1,
            hasSufficientEvidence: false,
        },
        // INSUFFICIENT_EVIDENCE with hasSufficientEvidence=true
        {
            conceptId: "c-1",
            gapSeverity: "INSUFFICIENT_EVIDENCE",
            masteryProbability: 0.2,
            evidenceCount: 3,
            hasSufficientEvidence: true,
        },
        // evidenceCount=0 with non-null mastery
        {
            conceptId: "c-1",
            gapSeverity: "INSUFFICIENT_EVIDENCE",
            masteryProbability: 0.2,
            evidenceCount: 0,
            hasSufficientEvidence: false,
        },
    ];
    for (const badGap of contradictory) {
        assert.throws(
            () =>
                matchLearningResources({
                    studentId: "s-1",
                    knowledgeGaps: [badGap],
                    resources: [],
                }),
            RangeError,
        );
    }
});

// 11. Shared resource across concepts & no duplicate inside same recommendation
test("allows shared resource across concepts without duplicating within one recommendation", () => {
    const gaps: KnowledgeGap[] = [
        makeGap("c-1", "HIGH", 0.2, 3),
        makeGap("c-2", "HIGH", 0.25, 3),
    ];
    const shared = makeResource("r-shared", ["c-1", "c-2"], "EASY", "VIDEO");
    const recs = matchLearningResources({
        studentId: "s-1",
        knowledgeGaps: gaps,
        resources: [shared],
    });
    assert.equal(recs.length, 2);
    assert.deepEqual(recs[0]!.resourceIds, ["r-shared"]);
    assert.deepEqual(recs[1]!.resourceIds, ["r-shared"]);
});

// 12. Determinism across shuffled inputs & input immutability
test("is deterministic across shuffled inputs and never mutates input arrays", () => {
    const gaps: KnowledgeGap[] = [
        makeGap("c-2", "MEDIUM", 0.5, 3),
        makeGap("c-1", "HIGH", 0.2, 3),
    ];
    const resources: LearningResource[] = [
        makeResource("r-b", ["c-1"], "EASY", "VIDEO"),
        makeResource("r-a", ["c-1"], "EASY", "ARTICLE"),
        makeResource("r-c", ["c-2"], "MEDIUM", "PDF"),
    ];
    const gapsSnap = structuredClone(gaps);
    const resourcesSnap = structuredClone(resources);

    const r1 = matchLearningResources({ studentId: "s-1", knowledgeGaps: gaps, resources });
    const r2 = matchLearningResources({
        studentId: "s-1",
        knowledgeGaps: [...gaps].reverse(),
        resources: [...resources].reverse(),
    });

    assert.deepEqual(r1, r2);
    assert.deepEqual(gaps, gapsSnap);
    assert.deepEqual(resources, resourcesSnap);
});

console.log(`\nResource Matcher Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
    process.exit(1);
}
