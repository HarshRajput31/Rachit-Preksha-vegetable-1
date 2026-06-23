# Rachit-Preksha-vegetable-


# FreshVeg Connect

A farm-to-customer vegetable ordering platform: a TanStack Start (Vite + React 19)
frontend backed by a Node.js + Express + TypeScript API with Socket.IO realtime
updates, Prisma + PostgreSQL persistence, and Cloudinary media storage.

- **Frontend:** `/` (TanStack Start, Vite, React 19, ShadCN, Tailwind v4, React Query)
- **Backend:** `/server` (Express, Socket.IO, Prisma, PostgreSQL, Cloudinary; bun)

## Deployment

### Local development

**Backend (`/server`):**

1. `cd server && bun install`
2. Copy `server/.env.example` to `server/.env` and fill in values (database URL,
   JWT secrets, Cloudinary credentials, `FRONTEND_ORIGIN`).
3. Apply the schema and seed data:
   - `bun run prisma:migrate:dev` (creates/updates the local schema)
   - `bun run prisma:seed` (loads the starter catalog and an admin user)
4. `bun run dev` — starts the API + Socket.IO server (default port `4000`).

**Frontend (repo root):**

1. `bun install` (or `npm install`)
2. Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` to the backend URL
   (e.g. `http://localhost:4000`).
3. `bun run dev` (or `npm run dev`) — starts the Vite dev server.

### Backend → Railway

1. Create a Railway project and add the **PostgreSQL** plugin; Railway exposes a
   managed `DATABASE_URL`.
2. Add a service from this repo with **root directory** set to `server`.
3. Set the environment variables from `server/.env.example`
   (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, the `CLOUDINARY_*` credentials,
   `FRONTEND_ORIGIN` = your Vercel URL, etc.). `DATABASE_URL` and `PORT` are
   provided by Railway.
4. **Build:** `bun install && bun run build` (the `postinstall` hook runs
   `prisma generate`).
5. **Start:** run migrations, then boot the compiled server:
   `bun run prisma:migrate && bun run start`
   (`prisma:migrate` runs `prisma migrate deploy`). Optionally run
   `bun run prisma:seed` once to populate initial data.

### Frontend → Vercel

1. Import the repository into Vercel (framework preset: Vite / TanStack Start;
   root directory left at the repo root).
2. Set the environment variable `VITE_API_BASE_URL` to the deployed Railway
   backend URL (no trailing slash).
3. Deploy. The default build command (`vite build`) and output are detected
   automatically.
4. Ensure the backend's `FRONTEND_ORIGIN` matches the Vercel domain so CORS and
   the Socket.IO handshake accept the frontend.
