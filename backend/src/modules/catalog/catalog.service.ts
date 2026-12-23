import { prisma } from "../../db";

export const getPilotCatalog = async () => {
  const courses = await prisma.course.findMany({
    where: { active: true },
    include: {
      concepts: {
        where: { active: true },
        orderBy: { code: "asc" },
        include: {
          prerequisites: {
            select: { prerequisiteConceptId: true },
          },
        },
      },
      assessments: {
        where: { active: true },
        orderBy: { type: "asc" },
      },
    },
  });

  return courses;
};
