import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  createAssessmentHandler,
  deleteAssessmentHandler,
  getAssessmentDetails,
  listAssessments,
  updateAssessmentHandler,
} from "./teacher-assessments.controller";

const router = Router();

// Teacher Assessment Management — all require TEACHER or ADMIN role
router.get(
  "/assessments",
  auth("TEACHER", "ADMIN"),
  listAssessments,
);
router.post(
  "/courses/:courseId/assessments",
  auth("TEACHER", "ADMIN"),
  createAssessmentHandler,
);
router.patch(
  "/assessments/:assessmentId",
  auth("TEACHER", "ADMIN"),
  updateAssessmentHandler,
);
router.delete(
  "/assessments/:assessmentId",
  auth("TEACHER", "ADMIN"),
  deleteAssessmentHandler,
);

export const teacherAssessmentsRoute = router;
