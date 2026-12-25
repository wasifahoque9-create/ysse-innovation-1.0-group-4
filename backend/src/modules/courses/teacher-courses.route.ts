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
router.post("/", auth("TEACHER"), createCourse);
router.get("/", auth("TEACHER"), getTeacherCourses);
router.get("/:courseId", auth("TEACHER"), getCourseDetails);
router.patch("/:courseId", auth("TEACHER"), updateCourse);
router.delete("/:courseId", auth("TEACHER"), deleteCourse);

export const teacherCoursesRoute = router;
