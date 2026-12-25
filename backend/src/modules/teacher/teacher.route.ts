import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  approveTeacherResource,
  createTeacherResourceHandler,
  getOverview,
  getPendingResources,
  getResourceDetails,
  rejectTeacherResource,
} from "./teacher.controller";

const router = Router();

router.get("/overview", auth("TEACHER", "ADMIN"), getOverview);
router.post("/resources", auth("TEACHER", "ADMIN"), createTeacherResourceHandler);
router.get("/resources/pending", auth("TEACHER", "ADMIN"), getPendingResources);
router.get("/resources/:resourceId", auth("TEACHER", "ADMIN"), getResourceDetails);
router.patch(
  "/resources/:resourceId/approve",
  auth("TEACHER", "ADMIN"),
  approveTeacherResource,
);
router.patch(
  "/resources/:resourceId/reject",
  auth("TEACHER", "ADMIN"),
  rejectTeacherResource,
);

export const teacherRoute = router;
