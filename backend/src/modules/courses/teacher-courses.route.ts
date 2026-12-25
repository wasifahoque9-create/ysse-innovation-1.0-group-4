import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  createCourse,
  deleteCourse,
  getCourseDetails,
  getTeacherCourses,
  updateCourse,
} from "./teacher-courses.controller";

const router = Router();

// Teacher Course Management — all require TEACHER or ADMIN role
router.post("/", auth("TEACHER", "ADMIN"), createCourse);
router.get("/", auth("TEACHER", "ADMIN"), getTeacherCourses);
router.get("/:courseId", auth("TEACHER", "ADMIN"), getCourseDetails);
router.patch("/:courseId", auth("TEACHER", "ADMIN"), updateCourse);
router.delete("/:courseId", auth("TEACHER", "ADMIN"), deleteCourse);

export const teacherCoursesRoute = router;
