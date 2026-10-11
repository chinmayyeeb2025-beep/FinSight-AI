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

export type PersonalizedFit = {
  investorName?: string
  riskComfort?: string
  isGoodMatch?: boolean
  fitVerdict?: string
  explanation?: string
}

export type Synthesis = {
  verdict: string
  confidence: number
  summary: string
  catalysts?: string[]
  risks?: string[]
  recommendation?: string
  time_horizon?: string
  personalizedFit?: PersonalizedFit | null
}

export type FundamentalMetrics = {
  available: boolean
  source?: string
  trailingPE?: number | null
  forwardPE?: number | null
  priceToBook?: number | null
  dividendYield?: number | null
  profitMargins?: number | null
  operatingMargins?: number | null
  grossMargins?: number | null
  returnOnEquity?: number | null
  debtToEquity?: number | null
  revenueGrowth?: number | null
  targetPrice?: number | null
  analystRating?: string | null
  beta?: number | null
}

export type NewsItem = {
  title: string
  publishedAt?: string | null
  source?: string
}

export type PricePoint = {
  timestamp: number
  open?: number | null
  high?: number | null
  low?: number | null
  close: number
  volume?: number | null
}

export type MarketData = {
  ticker: string
  symbol: string
  companyName?: string
  currency?: string
  available: boolean
  price: number | null
  changePercent: number | null
  volume: number | null
  fiftyTwoWeekHigh?: number | null
  fiftyTwoWeekLow?: number | null
  history?: PricePoint[]
  technicals?: {
    rsi: number | null
    sma20: number | null
    sma50: number | null
    volatility: number | null
  }
  fundamentals?: FundamentalMetrics
  news?: NewsItem[]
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
