FROM node:24-bookworm-slim
WORKDIR /srv/towntap
COPY appwrite/functions/marketplace-api/package*.json appwrite/functions/marketplace-api/
RUN npm ci --prefix appwrite/functions/marketplace-api --omit=dev --no-fund --no-audit
COPY appwrite/schema.json appwrite/
COPY appwrite/functions/marketplace-api/*.mjs appwrite/functions/marketplace-api/
COPY scripts/appwrite-admin.ts scripts/backup.ts scripts/restore.ts scripts/snapshot.ts scripts/setup-appwrite.ts scripts/monitor.mjs scripts/seed-categories.ts scripts/vault.mjs scripts/
COPY tests/marketplace/checkout.test.mjs tests/marketplace/
USER node
CMD ["node","--test","tests/marketplace/checkout.test.mjs"]
