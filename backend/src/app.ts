import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import errorMiddleware from "./middleware/error.middleware";
import { healthRoute } from "./modules/health/health.route";

const app: Application = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/v1/health", healthRoute);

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
