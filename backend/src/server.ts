import app from "./app";
import config, { validateRequiredConfig } from "./config";
import { connectDB, disconnectDB } from "./db";

const main = async () => {
  validateRequiredConfig();
  await connectDB();

  const server = app.listen(config.port, "0.0.0.0", () => {
    console.log(
      `LearnX Intelligence server listening on http://0.0.0.0:${config.port}`,
    );
  });

  const shutdown = async () => {
    await disconnectDB();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
};

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
