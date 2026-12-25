import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  createQuestionHandler,
  deleteQuestionHandler,
  getQuestionDetails,
  listQuestions,
  setQuestionStatusHandler,
  updateQuestionHandler,
} from "./questions.controller";

const router = Router();

// Question Bank Management — all require TEACHER or ADMIN role
router.get(
  "/questions",
  auth("TEACHER", "ADMIN"),
  listQuestions,
);
router.post(
  "/courses/:courseId/questions",
  auth("TEACHER", "ADMIN"),
  createQuestionHandler,
);
router.get(
  "/questions/:questionId",
  auth("TEACHER", "ADMIN"),
  getQuestionDetails,
);
router.patch(
  "/questions/:questionId",
  auth("TEACHER", "ADMIN"),
  updateQuestionHandler,
);
router.delete(
  "/questions/:questionId",
  auth("TEACHER", "ADMIN"),
  deleteQuestionHandler,
);
router.patch(
  "/questions/:questionId/status",
  auth("TEACHER", "ADMIN"),
  setQuestionStatusHandler,
);

export const questionsRoute = router;
