import { makeConceptUuid } from "./constants";

export interface SeedConcept {
  id: string;
  code: string;
  title: string;
  description: string;
  learningObjective: string;
  orderIndex: number;
  priorityWeight: number;
  prerequisites: string[];
}

export const PILOT_CONCEPTS: SeedConcept[] = [
  {
    id: makeConceptUuid(1),
    code: "LE-01",
    title: "Variables, Coefficients, and Algebraic Expressions",
    description:
      "Identify variables, coefficients, constants, and linear expressions in one variable.",
    learningObjective:
      "Distinguish linear equations in one variable from non-linear or multi-variable expressions.",
    orderIndex: 1,
    priorityWeight: 1.0,
    prerequisites: [],
  },
  {
    id: makeConceptUuid(2),
    code: "LE-02",
    title: "Equality and Equivalent Equations",
    description:
      "Understand balance of an equation and how adding, subtracting, multiplying, or dividing both sides by a non-zero number preserves equality.",
    learningObjective:
      "Identify equivalent transformations that keep the solution set unchanged.",
    orderIndex: 2,
    priorityWeight: 1.05,
    prerequisites: ["LE-01"],
  },
  {
    id: makeConceptUuid(3),
    code: "LE-03",
    title: "Solving One-Step Linear Equations",
    description:
      "Solve equations of the form x + a = b, x - a = b, ax = b, and x/a = b using inverse operations.",
    learningObjective:
      "Find the exact value of x in one-step linear equations involving integers and negative signs.",
    orderIndex: 3,
    priorityWeight: 1.1,
    prerequisites: ["LE-02"],
  },
  {
    id: makeConceptUuid(4),
    code: "LE-04",
    title: "Solving Two-Step Linear Equations",
    description:
      "Solve equations of the form ax + b = c and ax + b = cx + d by isolating the variable term and dividing by the coefficient.",
    learningObjective:
      "Apply transposition and inverse operations in sequence to solve two-step linear equations.",
    orderIndex: 4,
    priorityWeight: 1.2,
    prerequisites: ["LE-03"],
  },
  {
    id: makeConceptUuid(5),
    code: "LE-05",
    title: "Linear Equations Involving Brackets",
    description:
      "Expand brackets using the distributive property and handle sign changes before solving linear equations.",
    learningObjective:
      "Correctly expand a(bx + c) and negative signs outside parentheses before combining like terms.",
    orderIndex: 5,
    priorityWeight: 1.25,
    prerequisites: ["LE-04"],
  },
  {
    id: makeConceptUuid(6),
    code: "LE-06",
    title: "Verifying Solutions and Checking Roots",
    description:
      "Substitute a candidate value into the left-hand side (LHS) and right-hand side (RHS) to verify whether it is a valid root.",
    learningObjective:
      "Verify solutions by substitution and identify equations with no solution or infinitely many solutions.",
    orderIndex: 6,
    priorityWeight: 1.15,
    prerequisites: ["LE-03", "LE-05"],
  },
];
