const { test } = require("node:test");
const assert = require("node:assert");
const { insertBatch, COLUMNS } = require("../src/etl");

test("insertBatch genera SQL con placeholders y 15*N parámetros", async () => {
  let captured = null;
  const mockClient = {
    query: async (sql, params) => {
      captured = { sql, params };
    },
  };
  const rows = [
    [
      "01000",
      "A",
      "Colonia",
      "M",
      "E",
      "C",
      "01001",
      "09",
      "01001",
      null,
      "09",
      "010",
      "0001",
      "Urbano",
      "01",
    ],
    [
      "01010",
      "B",
      "Colonia",
      "M",
      "E",
      "C",
      "01001",
      "09",
      "01001",
      null,
      "09",
      "010",
      "0005",
      "Urbano",
      "01",
    ],
  ];
  await insertBatch(mockClient, rows);
  assert.ok(captured.sql.includes("INSERT INTO postal_codes"));
  assert.strictEqual(captured.params.length, 15 * rows.length);
  assert.strictEqual(captured.params[0], "01000");
  assert.strictEqual(captured.params[15], "01010");
  assert.strictEqual(COLUMNS.length, 15);
});

test("insertBatch no hace nada con batch vacío", async () => {
  let called = false;
  const mock = {
    query: async () => {
      called = true;
    },
  };
  await insertBatch(mock, []);
  assert.strictEqual(called, false);
});
