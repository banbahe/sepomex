const assert = require("node:assert/strict");
const { test } = require("node:test");
const { lookupPostalCode } = require("../src/tools/postalCodes");

test("looks up a postal code through the configured API", async () => {
  const previousApiUrl = process.env.API_URL;
  process.env.API_URL = "http://sepomex-api:3000/";
  let requestedUrl;

  try {
    const result = await lookupPostalCode("01000", async (url, options) => {
      requestedUrl = url;
      assert.equal(options.headers.accept, "application/json");
      return {
        ok: true,
        status: 200,
        json: async () => ({ codigo: "01000", total: 1, data: [] }),
      };
    });

    assert.equal(
      requestedUrl.href,
      "http://sepomex-api:3000/api/v1/postal-codes/01000",
    );
    assert.deepEqual(JSON.parse(result), {
      codigo: "01000",
      total: 1,
      data: [],
    });
  } finally {
    if (previousApiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = previousApiUrl;
    }
  }
});

test("rejects malformed postal codes without making an API request", async () => {
  await assert.rejects(
    lookupPostalCode("1000", async () => {
      throw new Error("The API should not be called");
    }),
    /exactamente 5 dígitos/,
  );
});

test("returns a not-found message when the API has no matching code", async () => {
  const result = await lookupPostalCode("99999", async () => ({
    ok: false,
    status: 404,
    json: async () => ({ error: "código postal no encontrado" }),
  }));

  assert.equal(result, "No se encontró el código postal 99999.");
});

test("surfaces API errors", async () => {
  await assert.rejects(
    lookupPostalCode("01000", async () => ({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
      json: async () => ({ error: "Servicio no disponible" }),
    })),
    /503: Servicio no disponible/,
  );
});
