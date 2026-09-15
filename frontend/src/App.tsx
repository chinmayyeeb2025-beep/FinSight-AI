import { useMemo, useState } from 'react'
import { AgentCard } from './components/AgentCard'
import { defaultAgents } from './data/agents'
import { requestAnalysis } from './lib/analysisApi'
import type { Agent, AgentStatus, MarketData, Synthesis } from './types/agents'
import './App.css'

const initialStatuses = (): Record<string, AgentStatus> =>
  Object.fromEntries(defaultAgents.map((agent) => [agent.id, 'idle']))

const emptySynthesis: Synthesis = {
  verdict: 'Awaiting evidence',
  confidence: 0,
  summary: 'When all specialists finish, this agent will reconcile their evidence, flag disagreements, and draft a decision-ready thesis.',
  catalysts: [],
  risks: [],
  recommendation: '',
  time_horizon: '',
}

function App() {
  const [ticker, setTicker] = useState('TCS')
  const [agents, setAgents] = useState<Agent[]>(defaultAgents)
  const [statuses, setStatuses] = useState<Record<string, AgentStatus>>(initialStatuses)
  const [synthesis, setSynthesis] = useState<Synthesis>(emptySynthesis)
  const [marketData, setMarketData] = useState<MarketData | null>(null)
  const [error, setError] = useState<string | null>(null)

  const completed = useMemo(
    () => Object.values(statuses).filter((status) => status === 'complete' || status === 'error').length,
    [statuses],
  )
  const isRunning = Object.values(statuses).some((status) => status === 'running')
  const hasRun = synthesis.confidence > 0 || synthesis.verdict !== 'Awaiting evidence'

  const runAnalysis = async () => {
    if (isRunning) return

    const normalizedTicker = ticker.trim() || 'TCS'
    setTicker(normalizedTicker)
    setError(null)
    setSynthesis(emptySynthesis)
    setStatuses(initialStatuses())

    agents.forEach((agent, index) => {
      window.setTimeout(() => {
        setStatuses((current) => ({ ...current, [agent.id]: 'running' }))
      }, index * 420)
      window.setTimeout(() => {
        setStatuses((current) => ({ ...current, [agent.id]: 'complete' }))
      }, index * 420 + 900)
    })

    try {
      const [result] = await Promise.all([
        requestAnalysis(normalizedTicker),
        new Promise((resolve) => window.setTimeout(resolve, defaultAgents.length * 420 + 900)),
      ])
      setAgents(result.agents)
      setSynthesis(result.synthesis)
      if (result.marketData) {
        setMarketData(result.marketData)
      }
      setStatuses(
        Object.fromEntries(
          result.agents.map((agent) => [agent.id, agent.error ? 'error' : 'complete'])
        )
      )
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The analysis request failed.')
    }
  }

  const priceDisplay =
    marketData?.price != null
      ? `₹${marketData.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : '—'

  const changeDisplay =
    marketData?.changePercent != null
      ? `${marketData.changePercent >= 0 ? '↑ +' : '↓ '}${marketData.changePercent.toFixed(2)}%`
      : null

  const isPositiveChange = (marketData?.changePercent ?? 0) >= 0

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">F</span><span>FinSight <em>AI</em></span></div>
        <p className="eyebrow">Personal financial intelligence</p>
        <nav>{['Dashboard', 'Stock intelligence', 'Portfolio', 'Watchlist', 'Decision log'].map((item, index) => <button className={index === 1 ? 'nav-item active' : 'nav-item'} key={item} type="button">{item}</button>)}</nav>
        <div className="risk-card"><span>Risk profile</span><strong>MODERATE</strong><div className="risk-meter"><i /></div><b>64 / 100</b></div>
      </aside>
      <section className="workspace">
        <header className="topbar"><label className="search"><span>⌕</span><input value={ticker} onChange={(event) => setTicker(event.target.value.toUpperCase())} aria-label="Ticker symbol" /><kbd>⌘K</kbd></label><div className="live"><i /> NSE / BSE LIVE</div><div className="agent-count">✦ {completed || agents.length} AGENTS READY</div></header>
        <div className="content">
          <div className="crumb">STOCK INTELLIGENCE <span>·</span> MULTI-AGENT RESEARCH</div>
          <section className="instrument">
            <div>
              <p className="eyebrow">Equity research workbench</p>
              <h1>{ticker || 'TCS'} <span>{marketData?.symbol || 'NSE'}</span></h1>
              <p className="subtle">
                {marketData?.available
                  ? `${marketData.source || 'Yahoo Finance'} · live market data`
                  : 'Delayed / illustrative data'}
              </p>
            </div>
            <div className="quote">
              <strong>{priceDisplay}</strong>
              {changeDisplay && (
                <span style={{ color: isPositiveChange ? '#56e5a9' : '#f87171' }}>
                  {changeDisplay}
                </span>
              )}
              <button className="primary" type="button" onClick={runAnalysis} disabled={isRunning}>
                {isRunning ? 'Running agents…' : 'Run analysis'}
              </button>
            </div>
          </section>
          <section className="pipeline">
            <div><span className={hasRun ? 'status-dot done' : 'status-dot'} /> <b>Research pipeline</b></div>
            <p>{error ?? (hasRun ? 'Consensus ready for review' : isRunning ? `${completed} of ${agents.length} specialist agents completed` : 'Run a research pass to assemble an investment thesis.')}</p>
          </section>
          <section className="analysis-grid">
            <div className="panel agents-panel">
              <div className="panel-heading">
                <div><p className="eyebrow">Specialist outputs</p><h2>Agent workstream</h2></div>
                <span>{completed}/{agents.length} COMPLETE</span>
              </div>
              <div className="agent-list">
                {agents.map((agent) => (
                  <AgentCard key={agent.id} agent={agent} status={statuses[agent.id] ?? 'idle'} />
                ))}
              </div>
            </div>
            <aside className="panel synthesis">
              <p className="eyebrow">Synthesis agent</p>
              <h2>{synthesis.verdict}</h2>
              <div className="score">{hasRun ? synthesis.confidence : '—'}<small>/100 confidence</small></div>
              <p>{synthesis.summary}</p>
              {synthesis.recommendation && (
                <p style={{ marginTop: '12px', fontSize: '12px', color: '#8ed5ff' }}>
                  <b>Recommendation:</b> {synthesis.recommendation}
                  {synthesis.time_horizon ? ` (${synthesis.time_horizon})` : ''}
                </p>
              )}
              {synthesis.catalysts && synthesis.catalysts.length > 0 && (
                <>
                  <div className="divider" />
                  <h3>Key Catalysts</h3>
                  <ul>
                    {synthesis.catalysts.map((catalyst, index) => (
                      <li key={index}>{catalyst}</li>
                    ))}
                  </ul>
                </>
              )}
              {synthesis.risks && synthesis.risks.length > 0 && (
                <>
                  <div className="divider" />
                  <h3>Key Risks</h3>
                  <ul>
                    {synthesis.risks.map((risk, index) => (
                      <li key={index}>{risk}</li>
                    ))}
                  </ul>
                </>
              )}
              <div className="divider" />
              <h3>Guardrails</h3>
              <ul>
                <li>Show evidence and source timestamps</li>
                <li>Separate facts from model inference</li>
                <li>Require human confirmation for any trade</li>
              </ul>
              <button className="secondary" type="button" disabled={!hasRun}>Save to decision log</button>
            </aside>
          </section>
        </div>
      </section>
    </main>
  )
}

export default App
