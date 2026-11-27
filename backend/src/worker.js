require("dotenv").config();

const connectDB = require("./config/db");
const { getRedisConnection } = require("./jobs/connection");
const { startFollowUpWorker } = require("./jobs/workers/followUp.worker");

const start = async () => {
  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI is required for the worker");
    process.exit(1);
  }

  if (!getRedisConnection()) {
    console.error(
      "Redis is required for the worker. Set REDIS_URL or REDIS_HOST."
    );
    process.exit(1);
  }

  await connectDB();

  const worker = startFollowUpWorker();

  console.log("Follow-up worker started");

  const shutdown = async (signal) => {
    console.log(`Received ${signal}; shutting down worker...`);
    try {
      await worker.close();
    } catch (error) {
      console.error("Worker shutdown error:", error.message);
    }
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

start().catch((error) => {
  console.error("Worker failed to start:", error.message);
  process.exit(1);
});
