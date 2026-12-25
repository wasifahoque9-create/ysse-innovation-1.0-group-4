import { apiRequest } from "./api-client";

export type UserRole = "STUDENT" | "TEACHER" | "ADMIN";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type AssessmentType = "DIAGNOSTIC" | "PRACTICE";
export type SessionStatus = "ACTIVE" | "COMPLETED" | "ABANDONED";
export type ConfidenceStatus =
  | "NOT_ASSESSED"
  | "INSUFFICIENT_EVIDENCE"
  | "PROVISIONAL_ESTIMATE"
  | "HIGHER_CONFIDENCE";
export type ResourceType =
  | "ARTICLE"
  | "WORKED_EXAMPLE"
  | "VIDEO_LINK"
  | "EXERCISE_SHEET";
export type ResourceReviewStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "ARCHIVED";

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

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

export interface AssessmentDto {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  type: AssessmentType;
  maxItems: number;
}

export interface SessionDto {
  id: string;
  assessmentId: string;
  status: SessionStatus;
  maxItems: number;
  attemptedCount: number;
  remainingCount: number;
  currentQuestionId: string | null;
  startedAt: string;
  completedAt: string | null;
  assessment: {
    id: string;
    title: string;
    type: AssessmentType;
    courseId: string;
  };
}

export interface DeliveredQuestionDto {
  id: string;
  questionType: "MCQ" | "SHORT_ANSWER";
  difficulty: Difficulty;
  stem: string;
  options: Array<{ id: string; text: string }>;
  conceptIds: string[];
}

export interface SubmitAnswerResponse {
  attemptId: string;
  questionId: string;
  attemptOrder: number;
  isCorrect: boolean;
  reviewStatus: "PENDING" | "CORRECT" | "INCORRECT";
  explanation: string;
  responseTimeMs: number | null;
  submittedAt: string;
  sessionStatus: SessionStatus;
  progress: {
    attemptedCount: number;
    maxItems: number;
    remainingCount: number;
  };
  masteryUpdates: Array<{
    conceptId: string;
    code: string;
    title: string;
    priorKnown: number;
    nextKnown: number;
    attemptCount: number;
    confidenceStatus: ConfidenceStatus;
    parameterSource: string;
  }>;
}

export interface SessionResultsDto {
  sessionId: string;
  status: SessionStatus;
  assessment: {
    id: string;
    title: string;
    type: AssessmentType;
    maxItems: number;
    courseId: string;
  };
  summary: {
    maxItems: number;
    attemptedCount: number;
    remainingCount: number;
    correctCount: number;
    scorePercentage: number;
  };
  startedAt: string;
  completedAt: string | null;
  attempts: Array<{
    id: string;
    attemptOrder: number;
    questionId: string;
    stem: string;
    difficulty: Difficulty;
    submittedAnswer: { selectedOption?: string };
    isCorrect: boolean;
    reviewStatus: "PENDING" | "CORRECT" | "INCORRECT";
    explanation: string;
    responseTimeMs: number | null;
    submittedAt: string;
  }>;
}

export interface StudentConceptMasteryDto {
  conceptId: string;
  courseId: string;
  code: string;
  title: string;
  orderIndex: number;
  pKnown: number;
  attemptCount: number;
  confidenceStatus: ConfidenceStatus;
  isInsufficientEvidence: boolean;
  parameterSource: string;
  lastUpdatedAt: string | null;
}

export interface RecommendationDto {
  resource: {
    id: string;
    title: string;
    description: string | null;
    resourceType: ResourceType;
    contentOrUrl: string;
    language: string;
    reviewedAt: string | null;
  };
  concept: {
    id: string;
    courseId: string;
    code: string;
    title: string;
    orderIndex: number;
    pKnown: number;
    attemptCount: number;
    confidenceStatus: ConfidenceStatus;
  };
  reason: string;
}

export interface LearningPathStepDto {
  conceptId: string;
  order: number;
  prerequisiteIds: string[];
  masteryProbability: number | null;
  reason: string;
}

