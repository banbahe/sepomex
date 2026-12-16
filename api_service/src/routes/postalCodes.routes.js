const express = require("express");
const ctrl = require("../controllers/postalCodes.controller");

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     PostalCode:
 *       type: object
 *       properties:
 *         id:               { type: integer, example: 1 }
 *         d_codigo:         { type: string,  example: '01000' }
 *         d_asenta:         { type: string,  example: 'San Ángel' }
 *         d_tipo_asenta:    { type: string,  example: 'Colonia' }
 *         D_mnpio:          { type: string,  example: 'Álvaro Obregón' }
 *         d_estado:         { type: string,  example: 'Ciudad de México' }
 *         d_ciudad:         { type: string,  example: 'Ciudad de México' }
 *         d_CP:             { type: string,  example: '01001' }
 *         c_estado:         { type: string,  example: '09' }
 *         c_oficina:        { type: string,  example: '01001' }
 *         c_CP:             { type: string,  nullable: true }
 *         c_tipo_asenta:    { type: string,  example: '09' }
 *         c_mnpio:          { type: string,  example: '010' }
 *         id_asenta_cpcons: { type: string,  example: '0001' }
 *         d_zona:           { type: string,  example: 'Urbano' }
 *         c_cve_ciudad:     { type: string,  example: '01' }
 *         created_at:       { type: string, format: date-time }
 *     PostalCodeInput:
 *       type: object
 *       required: [d_codigo, d_asenta]
 *       properties:
 *         d_codigo:         { type: string,  example: '01000' }
 *         d_asenta:         { type: string,  example: 'San Ángel' }
 *         d_tipo_asenta:    { type: string,  example: 'Colonia' }
 *         D_mnpio:          { type: string,  example: 'Álvaro Obregón' }
 *         d_estado:         { type: string,  example: 'Ciudad de México' }
 *         d_ciudad:         { type: string,  example: 'Ciudad de México' }
 *         d_CP:             { type: string,  example: '01001' }
 *         c_estado:         { type: string,  example: '09' }
 *         c_oficina:        { type: string,  example: '01001' }
 *         c_CP:             { type: string,  nullable: true }
 *         c_tipo_asenta:    { type: string,  example: '09' }
 *         c_mnpio:          { type: string,  example: '010' }
 *         id_asenta_cpcons: { type: string,  example: '0001' }
 *         d_zona:           { type: string,  example: 'Urbano' }
 *         c_cve_ciudad:     { type: string,  example: '01' }
 *     Error:
 *       type: object
 *       properties:
 *         error:  { type: string }
 *         codigo: { type: string }
 */

/**
 * @openapi
 * /api/v1/postal-codes/{codigo}:
 *   get:
 *     tags: [PostalCodes]
 *     summary: Obtiene las colonias/asentamientos de un código postal
 *     description: |
 *       Consulta **primero Redis**. Si no está en caché, consulta **PostgreSQL**
 *       y guarda el resultado en Redis por 30 días (TTL 2592000 s).
 *       La cabecera `X-Cache` indica `HIT` o `MISS`.
 *     parameters:
 *       - in: path
 *         name: codigo
 *         required: true
 *         schema: { type: string, pattern: '^\\d{5}$' }
 *         description: Código postal de 5 dígitos
 *         example: '01000'
 *     responses:
 *       200:
 *         description: Asentamientos encontrados
 *         headers:
 *           X-Cache:
 *             schema: { type: string, enum: [HIT, MISS] }
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 codigo: { type: string }
 *                 total:  { type: integer }
 *                 source: { type: string, enum: [cache, db] }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/PostalCode' }
 *       400:
 *         description: Formato inválido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 *       404:
 *         description: Código postal no encontrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 *             example: { error: 'código postal no encontrado', codigo: '99999' }
 */
router.get("/:codigo", ctrl.getByCodigo);

/**
 * @openapi
 * /api/v1/postal-codes:
 *   get:
 *     tags: [PostalCodes]
 *     summary: Lista paginada con filtros
 *     parameters:
 *       - { in: query, name: estado, schema: { type: string }, description: 'c_estado (ej. 09)' }
 *       - { in: query, name: mnpio,  schema: { type: string }, description: 'c_mnpio (ej. 010)' }
 *       - { in: query, name: asenta, schema: { type: string }, description: 'Búsqueda ILIKE en d_asenta' }
 *       - { in: query, name: limit,  schema: { type: integer, default: 50, maximum: 500 } }
 *       - { in: query, name: offset, schema: { type: integer, default: 0 } }
 *     responses:
 *       200:
 *         description: Lista paginada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 total:  { type: integer }
 *                 limit:  { type: integer }
 *                 offset: { type: integer }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/PostalCode' }
 */
router.get("/", ctrl.list);

/**
 * @openapi
 * /api/v1/postal-codes:
 *   post:
 *     tags: [PostalCodes]
 *     summary: Crea un asentamiento (registro de código postal)
 *     description: Invalida la caché `api:v1:cp:{d_codigo}` tras crear.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/PostalCodeInput' }
 *     responses:
 *       201:
 *         description: Registro creado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PostalCode' }
 *       400:
 *         description: Datos inválidos
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 */
router.post("/", ctrl.create);

/**
 * @openapi
 * /api/v1/postal-codes/{id}:
 *   put:
 *     tags: [PostalCodes]
 *     summary: Actualiza un registro por id
 *     description: Invalida las claves `api:v1:cp:*` afectadas.
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/PostalCodeInput' }
 *     responses:
 *       200:
 *         description: Actualizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PostalCode' }
 *       404:
 *         description: No encontrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 */
router.put("/:id", ctrl.update);

/**
 * @openapi
 * /api/v1/postal-codes/{id}:
 *   delete:
 *     tags: [PostalCodes]
 *     summary: Elimina un registro por id
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       204: { description: Eliminado }
 *       404:
 *         description: No encontrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 */
router.delete("/:id", ctrl.remove);

module.exports = router;
