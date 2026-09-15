require('dotenv').config()

const cors = require('cors')
const express = require('express')
const { analyzeTicker } = require('./services/analysisService')
const { askModel } = require('./services/openRouterClient')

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
      model: process.env.OPENROUTER_MODEL,
      answer,
    })
  } catch (error) {
    console.error('OpenRouter health check failed:', error.message)

    return response.status(502).json({
      status: 'error',
      message: error.message,
    })
  }
})
app.post('/api/analyses', async (request, response) => {
  const ticker = request.body?.ticker?.trim()?.toUpperCase()

  if (!ticker) {
    return response.status(400).json({
      error: 'A ticker symbol is required.',
    })
  }

  try {
    const analysis = await analyzeTicker(ticker)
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
