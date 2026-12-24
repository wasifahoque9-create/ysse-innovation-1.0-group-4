import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { getMyMastery } from "./mastery.controller";

const router = Router();

router.get("/", auth("STUDENT"), getMyMastery);

export const masteryRoute = router;
