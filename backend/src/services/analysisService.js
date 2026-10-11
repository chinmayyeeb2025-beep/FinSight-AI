const { askModel } = require('./openRouterClient')
const { getMarketData } = require('../data/marketDataService')
const db = require('../data/db')

const specialistAgents = [
  {
    id: 'market',
    name: 'Market Agent',
    specialty: 'Price Trends & Momentum',
    instruction:
      'You explain price trends, momentum, and recent stock moves in simple everyday English. If you mention terms like RSI or Moving Average, explain what they mean in plain words (for example: "RSI of 58 means healthy buying interest without being overpriced"). Tell the reader clearly if the stock is rising, falling, or steady.',
  },
  {
    id: 'fundamentals',
    name: 'Fundamental Agent',
    specialty: 'Company Health & Valuation',
    instruction:
      'You explain whether the business is profitable, financially strong, and fairly priced in simple everyday English. If you mention terms like P/E ratio, Profit Margin, ROE, or Debt-to-Equity, explain them simply (for example: "A P/E of 15 means you pay a reasonable price for its profits" or "Low debt means the company is financially safe"). Tell the reader whether the business makes good money and is reasonably priced.',
  },
  {
    id: 'options',
    name: 'Options Agent',
    specialty: 'Price Swings & Volatility',
    instruction:
      'You explain how much the stock swings up and down and whether it is safe or wild in simple everyday English. If you mention terms like Volatility or Beta, explain them simply (for example: "A low Beta of 0.18 means the stock is very steady and barely shakes even when the market drops"). Tell the reader whether this stock is calm and defensive, or volatile and bumpy.',
  },
  {
    id: 'sentiment',
    name: 'Sentiment Agent',
    specialty: 'News & Public Mood',
    instruction:
      'You assess recent news headlines, public mood, and Wall Street/analyst ratings in simple everyday English. Explain what the news means for the company in plain words without confusing buzzwords. Tell the reader whether people and experts are generally optimistic or worried about this company.',
  },
  {
    id: 'portfolio',
    name: 'Portfolio Agent',
    specialty: 'Beginner Suitability & Risk',
    instruction:
      'You evaluate whether this stock is suitable for a beginner or everyday investor in simple everyday English. Clearly explain how safe or risky it is to put hard-earned money here, and whether it fits as a core long-term investment or if one should start small.',
  },
]

const agentResponseFormat = { type: 'json_object' }

function getAgentSpecificData(agentId, marketData) {
  const common = {
    ticker: marketData.ticker,
    company: marketData.companyName || marketData.ticker,
    currentPrice: marketData.price
      ? `${marketData.price} ${marketData.currency || 'INR'}`
      : 'Not available',
    dayChange: marketData.changePercent
      ? `${marketData.changePercent >= 0 ? '+' : ''}${marketData.changePercent.toFixed(2)}%`
      : 'N/A',
  }

  if (agentId === 'market') {
    return {
      ...common,
      rsi: marketData.technicals?.rsi
        ? Number(marketData.technicals.rsi.toFixed(1))
        : null,
      movingAverage20Day: marketData.technicals?.sma20
        ? Number(marketData.technicals.sma20.toFixed(1))
        : null,
      movingAverage50Day: marketData.technicals?.sma50
        ? Number(marketData.technicals.sma50.toFixed(1))
        : null,
      high52Week: marketData.fiftyTwoWeekHigh,
      low52Week: marketData.fiftyTwoWeekLow,
      recentVolume: marketData.volume,
    }
  }

  if (agentId === 'fundamentals') {
    const f = marketData.fundamentals || {}
    return {
      ...common,
      peRatioPriceToEarnings: f.trailingPE || 'N/A',
      forwardPERatio: f.forwardPE || 'N/A',
      netProfitMarginPercent: f.profitMargins ? `${f.profitMargins}% (Net Profit Margin after all taxes & expenses)` : 'N/A',
      operatingProfitMarginPercent: f.operatingMargins ? `${f.operatingMargins}% (Operating Margin from business operations)` : 'N/A',
      returnOnEquityPercent: f.returnOnEquity ? `${f.returnOnEquity}%` : 'N/A',
      debtToEquityRatio: f.debtToEquity != null ? f.debtToEquity : 'N/A (low debt)',
      yearlyDividendYield: f.dividendYield ? `${f.dividendYield}%` : 'None / N/A',
      analystTargetPrice: f.targetPrice || 'N/A',
      analystConsensus: f.analystRating || 'N/A',
    }
  }

  if (agentId === 'options') {
    return {
      ...common,
      marketSensitivityBeta: marketData.fundamentals?.beta ?? 'N/A',
      annualPriceVolatility: marketData.technicals?.volatility
        ? `${(marketData.technicals.volatility * 100).toFixed(1)}%`
        : 'N/A',
      high52Week: marketData.fiftyTwoWeekHigh,
      low52Week: marketData.fiftyTwoWeekLow,
    }
  }

  if (agentId === 'sentiment') {
    const headlines = (marketData.news || []).slice(0, 4).map((n) => n.title)
    return {
      ...common,
      recentNewsHeadlines: headlines.length > 0 ? headlines : ['No recent major controversies or breaking news found.'],
      analystConsensusRating: marketData.fundamentals?.analystRating || 'Neutral / Hold',
      analystTargetPrice: marketData.fundamentals?.targetPrice || 'N/A',
    }
  }

  if (agentId === 'portfolio') {
    return {
      ...common,
      marketSensitivityBeta: marketData.fundamentals?.beta ?? 'N/A',
      annualVolatility: marketData.technicals?.volatility
        ? `${(marketData.technicals.volatility * 100).toFixed(1)}%`
        : 'N/A',
      dividendYield: marketData.fundamentals?.dividendYield
        ? `${marketData.fundamentals.dividendYield}%`
        : 'None',
      debtLevel: marketData.fundamentals?.debtToEquity != null
        ? `${marketData.fundamentals.debtToEquity}`
        : 'Low debt',
      high52Week: marketData.fiftyTwoWeekHigh,
      low52Week: marketData.fiftyTwoWeekLow,
    }
  }

  return common
}

