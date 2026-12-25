import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import { getMe, login, register, updateMe } from "./auth.controller";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", auth(), getMe);
router.patch("/me", auth(), updateMe);

export const authRoute = router;
