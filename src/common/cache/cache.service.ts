import { redis } from "../../config/redis.js";

export const cacheService = {
  async get<T>(key: string): Promise<T | null> {
    if (!redis.isReady) return null;

    try {
      const value = await redis.get(key);
      return value === null ? null : JSON.parse(value) as T;
    } catch (error) {
      console.error("Cache GET failed:", error);
      return null;
    }
  },

  async set(key: string, value: unknown, ttl = 60): Promise<void> {
    if (!redis.isReady) return;

    try {
      await redis.set(key, JSON.stringify(value), { EX: ttl });
    } catch (error) {
      console.error("Cache SET failed:", error);
    }
  },

  async del(key: string): Promise<void> {
    if (!redis.isReady) return;

    try {
      await redis.del(key);
    } catch (error) {
      console.error("Cache DEL failed:", error);
    }
  },
};