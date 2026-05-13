# frontend-test-app

## Overview

`frontend-test-app` is a minimal React + Vite + TypeScript application that exercises the `backend-api-library` REST API. It demonstrates the JWT access token / rotating opaque refresh token auth flow, route protection, and role-gated navigation.

## Stack

Runtime and tooling dependencies (from `frontend/package.json`):

| Component | Version |
| --- | --- |
| React | `^19.1.0` |
| React DOM | `^19.1.0` |
| React Router DOM | `^7.14.2` |
| Vite | `^6.3.5` |
| TypeScript | `~5.8.3` |
| `@vitejs/plugin-react` | `^4.4.1` |

## Features

- Context API auth state management via `AuthProvider` and `useAuth`.
- In-memory access token: stored in React state, never persisted to `localStorage` or cookies.
- Silent refresh on mount: `AuthProvider` attempts `POST /api/auth/refresh` with `credentials: 'include'` on load; if the httpOnly refresh cookie is present and valid, the access token is restored without a login prompt.
- Deduplicated refresh: concurrent silent refresh requests (e.g. React StrictMode double-mount) are collapsed into a single in-flight network call.
- 401 auto-retry: `apiFetch` automatically attempts a silent refresh and retries the original request once on 401. Login and refresh endpoints are excluded from this retry.
- Login flow: `POST /api/auth/login` → returns `access_token`; refresh token is set server-side as an httpOnly cookie scoped to `/api/auth/refresh`.
- Logout: `POST /api/auth/logout` revokes the refresh session on the server and clears auth state in the client.
- JWT payload decoded client-side for role and user metadata without an extra network round-trip.
- `ProtectedRoute`: redirects unauthenticated users to `/login`, preserving the requested path for post-login redirect.
- `RoleRoute`: wraps `ProtectedRoute`; redirects to `/test` when the user's JWT `roles` claim does not include the required role.
- Vite dev proxy: all `/api` requests are forwarded to `http://localhost:3000` so the browser remains single-origin and the refresh cookie is sent correctly.
- Navbar: shows admin-only route links conditionally based on `ADMINISTRATOR` role in JWT.

## Prerequisites

- Node.js and npm.
- Backend API running and reachable at `http://localhost:3000` for standalone dev (e.g. `npm run start:dev` from `backend/`).
- Valid user credentials seeded into the Oracle database.

## Configuration

The frontend reads one runtime env variable:

- `VITE_API_BASE` — API base URL prepended to all `apiFetch` paths. Falls back to empty string when not set, which works with the Vite dev proxy (`/api` → `localhost:3000`).

The root `.env.example` documents `VITE_API_URL` for this purpose; the frontend code (`src/auth/api.ts`) reads `VITE_API_BASE`. Ensure the variable used in your env file matches what the code reads.

HMR and file-watching variables consumed by the Docker dev setup (set in compose overlay, not a frontend build concern):
- `VITE_HMR_HOST` — HMR WebSocket hostname.
- `VITE_HMR_PORT` — HMR WebSocket port.
- `CHOKIDAR_USEPOLLING` / `CHOKIDAR_INTERVAL` — file-watching polling for Windows/WSL2.

## Run Standalone

Run from `frontend/`.

```bash
npm install
npm run dev
```

Opens on `http://localhost:5173`. Vite proxies `/api/*` to `http://localhost:3000`.

Other available scripts:

```bash
# type-check and build for production
npm run build

# preview the production build locally
npm run preview

# lint
npm run lint
```

## Run in Docker

Run from the repository root.

Development stack (source bind-mounted, HMR enabled):

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Frontend is served by the Vite dev server at port 5173 inside the container. NGINX proxies frontend and backend traffic on port 80.

Production stack (static build baked into image, served by nginx):

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Frontend is compiled at image build time. NGINX serves the static output and terminates SSL on port 443.

## Environment Variables

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE` | API base URL prepended to `apiFetch` paths. In dev the Vite proxy makes this optional; in production set to the public API origin (e.g. `/api`). |
| `VITE_HMR_HOST` | HMR WebSocket host — must match the browser-facing hostname. Set in compose dev overlay. |
| `VITE_HMR_PORT` | HMR WebSocket port. Set in compose dev overlay. |

## Routes

| Path | Guard | Page |
| --- | --- | --- |
| `/` | Public | `PublicPage` |
| `/login` | Public | `LoginPage` |
| `/test` | `ProtectedRoute` (requires valid JWT) | `TestPage` |
| `/users` | `RoleRoute` (`ADMINISTRATOR`) | `UsersPage` |
| `/roles` | `RoleRoute` (`ADMINISTRATOR`) | `RolesPage` |
| `/module-categories` | `RoleRoute` (`ADMINISTRATOR`) | `ModuleCategoriesPage` |
| `/modules` | `RoleRoute` (`ADMINISTRATOR`) | `ModulesPage` |
| `/persons` | `RoleRoute` (`ADMINISTRATOR`) | `PersonsPage` |
| `/user-roles` | `RoleRoute` (`ADMINISTRATOR`) | `UserRolesPage` |
| `/role-modules` | `RoleRoute` (`ADMINISTRATOR`) | `RoleModulesPage` |
| `*` | Public (catch-all) | `PublicPage` |
