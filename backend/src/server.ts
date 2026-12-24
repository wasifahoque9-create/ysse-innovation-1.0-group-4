import app from "./app";
import config from "./config";
import { connectDB, disconnectDB } from "./db";

const main = async () => {
  await connectDB();

  const server = app.listen(config.port, () => {
    console.log(`LearnX Intelligence server listening on port ${config.port}`);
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
