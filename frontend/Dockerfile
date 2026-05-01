# ============================================================
# frontend/Dockerfile — React 18 + Vite 5 · Node 20-alpine
# ============================================================
# Stage 1 ── deps
#   Install dependencies; cached independently from source.
# Stage 2 ── dev  (default target for docker compose)
#   Source is bind-mounted; Vite HMR serves on port 5173.
# Stage 3 ── build  (CI / production)
#   Produces a static dist/ bundle.
# Stage 4 ── prod   (serve via nginx)
#   Lightweight nginx image to serve the built bundle.
# ============================================================

# ── Stage 1: deps ────────────────────────────────────────────
FROM node:20-alpine AS deps

WORKDIR /app

COPY package.json package-lock.json* ./

RUN npm install

# ── Stage 2: dev (used by docker compose) ────────────────────
FROM node:20-alpine AS dev

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules

# Source is bind-mounted at runtime for HMR.
COPY . .

EXPOSE 5173

# --host 0.0.0.0 makes Vite reachable from outside the container
CMD ["npx", "vite", "--host", "0.0.0.0"]

# ── Stage 3: build ───────────────────────────────────────────
FROM deps AS build

COPY . .

RUN npx vite build

# ── Stage 4: prod (nginx) ────────────────────────────────────
FROM nginx:1.27-alpine AS prod

COPY --from=build /app/dist /usr/share/nginx/html

# Forward all routes to index.html for client-side routing
RUN printf 'server {\n\
    listen 80;\n\
    root /usr/share/nginx/html;\n\
    index index.html;\n\
    location / {\n\
        try_files $uri $uri/ /index.html;\n\
    }\n\
}\n' > /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
