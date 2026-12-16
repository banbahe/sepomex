const redis = require("../redis");
const repo = require("../repositories/postalCodes.repository");
const config = require("../config");
const logger = require("../logger");

const TTL = config.redis.ttlSeconds;
const KEY = (codigo) => `${config.redis.keyPrefix}${codigo}`;

async function getByCodigo(codigo) {
  // 1) Try cache
  const cached = await redis.get(KEY(codigo));
  if (cached) {
    logger.debug({ codigo, source: "cache" }, "cache hit");
    return { source: "cache", data: JSON.parse(cached) };
  }

  // 2) Query DB
  const rows = await repo.findByCodigo(codigo);
  if (!rows.length) return { source: "db", data: [], notFound: true };

  // 3) Cache it
  await redis.set(KEY(codigo), JSON.stringify(rows), "EX", TTL);
  logger.debug(
    { codigo, source: "db", count: rows.length },
    "cache miss -> db",
  );
  return { source: "db", data: rows };
}

async function invalidateCodigo(codigo) {
  await redis.del(KEY(codigo));
}

async function create(data) {
  const created = await repo.insert(data);
  await invalidateCodigo(created.d_codigo);
  return created;
}

async function updateById(id, data) {
  const before = await repo.findById(id);
  if (!before) return null;
  const updated = await repo.update(id, data);
  if (updated) {
    await invalidateCodigo(before.d_codigo);
    if (updated.d_codigo !== before.d_codigo) {
      await invalidateCodigo(updated.d_codigo);
    }
  }
  return updated;
}

async function deleteById(id) {
  const deleted = await repo.remove(id);
  if (deleted) await invalidateCodigo(deleted.d_codigo);
  return deleted;
}

module.exports = {
  getByCodigo,
  create,
  updateById,
  deleteById,
  list: repo.findMany,
  invalidateCodigo,
};