export interface ApprovedResourceDto {
  id: string;
  title: string;
  description: string | null;
  resourceType: ResourceType;
  contentOrUrl: string;
  language: string;
  reviewedAt: string | null;
  concepts: Array<{
    id: string;
    courseId: string;
    code: string;
    title: string;
  }>;
}

export interface PerformancePredictionDto {
  evidenceStatus: "NOT_ASSESSED" | "INSUFFICIENT_DATA" | "PROVISIONAL";
  recordCount: number;
  predictedNormalizedScore: number | null;
  predictedPercentage: number | null;
  method: string;
  disclaimer: string;
  history: Array<{
    assessmentId: string;
    sessionId: string;
    assessmentTitle: string;
    assessmentType: AssessmentType;
    score: number;
    maxScore: number;
    normalizedScore: number;
    completedAt: string;
  }>;
}

export interface TeacherResourceDto {
  id: string;
  title: string;
  description: string | null;
  resourceType: ResourceType;
  contentOrUrl: string;
  language: string;
  reviewStatus: ResourceReviewStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  concepts: Array<{
    id: string;
    courseId: string;
    code: string;
    title: string;
  }>;
}

export interface TeacherOverviewDto {
  courses: Array<{
    id: string;
    title: string;
    classLevel: string;
    subject: string;
    activeConceptCount: number;
    activeQuestionCount: number;
  }>;
  resourceReviewCounts: Record<string, number>;
}

export interface TeacherCourseDto {
  id: string;
  title: string;
  description: string | null;
  classLevel: string;
  subject: string;
  curriculum: string;
  language: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    concepts: number;
    questions: number;
    assessments: number;
  };
}

export interface TeacherQuestionDto {
  id: string;
  courseId: string;
  questionType: "MCQ" | "SHORT_ANSWER";
  difficulty: Difficulty;
  stem: string;
  options: Array<{ id: string; text: string }>;
  answerKey: string;
  explanation: string;
  status: "DRAFT" | "ACTIVE" | "RETIRED";
  irtA: number;
  irtB: number;
  parameterSource: string;
  createdAt: string;
  updatedAt: string;
  concepts: Array<{ id: string; conceptId: string; weight: number }>;
}

export interface TeacherAssessmentDto {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  type: AssessmentType;
  maxItems: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  questions: Array<{ id: string; questionId: string; orderIndex: number }>;
  concepts: Array<{ id: string; conceptId: string }>;
}

export interface TeacherConceptDto {
  id: string;
  courseId: string;
  code: string;
  title: string;
  description: string;
  learningObjective: string | null;
  orderIndex: number;
  isActive: boolean;
  prerequisiteConceptIds: string[];
  createdAt: string;
}

export const authApi = {
  register: (body: { name: string; email: string; password: string }) =>
    apiRequest<{ user: UserDto; token: string }>("/auth/register", {
      method: "POST",
      body,
      auth: false,
    }),
  login: (body: { email: string; password: string }) =>
    apiRequest<{ user: UserDto; token: string }>("/auth/login", {
      method: "POST",
      body,
      auth: false,
    }),
  me: () => apiRequest<{ user: UserDto }>("/auth/me"),
  updateProfile: (body: { name?: string; email?: string }) =>
    apiRequest<{ user: UserDto }>("/auth/me", {
      method: "PATCH",
      body,
    }),
};

export const coursesApi = {
  list: () => apiRequest<{ courses: CourseDto[] }>("/courses", { auth: false }),
  getById: (courseId: string) =>
    apiRequest<{ course: CourseDto }>(`/courses/${courseId}`, { auth: false }),
  getConcepts: (courseId: string) =>
    apiRequest<{ concepts: ConceptDto[] }>(`/courses/${courseId}/concepts`, {
      auth: false,
    }),
};

export const assessmentsApi = {
  list: (courseId?: string) =>
    apiRequest<{ assessments: AssessmentDto[] }>("/assessments", {
      query: { courseId },
      auth: false,
    }),
  createSession: (assessmentId: string) =>
    apiRequest<{ session: SessionDto }>(
      `/assessments/${assessmentId}/sessions`,
      { method: "POST" },
    ),
};

