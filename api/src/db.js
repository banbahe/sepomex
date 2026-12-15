const { Pool } = require("pg");
const config = require("./config");

module.exports = new Pool({
  ...config.pg,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  options: "-c client_encoding=UTF8",
});
