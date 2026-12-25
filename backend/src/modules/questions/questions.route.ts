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
  auth("TEACHER"),
  listQuestions,
);
router.post(
  "/courses/:courseId/questions",
  auth("TEACHER"),
  createQuestionHandler,
);
router.get(
  "/questions/:questionId",
  auth("TEACHER"),
  getQuestionDetails,
);
router.patch(
  "/questions/:questionId",
  auth("TEACHER"),
  updateQuestionHandler,
);
router.delete(
  "/questions/:questionId",
  auth("TEACHER"),
  deleteQuestionHandler,
);
router.patch(
  "/questions/:questionId/status",
  auth("TEACHER"),
  setQuestionStatusHandler,
);

export const questionsRoute = router;
