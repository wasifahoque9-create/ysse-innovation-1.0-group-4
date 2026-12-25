import { prisma } from "../../db";
import { AppError } from "../../utils/AppError";
import { buildPrerequisiteGraph } from "../../engine";
import type { Concept as EngineConcept } from "../../engine";
import type {
  CreateConceptBody,
  SetPrerequisitesBody,
  UpdateConceptBody,
} from "./concepts.validation";

export interface ConceptDto {
  id: string;
  courseId: string;
  code: string;
  title: string;
  description: string;
  learningObjective: string | null;
  orderIndex: number;
  priorityWeight: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  prerequisiteConceptIds: string[];
}

/**
 * Create a concept within a course. Validates course existence and code
 * uniqueness within the course.
 */
const assertCourseOwner = (
  ownerId: string | null,
  requestingUserId?: string,
  requestingUserRole?: string,
): void => {
  if (
    requestingUserId !== undefined &&
    requestingUserRole !== "ADMIN" &&
    ownerId !== requestingUserId
  ) {
    throw new AppError(403, "Forbidden access: you do not own this course");
  }
};

export const createConcept = async (
  courseId: string,
  body: CreateConceptBody,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<ConceptDto> => {
  // Validate course exists
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, ownerId: true },
  });
  if (!course) {
    throw new AppError(404, "Course not found");
  }
  assertCourseOwner(course.ownerId, requestingUserId, requestingUserRole);

  // Check code uniqueness within course
  const existingCode = await prisma.concept.findFirst({
    where: { courseId, code: body.code },
    select: { id: true },
  });
  if (existingCode) {
    throw new AppError(409, "Concept code already exists in this course", [
      { field: "code", message: "Concept code already exists in this course" },
    ]);
  }

  const concept = await prisma.concept.create({
    data: {
      courseId,
      code: body.code,
      title: body.title,
      description: body.description,
      learningObjective: body.learningObjective ?? null,
      orderIndex: body.orderIndex ?? 0,
      priorityWeight: body.priorityWeight ?? 1.0,
      isActive: body.isActive ?? true,
    },
  });

  return {
    id: concept.id,
    courseId: concept.courseId,
    code: concept.code,
    title: concept.title,
    description: concept.description,
    learningObjective: concept.learningObjective,
    orderIndex: concept.orderIndex,
    priorityWeight: concept.priorityWeight,
    isActive: concept.isActive,
    createdAt: concept.createdAt,
    updatedAt: concept.updatedAt,
    prerequisiteConceptIds: [],
  };
};

/**
 * Update a concept. Validates ownership (concept exists) and code uniqueness.
 */
