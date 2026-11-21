# Node 22 slim (Debian-based, compatible with Prisma's default binary targets).
FROM node:22-slim

# Build tools for native dependencies (bcrypt) and openssl for Prisma.
RUN apt-get update && apt-get install -y python3 make g++ openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/app

# Manifests first, so the install layer is cached until dependencies change.
COPY package*.json ./
COPY nx.json ./
COPY tsconfig*.json ./

# Prisma and ts-node are dev dependencies but are needed at runtime: the release
# workflow runs migrations (and the one-off seed) from this same image.
RUN npm ci --legacy-peer-deps

COPY . .

# Prisma validates the datasource at generate time, so a placeholder URL is needed
# here; the real values arrive at runtime from Secret Manager.
RUN DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder" \
    DIRECT_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder" \
    npm run db:generate

# Build the NestJS API through Nx into dist/apps/api/main.js.
RUN npm run build

RUN groupadd --gid 1001 nodejs && \
    useradd --uid 1001 --gid nodejs --shell /bin/bash --create-home nodejs && \
    chown -R nodejs:nodejs /usr/src/app

USER nodejs

ENV PORT=4100
EXPOSE 4100

HEALTHCHECK --interval=30s --timeout=3s --start-period=60s \
  CMD node -e "require('http').get('http://localhost:' + process.env.PORT + '/api/v1/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

CMD ["node", "dist/apps/api/main.js"]
