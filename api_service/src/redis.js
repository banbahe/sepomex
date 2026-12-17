const Redis = require("ioredis");
const config = require("./config");

module.exports = new Redis(config.redis.url, {
  maxRetriesPerRequest: 3,
  enableOfflineQueue: true,
  retryStrategy: (t) => Math.min(t * 200, 2000),
});