async function runSpecialistAgent(agent, ticker, marketData) {
  const specificData = getAgentSpecificData(agent.id, marketData)

  const content = await askModel({
    systemPrompt: `You are the ${agent.name} in FinSight AI, a financial guide for everyday retail investors.

${agent.instruction}

CRITICAL RULES:
1. Speak in plain, conversational English so an ordinary person with zero financial knowledge can easily understand.
2. If you mention any technical term (like RSI, P/E, Beta, Margin), briefly explain what it means in everyday words right next to it.
3. State whether this looks positive, neutral, or caution for a beginner.
4. Keep the finding concise (1 to 2 clear sentences, maximum 35 words).

Return ONLY this JSON object:
{
  "finding": "1-2 sentences in simple plain English",
  "confidence": 75,
  "tone": "positive"
}

confidence must be an integer from 0 to 100.
tone must be exactly positive, neutral, or caution.`,
    userPrompt: `Analyze ${marketData.companyName || ticker} (${ticker}):

Verified Data:
${JSON.stringify(specificData, null, 2)}

Provide your plain English finding for an ordinary beginner investor.`,
    responseFormat: agentResponseFormat,
  })

  let result
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/)
    result = JSON.parse(jsonMatch ? jsonMatch[0] : content)
  } catch (parseError) {
    throw new Error(`Failed to parse agent JSON output: ${parseError.message}. Content was: ${content}`)
  }

  const tone = ['positive', 'neutral', 'caution'].includes(result?.tone)
    ? result.tone
    : 'neutral'

  return {
    id: agent.id,
    name: agent.name,
    specialty: agent.specialty,
    finding: result?.finding || 'Analysis currently unavailable.',
    confidence: typeof result?.confidence === 'number' ? result.confidence : 50,
    tone,
  }
}

