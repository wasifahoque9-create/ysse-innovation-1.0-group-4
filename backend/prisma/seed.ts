import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { PILOT_CONCEPTS } from "./seed/concepts";
import { PILOT_IDS } from "./seed/constants";
import { seedDemoData } from "./seed/demo";
import { PILOT_QUESTIONS } from "./seed/questions";
import { PILOT_RESOURCES } from "./seed/resources";

interface SeedCounts {
  courses: { created: number; updated: number };
  concepts: { created: number; updated: number };
  prerequisites: { created: number; preserved: number };
  questions: { created: number; updated: number };
  questionConcepts: { created: number; updated: number };
  resources: { created: number; updated: number };
  resourceConcepts: { created: number; preserved: number };
  assessments: { created: number; updated: number };
}

const createSeedClient = (): PrismaClient => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to run the seed script.");
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
};

const seedCourseAndConcepts = async (
  prisma: PrismaClient,
  counts: SeedCounts,
): Promise<Map<string, string>> => {
  const existingCourse = await prisma.course.findUnique({
    where: { id: PILOT_IDS.course },
    select: { id: true },
  });

  const courseData = {
    title: "Linear Equations in One Variable",
    description:
      "SSC Mathematics pilot unit covering variables, equivalent equations, one-step/two-step equations, brackets, and root verification (prototype-authored; pending teacher review).",
    classLevel: "SSC",
    subject: "Mathematics",
    curriculum: "NCTB-aligned (Prototype)",
    language: "bn-en",
    isPublished: true,
  };

  if (existingCourse) {
    await prisma.course.update({
      where: { id: PILOT_IDS.course },
      data: courseData,
    });
    counts.courses.updated++;
  } else {
    await prisma.course.create({
      data: { id: PILOT_IDS.course, ...courseData },
    });
    counts.courses.created++;
  }

  const conceptIdByCode = new Map<string, string>();

  for (const c of PILOT_CONCEPTS) {
    const existing = await prisma.concept.findUnique({
      where: { courseId_code: { courseId: PILOT_IDS.course, code: c.code } },
      select: { id: true },
    });

    const data = {
      title: c.title,
      description: c.description,
      learningObjective: c.learningObjective,
      orderIndex: c.orderIndex,
      priorityWeight: c.priorityWeight,
      isActive: true,
    };

    if (existing) {
      const updated = await prisma.concept.update({
        where: { id: existing.id },
        data,
      });
      conceptIdByCode.set(c.code, updated.id);
      counts.concepts.updated++;
    } else {
      const created = await prisma.concept.create({
        data: {
          id: c.id,
          courseId: PILOT_IDS.course,
          code: c.code,
          ...data,
        },
      });
      conceptIdByCode.set(c.code, created.id);
      counts.concepts.created++;
    }
  }

  for (const c of PILOT_CONCEPTS) {
    const conceptId = conceptIdByCode.get(c.code)!;
    for (const prereqCode of c.prerequisites) {
      const prereqId = conceptIdByCode.get(prereqCode);
      if (!prereqId || prereqId === conceptId) {
        throw new Error(`Invalid prerequisite mapping: ${c.code} -> ${prereqCode}`);
      }

      const existing = await prisma.conceptPrerequisite.findUnique({
        where: {
          conceptId_prerequisiteConceptId: {
            conceptId,
            prerequisiteConceptId: prereqId,
          },
        },
      });

      if (existing) {
        counts.prerequisites.preserved++;
      } else {
        await prisma.conceptPrerequisite.create({
          data: { conceptId, prerequisiteConceptId: prereqId },
        });
        counts.prerequisites.created++;
      }
    }
  }

  return conceptIdByCode;
};

const seedQuestions = async (
  prisma: PrismaClient,
  conceptIdByCode: Map<string, string>,
  counts: SeedCounts,
): Promise<void> => {
  for (const q of PILOT_QUESTIONS) {
    const existing = await prisma.question.findUnique({
      where: { id: q.id },
      select: { id: true },
    });

    const data = {
      courseId: PILOT_IDS.course,
      questionType: q.questionType,
      difficulty: q.difficulty,
      stem: q.stem,
      options: q.options as unknown as object,
      answerKey: q.answerKey,
      explanation: q.explanation,
      status: q.status,
      irtA: q.irtA,
      irtB: q.irtB,
      parameterSource: q.parameterSource,
    };

    if (existing) {
      await prisma.question.update({ where: { id: q.id }, data });
      counts.questions.updated++;
    } else {
      await prisma.question.create({ data: { id: q.id, ...data } });
      counts.questions.created++;
    }

    for (const code of q.conceptCodes) {
      const conceptId = conceptIdByCode.get(code);
      if (!conceptId) {
        throw new Error(`Unknown concept code ${code} on question ${q.code}`);
      }
      const existingLink = await prisma.questionConcept.findUnique({
        where: { questionId_conceptId: { questionId: q.id, conceptId } },
      });
      if (existingLink) {
        await prisma.questionConcept.update({
          where: { id: existingLink.id },
          data: { weight: 1.0 },
        });
        counts.questionConcepts.updated++;
      } else {
        await prisma.questionConcept.create({
          data: { questionId: q.id, conceptId, weight: 1.0 },
        });
        counts.questionConcepts.created++;
      }
    }
  }
};