export const updateConcept = async (
  conceptId: string,
  body: UpdateConceptBody,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<ConceptDto> => {
  const existing = await prisma.concept.findUnique({
    where: { id: conceptId },
    select: {
      id: true,
      courseId: true,
      code: true,
      course: { select: { ownerId: true } },
    },
  });

  if (!existing) {
    throw new AppError(404, "Concept not found");
  }
  assertCourseOwner(existing.course.ownerId, requestingUserId, requestingUserRole);

  // If changing code, check uniqueness within the course
  if (body.code !== undefined && body.code !== existing.code) {
    const duplicate = await prisma.concept.findFirst({
      where: { courseId: existing.courseId, code: body.code },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppError(409, "Concept code already exists in this course", [
        {
          field: "code",
          message: "Concept code already exists in this course",
        },
      ]);
    }
  }

  const data: Record<string, unknown> = {};
  if (body.code !== undefined) data.code = body.code;
  if (body.title !== undefined) data.title = body.title;
  if (body.description !== undefined) data.description = body.description;
  if (body.learningObjective !== undefined)
    data.learningObjective = body.learningObjective;
  if (body.orderIndex !== undefined) data.orderIndex = body.orderIndex;
  if (body.priorityWeight !== undefined)
    data.priorityWeight = body.priorityWeight;
  if (body.isActive !== undefined) data.isActive = body.isActive;

  const concept = await prisma.concept.update({
    where: { id: conceptId },
    data,
    select: {
      id: true,
      courseId: true,
      code: true,
      title: true,
      description: true,
      learningObjective: true,
      orderIndex: true,
      priorityWeight: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      prerequisites: {
        select: { prerequisiteConceptId: true },
      },
    },
  });

  return {
    id: concept.id,
    courseId: concept.courseId,
    code: concept.code,
    title: concept.title,
    description: concept.description,
    learningObjective: concept.learningObjective,
    orderIndex: concept.orderIndex,
    priorityWeight: concept.priorityWeight,
    isActive: concept.isActive,
    createdAt: concept.createdAt,
    updatedAt: concept.updatedAt,
    prerequisiteConceptIds: concept.prerequisites.map(
      (p) => p.prerequisiteConceptId,
    ),
  };
};

/**
 * Delete a concept. Checks for dependent records (questions, resources,
 * concepts that use it as a prerequisite) before allowing deletion.
 */
export const deleteConcept = async (
  conceptId: string,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<void> => {
  const existing = await prisma.concept.findUnique({
    where: { id: conceptId },
    select: {
      id: true,
      courseId: true,
      course: { select: { ownerId: true } },
      _count: {
        select: {
          questions: true,
          resources: true,
          requiredBy: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Concept not found");
  }
  assertCourseOwner(existing.course.ownerId, requestingUserId, requestingUserRole);

  if (existing._count.questions > 0) {
    throw new AppError(
      409,
      "Cannot delete concept: it has mapped questions. Remove question mappings first.",
      [{ field: "conceptId", message: "Concept has dependent questions" }],
    );
  }

  if (existing._count.resources > 0) {
    throw new AppError(
      409,
      "Cannot delete concept: it has mapped learning resources. Remove resource mappings first.",
      [{ field: "conceptId", message: "Concept has dependent resources" }],
    );
  }

  if (existing._count.requiredBy > 0) {
    throw new AppError(
      409,
      "Cannot delete concept: other concepts depend on it as a prerequisite. Remove prerequisite relationships first.",
      [{ field: "conceptId", message: "Concept is a prerequisite for other concepts" }],
    );
  }

  await prisma.concept.delete({ where: { id: conceptId } });
};

/**
 * Set prerequisite relationships for a concept. Validates:
 * - All prerequisite concept IDs exist and belong to the same course
 * - No self-dependency
 * - No cyclic relationships (uses buildPrerequisiteGraph from src/engine/)
 */
export const setConceptPrerequisites = async (
  conceptId: string,
  body: SetPrerequisitesBody,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<ConceptDto> => {
  const existing = await prisma.concept.findUnique({
    where: { id: conceptId },
    select: {
      id: true,
      courseId: true,
      course: { select: { ownerId: true } },
    },
  });

  if (!existing) {
    throw new AppError(404, "Concept not found");
  }
  assertCourseOwner(existing.course.ownerId, requestingUserId, requestingUserRole);

  const { prerequisiteConceptIds } = body;

  // No self-dependency
  if (prerequisiteConceptIds.includes(conceptId)) {
    throw new AppError(
      400,
      "Self-dependency is not allowed: a concept cannot be its own prerequisite",
      [{ field: "prerequisiteConceptIds", message: "Self-dependency prohibited" }],
    );
  }

  // Validate all prerequisite concept IDs exist and belong to the same course
  if (prerequisiteConceptIds.length > 0) {
    const prereqConcepts = await prisma.concept.findMany({
      where: {
        id: { in: prerequisiteConceptIds },
        courseId: existing.courseId,
      },
      select: { id: true },
    });

    if (prereqConcepts.length !== prerequisiteConceptIds.length) {
      throw new AppError(
        400,
        "One or more prerequisite concepts are invalid or do not belong to this course",
        [{ field: "prerequisiteConceptIds", message: "Invalid prerequisite concept" }],
      );
    }
  }

  // Build the full prerequisite graph for the course to detect cycles
  const allConcepts = await prisma.concept.findMany({
    where: { courseId: existing.courseId },
    select: { id: true },
  });

  const existingPrerequisites = await prisma.conceptPrerequisite.findMany({
    where: { conceptId: { in: allConcepts.map((c) => c.id) } },
    select: { conceptId: true, prerequisiteConceptId: true },
  });

  // Build a map of conceptId -> prerequisiteIds, applying the new prerequisites
  // for the target concept
  const prereqMap = new Map<string, string[]>();
  for (const c of allConcepts) {
    prereqMap.set(c.id, []);
  }
  for (const p of existingPrerequisites) {
    if (p.conceptId !== conceptId) {
      const current = prereqMap.get(p.conceptId) ?? [];
      if (!current.includes(p.prerequisiteConceptId)) {
        current.push(p.prerequisiteConceptId);
        prereqMap.set(p.conceptId, current);
      }
    }
  }
  // Apply new prerequisites for the target concept
  prereqMap.set(conceptId, [...prerequisiteConceptIds]);

  const engineConcepts: EngineConcept[] = allConcepts.map((c) => ({
    id: c.id,
    name: c.id,
    prerequisiteIds: prereqMap.get(c.id) ?? [],
  }));

  try {
    buildPrerequisiteGraph(engineConcepts);
  } catch (err) {
    throw new AppError(
      400,
      `Invalid prerequisite graph: ${err instanceof Error ? err.message : String(err)}`,
      [{ field: "prerequisiteConceptIds", message: "Cyclic or invalid prerequisite relationship" }],
    );
  }

  // Delete existing prerequisites for this concept and create new ones in a transaction
  const concept = await prisma.$transaction(async (tx) => {
    await tx.conceptPrerequisite.deleteMany({
      where: { conceptId },
    });

    if (prerequisiteConceptIds.length > 0) {
      await tx.conceptPrerequisite.createMany({
        data: prerequisiteConceptIds.map((prereqId) => ({
          conceptId,
          prerequisiteConceptId: prereqId,
        })),
        skipDuplicates: true,
      });
    }

    return tx.concept.findUnique({
      where: { id: conceptId },
      select: {
        id: true,
        courseId: true,
        code: true,
        title: true,
        description: true,
        learningObjective: true,
        orderIndex: true,
        priorityWeight: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        prerequisites: {
          select: { prerequisiteConceptId: true },
        },
      },
    });
  });

  return {
    id: concept!.id,
    courseId: concept!.courseId,
    code: concept!.code,
    title: concept!.title,
    description: concept!.description,
    learningObjective: concept!.learningObjective,
    orderIndex: concept!.orderIndex,
    priorityWeight: concept!.priorityWeight,
    isActive: concept!.isActive,
    createdAt: concept!.createdAt,
    updatedAt: concept!.updatedAt,
    prerequisiteConceptIds: concept!.prerequisites.map(
      (p) => p.prerequisiteConceptId,
    ),
  };
};

/**
 * List concepts for a course. Used by both public and teacher endpoints.
 */
export const listConceptsForCourse = async (
  courseId: string,
  includeInactive: boolean = false,
  requestingUserId?: string,
  requestingUserRole?: string,
): Promise<ConceptDto[]> => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, ownerId: true },
  });

  if (!course) {
    throw new AppError(404, "Course not found");
  }
  if (includeInactive) {
    assertCourseOwner(course.ownerId, requestingUserId, requestingUserRole);
  }

  const concepts = await prisma.concept.findMany({
    where: {
      courseId,
      ...(includeInactive ? {} : { isActive: true }),
    },
    orderBy: { orderIndex: "asc" },
    select: {
      id: true,
      courseId: true,
      code: true,
      title: true,
      description: true,
      learningObjective: true,
      orderIndex: true,
      priorityWeight: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      prerequisites: {
        select: { prerequisiteConceptId: true },
      },
    },
  });

  return concepts.map((c) => ({
    id: c.id,
    courseId: c.courseId,
    code: c.code,
    title: c.title,
    description: c.description,
    learningObjective: c.learningObjective,
    orderIndex: c.orderIndex,
    priorityWeight: c.priorityWeight,
    isActive: c.isActive,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    prerequisiteConceptIds: c.prerequisites.map(
      (p) => p.prerequisiteConceptId,
    ),
  }));
};
