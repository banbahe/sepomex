const pino = require("pino");
const config = require("./config");

module.exports = pino({
  level: config.logLevel,
  base: { service: "zipcode_etl" },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: { level: (l) => ({ level: l }) },
});
