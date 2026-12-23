import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import errorMiddleware from "./middleware/error.middleware";
import { authRoute } from "./modules/auth/auth.route";
import { catalogRoute } from "./modules/catalog/catalog.route";
import { healthRoute } from "./modules/health/health.route";
import { sessionsRoute } from "./modules/sessions/sessions.route";
import { studentsRoute } from "./modules/students/students.route";
import { teacherRoute } from "./modules/teacher/teacher.route";

const app: Application = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/v1/health", healthRoute);
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/catalog", catalogRoute);
app.use("/api/v1/sessions", sessionsRoute);
app.use("/api/v1/students", studentsRoute);
app.use("/api/v1/teacher", teacherRoute);

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "LearnX Intelligence API is running",
  });
});

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use(errorMiddleware);

export default app;
