import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { getResourceById, getResources } from "./resources.controller";

const router = Router();

router.get("/", auth("STUDENT", "TEACHER", "ADMIN"), getResources);
router.get("/:resourceId", auth("STUDENT", "TEACHER", "ADMIN"), getResourceById);

export const resourcesRoute = router;
