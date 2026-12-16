// src/parser.js
const fs = require("node:fs");
const { detectEncoding, createDecoder, normalizeText } = require("./encoding");

const EXPECTED_COLUMNS = 15;

function isHeaderLine(line) {
  if (!line) return true;
  const s = line.replace(/^\uFEFF/, "").trim();
  if (!s) return true;
  if (s.startsWith("d_codigo|")) return true;
  if (s.startsWith("El Catálogo Nacional")) return true;
  return false;
}

function parseLine(line) {
  if (line == null) return null;
  const clean = line.endsWith("\r") ? line.slice(0, -1) : line;
  if (isHeaderLine(clean)) return null;

  const p = clean.split("|");
  if (p.length !== EXPECTED_COLUMNS) return null;

  return [
    normalizeText(p[0]), // d_codigo
    normalizeText(p[1]), // d_asenta
    normalizeText(p[2]), // d_tipo_asenta
    normalizeText(p[3]), // D_mnpio
    normalizeText(p[4]), // d_estado
    normalizeText(p[5]), // d_ciudad
    normalizeText(p[6]), // d_CP
    normalizeText(p[7]), // c_estado
    normalizeText(p[8]), // c_oficina
    p[9] ? normalizeText(p[9]) : null, // c_CP (vacío -> NULL)
    normalizeText(p[10]), // c_tipo_asenta
    normalizeText(p[11]), // c_mnpio
    normalizeText(p[12]), // id_asenta_cpcons
    normalizeText(p[13]), // d_zona
    normalizeText(p[14]), // c_cve_ciudad
  ];
}

async function* streamRows(filePath) {
  // 1. Leer muestra de 64KB para detectar encoding
  const fd = await fs.promises.open(filePath, "r");
  const headBuf = Buffer.alloc(65536);
  const { bytesRead } = await fd.read(headBuf, 0, 65536, 0);
  await fd.close();

  const encoding = detectEncoding(headBuf.subarray(0, bytesRead));
  const decoder = createDecoder(encoding);

  // 2. Streamear archivo y decodificar por chunks
  const stream = fs.createReadStream(filePath);
  let remainder = "";
  let lineNumber = 0;

  for await (const chunk of stream) {
    const text = decoder.decode(chunk, { stream: true });
    const combined = remainder + text;
    const lines = combined.split(/\r?\n/);
    remainder = lines.pop() ?? "";

    for (const line of lines) {
      lineNumber++;
      const row = parseLine(line);
      if (row) yield { lineNumber, row, encoding };
    }
  }

  const tail = decoder.decode() + remainder;
  if (tail) {
    for (const line of tail.split(/\r?\n/)) {
      lineNumber++;
      const row = parseLine(line);
      if (row) yield { lineNumber, row, encoding };
    }
  }
}

module.exports = {
  parseLine,
  streamRows,
  normalizeText,
  EXPECTED_COLUMNS,
};
