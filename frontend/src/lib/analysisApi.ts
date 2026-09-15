import { defaultAgents } from '../data/agents'
import type { AnalysisResponse } from '../types/agents'

const wait = (milliseconds: number) => new Promise((resolve) => window.setTimeout(resolve, milliseconds))

export async function requestAnalysis(ticker: string): Promise<AnalysisResponse> {
  const apiUrl = import.meta.env.VITE_API_URL

  // Keep the dashboard usable until the backend exists. Set VITE_API_URL once the
  // Express server is running and this function automatically uses the real API.
  if (!apiUrl) {
    await wait(3_000)
    return {
      ticker,
      marketData: {
        ticker: ticker.toUpperCase(),
        symbol: `${ticker.toUpperCase()}.NS`,
        available: true,
        price: 3412.60,
        changePercent: 1.82,
        volume: 1250000,
        technicals: {
          rsi: 58.4,
          sma20: 3380.0,
          sma50: 3310.0,
          volatility: 0.18,
        },
        source: 'Illustrative Market Data',
      },
      agents: defaultAgents,
      synthesis: {
        verdict: 'Moderately bullish',
        confidence: 78,
        summary: `The signals support a measured long thesis for ${ticker}, but concentration risk argues for staged sizing rather than a full allocation.`,
        catalysts: [
          'Steady enterprise deal momentum and large contract renewals',
          'Improving operating margin trajectory from automated workflows',
        ],
        risks: [
          'Global IT budget deferrals across discretionary tech spend',
          'Currency fluctuations in key revenue markets',
        ],
        recommendation: 'Accumulate on pullbacks',
        time_horizon: '6–12 months',
      },
    }
  }

  const response = await fetch(`${apiUrl}/api/analyses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker }),
  })

  if (!response.ok) {
    throw new Error(`Analysis request failed (${response.status}).`)
  }

  return response.json() as Promise<AnalysisResponse>
}
