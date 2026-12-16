import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../../app.js";

process.env.ADMIN_TOKEN = "e2e-only-admin-token";
process.env.CLIENT_URL = "http://127.0.0.1:4173";
process.env.MONGO_URI = "";

const mongo = await MongoMemoryServer.create({
  binary: { version: "7.0.14" },
  instance: { launchTimeout: 60_000 },
});

try {
  await mongoose.connect(mongo.getUri());
} catch (error) {
  await mongo.stop();
  throw error;
}

const app = createApp();
const server = app.listen(4001, "127.0.0.1", () => {
  console.log("E2E API listening on http://127.0.0.1:4001");
});

async function shutdown() {
  server.close(async () => {
    await mongoose.disconnect();
    await mongo.stop();
    process.exit(0);
  });
}

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
