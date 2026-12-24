import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { getMe, login, register } from "./auth.controller";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", auth(), getMe);

export const authRoute = router;