const seedResources = async (
  prisma: PrismaClient,
  conceptIdByCode: Map<string, string>,
  counts: SeedCounts,
): Promise<void> => {
  for (const r of PILOT_RESOURCES) {
    const existing = await prisma.learningResource.findUnique({
      where: { id: r.id },
      select: { id: true },
    });

    const data = {
      title: r.title,
      description: r.description,
      resourceType: r.resourceType,
      contentOrUrl: r.contentOrUrl,
      language: r.language,
    };

    if (existing) {
      await prisma.learningResource.update({ where: { id: r.id }, data });
      counts.resources.updated++;
    } else {
      await prisma.learningResource.create({
        data: {
          id: r.id,
          ...data,
          reviewStatus: "PENDING",
        },
      });
      counts.resources.created++;
    }

    const conceptId = conceptIdByCode.get(r.conceptCode);
    if (!conceptId) {
      throw new Error(`Unknown concept code ${r.conceptCode} on resource ${r.id}`);
    }

    const existingLink = await prisma.resourceConcept.findUnique({
      where: { resourceId_conceptId: { resourceId: r.id, conceptId } },
    });
    if (existingLink) {
      counts.resourceConcepts.preserved++;
    } else {
      await prisma.resourceConcept.create({
        data: { resourceId: r.id, conceptId },
      });
      counts.resourceConcepts.created++;
    }
  }
};

const seedAssessments = async (
  prisma: PrismaClient,
  counts: SeedCounts,
): Promise<void> => {
  const assessments = [
    {
      id: PILOT_IDS.diagnosticAssessment,
      title: "Diagnostic Assessment — Linear Equations in One Variable",
      description:
        "Baseline diagnostic covering all 6 concepts across EASY, MEDIUM, and HARD items.",
      type: "DIAGNOSTIC" as const,
      maxItems: 6,
      isPublished: true,
    },
    {
      id: PILOT_IDS.practiceAssessment,
      title: "Practice Assessment — Linear Equations in One Variable",
      description:
        "Adaptive practice pool covering all 6 concepts across EASY, MEDIUM, and HARD items.",
      type: "PRACTICE" as const,
      maxItems: 10,
      isPublished: true,
    },
  ];

  for (const a of assessments) {
    const existing = await prisma.assessment.findUnique({
      where: { id: a.id },
      select: { id: true },
    });

    if (existing) {
      await prisma.assessment.update({
        where: { id: a.id },
        data: {
          courseId: PILOT_IDS.course,
          title: a.title,
          description: a.description,
          type: a.type,
          maxItems: a.maxItems,
          isPublished: a.isPublished,
        },
      });
      counts.assessments.updated++;
    } else {
      await prisma.assessment.create({
        data: {
          id: a.id,
          courseId: PILOT_IDS.course,
          title: a.title,
          description: a.description,
          type: a.type,
          maxItems: a.maxItems,
          isPublished: a.isPublished,
        },
      });
      counts.assessments.created++;
    }
  }
};

async function main(): Promise<void> {
  const prisma = createSeedClient();
  const counts: SeedCounts = {
    courses: { created: 0, updated: 0 },
    concepts: { created: 0, updated: 0 },
    prerequisites: { created: 0, preserved: 0 },
    questions: { created: 0, updated: 0 },
    questionConcepts: { created: 0, updated: 0 },
    resources: { created: 0, updated: 0 },
    resourceConcepts: { created: 0, preserved: 0 },
    assessments: { created: 0, updated: 0 },
  };

  try {
    const conceptIdByCode = await seedCourseAndConcepts(prisma, counts);
    await seedQuestions(prisma, conceptIdByCode, counts);
    await seedResources(prisma, conceptIdByCode, counts);
    await seedAssessments(prisma, counts);
    const demoSummary = await seedDemoData(prisma, PILOT_IDS.course);

    console.log("LearnX Phase 3 Seed Summary:");
    console.log(JSON.stringify({ counts, demoSummary }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
