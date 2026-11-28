# FinSight AI

**FinSight AI** is a full-stack, multi-agent financial research cockpit built for everyday retail investors. Enter any stock ticker (Indian NSE/BSE or US equities), and an orchestrated team of **5 specialist AI agents** plus a **personalized synthesis agent** analyzes live market data, technical indicators, fundamentals, and recent news in plain, jargon-free English.

> **Disclaimer:** FinSight AI is an educational and research decision-support tool. It does **not** execute trades or provide licensed financial advice.

---

## Key Features

- **5 Specialist AI Agents + Personalized Synthesis**
  - **Market Agent** — Price trends, momentum, 14-day RSI, 20/50-day SMAs, 52-week range, and volume.
  - **Fundamental Agent** — P/E, forward P/E, net & operating margins, ROE, debt-to-equity, dividends, and analyst targets.
  - **Options Agent** — Price swings, Beta, and annualized volatility.
  - **Sentiment Agent** — Recent news headlines and analyst consensus mood.
  - **Portfolio Agent** — Beginner suitability and position-sizing caution.
  - **Master Investment Guide (Synthesis)** — Combines specialist findings with your personal **Investor Profile** (`Careful & Safe`, `Moderate`, or `High Growth`) to produce a tailored `personalizedFit` verdict, catalysts, risks, and action plan.
- **Real-Time SSE Streaming**: Streams progress event-by-event (`marketData` → `agent_start` → `agent_complete` → `synthesis_start` → `synthesis_complete` → `done`) over Server-Sent Events, with automatic batch fallback.
- **Deterministic Grounding Before AI Reasoning**: Fetches live price history, computes technical indicators in JavaScript, and passes only verified, domain-sliced JSON facts to each agent.
- **Dual LLM Provider Support**: Switch seamlessly via `.env` between **local inference (Ollama)** and **cloud models (OpenRouter)** with built-in timeouts, automatic retries, and reasoning-model (`<think>`) handling.
- **Universal Ticker Resolution**: Supports NSE/BSE tickers (`.NS` / `.BO`), common aliases (`SBI`, `INFOSYS`, `TISCO`, `AIRTEL`), US equities (`AAPL`, `NVDA`, `MSFT`), and live Yahoo Finance ticker search.
- **Embedded SQLite Persistence**: Zero-config local storage (`node:sqlite`) for investor onboarding profile, portfolio holdings, watchlist, investment decision journal, and a 2-hour analysis cache.

---

## Architecture Overview

```text
React + TypeScript Frontend (Vite)
  │
  ├── SSE Stream (/api/analyses/stream) & REST (/api/search, /api/portfolio, ...)
  ▼
Express 5 Backend (backend/src/server.js)
  │
  ├── SQLite Persistence (backend/src/data/db.js -> finsight.db)
  │     └── user_profile, portfolio_holdings, watchlist, journal_entries, analysis_cache (2h TTL)
  │
  ├── Grounding & Data Services
  │     ├── marketDataService.js   (Yahoo v8 Chart, Search & Alias map, RSI / SMA20 / SMA50 / Volatility)
  │     ├── fundamentalsService.js (Yahoo quoteSummary cookie/crumb + Twelve Data API fallback)
  │     └── newsService.js         (Google News RSS feed parser)
  │
  └── Multi-Agent Orchestrator (backend/src/services/analysisService.js)
        ├── Context Slicing -> 5 Specialist Prompts -> Strict JSON Validation
        ├── Synthesis Agent (+ User Risk Profile Injection)
        └── LLM Gateway (backend/src/services/openRouterClient.js) -> Ollama OR OpenRouter
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router |
| **Backend** | Node.js (v22.5+ for `node:sqlite`), Express 5, CORS, dotenv |
| **Database** | SQLite via Node's built-in `node:sqlite` (`DatabaseSync`) |
| **AI / LLM** | Ollama (e.g. `qwen3:8b`) or OpenRouter (e.g. `google/gemma-4-31b-it:free`) |
| **Market Feeds** | Yahoo Finance APIs, Twelve Data API (optional fallback), Google News RSS |

---

## Project Structure

```text
FinSight AI/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── server.js                    # Express API & SSE streaming endpoints
│       ├── testFirstAgent.js            # CLI test harness for Market Agent
│       ├── testAgent.js                 # CLI test harness for any specialist agent
│       ├── data/
│       │   ├── db.js                    # SQLite schema & CRUD/cache helpers
│       │   ├── marketDataService.js     # Ticker search, OHLCV chart & technical math
│       │   ├── fundamentalsService.js   # Yahoo crumb auth & Twelve Data fallback
│       │   └── newsService.js           # Google News RSS parser
│       └── services/
│           ├── analysisService.js       # 5 specialists + synthesis orchestration
│           └── openRouterClient.js      # Ollama & OpenRouter client with retry/timeout
├── frontend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── App.tsx                      # Main cockpit state & SSE lifecycle
│       ├── components/                  # Dashboard, Stock Research, Portfolio, Watchlist, Journal, Onboarding
│       ├── lib/                         # analysisApi.ts & dataApi.ts
│       └── types/agents.ts              # Shared TypeScript contracts
└── docs/
    ├── AGENTIC_AI_DEEP_DIVE.md          # Deep technical breakdown of all phases & agentic patterns
    └── PROJECT_REPORT.md                # Milestone build log
