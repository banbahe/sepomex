// src/redis.js
const Redis = require("ioredis");
const config = require("./config");

module.exports = new Redis(config.redis.url, {
  maxRetriesPerRequest: 5,
  enableOfflineQueue: true, // espera si Redis está reconectando
  retryStrategy: (times) => Math.min(times * 200, 2000),
});

// const Redis = require("ioredis");
// const config = require("./config");
// const logger = require("./logger");

// const redis = new Redis(config.redis.url, {
//   maxRetriesPerRequest: 3,
//   // ↓ clave: permitir cola mientras la conexión se establece
//   enableOfflineQueue: true,
//   // ↓ reintentos acotados, backoff suave
//   retryStrategy: (times) => Math.min(times * 200, 2000),
// });

// // No dejar que un error de conexión tumbe el proceso
// redis.on("error", (err) => logger.warn({ err: err.message }, "redis error"));
// redis.on("connect", () => logger.info({ msg: "redis connecting" }));
// redis.on("ready", () => logger.info({ msg: "redis ready" }));
// redis.on("close", () => logger.warn({ msg: "redis close" }));

// module.exports = redis;
// const Redis = require("ioredis");
// const config = require("./config");

// module.exports = new Redis(config.redis.url, {
//   maxRetriesPerRequest: 3,
//   enableOfflineQueue: false,
// });
