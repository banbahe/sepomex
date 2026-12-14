services:
  postgres:
    image: postgres:16-alpine
    container_name: cp_postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_INITDB_ARGS: "--encoding=UTF8 --locale=C"
    volumes:
      - pg_data:/var/lib/postgresql/data
      - ./sql:/docker-entrypoint-initdb.d:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 5s
      timeout: 5s
      retries: 10
    deploy:
      resources:
        limits: { cpus: '0.5', memory: 256M }

  redis:
    image: redis:7-alpine
    container_name: cp_redis
    restart: unless-stopped
    command: ["redis-server", "--maxmemory", "64mb",
              "--maxmemory-policy", "allkeys-lru",
              "--save", "", "--appendonly", "no"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 10
    deploy:
      resources:
        limits: { cpus: '0.25', memory: 96M }

  etl:
    build: .
    container_name: cp_etl
    depends_on:
      postgres: { condition: service_healthy }
      redis:    { condition: service_healthy }
    environment:
      PGHOST: postgres
      PGPORT: 5432
      PGUSER: ${POSTGRES_USER}
      PGPASSWORD: ${POSTGRES_PASSWORD}
      PGDATABASE: ${POSTGRES_DB}
      REDIS_URL: redis://redis:6379
      INPUT_FILE: /data/cpdescarga.txt
      BATCH_SIZE: ${BATCH_SIZE:-500}
      LOG_LEVEL: ${LOG_LEVEL:-info}
    volumes:
      - ./data:/data:ro
    deploy:
      resources:
        limits: { cpus: '0.5', memory: 256M }
    command: ["node", "src/index.js"]

volumes:
  pg_data: