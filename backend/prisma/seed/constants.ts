export const PILOT_IDS = {
  course: "10000000-0000-4000-8000-000000000001",
  diagnosticAssessment: "20000000-0000-4000-8000-000000000001",
  practiceAssessment: "20000000-0000-4000-8000-000000000002",
  teacherClass: "30000000-0000-4000-8000-000000000001",
} as const;

export const makeConceptUuid = (index: number): string =>
  `40000000-0000-4000-8000-${String(index).padStart(12, "0")}`;

export const makeQuestionUuid = (index: number): string =>
  `50000000-0000-4000-8000-${String(index).padStart(12, "0")}`;

export const makeResourceUuid = (index: number): string =>
  `60000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
