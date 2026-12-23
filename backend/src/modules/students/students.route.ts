import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { getMyMastery, getMyRecommendations } from "./students.controller";

const router = Router();

router.get("/me/mastery", auth("student"), getMyMastery);
router.get("/me/recommendations", auth("student"), getMyRecommendations);

export const studentsRoute = router;
