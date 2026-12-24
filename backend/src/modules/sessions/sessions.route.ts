import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  getNextQuestion,
  getResults,
  getSession,
  submitAnswer,
} from "./sessions.controller";

const router = Router();

router.get("/:sessionId", auth("STUDENT"), getSession);
router.get("/:sessionId/next-question", auth("STUDENT"), getNextQuestion);
router.post("/:sessionId/answers", auth("STUDENT"), submitAnswer);
router.get("/:sessionId/results", auth("STUDENT"), getResults);

export const sessionsRoute = router;
