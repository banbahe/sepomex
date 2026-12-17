const readline = require('readline');
const config = require('./config');
const logger = require('./logger');
const hello = require('./tools/hello');
const postalCodes = require('./tools/postalCodes');
const tools = [hello, postalCodes];

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

let initialized = false;

rl.on('line', (line) => {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }

  const { jsonrpc, id, method, params } = msg;

  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: config.serverName, version: config.version },
      },
    });
    initialized = true;
    logger.info('Cliente MCP inicializado');
    return;
  }

  if (!initialized) {
    if (id !== undefined) {
      send({ jsonrpc: '2.0', id, error: { code: -32002, message: 'Not initialized' } });
    }
    return;
  }

  if (method === 'tools/list') {
    send({
      jsonrpc: '2.0',
      id,
      result: { tools: tools.flatMap((tool) => tool.listTools().tools) },
    });
  } else if (method === 'tools/call') {
    const tool = tools.find((candidate) =>
      candidate.listTools().tools.some((item) => item.name === params?.name)
    );
    if (!tool) {
      send({
        jsonrpc: '2.0',
        id,
        error: {
          code: -32602,
          message: `Herramienta desconocida: ${params?.name}`,
        },
      });
      return;
    }
    tool.callTool({ params })
      .then((result) => send({ jsonrpc: '2.0', id, result }))
      .catch((err) =>
        send({ jsonrpc: '2.0', id, error: { code: -32603, message: err.message } })
      );
  } else {
    if (id !== undefined) {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } });
    }
  }
});

process.on('SIGINT', () => process.exit(0));
