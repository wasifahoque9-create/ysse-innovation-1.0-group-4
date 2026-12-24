import { Router } from "express";
import {
  getCourseById,
  getCourseConcepts,
  getCourses,
} from "./courses.controller";

const router = Router();

router.get("/", getCourses);
router.get("/:courseId", getCourseById);
router.get("/:courseId/concepts", getCourseConcepts);

export const coursesRoute = router;
