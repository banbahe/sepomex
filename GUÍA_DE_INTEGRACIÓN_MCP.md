# Guía de Integración MCP — sepomex

Este documento describe cómo integrar el servicio MCP (`mcp_service/`) con clientes MCP (por ejemplo, Claude Desktop, Copilot, etc.).

## Estructura del servicio

```
mcp_service/
├── package.json          # Punto de entrada y dependencias
├── Dockerfile            # Imagen del servicio
├── .dockerignore
├── claude_desktop_config.json  # Configuración de ejemplo para Claude Desktop
├── src/
│   ├── index.js          # Servidor MCP sobre stdio (JSON-RPC 2.0)
│   ├── config.js         # Configuración (nombre, versión)
│   ├── logger.js         # Logger simple a stderr
│   └── tools/
│       ├── hello.js      # Herramienta "hola_mundo"
│       └── postalCodes.js # Búsqueda de códigos postales en la API
```

## Cómo ejecutar el servidor

```bash
cd mcp_service
npm install
npm start
```

El servidor escucha en `stdio` y habla el protocolo MCP (JSON-RPC 2.0).

## Herramientas disponibles

### `hola_mundo`

Devuelve un saludo de prueba.

**Request:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": { "name": "hola_mundo", "arguments": {} }
}
```

**Response:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [{ "type": "text", "text": "¡Hola mundo desde MCP!" }]
  }
}
```

### `buscar_codigo_postal`

Consulta la API de SEPOMEX para obtener los asentamientos y datos asociados a
un código postal mexicano de cinco dígitos. Recibe el argumento `codigo`; si no
hay registros, devuelve un mensaje indicando que no se encontró.

La variable `API_URL` apunta a la raíz de la API. Su valor predeterminado para
ejecución local es `http://localhost:3000`; Compose usa `http://api:3000`.

## Docker Compose y Claude Desktop

El servicio MCP usa `stdio`, por lo que se inicia bajo demanda y no publica un
puerto. Desde la raíz del repositorio, Compose inicia la API y sus dependencias
cuando Claude Desktop arranca el servicio:

```sh
docker compose --profile mcp run --rm -T mcp
```

Copia `mcp_service/claude_desktop_config.json` a la configuración de Claude
Desktop y reemplaza `/absolute/path/to/sepomex` por la ruta absoluta de este
repositorio. El usuario que ejecuta Claude Desktop debe poder ejecutar Docker.

## Flujo de inicialización

1. Cliente envía `initialize` con `protocolVersion` y capacidades.
2. Servidor responde con `serverInfo` y `capabilities`.
3. Cliente puede listar herramientas con `tools/list`.
4. Cliente invoca herramientas con `tools/call`.

