import { defaultAgents } from '../data/agents'
import type { Agent, AnalysisResponse, MarketData, Synthesis } from '../types/agents'

const wait = (milliseconds: number) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds))

export async function requestAnalysis(ticker: string): Promise<AnalysisResponse> {
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001'

  try {
    const response = await fetch(`${apiUrl}/api/analyses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticker }),
    })

    if (!response.ok) {
      throw new Error(`Analysis request failed (${response.status}).`)
    }

    return response.json() as Promise<AnalysisResponse>
  } catch (error) {
    // If backend is unreachable, gracefully fall back to default demo
    if (!import.meta.env.VITE_API_URL) {
      await wait(1500)
      return {
        ticker,
        marketData: {
          ticker: ticker.toUpperCase(),
          symbol: `${ticker.toUpperCase()}.NS`,
          companyName: ticker.toUpperCase(),
          currency: 'INR',
          available: true,
          price: 2156.0,
          changePercent: 3.85,
          volume: 1250000,
          technicals: {
            rsi: 58.4,
            sma20: 2119.0,
            sma50: 2254.0,
            volatility: 0.28,
          },
          source: 'Demo Market Data',
        },
        agents: defaultAgents,
        synthesis: {
          verdict: 'Solid Long-Term Opportunity',
          confidence: 78,
          summary: `TCS displays healthy profitability and strong operational quality. The price is reasonably valued, making it suitable for gradual accumulation.`,
          catalysts: [
            'Steady enterprise tech demand and large contract renewals',
            'Strong profit margins and high return on investment',
          ],
          risks: [
            'Short-term slowdown in global discretionary IT budgets',
            'Currency fluctuations across overseas export markets',
          ],
          recommendation: 'Good for long-term investment; buy in steady tranches',
          time_horizon: '1–3 years',
        },
      }
    }
    throw error
  }
}

export type StreamCallbacks = {
  onMarketData?: (data: MarketData) => void
  onAgentStart?: (agentId: string) => void
  onAgentComplete?: (agent: Agent) => void
  onSynthesisStart?: () => void
  onSynthesisComplete?: (synthesis: Synthesis) => void
  onDone?: (result: AnalysisResponse) => void
  onError?: (error: Error) => void
}

export function requestAnalysisStream(
  ticker: string,
  callbacks: StreamCallbacks,
): () => void {
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001'
  const url = `${apiUrl}/api/analyses/stream?ticker=${encodeURIComponent(ticker)}`
  const eventSource = new EventSource(url)

  eventSource.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)
      if (data.type === 'marketData') {
        callbacks.onMarketData?.(data.data)
      } else if (data.type === 'agent_start') {
        callbacks.onAgentStart?.(data.id)
      } else if (data.type === 'agent_complete') {
        callbacks.onAgentComplete?.(data.agent)
      } else if (data.type === 'synthesis_start') {
        callbacks.onSynthesisStart?.()
      } else if (data.type === 'synthesis_complete') {
        callbacks.onSynthesisComplete?.(data.synthesis)
      } else if (data.type === 'done') {
        callbacks.onDone?.(data.result)
        eventSource.close()
      } else if (data.type === 'error') {
        callbacks.onError?.(new Error(data.message || 'Stream error'))
        eventSource.close()
      }
    } catch (err) {
      console.error('Error handling SSE event:', err)
    }
  }

  eventSource.onerror = (err) => {
    console.warn('SSE stream connection error, falling back:', err)
    callbacks.onError?.(new Error('Live stream interrupted.'))
    eventSource.close()
  }

  return () => {
    eventSource.close()
  }
}
