const { askModel } = require('./openRouterClient')
const { getMarketData } = require('../data/marketDataService')

const specialistAgents = [
  { id: 'market', name: 'Market Agent', specialty: 'Price & technicals', instruction: 'You assess price action, technical indicators, volatility, and market regime.' },
  { id: 'fundamentals', name: 'Fundamental Agent', specialty: 'Earnings & valuation', instruction: 'You assess business quality, earnings, valuation, and fundamental risks.' },
  { id: 'options', name: 'Options Agent', specialty: 'Volatility & positioning', instruction: 'You assess implied volatility, options positioning, and event risk.' },
  { id: 'sentiment', name: 'Sentiment Agent', specialty: 'News & narratives', instruction: 'You assess news, investor narratives, catalysts, and sentiment risks.' },
  { id: 'portfolio', name: 'Portfolio Agent', specialty: 'Fit & risk', instruction: 'You assess position sizing, diversification, downside risk, and suitability.' },
]

const agentResponseFormat = { type: 'json_object' }

async function runSpecialistAgent(agent, ticker, marketData) {
  const content = await askModel({
    systemPrompt: `You are the ${agent.name} in a financial research system.

${agent.instruction}

Analyze ONLY the supplied data.
Do not calculate new financial metrics.
Do not invent missing information.

Return ONLY this JSON object:
{
  "finding": "one short sentence",
  "confidence": 0,
  "tone": "neutral"
}

confidence must be an integer from 0 to 100.
tone must be exactly positive, neutral, or caution.
Keep finding under 30 words.`,
    userPrompt: `Analyse ticker symbol: ${ticker}.

Market data:
${JSON.stringify({
  ticker: marketData.ticker,
  symbol: marketData.symbol,
  available: marketData.available,
  price: marketData.price,
  changePercent: marketData.changePercent,
  volume: marketData.volume,
  technicals: marketData.technicals,
  source: marketData.source,
})}

Use only the provided market data.
Do not invent missing information.`,
    responseFormat: agentResponseFormat,
  })

  let result
  try {
    result = JSON.parse(content)
  } catch (parseError) {
    throw new Error(`Failed to parse agent JSON output: ${parseError.message}`)
  }

  const tone = ['positive', 'neutral', 'caution'].includes(result?.tone)
    ? result.tone
    : 'neutral'

  return {
    id: agent.id,
    name: agent.name,
    specialty: agent.specialty,
    finding: result?.finding || 'No finding returned.',
    confidence: typeof result?.confidence === 'number' ? result.confidence : 0,
    tone,
  }
}

async function runSynthesisAgent(ticker, agents) {
  const activeAgents = agents.filter((agent) => !agent.error)

  if (activeAgents.length === 0) {
    return {
      verdict: 'Analysis unavailable',
      confidence: 0,
      summary: 'All specialist research agents failed to return valid findings. Unable to produce an investment thesis.',
      catalysts: [],
      risks: ['All specialist research agents failed during analysis.'],
      recommendation: 'Retry analysis or inspect LLM logs.',
      time_horizon: 'N/A',
    }
  }

  try {
    const content = await askModel({
      systemPrompt: `You are the Synthesis Agent in a financial research system.

Your job is to combine the outputs of specialist financial research agents into one coherent investment thesis.

Important rules:
- The specialist agents may have incomplete evidence.
- Never invent prices, earnings, news, filings, options data, or market activity.
- Do not treat missing evidence as positive or negative evidence.
- If evidence is insufficient, explicitly say so.
- Base your synthesis only on the specialist outputs provided.
- Do not give false precision.
- Return one raw JSON object.

The JSON object must contain exactly these fields:
verdict (string),
confidence (integer from 0 to 100),
summary (string),
catalysts (array of strings),
risks (array of strings),
recommendation (string),
time_horizon (string).`,

      userPrompt: `Synthesize the following research for ticker ${ticker}:

${JSON.stringify(activeAgents, null, 2)}

Produce a unified investment thesis from these specialist findings.`,

      responseFormat: { type: 'json_object' },
    })

    let result
    try {
      result = JSON.parse(content)
    } catch (parseError) {
      throw new Error(`Failed to parse synthesis JSON output: ${parseError.message}`)
    }

    return {
      verdict: result?.verdict || 'Inconclusive',
      confidence: typeof result?.confidence === 'number' ? result.confidence : 0,
      summary: result?.summary || 'Summary unavailable.',
      catalysts: Array.isArray(result?.catalysts) ? result.catalysts : [],
      risks: Array.isArray(result?.risks) ? result.risks : [],
      recommendation: result?.recommendation || 'No recommendation provided.',
      time_horizon: result?.time_horizon || 'Unspecified',
    }
  } catch (error) {
    console.error(`Synthesis failed for ${ticker}:`, error.message)
    return {
      verdict: 'Synthesis error',
      confidence: 0,
      summary: `Synthesis agent failed: ${error.message}`,
      catalysts: [],
      risks: ['Synthesis agent execution failed.'],
      recommendation: 'Manual review required.',
      time_horizon: 'N/A',
    }
  }
}

async function analyzeTicker(ticker) {
  const marketData = await getMarketData(ticker)
  const settledAgents = await Promise.allSettled(
    specialistAgents.map((agent) => runSpecialistAgent(agent, ticker, marketData)),
  )

  const agents = settledAgents.map((result, index) => {
    const meta = specialistAgents[index]
    if (result.status === 'fulfilled') {
      return result.value
    }
    const errorMessage = result.reason?.message || 'Agent execution failed'
    return {
      id: meta.id,
      name: meta.name,
      specialty: meta.specialty,
      finding: `Analysis unavailable: ${errorMessage}`,
      confidence: 0,
      tone: 'neutral',
      error: errorMessage,
    }
  })

  const synthesis = await runSynthesisAgent(ticker, agents)

  return {
    ticker,
    marketData,
    agents,
    synthesis,
  }
}

module.exports = { analyzeTicker }
