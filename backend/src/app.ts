import cors from "cors";
import express, {
  type Application,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import config from "./config";
import { getBetterAuthBundle } from "./lib/auth";
import errorMiddleware from "./middleware/error.middleware";
import { AppError } from "./utils/AppError";
import { assessmentsRoute } from "./modules/assessments/assessments.route";
import { authRoute } from "./modules/auth/auth.route";
import { coursesRoute } from "./modules/courses/courses.route";
import { healthRoute } from "./modules/health/health.route";
import { masteryRoute } from "./modules/mastery/mastery.route";
import { predictionsRoute } from "./modules/predictions/predictions.route";
import { recommendationsRoute } from "./modules/recommendations/recommendations.route";
import { resourcesRoute } from "./modules/resources/resources.route";
import { sessionsRoute } from "./modules/sessions/sessions.route";
import { teacherRoute } from "./modules/teacher/teacher.route";
import { teacherCoursesRoute } from "./modules/courses/teacher-courses.route";
import { conceptsRoute } from "./modules/concepts/concepts.route";
import { questionsRoute } from "./modules/questions/questions.route";
import { teacherAssessmentsRoute } from "./modules/assessments/teacher-assessments.route";

const app: Application = express();

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || config.cors_origins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError(403, "Origin not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.all(
  "/api/auth/*splat",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { handler } = await getBetterAuthBundle();
      await handler(req, res);
    } catch (err) {
      next(err);
    }
  },
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/v1/health", healthRoute);
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/courses", coursesRoute);
app.use("/api/v1/assessments", assessmentsRoute);
app.use("/api/v1/sessions", sessionsRoute);
app.use("/api/v1/mastery", masteryRoute);
app.use("/api/v1/recommendations", recommendationsRoute);
app.use("/api/v1/resources", resourcesRoute);
app.use("/api/v1/teacher", teacherRoute);
app.use("/api/v1/teacher/courses", teacherCoursesRoute);
app.use("/api/v1/teacher", conceptsRoute);
app.use("/api/v1/teacher", questionsRoute);
app.use("/api/v1/teacher", teacherAssessmentsRoute);
app.use("/api/v1/predictions", predictionsRoute);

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
