import { createClient } from "redis";

export const redis = createClient({
  url: process.env.REDIS_URL,
  socket: {
    connectTimeout: 5000,
    reconnectStrategy: (retries) => {
      if (retries >= 5) return new Error("Redis connection failed");
      return Math.min(retries * 100, 3000);
    }
  }
});

redis.on("error", (error) => {
  console.error("Redis error:", error);
});

redis.on("ready", () => {
  console.log("Redis connected successfully");
});

export const connectRedis = async () => {
  if (!redis.isOpen) await redis.connect();
};