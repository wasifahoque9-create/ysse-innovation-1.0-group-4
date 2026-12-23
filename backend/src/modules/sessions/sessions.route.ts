import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  createSession,
  getNextQuestion,
  submitAnswer,
} from "./sessions.controller";

const router = Router();

router.post("/", auth("student"), createSession);
router.get("/:id/next-question", auth("student"), getNextQuestion);
router.post("/:id/answers", auth("student"), submitAnswer);

export const sessionsRoute = router;
