FinSight AI

An AI-powered, multi-agent financial research cockpit for retail investors.

FinSight AI is a full-stack financial research platform that uses a team of five specialist AI agents and a personalized synthesis agent to analyze stocks across Indian NSE/BSE and US equity markets.

Enter a stock ticker, and FinSight AI gathers market data, technical indicators, company fundamentals, and recent news. Its AI agents independently evaluate different aspects of the stock before a synthesis agent combines their findings with your investor profile to generate an understandable, personalized research report.

The goal is to make financial research more accessible to everyday investors by translating complex financial information into clear, jargon-free insights.

Disclaimer: FinSight AI is an educational and research decision-support tool. It does not execute trades or provide licensed financial advice. All investment decisions remain the responsibility of the user.

Table of Contents

Key Features

Architecture Overview

AI Agent Architecture

Technology Stack

Project Structure

Getting Started

Testing Individual Agents

API Endpoints

Database and Persistence

Documentation

Key Features

1. Multi-Agent Financial Analysis

FinSight AI uses five specialized AI agents, each responsible for evaluating a different dimension of a stock.

Agent

Responsibility

Analysis Parameters

Market Agent

Evaluates price trends and market momentum

RSI-14, SMA-20, SMA-50, 52-week range, volume

Fundamental Agent

Evaluates company financial health and valuation

P/E, Forward P/E, margins, ROE, debt-to-equity, dividends, analyst targets

Options Agent

Evaluates price fluctuations and volatility

Beta, annualized volatility, price swings

Sentiment Agent

Evaluates market sentiment and recent developments

News headlines, analyst consensus

Portfolio Agent

Evaluates suitability for individual investors

Risk exposure, volatility, dividends, position-sizing considerations

2. Personalized Synthesis Agent

The Master Investment Guide acts as the synthesis layer.

It combines the findings of all five specialist agents with the user's Investor Profile to generate a consolidated research report.

Supported investor risk profiles:

Careful & Safe

Moderate

High Growth

The synthesis agent produces:

Overall investment verdict and confidence level

Plain-language analysis summary

Potential growth catalysts

Important risks and cautionary factors

Suggested action plan and time horizon

Personalized suitability assessment through personalizedFit

3. Real-Time SSE Streaming

FinSight AI uses Server-Sent Events (SSE) to stream analysis progress from the backend to the frontend.

Instead of waiting for the entire analysis to finish, users can see individual agents begin and complete their evaluations.

The streaming workflow follows these events:

marketData
    ↓
agent_start
    ↓
agent_complete
    ↓
synthesis_start
    ↓
synthesis_complete
    ↓
done

An automatic batch-analysis fallback is also available if streaming encounters an error.

4. Deterministic Data Grounding

Before AI reasoning begins, FinSight AI retrieves market information and calculates technical indicators using JavaScript.

This ensures that agents receive structured, domain-specific data rather than relying entirely on the language model's internal knowledge.

Data sources include:

Yahoo Finance for market prices and historical OHLCV data

Yahoo Finance fundamentals, with an optional Twelve Data fallback

Google News RSS for recent news headlines

5. Dual LLM Provider Support

FinSight AI supports two LLM inference options through a configurable LLM gateway:

Ollama: Run supported language models locally.

OpenRouter: Access cloud-hosted language models through an API.

The provider can be switched through environment configuration without changing the overall agent architecture.

Additional reliability features include:

Request timeouts

Automatic retries

JSON response handling and validation

Reasoning-model output handling, including <think> content

6. Universal Ticker Resolution

The platform supports Indian and US equity tickers.

Examples:

Market

Supported Examples

Indian NSE

TCS, INFY, SBIN, TATAMOTORS

Indian BSE

BSE ticker resolution using .BO

US Equities

AAPL, NVDA, MSFT, GOOGL

Additional ticker-resolution capabilities include:

Automatic .NS and .BO suffix handling

Common ticker aliases such as SBI, INFOSYS, TISCO, and AIRTEL

Yahoo Finance ticker search when direct resolution fails

7. SQLite Persistence

FinSight AI uses Node.js's built-in node:sqlite module for local database persistence.

The database stores:

Investor onboarding profile

Portfolio holdings

Watchlist stocks

Investment decision journal entries

Cached stock analysis results

A 2-hour TTL (Time-To-Live) cache helps avoid unnecessary repeated analysis requests.

Architecture Overview

FinSight AI follows an orchestrator-worker multi-agent architecture.

