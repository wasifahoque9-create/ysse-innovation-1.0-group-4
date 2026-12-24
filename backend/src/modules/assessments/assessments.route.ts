import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { createSession } from "../sessions/sessions.controller";
import { getAssessments } from "./assessments.controller";

const router = Router();

router.get("/", getAssessments);
router.post("/:assessmentId/sessions", auth("STUDENT"), createSession);

export const assessmentsRoute = router;
