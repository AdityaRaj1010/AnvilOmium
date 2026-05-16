const logger = require("../utils/logger");

let redisClient = null;
let redisAvailable = false;

const connectRedis = async () => {
  const redisUri = process.env.REDIS_URI || process.env.REDIS_URL;

  if (!redisUri) {
    logger.warn("REDIS_URI not set. Redis features (job queues, caching) will be disabled.");
    return null;
  }

  try {
    // Dynamically require ioredis so the app still runs without it installed
    const Redis = require("ioredis");

    redisClient = new Redis(redisUri, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      connectTimeout: 5000,
    });

    redisClient.on("connect", () => {
      redisAvailable = true;
      logger.info(`Redis connected: ${redisUri.replace(/:\/\/.*@/, "://<credentials>@")}`);
    });

    redisClient.on("error", (err) => {
      redisAvailable = false;
      logger.error(`Redis error: ${err.message}`);
    });

    redisClient.on("close", () => {
      redisAvailable = false;
      logger.warn("Redis connection closed");
    });

    await redisClient.connect();
    return redisClient;
  } catch (err) {
    logger.warn(`Redis unavailable: ${err.message}. Continuing without Redis.`);
    redisClient = null;
    redisAvailable = false;
    return null;
  }
};

const getRedisClient = () => redisClient;
const isRedisAvailable = () => redisAvailable;

/**
 * Simple cache helpers — silently no-op when Redis is unavailable.
 */
const cache = {
  async set(key, value, ttlSeconds = 300) {
    if (!redisClient || !redisAvailable) return false;
    try {
      await redisClient.set(key, JSON.stringify(value), "EX", ttlSeconds);
      return true;
    } catch (err) {
      logger.warn(`Cache set failed for key "${key}": ${err.message}`);
      return false;
    }
  },

  async get(key) {
    if (!redisClient || !redisAvailable) return null;
    try {
      const raw = await redisClient.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      logger.warn(`Cache get failed for key "${key}": ${err.message}`);
      return null;
    }
  },

  async del(key) {
    if (!redisClient || !redisAvailable) return false;
    try {
      await redisClient.del(key);
      return true;
    } catch (err) {
      return false;
    }
  },
};

module.exports = { connectRedis, getRedisClient, isRedisAvailable, cache };