The backend first retrieves and processes financial data. The orchestrator then distributes relevant information to five specialist agents. Finally, the synthesis agent combines their findings with the user's investor profile.

                 React + TypeScript Frontend
                            │
                 SSE Streaming / REST API
                            │
                            ▼
                   Express 5 Backend
                  (server.js - Port 3001)
                            │
             ┌──────────────┼──────────────┐
             │              │              │
             ▼              ▼              ▼
         SQLite DB     Data Services   API Routes
             │              │
             │       ┌──────┼────────┐
             │       │      │        │
             │       ▼      ▼        ▼
             │    Market  Fundamentals News
             │    Data      Data      Data
             │       │      │        │
             └───────┴──────┴────────┘
                            │
                            ▼
                  Multi-Agent Orchestrator
                   (analysisService.js)
                            │
                     Context Slicing
                            │
          ┌─────────┬───────┼───────┬─────────┐
          │         │       │       │         │
          ▼         ▼       ▼       ▼         ▼
        Market  Fundamental Options Sentiment Portfolio
        Agent     Agent      Agent   Agent    Agent
          │         │       │       │         │
          └─────────┴───────┼───────┴─────────┘
                            │
                            ▼
                    Synthesis Agent
                  (+ Investor Profile)
                            │
                            ▼
                   Personalized Report
                            │
                            ▼
                      Frontend UI

                   LLM Gateway
                 ┌───────────────┐
                 │               │
                 ▼               ▼
               Ollama         OpenRouter

Analysis Workflow

User Input: The user searches for a stock ticker and initiates an analysis.

Data Retrieval: The backend fetches market history, company fundamentals, and recent news.

Indicator Calculation: Technical indicators such as RSI, SMA-20, SMA-50, and annualized volatility are calculated.

Context Slicing: Relevant financial information is selected for each specialist agent.

Specialist Analysis: Five agents independently evaluate their respective financial dimensions.

Synthesis: The synthesis agent combines successful specialist findings and incorporates the investor's risk profile.

Result Delivery: The final personalized report is returned to the frontend through the SSE or batch API workflow.

Persistence: Relevant user information and analysis results are stored in SQLite.

AI Agent Architecture

The multi-agent system is implemented in:

backend/src/services/analysisService.js

Each specialist agent receives:

A dedicated system prompt

A domain-specific financial context

A defined JSON response structure

The agents return structured findings rather than unrestricted conversational responses.

The orchestrator supports:

Parallel execution for batch analysis using Promise.allSettled()

Sequential execution for streamed analysis

Individual agent failure handling

Structured error responses

Synthesis of successful agent results

This bounded architecture improves control over execution, failure handling, latency, and LLM usage.

Technology Stack

Layer

Technologies

Frontend

React 19, TypeScript, Vite, Tailwind CSS v4, React Router

Backend

Node.js (v22.5+), Express 5, CORS, dotenv

Database

SQLite using Node.js built-in node:sqlite and DatabaseSync

AI / LLM

Ollama, OpenRouter

Market Data

Yahoo Finance APIs

Fundamentals Fallback

Twelve Data API (optional)

News

Google News RSS

Communication

REST APIs, Server-Sent Events (SSE)

Project Structure

FinSight AI/
│
├── backend/
│   ├── .env.example
│   ├── package.json
│   │
│   └── src/
│       ├── server.js
│       ├── testFirstAgent.js
│       ├── testAgent.js
│       │
│       ├── data/
│       │   ├── db.js
│       │   ├── marketDataService.js
│       │   ├── fundamentalsService.js
│       │   └── newsService.js
│       │
│       └── services/
│           ├── analysisService.js
│           └── openRouterClient.js
│
├── frontend/
│   ├── .env.example
│   ├── package.json
│   │
│   └── src/
│       ├── App.tsx
│       ├── components/
│       │   ├── Dashboard
│       │   ├── Stock Research
│       │   ├── Portfolio
│       │   ├── Watchlist
│       │   ├── Journal
│       │   └── Onboarding
│       │
│       ├── lib/
│       │   ├── analysisApi.ts
│       │   └── dataApi.ts
│       │
│       └── types/
│           └── agents.ts
│
└── docs/
    ├── AGENTIC_AI_DEEP_DIVE.md
    └── PROJECT_REPORT.md

Getting Started

Prerequisites

Make sure the following are installed:

Node.js v22.5 or later (required for the built-in node:sqlite module)

npm

Ollama for local model inference, or an OpenRouter API key for cloud inference

