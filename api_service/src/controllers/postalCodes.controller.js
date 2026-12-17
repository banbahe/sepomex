const service = require("../services/postalCodes.service");

const CODIGO_RE = /^\d{5}$/;
const ID_RE = /^\d+$/;

async function getByCodigo(req, res, next) {
  try {
    const { codigo } = req.params;
    if (!CODIGO_RE.test(codigo)) {
      return res.status(400).json({
        error: "Formato de código postal inválido (5 dígitos)",
      });
    }

    const { source, data, notFound } = await service.getByCodigo(codigo);
    if (notFound) {
      return res.status(404).json({
        error: "código postal no encontrado",
        codigo,
      });
    }

    res.set("X-Cache", source === "cache" ? "HIT" : "MISS");
    res.json({ codigo, total: data.length, source, data });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const { estado, mnpio, asenta, limit, offset } = req.query;
    const result = await service.list({
      estado,
      mnpio,
      asenta,
      limit: Math.min(Number(limit) || 50, 500),
      offset: Math.max(Number(offset) || 0, 0),
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const b = req.body || {};
    if (!CODIGO_RE.test(b.d_codigo || "")) {
      return res.status(400).json({
        error: "d_codigo requerido con formato de 5 dígitos",
      });
    }
    if (!b.d_asenta || typeof b.d_asenta !== "string") {
      return res.status(400).json({ error: "d_asenta es requerido" });
    }
    const created = await service.create(b);
    res
      .status(201)
      .location(`/api/v1/postal-codes/${created.d_codigo}`)
      .json(created);
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    if (!ID_RE.test(id)) {
      return res.status(400).json({ error: "id inválido (debe ser numérico)" });
    }
    const updated = await service.updateById(Number(id), req.body || {});
    if (!updated)
      return res.status(404).json({ error: "Registro no encontrado" });
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    if (!ID_RE.test(id)) {
      return res.status(400).json({ error: "id inválido (debe ser numérico)" });
    }
    const deleted = await service.deleteById(Number(id));
    if (!deleted)
      return res.status(404).json({ error: "Registro no encontrado" });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

module.exports = { getByCodigo, list, create, update, remove };