export const sessionsApi = {
  get: (sessionId: string) =>
    apiRequest<{ session: SessionDto }>(`/sessions/${sessionId}`),
  nextQuestion: (sessionId: string) =>
    apiRequest<{
      sessionId: string;
      progress: {
        attemptedCount: number;
        maxItems: number;
        remainingCount: number;
      };
      question: DeliveredQuestionDto;
    }>(`/sessions/${sessionId}/next-question`),
  submitAnswer: (
    sessionId: string,
    body: {
      questionId: string;
      selectedOption: string;
      responseTimeMs?: number;
    },
  ) =>
    apiRequest<SubmitAnswerResponse>(`/sessions/${sessionId}/answers`, {
      method: "POST",
      body,
    }),
  results: (sessionId: string) =>
    apiRequest<SessionResultsDto>(`/sessions/${sessionId}/results`),
};

export const masteryApi = {
  list: (courseId?: string) =>
    apiRequest<{ mastery: StudentConceptMasteryDto[] }>("/mastery", {
      query: { courseId },
    }),
};

export const recommendationsApi = {
  list: (courseId?: string) =>
    apiRequest<{ recommendations: RecommendationDto[] }>("/recommendations", {
      query: { courseId },
    }),
  learningPath: (courseId?: string) =>
    apiRequest<{ learningPath: LearningPathStepDto[] }>(
      "/recommendations/learning-path",
      { query: { courseId } },
    ),
};

export const resourcesApi = {
  list: (filters?: { courseId?: string; conceptId?: string }) =>
    apiRequest<{ resources: ApprovedResourceDto[] }>("/resources", {
      query: filters,
    }),
  getById: (resourceId: string) =>
    apiRequest<{ resource: ApprovedResourceDto }>(`/resources/${resourceId}`),
};

export const predictionsApi = {
  performance: (courseId?: string) =>
    apiRequest<{ prediction: PerformancePredictionDto }>(
      "/predictions/performance",
      { query: { courseId } },
    ),
};

