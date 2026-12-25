import { prisma } from "../../db";
import { AppError } from "../../utils/AppError";

export interface CourseDto {
  id: string;
  title: string;
  description: string | null;
  classLevel: string;
  subject: string;
  curriculum: string;
  language: string;
  isPublished: boolean;
}

export interface ConceptDto {
  id: string;
  courseId: string;
  code: string;
  title: string;
  description: string;
  learningObjective: string | null;
  orderIndex: number;
  prerequisiteConceptIds: string[];
}

export const listPublishedCourses = async (): Promise<CourseDto[]> => {
  return prisma.course.findMany({
    where: { isPublished: true },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      title: true,
      description: true,
      classLevel: true,
      subject: true,
      curriculum: true,
      language: true,
      isPublished: true,
    },
  });
};

export const getPublishedCourseById = async (
  courseId: string,
): Promise<CourseDto> => {
  const course = await prisma.course.findFirst({
    where: { id: courseId, isPublished: true },
    select: {
      id: true,
      title: true,
      description: true,
      classLevel: true,
      subject: true,
      curriculum: true,
      language: true,
      isPublished: true,
    },
  });

  if (!course) {
    throw new AppError(404, "Course not found");
  }

  return course;
};

export const listCourseConcepts = async (
  courseId: string,
): Promise<ConceptDto[]> => {
  const course = await prisma.course.findFirst({
    where: { id: courseId, isPublished: true },
    select: { id: true },
  });

  if (!course) {
    throw new AppError(404, "Course not found");
  }

  const concepts = await prisma.concept.findMany({
    where: { courseId, isActive: true },
    orderBy: { orderIndex: "asc" },
    select: {
      id: true,
      courseId: true,
      code: true,
      title: true,
      description: true,
      learningObjective: true,
      orderIndex: true,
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
    prerequisiteConceptIds: c.prerequisites.map(
      (p) => p.prerequisiteConceptId,
    ),
  }));
};
