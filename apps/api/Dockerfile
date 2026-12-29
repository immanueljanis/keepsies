FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
RUN npm ci --omit=dev --workspace @keepsies/api && npm cache clean --force
COPY packages/core packages/core
COPY apps/api apps/api
ENV NODE_ENV=production
USER node
CMD ["node", "--max-old-space-size=96", "--max-semi-space-size=2", "apps/api/main.ts"]
