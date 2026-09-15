import type { Agent } from '../types/agents'

export const defaultAgents: Agent[] = [
  { id: 'market', name: 'Market Agent', specialty: 'Price & technicals', finding: 'Price is above its 20-day and 50-day moving averages; momentum remains constructive.', confidence: 82, tone: 'positive' },
  { id: 'fundamentals', name: 'Fundamental Agent', specialty: 'Earnings & valuation', finding: 'Revenue visibility is strong, though the current valuation is above its 5-year median.', confidence: 76, tone: 'positive' },
  { id: 'options', name: 'Options Agent', specialty: 'Volatility & positioning', finding: 'Implied volatility is contained and call activity is slightly higher than puts.', confidence: 69, tone: 'neutral' },
  { id: 'sentiment', name: 'Sentiment Agent', specialty: 'News & narratives', finding: 'Recent earnings commentary and analyst coverage are net positive.', confidence: 73, tone: 'positive' },
  { id: 'portfolio', name: 'Portfolio Agent', specialty: 'Fit & risk', finding: 'Adding a full position would exceed the target IT allocation; scale entries instead.', confidence: 88, tone: 'caution' },
]
