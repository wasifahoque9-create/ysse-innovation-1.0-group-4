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
  auth("TEACHER", "ADMIN"),
  createConceptHandler,
);
router.patch(
  "/concepts/:conceptId",
  auth("TEACHER", "ADMIN"),
  updateConceptHandler,
);
router.delete(
  "/concepts/:conceptId",
  auth("TEACHER", "ADMIN"),
  deleteConceptHandler,
);
router.put(
  "/concepts/:conceptId/prerequisites",
  auth("TEACHER", "ADMIN"),
  setConceptPrerequisitesHandler,
);

// Teacher can view all concepts (including inactive) for a course
router.get(
  "/courses/:courseId/concepts",
  auth("TEACHER", "ADMIN"),
  getCourseConceptsTeacher,
);

export const conceptsRoute = router;
