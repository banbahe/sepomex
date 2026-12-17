const { test } = require("node:test");
const assert = require("node:assert");
const { parseLine } = require("../src/parser");

test("parseLine parsea fila válida con 15 columnas", () => {
  const line =
    "01000|San Ángel|Colonia|Álvaro Obregón|Ciudad de México|Ciudad de México|01001|09|01001||09|010|0001|Urbano|01";
  const row = parseLine(line);
  assert.strictEqual(row.length, 15);
  assert.strictEqual(row[0], "01000");
  assert.strictEqual(row[1], "San Ángel");
  assert.strictEqual(row[9], null); // c_CP vacío
  assert.strictEqual(row[14], "01");
});

test("parseLine descarta filas con columnas incorrectas", () => {
  assert.strictEqual(parseLine("a|b|c"), null);
  assert.strictEqual(parseLine(""), null);
  assert.strictEqual(parseLine(null), null);
});
