# ============================================================
# backend/Dockerfile — NestJS 11 · Node 20 bookworm-slim
# ============================================================
# Uses Debian glibc so Oracle Instant Client (thick mode) works.
# Thin mode does not require IC; thick mode loads libraries from
# ORACLE_CLIENT_LIB_DIR (set below after unzip).
#
# Stage 1 ── deps
#   OS deps + Oracle Instant Client Basic Lite + npm install
# Stage 2 ── dev  (default target for docker compose)
# Stage 3 ── build
# Stage 4 ── prod
# ============================================================

# ── Stage 1: deps ────────────────────────────────────────────
FROM node:20-bookworm-slim AS deps

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl unzip libaio1 wget \
    && rm -rf /var/lib/apt/lists/*

# Oracle Instant Client Basic Lite (Linux x64 21.13) — matches unzip folder instantclient_21_13
WORKDIR /opt/oracle
ARG INSTANTCLIENT_ZIP_URL=https://download.oracle.com/otn_software/linux/instantclient/2113000/instantclient-basiclite-linux.x64-21.13.0.0.0dbru.zip
RUN curl -fSL "${INSTANTCLIENT_ZIP_URL}" -o /tmp/ic.zip \
    && unzip -q /tmp/ic.zip -d /opt/oracle \
    && rm /tmp/ic.zip \
    && echo "/opt/oracle/instantclient_21_13" > /etc/ld.so.conf.d/oracle-instantclient.conf \
    && ldconfig

ENV LD_LIBRARY_PATH=/opt/oracle/instantclient_21_13
ENV ORACLE_CLIENT_LIB_DIR=/opt/oracle/instantclient_21_13

WORKDIR /app

COPY package.json package-lock.json* ./

RUN npm install

# ── Stage 2: dev (used by docker compose) ────────────────────
FROM node:20-bookworm-slim AS dev

RUN apt-get update && apt-get install -y --no-install-recommends \
    libaio1 wget ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=deps /opt/oracle /opt/oracle
COPY --from=deps /etc/ld.so.conf.d/oracle-instantclient.conf /etc/ld.so.conf.d/oracle-instantclient.conf
RUN ldconfig

ENV LD_LIBRARY_PATH=/opt/oracle/instantclient_21_13
ENV ORACLE_CLIENT_LIB_DIR=/opt/oracle/instantclient_21_13

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules

COPY . .

EXPOSE 3000

CMD ["npm", "run", "start:dev"]

# ── Stage 3: build ───────────────────────────────────────────
FROM deps AS build

COPY . .

RUN npx nest build

# ── Stage 4: prod ────────────────────────────────────────────
FROM node:20-bookworm-slim AS prod

RUN apt-get update && apt-get install -y --no-install-recommends \
    libaio1 ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=deps /opt/oracle /opt/oracle
COPY --from=deps /etc/ld.so.conf.d/oracle-instantclient.conf /etc/ld.so.conf.d/oracle-instantclient.conf
RUN ldconfig

WORKDIR /app

ENV NODE_ENV=production
ENV LD_LIBRARY_PATH=/opt/oracle/instantclient_21_13
ENV ORACLE_CLIENT_LIB_DIR=/opt/oracle/instantclient_21_13

COPY package.json package-lock.json* ./

RUN npm install --omit=dev

COPY --from=build /app/dist ./dist

EXPOSE 3000

CMD ["node", "dist/main"]
