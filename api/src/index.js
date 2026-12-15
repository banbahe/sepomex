const app = require("./app");
const config = require("./config");
const logger = require("./logger");
const pool = require("./db");
const redis = require("./redis");

const server = app.listen(config.port, () => {
  logger.info({ port: config.port }, "SEPOMEX API listening");
});

function shutdown(signal) {
  logger.info({ signal }, "shutting down");
  server.close(async () => {
    try {
      await pool.end();
      await redis.quit();
    } catch (e) {
      logger.error({ err: e.message }, "shutdown error");
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
