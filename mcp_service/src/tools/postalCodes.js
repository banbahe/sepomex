const POSTAL_CODES_TOOL = {
  name: "buscar_codigo_postal",
  description:
    "Busca los asentamientos y datos asociados a un código postal mexicano de 5 dígitos.",
  inputSchema: {
    type: "object",
    properties: {
      codigo: {
        type: "string",
        description: "Código postal mexicano de 5 dígitos, por ejemplo 01000.",
        pattern: "^\\d{5}$",
      },
    },
    required: ["codigo"],
    additionalProperties: false,
  },
};

async function lookupPostalCode(codigo, fetchImpl = fetch) {
  if (typeof codigo !== "string" || !/^\d{5}$/.test(codigo)) {
    throw new Error("El código postal debe contener exactamente 5 dígitos.");
  }

  const apiUrl = process.env.API_URL || "http://localhost:3000";
  const endpoint = new URL(
    `/api/v1/postal-codes/${codigo}`,
    apiUrl,
  );
  const response = await fetchImpl(endpoint, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.json();

  if (response.status === 404) {
    return `No se encontró el código postal ${codigo}.`;
  }
  if (!response.ok) {
    throw new Error(
      `La API de SEPOMEX respondió ${response.status}: ${body.error || response.statusText}`,
    );
  }

  return JSON.stringify(body, null, 2);
}

function listTools() {
  return { tools: [POSTAL_CODES_TOOL] };
}

async function callTool(request) {
  const { name, arguments: args = {} } = request.params || {};
  if (name !== POSTAL_CODES_TOOL.name) {
    throw new Error(`Herramienta desconocida: ${name}`);
  }

  const text = await lookupPostalCode(args.codigo);
  return { content: [{ type: "text", text }] };
}

module.exports = { listTools, callTool, lookupPostalCode };