export const teacherApi = {
  overview: () => apiRequest<TeacherOverviewDto>("/teacher/overview"),
  listCourses: () =>
    apiRequest<{ courses: TeacherCourseDto[] }>("/teacher/courses"),
  createCourse: (body: {
    title: string;
    description?: string | null;
    classLevel: string;
    subject: string;
    curriculum?: string | null;
    language?: string | null;
    isPublished?: boolean;
  }) =>
    apiRequest<{ course: TeacherCourseDto }>("/teacher/courses", {
      method: "POST",
      body,
    }),
  updateCourse: (
    courseId: string,
    body: {
      title?: string;
      description?: string | null;
      classLevel?: string;
      subject?: string;
      curriculum?: string | null;
      language?: string | null;
      isPublished?: boolean;
    },
  ) =>
    apiRequest<{ course: TeacherCourseDto }>(`/teacher/courses/${courseId}`, {
      method: "PATCH",
      body,
    }),
  deleteCourse: (courseId: string) =>
    apiRequest<void>(`/teacher/courses/${courseId}`, { method: "DELETE" }),
  listCourseConcepts: (courseId: string) =>
    apiRequest<{ concepts: TeacherConceptDto[] }>(
      `/teacher/courses/${courseId}/concepts`,
    ),
  listQuestions: (filters?: {
    courseId?: string;
    conceptId?: string;
    difficulty?: string;
    status?: string;
  }) =>
    apiRequest<{ questions: TeacherQuestionDto[] }>("/teacher/questions", {
      query: filters,
    }),
  createQuestion: (
    courseId: string,
    body: {
      questionType: "MCQ" | "SHORT_ANSWER";
      difficulty: Difficulty;
      stem: string;
      options: Array<{ id: string; text: string }>;
      answerKey: string;
      explanation: string;
      status?: "DRAFT" | "ACTIVE" | "RETIRED";
      conceptIds: string[];
    },
  ) =>
    apiRequest<{ question: TeacherQuestionDto }>(
      `/teacher/courses/${courseId}/questions`,
      { method: "POST", body },
    ),
  updateQuestion: (
    questionId: string,
    body: {
      questionType?: "MCQ" | "SHORT_ANSWER";
      difficulty?: Difficulty;
      stem?: string;
      options?: Array<{ id: string; text: string }>;
      answerKey?: string;
      explanation?: string;
      status?: "DRAFT" | "ACTIVE" | "RETIRED";
      conceptIds?: string[];
    },
  ) =>
    apiRequest<{ question: TeacherQuestionDto }>(
      `/teacher/questions/${questionId}`,
      { method: "PATCH", body },
    ),
  setQuestionStatus: (
    questionId: string,
    status: "DRAFT" | "ACTIVE" | "RETIRED",
  ) =>
    apiRequest<{ question: TeacherQuestionDto }>(
      `/teacher/questions/${questionId}/status`,
      { method: "PATCH", body: { status } },
    ),
  deleteQuestion: (questionId: string) =>
    apiRequest<void>(`/teacher/questions/${questionId}`, { method: "DELETE" }),
  listAssessments: () =>
    apiRequest<{ assessments: TeacherAssessmentDto[] }>("/teacher/assessments"),
  createAssessment: (
    courseId: string,
    body: {
      title: string;
      description?: string | null;
      type: AssessmentType;
      maxItems: number;
      questionIds: string[];
      conceptIds?: string[];
      isPublished?: boolean;
    },
  ) =>
    apiRequest<{ assessment: TeacherAssessmentDto }>(
      `/teacher/courses/${courseId}/assessments`,
      { method: "POST", body },
    ),
  updateAssessment: (
    assessmentId: string,
    body: {
      title?: string;
      description?: string | null;
      type?: AssessmentType;
      maxItems?: number;
      questionIds?: string[];
      conceptIds?: string[];
      isPublished?: boolean;
    },
  ) =>
    apiRequest<{ assessment: TeacherAssessmentDto }>(
      `/teacher/assessments/${assessmentId}`,
      { method: "PATCH", body },
    ),
  deleteAssessment: (assessmentId: string) =>
    apiRequest<void>(`/teacher/assessments/${assessmentId}`, {
      method: "DELETE",
    }),
  createResource: (body: {
    title: string;
    description?: string | null;
    resourceType: ResourceType;
    contentOrUrl: string;
    language?: string;
    conceptIds?: string[];
  }) =>
    apiRequest<{ resource: TeacherResourceDto }>("/teacher/resources", {
      method: "POST",
      body,
    }),
  pendingResources: () =>
    apiRequest<{ resources: TeacherResourceDto[] }>(
      "/teacher/resources/pending",
    ),
  getResource: (resourceId: string) =>
    apiRequest<{ resource: TeacherResourceDto }>(
      `/teacher/resources/${resourceId}`,
    ),
  approveResource: (resourceId: string) =>
    apiRequest<{ resource: TeacherResourceDto }>(
      `/teacher/resources/${resourceId}/approve`,
      { method: "PATCH" },
    ),
  rejectResource: (resourceId: string, reason: string) =>
    apiRequest<{ resource: TeacherResourceDto }>(
      `/teacher/resources/${resourceId}/reject`,
      { method: "PATCH", body: { reason } },
    ),
  createConcept: (courseId: string, body: {
    code: string;
    title: string;
    description: string;
    learningObjective?: string | null;
    orderIndex?: number;
    priorityWeight?: number;
    isActive?: boolean;
  }) =>
    apiRequest<{ concept: TeacherConceptDto }>(
      `/teacher/courses/${courseId}/concepts`,
      { method: "POST", body },
    ),
  updateConcept: (conceptId: string, body: {
    code?: string;
    title?: string;
    description?: string;
    learningObjective?: string | null;
    orderIndex?: number;
    priorityWeight?: number;
    isActive?: boolean;
  }) =>
    apiRequest<{ concept: TeacherConceptDto }>(
      `/teacher/concepts/${conceptId}`,
      { method: "PATCH", body },
    ),
  deleteConcept: (conceptId: string) =>
    apiRequest<void>(`/teacher/concepts/${conceptId}`, {
      method: "DELETE",
    }),
  setConceptPrerequisites: (conceptId: string, body: {
    prerequisiteConceptIds: string[];
  }) =>
    apiRequest<{ concept: TeacherConceptDto }>(
      `/teacher/concepts/${conceptId}/prerequisites`,
      { method: "PUT", body },
    ),
};
