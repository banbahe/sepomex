// src/redis-store.js
const redis = require("./redis");
const logger = require("./logger");
const { normalizeText } = require("./encoding");

const RECORD_TTL_SEC = 30 * 24 * 60 * 60; // 30 días = 2592000 s
const RECORD_PREFIX = "cp:record:";
const INDEX_KEY = "cp:index";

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

function rowToJson(row) {
  const obj = {};
  for (let i = 0; i < COLUMNS.length; i++) {
    // normalizeText asegura ñ/Ñ y quita BOM/ń antes de JSON.stringify
    obj[COLUMNS[i]] = normalizeText(row[i]);
  }
  return JSON.stringify(obj);
}

function recordKey(row) {
  return `${RECORD_PREFIX}${normalizeText(row[0])}:${normalizeText(row[12])}`;
}

async function storeBatch(rows) {
  if (!rows.length) return 0;

  const pipeline = redis.pipeline();
  for (const row of rows) {
    const key = recordKey(row);
    pipeline.set(key, rowToJson(row), "EX", RECORD_TTL_SEC);
    pipeline.sadd(INDEX_KEY, key);
  }
  pipeline.expire(INDEX_KEY, RECORD_TTL_SEC);

  const results = await pipeline.exec();
  const errors = results.filter(([err]) => err);
  if (errors.length) {
    logger.error(
      {
        errors: errors.slice(0, 5).map(([e]) => e.message),
        batch: rows.length,
      },
      "redis pipeline errors",
    );
    throw errors[0][0];
  }
  return rows.length;
}

module.exports = {
  storeBatch,
  recordKey,
  rowToJson,
  RECORD_TTL_SEC,
  RECORD_PREFIX,
  INDEX_KEY,
  COLUMNS,
};
