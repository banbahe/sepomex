const HELLO_TOOL = {
  name: 'hola_mundo',
  description: 'Devuelve un saludo "hola mundo" desde el servicio MCP',
  inputSchema: {
    type: 'object',
    properties: {},
    additionalProperties: false,
  },
};

function listTools() {
  return { tools: [HELLO_TOOL] };
}

async function callTool(request) {
  const { name } = request.params || {};
  if (name === 'hola_mundo') {
    return {
      content: [{ type: 'text', text: '¡Hola mundo desde MCP!' }],
    };
  }
  throw new Error(`Herramienta desconocida: ${name}`);
}

module.exports = { listTools, callTool };
