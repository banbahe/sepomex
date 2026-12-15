const { run } = require("./etl");
const pool = require("./db");
const logger = require("./logger");

(async () => {
  try {
    await run();
    await pool.end();
    process.exit(0);
  } catch (err) {
    logger.error({ err: err.message }, "fatal");
    await pool.end().catch(() => {});
    process.exit(1);
  }
})();
