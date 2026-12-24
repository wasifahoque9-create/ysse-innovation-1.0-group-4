import type { ResourceType } from "@prisma/client";
import { makeResourceUuid } from "./constants";

export interface SeedResource {
  id: string;
  conceptCode: string;
  title: string;
  description: string;
  resourceType: ResourceType;
  contentOrUrl: string;
  language: string;
}

/**
 * Prototype-authored learning resources (2 per concept = 12 total).
 * All resources remain PENDING until reviewed by an authorized teacher/admin.
 */
export const PILOT_RESOURCES: SeedResource[] = [
  {
    id: makeResourceUuid(1),
    conceptCode: "LE-01",
    title: "[Prototype] Identifying Linear Equations in One Variable",
    description:
      "Prototype-authored note requiring teacher review. Explains variable, coefficient, constant, and degree 1.",
    resourceType: "ARTICLE",
    contentOrUrl:
      "Prototype Note (Teacher Review Pending): A linear equation in one variable has the standard form ax + b = 0 where a != 0 and the highest power of x is 1. Examples: 2x + 3 = 7 is linear; x^2 + 1 = 5 (degree 2) and x + y = 4 (two variables) are not.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(2),
    conceptCode: "LE-01",
    title: "[Prototype] Worked Example: Coefficients and Terms",
    description:
      "Prototype-authored worked example requiring teacher review. Breaks down terms in 5x - 4 = 11.",
    resourceType: "WORKED_EXAMPLE",
    contentOrUrl:
      "Prototype Worked Example (Teacher Review Pending): In 5x - 4 = 11, the variable is x, the coefficient of x is 5, the constant on the LHS is -4, and the RHS constant is 11.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(3),
    conceptCode: "LE-02",
    title: "[Prototype] Balance Rule and Equivalent Equations",
    description:
      "Prototype-authored note requiring teacher review. Explains why applying the same operation to both sides preserves equality.",
    resourceType: "ARTICLE",
    contentOrUrl:
      "Prototype Note (Teacher Review Pending): An equation stays balanced if you add, subtract, multiply, or divide both sides by the same non-zero number. Never divide both sides by zero.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(4),
    conceptCode: "LE-02",
    title: "[Prototype] Worked Example: Transforming Equations Safely",
    description:
      "Prototype-authored worked example requiring teacher review. Shows equivalent forms of x - 3 = 5.",
    resourceType: "WORKED_EXAMPLE",
    contentOrUrl:
      "Prototype Worked Example (Teacher Review Pending): Starting from x - 3 = 5, adding 3 to both sides gives x = 8; multiplying both sides by 2 gives 2x - 6 = 10, which has the same solution x = 8.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(5),
    conceptCode: "LE-03",
    title: "[Prototype] Inverse Operations for One-Step Equations",
    description:
      "Prototype-authored note requiring teacher review. Summarizes addition/subtraction and multiplication/division inverses.",
    resourceType: "ARTICLE",
    contentOrUrl:
      "Prototype Note (Teacher Review Pending): Undo +a by subtracting a; undo -a by adding a; undo multiplying by a (a != 0) by dividing by a; undo dividing by a by multiplying by a.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(6),
    conceptCode: "LE-03",
    title: "[Prototype] Worked Example: Negative Coefficients",
    description:
      "Prototype-authored worked example requiring teacher review. Solves -4x = 24 step by step.",
    resourceType: "WORKED_EXAMPLE",
    contentOrUrl:
      "Prototype Worked Example (Teacher Review Pending): To solve -4x = 24, divide both sides by -4: x = 24 / (-4) = -6. Check: (-4)(-6) = 24.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(7),
    conceptCode: "LE-04",
    title: "[Prototype] Transposition & Two-Step Equation Strategy",
    description:
      "Prototype-authored note requiring teacher review. Shows how to isolate the variable term first, then divide.",
    resourceType: "ARTICLE",
    contentOrUrl:
      "Prototype Note (Teacher Review Pending): For ax + b = c, first transpose b to the RHS (ax = c - b), then divide both sides by a (x = (c - b)/a). Remember signs flip when transposing across '='.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(8),
    conceptCode: "LE-04",
    title: "[Prototype] Worked Example: Variables on Both Sides",
    description:
      "Prototype-authored worked example requiring teacher review. Solves 5x + 2 = 3x + 12.",
    resourceType: "WORKED_EXAMPLE",
    contentOrUrl:
      "Prototype Worked Example (Teacher Review Pending): 5x + 2 = 3x + 12 => 5x - 3x = 12 - 2 => 2x = 10 => x = 5.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(9),
    conceptCode: "LE-05",
    title: "[Prototype] Expanding Brackets & Handling Minus Signs",
    description:
      "Prototype-authored note requiring teacher review. Highlights a(b + c) = ab + ac and -(x - y) = -x + y.",
    resourceType: "ARTICLE",
    contentOrUrl:
      "Prototype Note (Teacher Review Pending): Multiply the outside factor by every term inside the bracket. When a minus sign precedes a bracket, flip the sign of every term inside.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(10),
    conceptCode: "LE-05",
    title: "[Prototype] Worked Example: 3(x - 2) - 2(x - 1) = 4",
    description:
      "Prototype-authored worked example requiring teacher review. Demonstrates careful bracket expansion.",
    resourceType: "WORKED_EXAMPLE",
    contentOrUrl:
      "Prototype Worked Example (Teacher Review Pending): 3(x - 2) - 2(x - 1) = 4 => 3x - 6 - 2x + 2 = 4 => x - 4 = 4 => x = 8.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(11),
    conceptCode: "LE-06",
    title: "[Prototype] Checking Roots by LHS = RHS Substitution",
    description:
      "Prototype-authored note requiring teacher review. Explains how to verify any candidate root.",
    resourceType: "ARTICLE",
    contentOrUrl:
      "Prototype Note (Teacher Review Pending): Substitute the candidate value for x into LHS and RHS separately. It is a root only if LHS = RHS. Always-true equations (0 = 0) have infinitely many solutions; false statements (3 = 5) have no solution.",
    language: "bn-en",
  },
  {
    id: makeResourceUuid(12),
    conceptCode: "LE-06",
    title: "[Prototype] Worked Example: Verifying x = 4 in 2(x + 1) = 3x - 2",
    description:
      "Prototype-authored worked example requiring teacher review. Evaluates LHS and RHS independently.",
    resourceType: "WORKED_EXAMPLE",
    contentOrUrl:
      "Prototype Worked Example (Teacher Review Pending): For x = 4: LHS = 2(4 + 1) = 10; RHS = 3(4) - 2 = 10. Since LHS = RHS, x = 4 is verified.",
    language: "bn-en",
  },
];
