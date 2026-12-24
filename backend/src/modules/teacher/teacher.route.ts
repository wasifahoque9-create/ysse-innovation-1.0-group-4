import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  approveTeacherResource,
  getOverview,
  getPendingResources,
  getResourceDetails,
  rejectTeacherResource,
} from "./teacher.controller";

const router = Router();

router.get("/overview", auth("TEACHER"), getOverview);
router.get("/resources/pending", auth("TEACHER"), getPendingResources);
router.get("/resources/:resourceId", auth("TEACHER"), getResourceDetails);
router.patch(
  "/resources/:resourceId/approve",
  auth("TEACHER"),
  approveTeacherResource,
);
router.patch(
  "/resources/:resourceId/reject",
  auth("TEACHER"),
  rejectTeacherResource,
);

export const teacherRoute = router;
