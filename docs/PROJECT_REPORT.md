# FinSight AI — Build Report

This is a living, beginner-friendly record of how FinSight AI is built. It explains both the code changes and the reasoning behind them. Each completed milestone includes a verification step, so the system is never treated as working merely because code was written.

## 1. Project goal

FinSight AI is a financial-research dashboard. A user enters a stock ticker such as `TCS` or `INFY`; several specialist agents analyse it from different perspectives; a final synthesis agent combines those viewpoints into a concise investment thesis.

The first version deliberately does **not** place trades. It is a research and decision-support tool. Human review remains required before any financial decision.

## 2. System shape

The project currently has two applications:

```text
Browser (React frontend) -> Express backend -> analysis service
```

### Frontend

The frontend is the website the user sees. It is built with React, TypeScript, and Vite.

- **React** is a JavaScript library for building interactive screens from small pieces called components.
- **TypeScript** adds checks for the shape of data. It catches mistakes, such as trying to display an agent result without a confidence score, before the app runs.
- **Vite** runs the local development website quickly and rebuilds it when files are saved.

### Backend

The backend is a Node.js program that runs separately from the browser. It is built with Express.

- **Node.js** allows JavaScript to run outside the browser, on a computer or server.
- **Express** is a small framework for defining web API endpoints.
- An **API endpoint** is a named URL that accepts or returns data. For example, `POST /api/analyses` accepts a ticker and returns the agent research result.

The backend is necessary because AI provider keys must stay private. Anything inside frontend code can be inspected by the user of the website; secrets must never be placed there.

## 3. Milestone: frontend research dashboard

### What was built

The starter Vite page was replaced with a FinSight AI research dashboard. It includes:

- A ticker input and a **Run analysis** button.
- Five specialist-agent cards: market, fundamentals, options, sentiment, and portfolio risk.
- Agent states: `idle`, `running`, and `complete`.
- A synthesis panel for the final combined recommendation.
- A temporary visual simulation that shows each agent progressing in sequence.

### Why we built it first

Before connecting a backend or AI model, we needed a clear product surface to test. The dashboard specifies what data a real agent must eventually provide: a name, specialty, finding, confidence score, and tone.

Building the visible workflow first also lets us validate the user experience without spending money on AI requests.

### Important frontend concepts

- **State**: data React remembers while the page is open. Here, it remembers the current ticker and the status of each agent.
- **Component**: a reusable piece of user interface. `AgentCard` renders one specialist's card; the app uses it once per agent.
- **Props**: data passed from a parent component to a child component. `App` passes an agent and its current status to `AgentCard`.
- **Data contract**: an agreed structure for data exchanged between two parts of a system. The frontend expects each agent to contain the fields described in `src/types/agents.ts`.

### Files involved

- `frontend/src/App.tsx`: coordinates page state and the analysis request.
- `frontend/src/components/AgentCard.tsx`: renders one reusable agent card.
- `frontend/src/types/agents.ts`: defines the TypeScript data contract.
- `frontend/src/lib/analysisApi.ts`: the one place where the frontend asks the backend for analysis.
- `frontend/.env.local`: local configuration that tells the frontend where the backend runs.

### Verification

The React app was started with `npm run dev` and the dashboard loaded at `http://localhost:5173`. The Run analysis workflow completed successfully.

## 4. Milestone: backend foundation

### What was built

A separate `backend` Node.js project was created and given these packages:

- `express`: creates the API server.
- `cors`: permits the browser app on one local port to call the API on another.
- `dotenv`: reads configuration values from a local `.env` file.
- `nodemon`: restarts the development server when backend files are saved.

The backend exposes `GET /api/health`, which responds with a small JSON message confirming it is running.

### Why this matters

The health endpoint isolates basic infrastructure problems. If it does not work, there is no reason to debug agents or AI calls yet. This is a common engineering practice: establish a simple, observable baseline before adding complex behavior.

### Important backend concepts

- **Port**: a numbered entry point on a computer. The frontend uses port `5173`; the backend uses `3001`.
- **JSON**: a standard text format for structured data. It looks like JavaScript objects and is how the frontend and backend communicate.
- **CORS**: browser security rules that block a website from calling an unrelated server unless that server explicitly permits it. Our backend explicitly permits the local frontend URL.
- **Environment variable**: a configuration value kept outside the code. We use one for the backend URL now; later we will use one for a secret AI API key.

### Verification

Opening `http://localhost:3001/api/health` returned JSON with `"status": "ok"`.

## 5. Milestone: frontend-to-backend analysis loop

### What was built

The backend now exposes `POST /api/analyses`. It accepts a JSON body such as:

```json
{ "ticker": "TCS" }
```

It calls `src/services/analysisService.js`, which currently returns deterministic (prewritten) specialist results plus a synthesis. The frontend calls this endpoint when the user clicks **Run analysis**.

