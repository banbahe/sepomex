const pino = require("pino");
const config = require("./config");

module.exports = pino({
  level: config.logLevel,
  base: { service: "sepomex-api" },
  timestamp: pino.stdTimeFunctions.isoTime,
});
