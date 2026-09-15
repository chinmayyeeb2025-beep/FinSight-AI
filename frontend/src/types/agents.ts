export type AgentStatus = 'idle' | 'running' | 'complete' | 'error'

export type AgentTone = 'positive' | 'neutral' | 'caution'

export type Agent = {
  id: string
  name: string
  specialty: string
  finding: string
  confidence: number
  tone: AgentTone
  error?: string
}

export type Synthesis = {
  verdict: string
  confidence: number
  summary: string
  catalysts?: string[]
  risks?: string[]
  recommendation?: string
  time_horizon?: string
}

export type MarketData = {
  ticker: string
  symbol: string
  available: boolean
  price: number | null
  changePercent: number | null
  volume: number | null
  technicals?: {
    rsi: number | null
    sma20: number | null
    sma50: number | null
    volatility: number | null
  }
  source?: string
  error?: string
  fetchedAt?: string
}

export type AnalysisResponse = {
  ticker: string
  marketData?: MarketData
  agents: Agent[]
  synthesis: Synthesis
}
