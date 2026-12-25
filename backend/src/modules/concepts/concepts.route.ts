import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  createConceptHandler,
  deleteConceptHandler,
  getCourseConceptsTeacher,
  setConceptPrerequisitesHandler,
  updateConceptHandler,
} from "./concepts.controller";

const router = Router();

// Concept Management — all require TEACHER or ADMIN role
router.post(
  "/courses/:courseId/concepts",
  auth("TEACHER"),
  createConceptHandler,
);
router.patch(
  "/concepts/:conceptId",
  auth("TEACHER"),
  updateConceptHandler,
);
router.delete(
  "/concepts/:conceptId",
  auth("TEACHER"),
  deleteConceptHandler,
);
router.put(
  "/concepts/:conceptId/prerequisites",
  auth("TEACHER"),
  setConceptPrerequisitesHandler,
);

// Teacher can view all concepts (including inactive) for a course
router.get(
  "/courses/:courseId/concepts",
  auth("TEACHER"),
  getCourseConceptsTeacher,
);

export const conceptsRoute = router;
