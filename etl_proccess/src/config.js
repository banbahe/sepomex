module.exports = {
  pg: {
    host: process.env.PGHOST || "localhost",
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || "user_etl",
    password: process.env.PGPASSWORD || "ETL_pa$$w0rd",
    database: process.env.PGDATABASE || "cpzipcode",
  },
  redis: { url: process.env.REDIS_URL || "redis://localhost:6379" },
  inputFile: process.env.INPUT_FILE || "./data/cpdescarga.txt",
  batchSize: Number(process.env.BATCH_SIZE || 500),
  logLevel: process.env.LOG_LEVEL || "info",
};
