# Community Discussion Forum with Real-Time Chat

A TypeScript monorepo for a community forum with authenticated discussions, threaded comments, voting, bookmarks, moderation, notifications, search, uploads and Socket.IO chat.

## Prerequisites
- Node.js 20+ and npm 10+
- Docker Desktop with Compose
- For manual development: PostgreSQL 16, Redis 7 and (optionally) Meilisearch/MinIO

## One-command Docker setup
1. Copy `.env.example` to `.env`.
2. Run `docker compose up --build`.
3. Open the web app at http://localhost:3000, API at http://localhost:3001 and Socket.IO at http://localhost:4001.

The API container applies the Prisma schema and seeds demo data on startup. Development secrets in `.env.example` are not suitable for production; replace them before deployment.

## Manual setup

### macOS / Linux
```bash
cp .env.example .env
npm install
cd apps/api
npx prisma generate
npx prisma db push
npx prisma db seed
cd ../..
npm run dev:api
# In separate terminals:
npm run dev:ws
npm run dev:web
```

### Windows PowerShell
```powershell
Copy-Item .env.example .env
npm install
Set-Location apps/api
npx prisma generate
npx prisma db push
npx prisma db seed
Set-Location ../..
npm run dev:api
# In separate PowerShell terminals:
npm run dev:ws
npm run dev:web
```

For migration-based workflows use `npx prisma migrate dev --name init` instead of `prisma db push`, then `npx prisma db seed`.

## Demo accounts
- Admin: `admin@forum.local` / `ForumAdmin123!`
- Moderator: `mod@forum.local` / `ForumMod123!`
- Member: `alex@forum.local` / `ForumMember123!`
- Member: `sam@forum.local` / `ForumMember123!`

## Endpoints
- Web: `http://localhost:3000`
- REST API: `http://localhost:3001`
- WebSocket: `http://localhost:4001`
- PostgreSQL: `localhost:5432`; Redis: `localhost:6379`
- Meilisearch: `http://localhost:7700`; MinIO console: `http://localhost:9001`

REST routes include `/auth`, `/users`, `/categories`, `/tags`, `/posts`, `/comments`, `/rooms`, `/search`, `/files`, `/moderation`, `/notify` and `/jobs`. The API uses bearer JWT authentication for protected routes. Socket clients pass `{ auth: { token } }`.

## Architecture and security notes
- NestJS API uses DTO validation, Helmet, CORS, rate limiting, bcrypt and JWT guards.
- Prisma is the source of truth; search has a Prisma fallback if Meilisearch is unavailable.
- Socket.IO validates JWTs and persists chat messages through Prisma. Redis adapter enables multi-instance fan-out.
- Uploads validate MIME type and size; local disk storage is the fallback when S3 is not configured.
- Before production: use TLS, rotate secrets, configure object-storage policies, add backups, set trusted CORS origins, run migrations as a release step, and review rate limits/retention policies.
