import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import {
  getLearningPath,
  getRecommendations,
} from "./recommendations.controller";

const router = Router();

router.get("/", auth("STUDENT"), getRecommendations);
router.get("/learning-path", auth("STUDENT"), getLearningPath);

export const recommendationsRoute = router;
