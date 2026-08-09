# ============================================
# 1. Build Stage
# ============================================
FROM --platform=linux/amd64 node:24-alpine AS base

FROM base AS build

WORKDIR /app

COPY package*.json yarn.lock* ./

RUN if [ -f yarn.lock ]; then yarn install --frozen-lockfile; \
    elif [ -f package-lock.json ]; then npm ci; \
    else npm install; fi

COPY prisma ./prisma/
COPY prisma.config.ts ./

# Set a placeholder DATABASE_URL for prisma generate (not used at build time)
ENV DATABASE_URL="postgresql://buildtime-placeholder/buildtime"

RUN npm exec -- prisma generate

COPY . .

RUN npm run build

# ============================================
# 2. Final Runtime Image
# ============================================
FROM base

WORKDIR /app

RUN apk add --no-cache curl

COPY --from=build /app/package*.json /app/yarn.lock* ./

RUN if [ -f yarn.lock ]; then yarn install --frozen-lockfile --production; \
    else npm ci --omit=dev; fi

# Copy prisma schema and generated client from build stage
COPY --from=build /app/prisma ./prisma/
COPY --from=build /app/prisma.config.ts ./prisma.config.ts

# Copy built output
COPY --from=build /app/dist ./dist

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh && \
    chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3001

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "dist/src/main"]
