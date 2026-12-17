# SEPOMEX · CRUD de Códigos Postales

![SEPOMEX](doc/image-0.png)

Proyecto demo de conciliación de códigos postales de México (SEPOMEX / Catálogo
Nacional de Códigos Postales de Correos de México). Consta de tres servicios
orquestados con Docker Compose:

| Servicio | Tecnología | Descripción |
|---|---|---|
| [`api_service/`](api_service/) | Node.js ≥ 22 · Express 4 | API RESTful con caché Redis (TTL 30 días) y persistencia en PostgreSQL. Documentación Swagger en `/docs`. |
| [`etl_process/`](etl_process/) | Node.js ≥ 22 | Proceso ETL que carga el archivo oficial `cpdescarga.txt` (15 columnas, delimitado por `|`) en PostgreSQL y Redis, con detección automática de codificación (UTF-8 / Windows-1252). |
| [`frontend_service/`](frontend_service/) | Next.js 15 · React 19 · Tailwind CSS | Interfaz web para buscar, listar, crear, editar y eliminar códigos postales. |

Además se utilizan **PostgreSQL 16** (base de datos `postal_codes`) y
**Redis 7** (caché de la API y almacenamiento del ETL).

---

## Arquitectura

```
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│ frontend_service │ ───► │   api_service    │ ───► │    PostgreSQL    │
│  Next.js (3001)  │ API  │  Express (3000)  │  SQL │      (5432)      │
└──────────────────┘      └────────┬─────────┘      └────────▲─────────┘
                                   │ cache-aside             │ carga inicial
                            ┌──────▼─────────┐      ┌────────┴─────────┐
                            │     Redis      │ ◄─── │   etl_process    │
                            │     (6379)     │      │  cpdescarga.txt  │
                            └────────────────┘      └──────────────────┘
```

- El **ETL** trunca y recarga la tabla `postal_codes`, inserta por lotes
  (transaccional) y publica cada registro en Redis (`cp:record:*`, TTL 30 días).
- La **API** usa el patrón *cache-aside*: consulta Redis (`api:v1:cp:<codigo>`)
  y, si no hay *hit*, consulta PostgreSQL y rellena la caché. Las operaciones
  de escritura invalidan la caché del código postal afectado.
- El **frontend** actúa como proxy hacia la API (`/api/postal-codes/*` →
  `API_URL`), sin exponer credenciales al navegador.

---

## Requisitos previos

