# FundForge AI — Integrated Monorepo

Autonomous fundraising OS: AI agents discover sponsors, write proposals, send outreach emails, and track funding.

---

## Project Structure

```
Anvil-Hackathon.-main/
├── backend/                    ← Node.js + Express API (port 5000)
│   ├── agents/                 ← AI agent logic (local JS fallbacks)
│   ├── config/                 ← DB, Redis, n8n config
│   ├── controllers/            ← Route handlers
│   ├── jobs/                   ← Cron jobs (discover, score, email, follow-up)
│   ├── middleware/             ← Error handler, rate limiting
│   ├── models/                 ← Mongoose schemas
│   ├── orchestrator/           ← Campaign workflow orchestrator
│   ├── routes/                 ← Express routers
│   ├── services/               ← LLM, email, PDF, search services
│   ├── utils/                  ← Logger, prompt builder, etc.
│   ├── .env                    ← Environment variables (fill this in)
│   └── server.js               ← Entry point
│
├── src/                        ← React frontend (Vite, port 5173)
│   ├── components/             ← Reusable UI components
│   ├── hooks/                  ← useSocket (real-time traces)
│   ├── layouts/                ← App layout with sidebar
│   ├── pages/                  ← Dashboard, Pipeline, Proposals, Traces, CreateCampaign
│   ├── services/
│   │   ├── api.js              ← Central fetch wrapper for all backend endpoints
│   │   └── agents.js           ← Agent-specific helpers
│   ├── store/
│   │   └── index.js            ← Zustand store — fetches real data from backend
│   └── App.jsx                 ← React Router setup
│
├── vite.config.js              ← Vite + API proxy (/api → localhost:5000)
└── package.json                ← Frontend deps (includes zustand, axios)
```

---

## Quick Start

### 1. Backend

```bash
cd backend
cp .env .env.local   # edit with your MongoDB URI and other secrets
npm install
npm run dev          # starts on http://localhost:5000
```

**Required `.env` values:**
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/fundforge
NODE_ENV=development
```

All other variables (n8n, Redis, email, search APIs) are optional — the system degrades gracefully.

### 2. Frontend

```bash
# From project root (not /backend)
npm install
npm run dev          # starts on http://localhost:5173
```

The Vite dev server proxies `/api/*` requests to `http://localhost:5000` automatically.

---

## Integration Points (what was fixed)

| Issue | Fix |
|-------|-----|
| `CreateCampaign.jsx` used wrong field names (`name` vs `orgName`/`eventName`) | Rewrote form with all fields matching the `Campaign` Mongoose model |
| `CreateCampaign.jsx` didn't call the backend | Now calls `POST /api/campaigns` via the Zustand store |
| `Dashboard.jsx` had hardcoded dummy stats | Now fetches real campaign/sponsor/agent data on mount |
| `Pipeline.jsx` showed static hardcoded cards | Now groups real sponsors by their `status` field from the backend |
| `Proposals.jsx` used static fake proposals | Now fetches from `GET /api/proposals`; falls back to demo data |
| `Traces.jsx` showed static log entries | Now fetches agents from backend; supports manual job triggers |
| `src/services/api.js` was empty | Full fetch wrapper for every backend route |
| `src/services/agents.js` was empty | Agent helpers pointing to the API service |
| `src/store/index.js` used `zustand` (not in package.json) | Added `zustand` + `axios` to `package.json` |
| `useSocket.js` pointed to `localhost:4000` | Updated to `localhost:5000`; gracefully handles missing `socket.io-client` |
| `vite.config.js` had no backend proxy | Added `/api` → `localhost:5000` proxy |
| `backend/server.js` cron paths had a space (`./ jobs/`) | Fixed to `./jobs/` |
| Backend CORS blocked the Vite dev origin | Explicit CORS config for `localhost:5173` and `localhost:4173` |
| Backend used `app.listen` (no Socket.IO) | Upgraded to `http.createServer` + Socket.IO for real-time traces |
| `backend/package.json` missing `winston`, `socket.io` | Added both dependencies |

---

## API Reference

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Backend health check |
| POST | `/api/campaigns` | Create a campaign |
| GET | `/api/campaigns` | List all campaigns |
| POST | `/api/campaigns/:id/start` | Start AI workflow for a campaign |
| GET | `/api/sponsors` | Get all sponsors |
| GET | `/api/sponsors/campaign/:id` | Get sponsors for a campaign |
| GET | `/api/proposals` | Get all proposals |
| GET | `/api/agents` | List all 10 AI agents with config status |
| POST | `/api/agents/jobs/run` | Manually run a background job |
| POST | `/api/agents/:key/run` | Trigger a specific n8n agent |
| GET | `/api/reports/campaign/:id` | Full campaign report |

---

## Real-time Traces

The backend emits `trace` events via Socket.IO. The frontend's `useSocket` hook listens and pushes them to the Zustand store, which the `ActivityFeed` and `Traces` page display live.

To emit a trace from any backend job/agent:
```js
if (global.io) {
  global.io.emit('trace', {
    agent: 'SponsorHunter',
    action: 'Found new sponsor: Anthropic',
    status: 'success',
    time: new Date().toLocaleTimeString(),
  });
}
```