1. Clone the Repository

git clone https://github.com/<your-username>/finsight-ai.git

cd finsight-ai

2. Backend Setup

Navigate to the backend directory:

cd backend
npm install

Create a .env file inside the backend/ directory using .env.example as a reference.

Example configuration:

PORT=3001
FRONTEND_URL=http://localhost:5173

# Choose "ollama" for local inference or "openrouter" for cloud inference
LLM_PROVIDER=ollama

# Ollama configuration
OLLAMA_MODEL=qwen3:8b
OLLAMA_URL=http://localhost:11434/api/chat

# OpenRouter configuration (required when LLM_PROVIDER=openrouter)
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=google/gemma-4-31b-it:free

# Optional fallback for fundamental ratios
TWELVE_DATA_API_KEY=your_twelve_data_key

If using Ollama:

Pull the configured model:

ollama pull qwen3:8b

Ensure the Ollama service is running.

Start the backend:

npm run dev

The backend should now be available at:

http://localhost:3001

Verify the backend:

API health: http://localhost:3001/api/health

AI provider health: http://localhost:3001/api/ai/health

3. Frontend Setup

Open a new terminal and navigate to the frontend directory:

cd frontend
npm install

Create a .env.local file inside frontend/ using .env.example as a reference.

VITE_API_URL=http://localhost:3001

Start the frontend:

npm run dev

Open the application in your browser:

http://localhost:5173

The FinSight AI research cockpit should now be accessible.

Testing Individual Agents

Individual specialist agents can be tested directly through the command line without launching the frontend.

Navigate to the backend directory first.

Test the Market Agent

node src/testFirstAgent.js TCS

Test Any Specialist Agent

node src/testAgent.js <agent-number> <ticker>

Agent numbers:

Number

Agent

1

Market Agent

2

Fundamental Agent

3

Options Agent

4

Sentiment Agent

5

Portfolio Agent

Example:

node src/testAgent.js 2 INFY

This runs the Fundamental Agent against Infosys.

API Endpoints

The Express backend exposes the following REST and streaming endpoints.

Method

Endpoint

Description

GET

/api/health

Checks backend API health

GET

/api/ai/health

Checks the configured LLM provider

GET

/api/search?q=<query>

Searches equity and ETF tickers through Yahoo Finance

GET

/api/market-data?ticker=<symbol>

Retrieves market data, technical indicators, fundamentals, and news

GET

/api/analyses/stream?ticker=<symbol>

Streams multi-agent analysis through SSE; supports &fresh=true

POST

/api/analyses

Runs batch analysis using a JSON request body

GET / POST

/api/user/profile

Retrieves or saves the investor profile and starter holdings

POST

/api/user/profile/reset

Resets the investor profile

GET / POST / DELETE

/api/watchlist

Manages watchlist stocks

GET / POST / DELETE

/api/portfolio

Manages portfolio holdings

GET / POST / DELETE

/api/journal

Manages investment journal entries

POST

/api/clear-all

Clears SQLite data, including cache, profile, watchlist, portfolio, and journal

Example Batch Analysis Request

POST /api/analyses
Content-Type: application/json

Request body:

{
  "ticker": "TCS"
}

SSE Streaming

The streaming endpoint is:

GET /api/analyses/stream?ticker=TCS

The frontend listens for server-sent events and updates the interface as individual agents complete their analysis.

Database and Persistence

FinSight AI uses SQLite through Node.js's built-in node:sqlite module.

The database file is:

backend/finsight.db

The database contains the following tables:

Table

Purpose

user_profile

Stores investor onboarding information and risk preferences

portfolio_holdings

Stores user portfolio holdings

watchlist

Stores saved stocks

journal_entries

Stores investment decisions and notes

analysis_cache

Stores cached stock analysis results

Analysis results use a 2-hour cache TTL to reduce repeated processing and unnecessary LLM requests.

Documentation

For additional technical details, refer to the documentation included in the repository:

Agentic AI Deep Dive — Detailed explanation of the architecture, implementation phases, and agentic AI concepts.

Project Report — Milestone-wise development report and implementation progress.

Project Objective

FinSight AI aims to make stock research more accessible by combining deterministic financial data processing with specialized AI reasoning.

Rather than depending on a single general-purpose AI response, the platform separates financial analysis into focused tasks, validates structured agent outputs, and synthesizes the findings according to the investor's individual risk profile.

FinSight AI — Smarter financial research through collaborative AI agents.
