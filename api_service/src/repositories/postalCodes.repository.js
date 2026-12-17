const pool = require("../db");

async function findByCodigo(codigo) {
  const { rows } = await pool.query(
    `SELECT * FROM postal_codes
     WHERE d_codigo = $1
     ORDER BY id_asenta_cpcons`,
    [codigo],
  );
  return rows;
}

async function findById(id) {
  const { rows } = await pool.query(
    "SELECT * FROM postal_codes WHERE id = $1",
    [id],
  );
  return rows[0] || null;
}

async function findMany({
  estado,
  mnpio,
  asenta,
  limit = 50,
  offset = 0,
} = {}) {
  const where = [];
  const params = [];
  let i = 1;
  if (estado) {
    where.push(`c_estado = $${i++}`);
    params.push(estado);
  }
  if (mnpio) {
    where.push(`c_mnpio  = $${i++}`);
    params.push(mnpio);
  }
  if (asenta) {
    where.push(`d_asenta ILIKE $${i++}`);
    params.push(`%${asenta}%`);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const countQ = `SELECT COUNT(*)::int AS total FROM postal_codes ${whereSql}`;
  const {
    rows: [{ total }],
  } = await pool.query(countQ, params);

  const dataQ = `
    SELECT * FROM postal_codes
    ${whereSql}
    ORDER BY d_codigo, id_asenta_cpcons
    LIMIT $${i++} OFFSET $${i++}`;
  const { rows } = await pool.query(dataQ, [...params, limit, offset]);

  return { total, limit, offset, data: rows };
}

async function insert(d) {
  const { rows } = await pool.query(
    `INSERT INTO postal_codes
      (d_codigo,d_asenta,d_tipo_asenta,D_mnpio,d_estado,d_ciudad,d_CP,
       c_estado,c_oficina,c_CP,c_tipo_asenta,c_mnpio,id_asenta_cpcons,
       d_zona,c_cve_ciudad)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     RETURNING *`,
    [
      d.d_codigo,
      d.d_asenta,
      d.d_tipo_asenta ?? null,
      d.D_mnpio ?? null,
      d.d_estado ?? null,
      d.d_ciudad ?? null,
      d.d_CP ?? null,
      d.c_estado ?? null,
      d.c_oficina ?? null,
      d.c_CP ?? null,
      d.c_tipo_asenta ?? null,
      d.c_mnpio ?? null,
      d.id_asenta_cpcons ?? null,
      d.d_zona ?? null,
      d.c_cve_ciudad ?? null,
    ],
  );
  return rows[0];
}

async function update(id, d) {
  const FIELDS = [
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
  const updates = [];
  const params = [];
  let i = 1;
  for (const f of FIELDS) {
    if (d[f] !== undefined) {
      updates.push(`${f} = $${i++}`);
      params.push(d[f]);
    }
  }
  if (!updates.length) return null;
  params.push(id);
  const { rows } = await pool.query(
    `UPDATE postal_codes SET ${updates.join(", ")}
     WHERE id = $${i} RETURNING *`,
    params,
  );
  return rows[0] || null;
}

async function remove(id) {
  const { rows } = await pool.query(
    "DELETE FROM postal_codes WHERE id = $1 RETURNING *",
    [id],
  );
  return rows[0] || null;
}

module.exports = { findByCodigo, findById, findMany, insert, update, remove };
