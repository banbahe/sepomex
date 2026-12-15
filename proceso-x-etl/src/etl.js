// src/etl.js
const pool = require("./db");
const redis = require("./redis");
const logger = require("./logger");
const config = require("./config");
const { streamRows } = require("./parser");
const { storeBatch, RECORD_TTL_SEC } = require("./redis-store");
const { normalizeText } = require("./encoding");

const COLUMNS = [
  "d_codigo",
  "d_asenta",
  "d_tipo_asenta",
  "D_mnpio",
  "d_estado",
  "d_ciudad",
  "d_CP",
  "c_estado",
  "c_oficina",
  "c_CP",
  "c_tipo_asenta",
  "c_mnpio",
  "id_asenta_cpcons",
  "d_zona",
  "c_cve_ciudad",
];

const PROGRESS_KEY = "etl:cpdescarga:progress";
const STATUS_KEY = "etl:cpdescarga:status";
const TTL_META = RECORD_TTL_SEC;

function sanitizeRow(row) {
  return row.map((v) => normalizeText(v));
}

async function insertBatch(client, rows) {
  if (!rows.length) return;

  const values = [];
  const placeholders = [];
  let idx = 1;

  for (const row of rows) {
    const clean = sanitizeRow(row);
    const ph = [];
    for (let i = 0; i < clean.length; i++) {
      ph.push(`$${idx++}`);
      values.push(clean[i]);
    }
    placeholders.push(`(${ph.join(",")})`);
  }

  // INSERT parametrizado: no hay problemas de escape con tildes/UTF-8
  const sql = `INSERT INTO postal_codes (${COLUMNS.join(",")})
               VALUES ${placeholders.join(",")}`;
  await client.query(sql, values);
}

async function run() {
  const started = Date.now();
  logger.info(
    {
      file: config.inputFile,
      batchSize: config.batchSize,
      redisTtlSec: TTL_META,
    },
    "ETL start",
  );

  await redis.set(STATUS_KEY, "running", "EX", TTL_META);
  await redis.set(PROGRESS_KEY, "0", "EX", TTL_META);

  const client = await pool.connect();

  try {
    // Garantiza UTF-8 en la sesión de Postgres
    await client.query("SET client_encoding TO 'UTF8'");

    let processed = 0;
    let inserted = 0;
    let redisKeys = 0;
    let skipped = 0;
    let batch = [];
    let detectedEncoding = null;

    const flush = async () => {
      if (!batch.length) return;

      // 1) PostgreSQL (fuente de verdad)
      await client.query("BEGIN");
      await insertBatch(client, batch);
      await client.query("COMMIT");
      inserted += batch.length;

      // 2) Redis (JSON string + TTL 30 días + persistencia AOF/RDB)
      await storeBatch(batch);
      redisKeys += batch.length;

      processed += batch.length;
      await redis.set(PROGRESS_KEY, String(processed), "EX", TTL_META);
      batch = [];
    };

    // Limpia datos corruptos previos con ◆ (los ◆ no se pueden recuperar)
    await client.query("BEGIN");
    await client.query("TRUNCATE TABLE postal_codes RESTART IDENTITY");
    await client.query("COMMIT");

    for await (const { row, encoding } of streamRows(config.inputFile)) {
      if (!detectedEncoding) {
        detectedEncoding = encoding;
        logger.info({ detectedEncoding }, "source file encoding detected");
      }
      batch.push(row);

      if (batch.length >= config.batchSize) {
        await flush();
        if (processed % (config.batchSize * 10) === 0) {
          logger.info({ processed, inserted, redisKeys }, "progress");
        }
      }
    }

    await flush();

    // Si quedó algún registro con U+FFFD, log de advertencia
    const bad = await client.query(
      `SELECT COUNT(*)::int AS n
       FROM postal_codes
       WHERE d_asenta LIKE '%\uFFFD%'
          OR D_mnpio LIKE '%\uFFFD%'
          OR d_estado LIKE '%\uFFFD%'
          OR d_ciudad LIKE '%\uFFFD%'`,
    );
    if (bad.rows[0].n > 0) {
      logger.warn(
        { rowsWithReplacementChar: bad.rows[0].n },
        "U+FFFD detected in Postgres",
      );
    }

    const durationMs = Date.now() - started;
    await redis.set(STATUS_KEY, "done", "EX", TTL_META);
    logger.info(
      { processed, inserted, redisKeys, skipped, durationMs },
      "ETL complete",
    );
    return { processed, inserted, redisKeys, skipped, durationMs };
  } catch (err) {
    await redis.set(STATUS_KEY, "error", "EX", TTL_META).catch(() => {});
    logger.error({ err: err.message }, "ETL error");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { run, insertBatch, COLUMNS };
