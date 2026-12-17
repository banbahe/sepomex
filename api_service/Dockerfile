FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

RUN apk add --no-cache curl
RUN addgroup -S -g 1001 user_config \
 && adduser -S -u 1001 -G user_config user_config

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

USER user_config
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=5 \
  CMD curl -fsS http://localhost:3000/health || exit 1

CMD ["node", "src/index.js"]