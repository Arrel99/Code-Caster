FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY assets ./assets
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4173
ENV DATA_DIR=/app/data
COPY package.json server.mjs ./
COPY server ./server
COPY --from=builder /app/dist ./dist
VOLUME ["/app/data"]
EXPOSE 4173
CMD ["node", "server/index.mjs"]
