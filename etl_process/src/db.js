// src/db.js
const { Pool } = require("pg");
const config = require("./config");

module.exports = new Pool({
  ...config.pg,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  // Fuerza UTF-8 en cada conexión a PostgreSQL
  options: "-c client_encoding=UTF8",
});