async function runSynthesisAgent(ticker, agents, marketData = {}, userProfile = null) {
  const activeAgents = agents.filter((agent) => !agent.error)

  if (activeAgents.length === 0) {
    return {
      verdict: 'Analysis unavailable',
      confidence: 0,
      summary: 'All specialist research agents failed to return valid findings. Please retry shortly.',
      catalysts: [],
      risks: ['Unable to fetch research data.'],
      recommendation: 'Check connection or model status and retry.',
      time_horizon: 'N/A',
      personalizedFit: null,
    }
  }

  // Fetch or fallback to user profile
  const profile = userProfile || db.getUserProfile() || {
    name: 'everyday investor',
    experience_level: 'Beginner',
    risk_comfort: 'Moderate',
    risk_score: 65,
    primary_goal: 'Balanced Long-Term Growth',
  }

  const investorName = profile.name || 'Investor'
  const riskComfort = profile.risk_comfort || 'Moderate'
  const riskScore = profile.risk_score ?? 65
  const primaryGoal = profile.primary_goal || 'Balanced Long-Term Growth'
  const experience = profile.experience_level || 'Beginner'

  try {
    const content = await askModel({
      systemPrompt: `You are FinSight AI's Master Investment Guide.
Your mission is to guide an ordinary person who has no financial background to invest wisely.

INVESTOR'S PERSONAL PROFILE:
- Investor Name: ${investorName}
- Risk Comfort Level: ${riskComfort} (Risk Tolerance Score: ${riskScore}/100)
- Primary Goal: ${primaryGoal}
- Experience Level: ${experience}

CRITICAL INSTRUCTIONS:
1. Write in warm, transparent, basic English.
2. If any technical term is used, explain it simply.
3. PERSONALIZATION: You MUST evaluate if this stock matches ${investorName}'s "${riskComfort}" risk comfort level.
   - If ${riskComfort} is Conservative/Safe, warn if this stock is too volatile or has debt.
   - If ${riskComfort} is Moderate, check if it provides steady growth with manageable swings.
   - If ${riskComfort} is Aggressive/High Growth, note if it offers high upside potential despite swings.
4. Help ${investorName} clearly understand:
   - Is this company safe or risky for them?
   - Is it fairly priced or too expensive right now?
   - What simple action makes sense for an everyday person (e.g., start small, wait for a dip, buy for long term)?

Return ONE raw JSON object with these exact fields:
{
  "verdict": "Clear, friendly verdict like 'Solid Long-Term Investment' or 'Good Business, Wait for a Dip'",
  "confidence": 75,
  "summary": "2-3 simple sentences in everyday English summarizing whether ${investorName} should consider investing here.",
  "catalysts": [
    "Simple positive point 1",
    "Simple positive point 2"
  ],
  "risks": [
    "Simple risk or caution point 1",
    "Simple risk or caution point 2"
  ],
  "recommendation": "Straightforward action advice tailored for ${investorName}'s ${riskComfort} comfort level",
  "time_horizon": "Simple timeframe (e.g. 'Long-term (1 to 3+ years)')",
  "personalizedFit": {
    "investorName": "${investorName}",
    "riskComfort": "${riskComfort}",
    "isGoodMatch": true,
    "fitVerdict": "Matches your ${riskComfort} comfort level",
    "explanation": "1-2 friendly sentences explaining directly why this fits or doesn't fit ${investorName}'s risk comfort and goals."
  }
}

confidence must be an integer from 0 to 100.
catalysts must be an array of 2-3 short plain-English strings.
risks must be an array of 2-3 short plain-English strings.`,

      userPrompt: `Synthesize the following research for ${marketData?.companyName || ticker} (${ticker}) for ${investorName} (Risk Comfort: ${riskComfort}, Goal: ${primaryGoal}):

Price: ${marketData?.price ? `${marketData.price} ${marketData.currency || 'INR'}` : 'N/A'}
Change: ${marketData?.changePercent ? `${marketData.changePercent.toFixed(2)}%` : 'N/A'}

Specialist Findings:
${JSON.stringify(activeAgents.map((a) => ({ agent: a.name, finding: a.finding, tone: a.tone, confidence: a.confidence })), null, 2)}

Provide a unified, personalized beginner-friendly investment thesis in simple English.`,

      responseFormat: { type: 'json_object' },
    })

    let result
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/)
      result = JSON.parse(jsonMatch ? jsonMatch[0] : content)
    } catch (parseError) {
      throw new Error(`Failed to parse synthesis JSON output: ${parseError.message}. Content was: ${content}`)
    }

    const personalizedFit = result?.personalizedFit || {
      investorName,
      riskComfort,
      isGoodMatch: result?.verdict?.toLowerCase().includes('solid') || result?.verdict?.toLowerCase().includes('good'),
      fitVerdict: `Evaluated for your ${riskComfort} comfort level`,
      explanation: `Based on your ${riskComfort.toLowerCase()} risk comfort level, consider starting with a small allocation aligned with your ${primaryGoal.toLowerCase()} goal.`,
    }

    return {
      verdict: result?.verdict || 'Moderate Opportunity',
      confidence: typeof result?.confidence === 'number' ? result.confidence : 60,
      summary: result?.summary || 'Summary unavailable.',
      catalysts: Array.isArray(result?.catalysts) ? result.catalysts : [],
      risks: Array.isArray(result?.risks) ? result.risks : [],
      recommendation: result?.recommendation || 'Consider your financial goals before investing.',
      time_horizon: result?.time_horizon || 'Medium to Long-term',
      personalizedFit,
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
      personalizedFit: null,
    }
  }
}

async function analyzeTicker(ticker, userProfile = null) {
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

  const synthesis = await runSynthesisAgent(ticker, agents, marketData, userProfile)

  return {
    ticker,
    marketData,
    agents,
    synthesis,
  }
}

async function analyzeTickerStream(ticker, onEvent, userProfile = null) {
  const marketData = await getMarketData(ticker)
  onEvent({ type: 'marketData', data: marketData })

  const completedAgents = []

  for (const agent of specialistAgents) {
    onEvent({ type: 'agent_start', id: agent.id })
    try {
      const agentResult = await runSpecialistAgent(agent, ticker, marketData)
      completedAgents.push(agentResult)
      onEvent({ type: 'agent_complete', agent: agentResult })
    } catch (err) {
      const errorResult = {
        id: agent.id,
        name: agent.name,
        specialty: agent.specialty,
        finding: `Analysis unavailable: ${err.message}`,
        confidence: 0,
        tone: 'neutral',
        error: err.message,
      }
      completedAgents.push(errorResult)
      onEvent({ type: 'agent_complete', agent: errorResult })
    }
  }

  onEvent({ type: 'synthesis_start' })
  const synthesis = await runSynthesisAgent(ticker, completedAgents, marketData, userProfile)
  onEvent({ type: 'synthesis_complete', synthesis })

  onEvent({
    type: 'done',
    result: {
      ticker,
      marketData,
      agents: completedAgents,
      synthesis,
    },
  })
}

module.exports = {
  analyzeTicker,
  analyzeTickerStream,
  runSpecialistAgent,
  runSynthesisAgent,
  specialistAgents,
}
