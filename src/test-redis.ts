import "dotenv/config";
import { redis, connectRedis } from "./config/redis.js";

const testRedis = async () => {
  try {
    await connectRedis();

    await redis.set("test:message", "Hello from Takaful!");

    const message = await redis.get("test:message");

    console.log("Redis response:", message);
  } catch (error) {
    console.error("Redis test failed:", error);
    process.exitCode = 1;
  } finally {
    if (redis.isOpen) await redis.quit();
  }
};

testRedis();