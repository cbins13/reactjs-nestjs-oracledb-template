# Frontend API test client

Minimal **Vite + React + TypeScript** app to exercise [backend-api-library](../backend-api-library): login (`POST /auth/login`), JWT access token, httpOnly refresh cookie (rotated on `POST /auth/refresh`), protected `GET /auth/profile`, and `GET /users` behind a **frontend-only** `ADMINISTRATOR` role check (JWT `roles` claim).

## Prerequisites

- Backend running on **http://localhost:3000** (e.g. `npm run start:dev` in `backend-api-library`).
- Valid user credentials in the Oracle `CHRISTIAN2.USERS` table (and `USER_ROLE` / `ROLE` for roles).

## Why a Vite proxy?

The refresh cookie uses `sameSite: 'lax'` and `path: '/auth/refresh'`. The dev server runs on **port 5173**, so the app proxies `/auth` and `/users` to port 3000 — the browser sees a single origin and sends cookies correctly.

## Run

```bash
cd frontend-test-app
npm install
npm run dev
```

Open **http://localhost:5173**.

## Routes

| Path      | Access |
|-----------|--------|
| `/`       | Public |
| `/login`  | Public |
| `/test`   | Requires JWT (after login or silent refresh) |
| `/users`  | Shown in nav and allowed only if JWT `roles` includes `ADMINISTRATOR` |

## Production note

For a real deployment you would configure your reverse proxy or CORS + cookie domain/SameSite explicitly; this repo targets **local integration testing** only.
