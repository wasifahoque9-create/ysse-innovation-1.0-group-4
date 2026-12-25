import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { getMyIntelligence, getMyMastery } from "./mastery.controller";

const router = Router();

router.get("/", auth("STUDENT"), getMyMastery);
router.get("/intelligence", auth("STUDENT"), getMyIntelligence);

export const masteryRoute = router;
