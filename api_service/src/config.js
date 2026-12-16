module.exports = {
  port: Number(process.env.PORT || 3000),
  pg: {
    host: process.env.PGHOST || "postgres",
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || "app",
    // Sin contraseña por defecto: define PGPASSWORD en el entorno.
    password: process.env.PGPASSWORD || "",
    database: process.env.PGDATABASE || "cpdescarga",
  },
  redis: {
    url: process.env.REDIS_URL || "redis://redis:6379",
    ttlSeconds: Number(process.env.REDIS_TTL || 30 * 24 * 60 * 60), // 30 días
    keyPrefix: process.env.REDIS_PREFIX || "api:v1:cp:",
  },
  logLevel: process.env.LOG_LEVEL || "info",
};
