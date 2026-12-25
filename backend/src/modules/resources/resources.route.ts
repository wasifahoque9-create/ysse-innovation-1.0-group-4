import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { getResourceById, getResources } from "./resources.controller";

const router = Router();

router.get("/", auth("STUDENT", "TEACHER"), getResources);
router.get("/:resourceId", auth("STUDENT", "TEACHER"), getResourceById);

export const resourcesRoute = router;
