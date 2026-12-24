import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { getRecommendations } from "./recommendations.controller";

const router = Router();

router.get("/", auth("STUDENT"), getRecommendations);

export const recommendationsRoute = router;
