FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# npm skips optional packages that fail to download, and Vite's Linux binaries are optional. Loading Vite here
# catches an incomplete install, so it is retried instead of being cached and breaking every later build.
RUN --mount=type=cache,target=/root/.npm \
    for i in 1 2 3 4 5; do \
      npm ci --fetch-retries=5 --fetch-timeout=120000 \
        && node -e "import('vite').then(() => import('@tailwindcss/vite')).catch((e) => { console.error(e.message); process.exit(1) })" \
        && exit 0; \
      echo "Install incomplete (try $i of 5), waiting 15 s"; sleep 15; \
    done; exit 1
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
