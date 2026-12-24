import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { getPerformancePrediction } from "./predictions.controller";

const router = Router();

router.get("/performance", auth("STUDENT"), getPerformancePrediction);

export const predictionsRoute = router;
