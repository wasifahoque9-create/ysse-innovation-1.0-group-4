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
  auth("TEACHER"),
  listAssessments,
);
router.post(
  "/courses/:courseId/assessments",
  auth("TEACHER"),
  createAssessmentHandler,
);
router.patch(
  "/assessments/:assessmentId",
  auth("TEACHER"),
  updateAssessmentHandler,
);
router.delete(
  "/assessments/:assessmentId",
  auth("TEACHER"),
  deleteAssessmentHandler,
);

export const teacherAssessmentsRoute = router;