- [Docker](https://docs.docker.com/get-docker/) y Docker Compose v2.
- [Node.js](https://nodejs.org/) ≥ 22 (solo para desarrollo local sin Docker).
- Archivo de datos `etl_process/data/cpdescarga.txt` (Catálogo Nacional de
  Códigos Postales de Correos de México).

---

## Inicio rápido con Docker Compose

Desde la raíz del repositorio:

### 1. Levantar la base de datos y Redis

```sh
docker compose up -d postgres redis
```

El contenedor de PostgreSQL inicializa automáticamente el esquema con el script
[`etl_process/sql/01-schema.sql`](etl_process/sql/01-schema.sql) (tabla
`postal_codes` e índices por código, municipio, estado y asentamiento).

### 2. Ejecutar el proceso ETL (carga de datos)

```sh
docker compose --profile etl run --rm etl
```

El proceso lee `/data/cpdescarga.txt`, trunca la tabla, inserta por lotes de
500 registros y almacena los datos en Redis. Puedes seguir su progreso en las
claves `etl:cpdescarga:progress` y `etl:cpdescarga:status`.

### 3. Levantar la API y el frontend

```sh
docker compose up -d api frontend
```

| Servicio | URL |
|---|---|
| Frontend | <http://localhost:3001> |
| API | <http://localhost:3000> |
| Documentación Swagger | <http://localhost:3000/docs> |
| Healthcheck | <http://localhost:3000/health> |

> Los puertos se publican únicamente en `127.0.0.1`. Puedes cambiarlos con las
> variables `API_PORT` y `FRONTEND_PORT` (ver [Variables de entorno](#variables-de-entorno)).

### Comandos útiles

```sh
docker compose ps                 # estado de los servicios
docker compose logs -f api        # logs de la API
docker compose down               # detener todo
docker compose down -v            # detener y borrar volúmenes (postgres_data, redis_data)
```

---

## Desarrollo local (sin Docker)

Cada servicio es independiente; necesitas PostgreSQL y Redis accesibles.

### API

```sh
cd api_service
npm install
npm run dev        # node --watch src/index.js (puerto 3000)
npm test           # node --test tests/
```

### ETL

```sh
cd etl_process
npm install
INPUT_FILE=./data/cpdescarga.txt npm start
npm test
```

### Frontend

```sh
cd frontend_service
npm install
npm run dev        # http://localhost:3000 (Next.js dev)
npm run build      # build de producción (output standalone)
npm run lint
```

Para que el frontend apunte a una API fuera de Docker, define `API_URL` en
`frontend_service/.env.local` (por ejemplo `API_URL=http://localhost:3000`).

---

## Endpoints de la API

Prefijo base: `/api/v1/postal-codes`

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/v1/postal-codes/:codigo` | Asentamientos de un código postal (5 dígitos). Cabecera `X-Cache: HIT\|MISS`. |
| `GET` | `/api/v1/postal-codes` | Lista paginada con filtros `estado`, `mnpio`, `asenta`, `limit` (máx. 500) y `offset`. |
| `POST` | `/api/v1/postal-codes` | Crea un asentamiento (201 + `Location`). Invalida la caché. |
| `PUT` | `/api/v1/postal-codes/:id` | Actualiza un registro por `id`. Invalida la caché anterior y nueva. |
| `DELETE` | `/api/v1/postal-codes/:id` | Elimina un registro por `id`. Invalida la caché. |
| `GET` | `/health` | Estado del servicio (`{ "status": "ok" }`). |
| `GET` | `/docs` | Interfaz Swagger UI (OpenAPI 3.0.3). |

Ejemplo:

```sh
curl http://localhost:3000/api/v1/postal-codes/01000
```

---

## Variables de entorno

### Orquestación (raíz del repositorio, `docker-compose.yaml`)

| Variable | Default | Descripción |
|---|---|---|
| `POSTGRES_USER` | `user_etl` | Usuario de PostgreSQL. |
| `POSTGRES_PASSWORD` | `sepomex_local` | Contraseña de PostgreSQL. |
| `POSTGRES_DB` | `cpdescarga` | Base de datos. |
| `POSTGRES_PORT` | `5432` | Puerto publicado en `127.0.0.1`. |
| `API_PORT` | `3000` | Puerto publicado de la API. |
| `FRONTEND_PORT` | `3001` | Puerto publicado del frontend. |
| `BATCH_SIZE` | `500` | Tamaño de lote del ETL. |
| `LOG_LEVEL` | `info` | Nivel de log (`fatal`, `error`, `warn`, `info`, `debug`, `trace`). |

### API (`api_service`)

| Variable | Default | Descripción |
|---|---|---|
| `PORT` | `3000` | Puerto HTTP. |
| `PGHOST` / `PGPORT` | `postgres` / `5432` | Conexión PostgreSQL. |
| `PGUSER` / `PGPASSWORD` / `PGDATABASE` | — | Credenciales y base de datos. |
| `REDIS_URL` | `redis://redis:6379` | Conexión Redis. |
| `REDIS_TTL` | `2592000` (30 días) | TTL de la caché, en segundos. |
| `REDIS_PREFIX` | `api:v1:cp:` | Prefijo de las claves de caché. |
| `LOG_LEVEL` | `info` | Nivel de log. |

### ETL (`etl_process`)

| Variable | Default | Descripción |
|---|---|---|
| `PGHOST` / `PGPORT` | `localhost` / `5432` | Conexión PostgreSQL. |
| `PGUSER` / `PGPASSWORD` / `PGDATABASE` | — | Credenciales y base de datos. |
| `REDIS_URL` | `redis://localhost:6379` | Conexión Redis. |
| `INPUT_FILE` | `./data/cpdescarga.txt` | Archivo del catálogo SEPOMEX. |
| `BATCH_SIZE` | `500` | Registros por lote transaccional. |
| `LOG_LEVEL` | `info` | Nivel de log. |

### Frontend (`frontend_service`)

| Variable | Default | Descripción |
|---|---|---|
| `API_URL` | `http://api:3000` | URL base de la API (proxy del servidor). |

---

## Estructura del proyecto

```
sepomex/
├── api_service/            # API REST (Express + PostgreSQL + Redis)
│   ├── src/
│   │   ├── config.js       # Configuración por variables de entorno
│   │   ├── app.js          # Express: helmet, cors, pino-http, /health, /docs
│   │   ├── index.js        # Arranque y apagado graceful (SIGTERM/SIGINT)
│   │   ├── routes/         # Rutas con documentación OpenAPI
│   │   ├── controllers/    # Validación y respuestas HTTP
│   │   ├── services/       # Lógica de negocio + caché cache-aside
│   │   ├── repositories/   # Acceso a datos (pg)
│   │   └── middlewares/    # 404 y manejo centralizado de errores
│   └── tests/
├── etl_process/            # Carga del catálogo oficial
│   ├── sql/01-schema.sql   # Esquema de la tabla postal_codes
│   ├── data/               # cpdescarga.txt (no se sube al repositorio)
│   └── src/                # parser, encoding, etl, redis-store
├── frontend_service/       # Interfaz web (Next.js 15 + React 19)
│   ├── app/                # Páginas y proxy API (/api/postal-codes)
│   ├── components/         # SearchBar, ResultsTable, Modal, Toast, etc.
│   └── lib/                # Cliente API y tipos
├── doc/                    # Documentación e imágenes
├── docker-compose.yaml     # Orquestación de los 5 servicios
└── .gitignore              # Exclusión de secretos y artefactos
```

---

## Seguridad

- **Nunca subas credenciales al repositorio.** Los archivos `.env` y `.env.*`
  están excluidos mediante [`.gitignore`](.gitignore); si necesitas compartir
  configuración de ejemplo, usa un archivo `.env.example` sin valores reales.
- El `.gitignore` excluye además certificados y claves privadas (`*.pem`,
  `*.key`, `*.p8`), respaldos (`*.bak`), artefactos de build (`.next/`, `out/`,
  `dist/`) y datos locales de PostgreSQL/Redis.
- Las contraseñas por defecto en `docker-compose.yaml` (`sepomex_local`) son
  solo para entorno local. **Cámbialas** en cualquier despliegue real y
  define `POSTGRES_PASSWORD` (y `PGPASSWORD` si ejecutas los servicios fuera
  de compose) mediante variables de entorno o un gestor de secretos.
- La API desactiva `x-powered-by`, aplica `helmet`, limita el cuerpo de las
  peticiones a 100 KB y oculta los detalles internos de los errores 5xx.
- Los contenedores se ejecutan con usuario no root (uid 1001) e incluyen
  *healthchecks*.

---

## Licencia

Proyecto demo con fines educativos. El Catálogo Nacional de Códigos Postales
pertenece a [Correos de México](https://www.correosdemexico.gob.mx/).
