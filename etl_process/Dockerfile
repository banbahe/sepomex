FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

RUN addgroup -S -g 1001 user_config \
 && adduser -S -u 1001 -G user_config user_config

COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY src ./src
COPY tests ./tests

USER user_config
CMD ["node", "src/index.js"]