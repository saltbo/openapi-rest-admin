FROM node:24-alpine AS build
WORKDIR /src
RUN npm install --global pnpm@10.30.2
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/openapi-rest-admin/package.json packages/openapi-rest-admin/
COPY apps/console/package.json apps/console/
RUN pnpm install --frozen-lockfile --ignore-scripts --filter console...
COPY packages/openapi-rest-admin packages/openapi-rest-admin
COPY apps/console apps/console
RUN pnpm --filter console... build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /src/apps/console/dist ./
USER node
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT ?? 8080}/health`).then(({ ok }) => process.exit(ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server/main.mjs", "/config"]
