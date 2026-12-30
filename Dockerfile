FROM --platform=$BUILDPLATFORM node:26-alpine AS web
WORKDIR /shop
RUN npm install --global corepack && corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --ignore-scripts --filter "@shop/web..." && pnpm build

FROM --platform=$BUILDPLATFORM node:26-alpine AS packages
ARG TARGETARCH
WORKDIR /shop
RUN npm install --global corepack && corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --ignore-scripts --prod --filter "@shop/api..." --os=linux --cpu="${TARGETARCH/amd64/x64}" --libc=musl

FROM node:26-alpine
WORKDIR /shop
COPY --from=packages /shop/node_modules ./node_modules
COPY --from=packages /shop/packages/contracts ./packages/contracts
COPY --from=packages /shop/apps/api ./apps/api
COPY --from=web /shop/apps/web/dist ./apps/web/dist
USER node
CMD ["node", "apps/api/src/start.ts"]
