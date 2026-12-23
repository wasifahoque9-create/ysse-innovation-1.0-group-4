import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  getAnalytics,
  postRecommendationReview,
} from "./teacher.controller";

const router = Router();

router.get("/classes/:id/analytics", auth("teacher"), getAnalytics);
router.post(
  "/recommendations/:id/review",
  auth("teacher"),
  postRecommendationReview,
);

export const teacherRoute = router;
