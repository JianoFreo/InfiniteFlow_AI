FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Waits and retries when a download fails. The cache keeps finished downloads between tries and builds.
RUN --mount=type=cache,target=/root/.npm \
    for i in 1 2 3 4 5; do \
      npm ci --fetch-retries=5 --fetch-timeout=120000 && exit 0; \
      echo "Install failed (try $i of 5), waiting 15 s"; sleep 15; \
    done; exit 1
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    for i in 1 2 3 4 5; do \
      npm ci --omit=dev --fetch-retries=5 --fetch-timeout=120000 && exit 0; \
      echo "Install failed (try $i of 5), waiting 15 s"; sleep 15; \
    done; exit 1
COPY --from=build /app/dist ./dist
EXPOSE 5000
CMD ["node", "dist/server.js"]