```

---

## Getting Started

### Prerequisites

- **Node.js v22.5+** (required for built-in `node:sqlite`)
- **Ollama** installed locally (if running local models like `qwen3:8b`) **or** an **OpenRouter API key**

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/finsight-ai.git
cd finsight-ai
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `backend/.env` file based on `backend/.env.example`:

```env
PORT=3001
FRONTEND_URL=http://localhost:5173

# Choose "ollama" for local inference or "openrouter" for cloud API
LLM_PROVIDER=ollama
OLLAMA_MODEL=qwen3:8b
OLLAMA_URL=http://localhost:11434/api/chat

# Required when LLM_PROVIDER=openrouter
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=google/gemma-4-31b-it:free

# Optional fallback for fundamental ratios
# TWELVE_DATA_API_KEY=your_twelve_data_key
```

If using Ollama locally, make sure the model is pulled and running:

```bash
ollama pull qwen3:8b
```

Start the backend server:

```bash
npm run dev
```

Verify the server and AI provider connection:
- Server health: `GET http://localhost:3001/api/health`
- AI model health: `GET http://localhost:3001/api/ai/health`

### 3. Frontend Setup

In a new terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local` (from `frontend/.env.example`):

```env
VITE_API_URL=http://localhost:3001
```

Start the Vite dev server:

```bash
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Testing Individual Agents via CLI

You can test individual specialist agents directly from the `backend/` folder without starting the UI:

```bash
# Test the Market Agent (agent 1) on TCS
node src/testFirstAgent.js TCS

# Test any specialist agent by 1-based index (1=Market, 2=Fundamentals, 3=Options, 4=Sentiment, 5=Portfolio)
node src/testAgent.js 2 INFY
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Basic API health check |
| `GET` | `/api/ai/health` | Smoke-tests the configured LLM provider |
| `GET` | `/api/search?q=<query>` | Search equity/ETF tickers via Yahoo Finance |
| `GET` | `/api/market-data?ticker=<symbol>` | Fetch OHLCV chart, technicals, fundamentals & news |
| `GET` | `/api/analyses/stream?ticker=<symbol>` | Stream multi-agent analysis via SSE (supports `&fresh=true`) |
| `POST` | `/api/analyses` | Run parallel batch analysis (`{ "ticker": "TCS" }`) |
| `GET` / `POST` | `/api/user/profile` | Get or save investor onboarding profile & starter holdings |
| `POST` | `/api/user/profile/reset` | Reset investor profile |
| `GET` / `POST` / `DELETE` | `/api/watchlist` | Manage saved watchlist stocks |
| `GET` / `POST` / `DELETE` | `/api/portfolio` | Manage portfolio holdings |
| `GET` / `POST` / `DELETE` | `/api/journal` | Manage investment decision log entries |
| `POST` | `/api/clear-all` | Wipe all SQLite tables (cache, profile, watchlist, portfolio, journal) |

---

## Documentation

- [Technical Deep Dive: Architecture, Phases & Agentic AI Concepts](docs/AGENTIC_AI_DEEP_DIVE.md)
- [Milestone Build Report](docs/PROJECT_REPORT.md)
