import Redis from "ioredis";
import { env } from "./env";

let redis: Redis | null = null;

export function getRedis(): Redis | null {
  return redis;
}

export async function connectRedis(): Promise<void> {
  try {
    redis = new Redis(env.redisUrl, {
      lazyConnect: true,
      enableOfflineQueue: false,
      connectTimeout: 3000,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
    });

    redis.on("error", () => {
      // suppress repeated connection errors
    });

    await redis.connect();
    console.log("[Redis] Connected");
  } catch (err) {
    console.warn("[Redis] Not available, continuing without Redis");
    redis = null;
  }
}
