# AI Business Inbox

React + Vite frontend, Node/Express backend, MongoDB, JWT auth, OpenRouter AI tools (`getProduct`, `createLead`), plus Phase 2 business workflows (products, leads, quotations, follow-ups, Redis/BullMQ worker, notifications, audit logs).

## Features

- JWT login/register with business-scoped data access
- Dashboard, Inbox, Customers, Products, Leads, Quotations, Follow-ups
- In-app notification bell; audit log API
- Conversation messages + AI analysis / AI process workflow
- Optional Redis + separate BullMQ worker for due follow-ups (API does not require Redis)

## Stack

- Frontend: React, Vite, Axios, React Router
- Backend: Express, Mongoose, bcryptjs, jsonwebtoken, Helmet, rate limiting
- Jobs: BullMQ + ioredis (worker process)
- AI: OpenRouter Chat Completions + function tools
- Database: MongoDB

## Local setup

1. Start MongoDB locally (or set an Atlas URI).
2. Backend API:

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

3. Frontend:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

4. Optional — Redis + follow-up worker (required for due follow-up processing):

```bash
# Example with Docker:
docker run -d --name abi-redis -p 6379:6379 redis:7

# In backend .env set:
# REDIS_URL=redis://127.0.0.1:6379

cd backend
npm run worker
```

5. Seed demo data (from repo root, with `mongosh`) — **local only**:

```bash
ALLOW_DESTRUCTIVE_SEED=true mongosh mongodb://127.0.0.1:27017/ai_business_inbox seed.js
```

Optional inbox sample (blocked in production / remote URI unless `ALLOW_SEED=true`):

```bash
cd backend
node src/seed/seedInbox.js
```

## Environment variables

Backend (never commit real values):

- `PORT` – API port (default `5000`)
- `MONGO_URI` – MongoDB connection string
- `JWT_SECRET` – strong secret for tokens
- `JWT_EXPIRES_IN` – optional, default `7d`
- `CORS_ORIGIN` – comma-separated frontend origins
- `OPENROUTER_API_KEY` – server-side only
- `OPENROUTER_MODEL` – model id (default `openrouter/free`)
- `REDIS_URL` – optional for API; required for `npm run worker`
- `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` – alternative to `REDIS_URL`

Frontend:

- `VITE_API_URL` – backend API base, e.g. `http://localhost:5000/api`

## Demo account

After a successful local `seed.js` run, use the credentials printed by the script
(`owner@abcfurniture.demo` and the local-only password shown there).

Do not reuse seed passwords on shared or production databases; change them immediately.

## Main AI workflow

1. Login
2. Open Inbox → select conversation
3. Send a customer message such as: `I need 20 office chairs for my new office. Please send me the price.`
4. Click **Analyze with AI** for structured intent extraction
5. Click **Process with AI** for product lookup, lead creation, and reply

## Scripts

Backend:

```bash
npm run dev
npm start
npm run worker
npm run smoke:phase2
npm run seed:safe
```

Smoke test (API must already be running; uses seeded credentials):

```bash
cd backend
SMOKE_EMAIL=owner@abcfurniture.demo SMOKE_PASSWORD=your_seed_password npm run smoke:phase2
```

Frontend:

```bash
npm run dev
npm run build
npm run preview
```

## Documentation

- [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md) — modules, models, APIs, env names, status
- [docs/PROJECT_FLOW.md](docs/PROJECT_FLOW.md) — end-to-end flows with diagrams

## Deployment notes

- Host frontend (e.g. Vercel) and backend (e.g. Render) separately
- Backend **Start Command** must be `npm start` (not `npm run dev`)
- Backend **Root Directory** should be `backend`
- Add a Render **Background Worker** with start command `npm run worker` and the same `backend` root + env (including Redis)
- Attach a Redis instance (Render Redis or external) and set `REDIS_URL`
- Frontend **Root Directory** should be `frontend`; SPA rewrites are in `frontend/vercel.json`
- Set production `MONGO_URI`, unique `JWT_SECRET`, `OPENROUTER_API_KEY`
- Set `CORS_ORIGIN` to the exact frontend URL(s)
- Set frontend `VITE_API_URL` to the deployed backend `/api` URL before build
- Atlas Network Access must allow Render
- Login and inbox work even if Redis/worker are down; follow-up jobs need both
- Safe demo seed (does not wipe users; blocked for production/remote URI unless `ALLOW_SEED=true`):

```bash
cd backend
OWNER_EMAIL=owner@devfurniture.demo npm run seed:safe
```

- Do not commit `.env` files; keep `JWT_SECRET` and API keys out of git and rotate if exposed
- Health check: `GET /`
- Destructive root `seed.js` requires `ALLOW_DESTRUCTIVE_SEED=true` and refuses `NODE_ENV=production`

## Known limitations

- Dashboard stats are static placeholders
- No conversation create HTTP API (use seeds / existing data)
- No channel webhooks, RAG, or multi-tenant SaaS expansion yet (later phases)
