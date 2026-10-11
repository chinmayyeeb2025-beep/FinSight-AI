require('dotenv').config()

const cors = require('cors')
const express = require('express')
const { analyzeTicker, analyzeTickerStream } = require('./services/analysisService')
const { askModel } = require('./services/openRouterClient')
const { searchTicker, getMarketData } = require('./data/marketDataService')
const db = require('./data/db')

const app = express()
const port = process.env.PORT || 3001

app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  }),
)
app.use(express.json())

app.get('/api/health', (_request, response) => {
  response.json({
    status: 'ok',
    message: 'FinSight API is running',
  })
})

app.get('/api/ai/health', async (_request, response) => {
  try {
    const answer = await askModel({
      systemPrompt: 'You are a health-check assistant. Reply with exactly: OK',
      userPrompt: 'Run the health check.',
    })

    return response.json({
      status: 'ok',
      model: process.env.OLLAMA_MODEL || process.env.OPENROUTER_MODEL,
      answer,
    })
  } catch (error) {
    console.error('AI health check failed:', error.message)

    return response.status(502).json({
      status: 'error',
      message: error.message,
    })
  }
})

// ==========================================
// SEARCH & MARKET DATA API (Dynamic Universal Discovery)
// ==========================================
app.get('/api/search', async (req, res) => {
  try {
    const q = req.query.q || req.query.query || ''
    const results = await searchTicker(q)
    res.json({ results })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.get('/api/market-data', async (req, res) => {
  try {
    const ticker = req.query.ticker || req.query.symbol || ''
    if (!ticker) return res.status(400).json({ error: 'Ticker is required' })
    const data = await getMarketData(ticker)
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ==========================================
// USER PROFILE & ONBOARDING API
// ==========================================
app.get('/api/user/profile', (_req, res) => {
  try {
    const profile = db.getUserProfile()
    res.json({ profile })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/user/profile', (req, res) => {
  try {
    const profile = db.saveUserProfile(req.body)

    // Optional: Seed initial portfolio holdings entered during onboarding
    if (Array.isArray(req.body?.initialHoldings)) {
      for (const item of req.body.initialHoldings) {
        const sym = item.symbol || item.ticker
        if (sym && item.shares && item.avgBuyPrice != null) {
          db.savePortfolioHolding({
            symbol: sym,
            companyName: item.companyName || sym,
            shares: Number(item.shares),
            avgBuyPrice: Number(item.avgBuyPrice),
            notes: item.notes || 'Added during onboarding',
          })
        }
      }
    }

    // Optional: Seed starter watchlist picks entered during onboarding
    if (Array.isArray(req.body?.initialWatchlist)) {
      for (const item of req.body.initialWatchlist) {
        const sym = item.symbol || item.ticker
        if (sym) {
          db.addToWatchlist(
            sym,
            item.companyName || sym,
            item.category || 'bullish',
            item.notes || 'Added from onboarding favorites',
          )
        }
      }
    }

    res.json({ success: true, profile })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/user/profile/reset', (_req, res) => {
  try {
    db.resetUserProfile()
    res.json({ success: true, message: 'User profile reset successfully' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/clear-all', (_req, res) => {
  try {
    db.clearAllData()
    res.json({ success: true, message: 'All tables wiped clean' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ==========================================
// WATCHLIST API (Persistent SQLite)
// ==========================================
app.get('/api/watchlist', (_req, res) => {
  try {
    res.json(db.getWatchlist())
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/watchlist', (req, res) => {
  try {
    const symbol = req.body?.symbol || req.body?.ticker
    const company_name = req.body?.company_name || req.body?.companyName || ''
    const category = req.body?.category || 'neutral'
    const notes = req.body?.notes || ''
    if (!symbol) return res.status(400).json({ error: 'Symbol or ticker is required' })
    db.addToWatchlist(symbol, company_name, category, notes)
    res.json({ success: true, watchlist: db.getWatchlist() })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.delete('/api/watchlist/:symbol', (req, res) => {
  try {
    db.removeFromWatchlist(req.params.symbol)
    res.json({ success: true, watchlist: db.getWatchlist() })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ==========================================
// JOURNAL / DECISION LOG API (Persistent SQLite)
// ==========================================
app.get('/api/journal', (_req, res) => {
  try {
    res.json(db.getJournalEntries())
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/journal', (req, res) => {
  try {
    const ticker = req.body?.ticker || req.body?.symbol
    const action = req.body?.action
    const priceAtDecision = req.body?.priceAtDecision ?? req.body?.price_at_decision
    const verdictSummary = req.body?.verdictSummary ?? req.body?.verdict_summary
    const notes = req.body?.notes
    const confidence = req.body?.confidence
    if (!ticker || !action) return res.status(400).json({ error: 'Ticker and action are required' })
    db.addJournalEntry({ ticker, action, priceAtDecision, verdictSummary, notes, confidence })
    res.json({ success: true, entries: db.getJournalEntries() })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.delete('/api/journal/:id', (req, res) => {
  try {
    db.deleteJournalEntry(Number(req.params.id))
    res.json({ success: true, entries: db.getJournalEntries() })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ==========================================
// PORTFOLIO API (Persistent SQLite)
// ==========================================
app.get('/api/portfolio', (_req, res) => {
  try {
    res.json(db.getPortfolioHoldings())
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/portfolio', (req, res) => {
  try {
    const symbol = req.body?.symbol || req.body?.ticker
    const companyName = req.body?.company_name || req.body?.companyName || ''
    const shares = Number(req.body?.shares)
    const avgBuyPrice = Number(req.body?.avg_buy_price ?? req.body?.avgBuyPrice)
    const notes = req.body?.notes || ''
    if (!symbol || isNaN(shares) || isNaN(avgBuyPrice)) {
      return res.status(400).json({ error: 'Symbol, shares, and avgBuyPrice are required' })
    }
    db.savePortfolioHolding({ symbol, companyName, shares, avgBuyPrice, notes })
    res.json({ success: true, holdings: db.getPortfolioHoldings() })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.delete('/api/portfolio/:symbol', (req, res) => {
  try {
    db.deletePortfolioHolding(req.params.symbol)
    res.json({ success: true, holdings: db.getPortfolioHoldings() })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ==========================================
// ANALYSIS STREAMING & BATCH API (With Caching)
// ==========================================
app.get('/api/analyses/stream', async (request, response) => {
  const ticker = (request.query.ticker || '').trim().toUpperCase()
  const isFresh = request.query.fresh === 'true'

  if (!ticker) {
    return response.status(400).json({
      error: 'A ticker symbol is required.',
    })
  }

  response.setHeader('Content-Type', 'text/event-stream')
  response.setHeader('Cache-Control', 'no-cache')
  response.setHeader('Connection', 'keep-alive')
  if (response.flushHeaders) {
    response.flushHeaders()
  }

  let isClosed = false
  request.on('close', () => {
    isClosed = true
  })

  const sendEvent = (event) => {
    if (isClosed) return
    response.write(`data: ${JSON.stringify(event)}\n\n`)
  }

  // Fast-path: Check persistent SQLite cache if user did not request fresh run
  if (!isFresh) {
    const cached = db.getCachedAnalysis(ticker)
    if (cached) {
      sendEvent({ type: 'marketData', data: cached.marketData })
      for (const agent of cached.agents || []) {
        sendEvent({ type: 'agent_complete', agent })
      }
      sendEvent({ type: 'synthesis_complete', synthesis: cached.synthesis })
      sendEvent({ type: 'done', result: cached })
      return response.end()
    }
  }

  try {
    const userProfile = db.getUserProfile()
    await analyzeTickerStream(ticker, (event) => {
      sendEvent(event)
      if (event.type === 'done' && event.result) {
        db.saveAnalysisToCache(ticker, event.result)
      }
    }, userProfile)
    if (!isClosed) {
      response.end()
    }
  } catch (error) {
    console.error(`Streaming analysis failed for ${ticker}:`, error.message)
    if (!isClosed) {
      sendEvent({ type: 'error', message: error.message })
      response.end()
    }
  }
})

app.post('/api/analyses', async (request, response) => {
  const ticker = request.body?.ticker?.trim()?.toUpperCase()
  const isFresh = request.query.fresh === 'true'

  if (!ticker) {
    return response.status(400).json({
      error: 'A ticker symbol is required.',
    })
  }

  if (!isFresh) {
    const cached = db.getCachedAnalysis(ticker)
    if (cached) return response.status(200).json(cached)
  }

  try {
    const userProfile = db.getUserProfile()
    const analysis = await analyzeTicker(ticker, userProfile)
    db.saveAnalysisToCache(ticker, analysis)
    return response.status(200).json(analysis)
  } catch (error) {
    console.error('Analysis request failed:', error.message)

    return response.status(502).json({
      error: 'The AI analysis request failed.',
      message: error.message,
    })
  }
})

app.listen(port, () => {
  console.log(`FinSight API listening on http://localhost:${port}`)
})