### Why we use a temporary deterministic service

This is the safest way to prove the complete application loop before introducing an LLM:

```text
User click -> React sends ticker -> Express validates it -> service returns analysis -> React renders it
```

At this point we know the network connection, request format, response format, and UI update behavior work. When we add a model provider, any new problem is much easier to locate.

### Important concepts

- **POST request**: an HTTP request used to send data to a server. Here it sends the ticker symbol.
- **Request body**: the data sent with a POST request; in this case, `{ "ticker": "TCS" }`.
- **Validation**: checking incoming data before using it. The server rejects a missing ticker with HTTP status `400`.
- **Service layer**: a file that contains application behavior, separated from HTTP-route code. `server.js` handles the URL and response; `analysisService.js` handles the analysis work.
- **Mock**: a controlled substitute for a real external system. Our mock agents allow reliable development without an AI key.

### Verification

The endpoint was tested with PowerShell and returned agent results and a synthesis object. The frontend was then configured with `VITE_API_URL=http://localhost:3001`; entering `INFY` in the UI produced backend-supplied findings mentioning `INFY`.

## 6. Next milestone: real LLM-backed agents

The next stage replaces prewritten findings with LLM calls. It will retain the existing API contract, which means the frontend should not need to change. Before implementation, we need to choose an AI provider and use a server-side environment variable for its API key.

## 7. Model selection for the learning MVP

The project will use OpenRouter as an API gateway. An API gateway is one service that gives the application a consistent way to call several model providers. This makes it possible to switch models or use a fallback without changing the rest of the backend.

The initial recommendation is:

- Primary model: `nvidia/nemotron-3-super-120b-a12b:free`.
- Fallback model: `minimax/minimax-m3:free`.

The primary model is a suitable fit because its free endpoint supports tool calling and JSON-schema structured output. Structured output is important because the backend needs dependable fields such as `finding`, `confidence`, and `tone`, rather than unpredictable prose. MiniMax M3 is a strong fallback because it is explicitly oriented toward multi-step agentic tasks and supports JSON output and tools.

Other available models are useful, but are not the first choice for this feature:

- Nemotron 3 Ultra is powerful for orchestration, but its free endpoint does not enforce JSON response format.
- Gemma 4 31B is a viable alternative and supports JSON output, but it is not necessary for the first implementation.
- Cohere North Mini Code is designed primarily for code and terminal tasks, not financial-research synthesis.

### Important safety boundary

An LLM is not a live market-data provider and cannot make a financial conclusion trustworthy by itself. It only reasons from the prompt and supplied sources. Initial agent outputs must be presented as illustrative research, not financial advice. A later milestone will add properly sourced market and company data, timestamps, and citations.

### What "multi-agent" means in this project

At first, all five specialist agents can use the same model. They become different agents because they have different instructions, responsibilities, inputs, and output formats—not because each one uses a different LLM. The backend's orchestrator runs their prompts, gathers their JSON answers, and gives those answers to the synthesis agent.

## 8. Milestone: OpenRouter connectivity

### What was built

The backend now has `src/services/openRouterClient.js`. It sends a server-side HTTP request to OpenRouter's chat-completions endpoint, passing the selected model, a system prompt, and a user prompt. The model name and API key are read from `backend/.env`.

`GET /api/ai/health` was added as a small live-model test. It asks the configured model to return `OK`.

### Why this was done before building agents

An LLM integration has several independent failure points: a missing key, an invalid model identifier, no network access, incorrect HTTP headers, a provider outage, or unexpected response data. The health endpoint tests those foundations with a tiny request. This means that later failures in agent behavior can be investigated as prompt or orchestration problems rather than setup problems.

### Important concepts

- **Upstream provider**: the external service our backend calls. Here, OpenRouter is upstream of FinSight.
- **Bearer token**: an API key sent in an HTTP `Authorization` header. Anyone who has it can use the account, so it must remain server-side.
- **Temperature**: a setting that influences output variability. We use `0` initially to favour consistent analytical formatting over creative variation.
- **HTTP 502**: a gateway error. In this project it means the FinSight server received a bad or failed response from its upstream AI provider.

### Verification

`GET /api/ai/health` returned `status: ok`, the configured Nemotron model identifier, and `answer: OK`. This proves the server successfully completed a real call to the model without exposing the key to the frontend.

## Glossary

- **Agent**: a focused AI role with a defined job and output format. In this app, it is not an independent program with unlimited access; it is a controlled analysis step.
- **Orchestrator**: the code that decides which agents run, provides their inputs, collects outputs, and triggers the synthesis step.
- **LLM**: Large Language Model, the AI model that produces text or structured answers from prompts.
- **Synthesis agent**: the final agent that reads specialist outputs and forms a combined conclusion.
- **API key**: a secret credential that authorizes calls to a provider. It belongs only on the backend.
