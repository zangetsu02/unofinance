FROM node:26-slim AS build
RUN npm i -g pnpm@12.24.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:26-slim
WORKDIR /app
# The build output is self-contained: server code, its node_modules and the database migrations.
COPY --from=build /app/.output ./.output
ENV NODE_ENV=production PORT=3000 NUXT_DATABASE_URL=pglite:/data/db
VOLUME /data
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
