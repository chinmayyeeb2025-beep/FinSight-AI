import { useEffect, useMemo, useState } from 'react'
import { AgentCard } from './components/AgentCard'
import { PriceChart } from './components/PriceChart'
import { DashboardView } from './components/DashboardView'
import { PortfolioView } from './components/PortfolioView'
import { WatchlistView } from './components/WatchlistView'
import { DecisionLogView } from './components/DecisionLogView'
import { OnboardingModal } from './components/OnboardingModal'
import { defaultAgents } from './data/agents'
import { requestAnalysis, requestAnalysisStream } from './lib/analysisApi'
import { addJournalEntry, fetchUserProfile, searchTickers, type SearchTickerResult, type UserProfile } from './lib/dataApi'
import type { Agent, AgentStatus, MarketData, Synthesis } from './types/agents'
import './App.css'

type NavTab =
  | 'dashboard'
  | 'stock-intelligence'
  | 'portfolio'
  | 'watchlist'
  | 'decision-log'

const navItems: { id: NavTab; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'stock-intelligence', label: 'Stock Research' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'decision-log', label: 'Investment Journal' },
]

const initialStatuses = (): Record<string, AgentStatus> =>
  Object.fromEntries(defaultAgents.map((agent) => [agent.id, 'idle']))

const emptySynthesis: Synthesis = {
  verdict: 'Ready to Research',
  confidence: 0,
  summary:
    'Click "Run analysis" to have our 5 specialist AI agents inspect price trends, profits, price swings, news, and risk before drafting your personalized investment thesis.',
  catalysts: [],
  risks: [],
  recommendation: '',
  time_horizon: '',
}

function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard')
  const [ticker, setTicker] = useState('TCS')
  const [agents, setAgents] = useState<Agent[]>(defaultAgents)
  const [statuses, setStatuses] = useState<Record<string, AgentStatus>>(initialStatuses)
  const [synthesis, setSynthesis] = useState<Synthesis>(emptySynthesis)
  const [marketData, setMarketData] = useState<MarketData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSynthesizing, setIsSynthesizing] = useState(false)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false)
  const [searchResults, setSearchResults] = useState<SearchTickerResult[]>([])
  const [showDropdown, setShowDropdown] = useState(false)

  useEffect(() => {
    fetchUserProfile().then((profile) => {
      setUserProfile(profile)
      if (!profile || !profile.is_onboarded) {
        setIsOnboardingOpen(true)
      }
    })
  }, [])

  useEffect(() => {
    const query = ticker.trim()
    if (query.length < 2) {
      setSearchResults([])
      setShowDropdown(false)
      return
    }

    const timer = setTimeout(async () => {
      try {
        const results = await searchTickers(query)
        setSearchResults(results)
      } catch (_err) {
        // graceful silence
      }
    }, 280)

    return () => clearTimeout(timer)
  }, [ticker])

  const completed = useMemo(
    () =>
      Object.values(statuses).filter(
        (status) => status === 'complete' || status === 'error',
      ).length,
    [statuses],
  )

  const isRunning =
    Object.values(statuses).some((status) => status === 'running') || isSynthesizing
  const hasRun = synthesis.confidence > 0 && synthesis.verdict !== 'Ready to Research'

  const runAnalysis = async (customTicker?: string) => {
    if (isRunning) return

    const normalizedTicker = (customTicker || ticker).trim() || 'TCS'
    setTicker(normalizedTicker)
    setError(null)
    setSynthesis(emptySynthesis)
    setStatuses(initialStatuses())
    setIsSynthesizing(false)

    // Attempt real-time SSE stream first
    try {
      requestAnalysisStream(normalizedTicker, {
        onMarketData: (data) => {
          setMarketData(data)
        },
        onAgentStart: (agentId) => {
          setStatuses((prev) => ({ ...prev, [agentId]: 'running' }))
        },
        onAgentComplete: (agent) => {
          setAgents((prev) =>
            prev.map((item) => (item.id === agent.id ? agent : item)),
          )
          setStatuses((prev) => ({
            ...prev,
            [agent.id]: agent.error ? 'error' : 'complete',
          }))
        },
        onSynthesisStart: () => {
          setIsSynthesizing(true)
        },
        onSynthesisComplete: (synthesisResult) => {
          setSynthesis(synthesisResult)
          setIsSynthesizing(false)
        },
        onDone: (result) => {
          if (result.marketData) setMarketData(result.marketData)
          setAgents(result.agents)
          setSynthesis(result.synthesis)
          setIsSynthesizing(false)
          setStatuses(
            Object.fromEntries(
              result.agents.map((a) => [a.id, a.error ? 'error' : 'complete']),
            ),
          )
        },
        onError: async () => {
          // Fall back gracefully to batch request if stream is unavailable
          try {
            const batchResult = await requestAnalysis(normalizedTicker)
            if (batchResult.marketData) setMarketData(batchResult.marketData)
            setAgents(batchResult.agents)
            setSynthesis(batchResult.synthesis)
            setStatuses(
              Object.fromEntries(
                batchResult.agents.map((a) => [a.id, a.error ? 'error' : 'complete']),
              ),
            )
          } catch (batchErr) {
            setError(
              batchErr instanceof Error
                ? batchErr.message
                : 'The analysis request failed.',
            )
          } finally {
            setIsSynthesizing(false)
          }
        },
      })
    } catch (streamInitErr) {
      setError(
        streamInitErr instanceof Error
          ? streamInitErr.message
          : 'Could not connect to analysis service.',
      )
    }
  }

  const handleSelectTickerFromOtherView = (newTicker: string) => {
    setTicker(newTicker)
    setActiveTab('stock-intelligence')
    runAnalysis(newTicker)
  }

  const currencySymbol = marketData?.currency === 'USD' ? '$' : '₹'
  const priceDisplay =
    marketData?.price != null
      ? `${currencySymbol}${marketData.price.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : '—'

  const changeDisplay =
    marketData?.changePercent != null
      ? `${marketData.changePercent >= 0 ? '↑ +' : '↓ '}${marketData.changePercent.toFixed(2)}%`
      : null

  const isPositiveChange = (marketData?.changePercent ?? 0) >= 0
  const latestHeadline = marketData?.news?.[0]?.title || null
  const fund = marketData?.fundamentals

  return (
    <main className="app-shell">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">F</span>
          <span>
            FinSight <em>AI</em>
          </span>
        </div>
        <p className="eyebrow">Personal financial intelligence</p>
        <nav>
          {navItems.map((item) => (
            <button
              className={activeTab === item.id ? 'nav-item active' : 'nav-item'}
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div
          className="risk-card"
          onClick={() => setIsOnboardingOpen(true)}
          style={{ cursor: 'pointer' }}
          title="Click to change your risk comfort level or profile details"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{userProfile?.name ? `${userProfile.name}'s Profile` : 'My Risk Comfort Level'}</span>
            <span style={{ fontSize: '10px', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '1px 5px', borderRadius: '4px' }}>
              Edit
            </span>
          </div>
          <strong>{(userProfile?.risk_comfort || 'MODERATE').toUpperCase()}</strong>
          <div className="risk-meter">
            <i style={{ width: `${userProfile?.risk_score ?? 65}%` }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <b>{userProfile?.risk_score ?? 65} / 100</b>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>
              {userProfile?.experience_level || 'Beginner'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <section className="workspace">
        <header className="topbar">
          <div style={{ position: 'relative', width: 'min(420px, 100%)' }}>
            <label className="search" style={{ width: '100%' }}>
              <span>⌕</span>
              <input
                value={ticker}
                onChange={(event) => {
                  setTicker(event.target.value.toUpperCase())
                  setShowDropdown(true)
                }}
                onFocus={() => {
                  if (searchResults.length > 0) setShowDropdown(true)
                }}
                onBlur={() => {
                  setTimeout(() => setShowDropdown(false), 220)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setShowDropdown(false)
                    setActiveTab('stock-intelligence')
                    runAnalysis()
                  }
                }}
                placeholder="Search any company (e.g. Jio, Tata, Swiggy, Apple)"
                aria-label="Ticker symbol"
              />
              <kbd>↵ Enter</kbd>
            </label>

            {showDropdown && searchResults.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: '6px',
                  background: '#0d1c2d',
                  border: '1px solid #273647',
                  borderRadius: '8px',
                  boxShadow: '0 12px 30px rgba(0,0,0,0.6)',
                  zIndex: 999,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    padding: '6px 12px',
                    fontSize: '10px',
                    color: '#64748b',
                    borderBottom: '1px solid rgba(255,255,255,0.05)',
                    letterSpacing: '0.05em',
                  }}
                >
                  MATCHING COMPANIES & TICKERS
                </div>
                {searchResults.slice(0, 5).map((item) => (
                  <div
                    key={item.symbol}
                    onMouseDown={() => {
                      setTicker(item.displaySymbol)
                      setShowDropdown(false)
                      setActiveTab('stock-intelligence')
                      runAnalysis(item.displaySymbol)
                    }}
                    style={{
                      padding: '9px 12px',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderBottom: '1px solid rgba(255,255,255,0.03)',
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#15293e')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <strong
                          style={{
                            color: '#38bdf8',
                            fontFamily: 'JetBrains Mono, monospace',
                            fontSize: '13px',
                          }}
                        >
                          {item.displaySymbol}
                        </strong>
                        <span
                          style={{
                            fontSize: '10px',
                            background: '#1e293b',
                            color: '#94a3b8',
                            padding: '1px 6px',
                            borderRadius: '3px',
                          }}
                        >
                          {item.exchange}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: '11px',
                          color: '#cbd5e1',
                          marginTop: '2px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: '280px',
                        }}
                      >
                        {item.name}
                      </div>
                    </div>
                    <span style={{ fontSize: '11px', color: '#38bdf8', whiteSpace: 'nowrap', marginLeft: '8px' }}>
                      Analyze →
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="live">
            <i /> LIVE FEED
          </div>
          <span className="beginner-tag">🌱 SIMPLE INSIGHTS MODE</span>

          {userProfile?.name && (
            <button
              type="button"
              onClick={() => setIsOnboardingOpen(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 12px',
                borderRadius: '8px',
                background: 'rgba(56, 189, 248, 0.12)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                color: '#e2e8f0',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 600,
              }}
              title="Click to edit your investment profile & risk comfort"
            >
              <span>👤 {userProfile.name}</span>
              <span style={{ color: '#38bdf8', fontSize: '11px' }}>({userProfile.risk_comfort})</span>
            </button>
          )}

          <div className="agent-count">✦ {completed}/{agents.length} AGENTS READY</div>
        </header>

        <div className="content">
          {/* View 1: Dashboard Overview */}
          {activeTab === 'dashboard' && (
            <DashboardView onSelectTicker={handleSelectTickerFromOtherView} />
          )}

          {/* View 2: Watchlist */}
          {activeTab === 'watchlist' && (
            <WatchlistView onSelectTicker={handleSelectTickerFromOtherView} />
          )}

          {/* View 3: Portfolio */}
          {activeTab === 'portfolio' && (
            <PortfolioView onSelectTicker={handleSelectTickerFromOtherView} />
          )}

          {/* View 4: Investment Journal / Decision Log */}
          {activeTab === 'decision-log' && (
            <DecisionLogView onSelectTicker={handleSelectTickerFromOtherView} />
          )}

          {/* View 5: Stock Research Workbench (Stock Intelligence) */}
          {activeTab === 'stock-intelligence' && (
            <div className="view-content">
              <div className="crumb">
                STOCK RESEARCH STUDIO <span>·</span> MULTI-AGENT ANALYSIS FOR REGULAR INVESTORS
              </div>

              {/* Instrument Quote Header */}
              <section className="instrument">
                <div>
                  <p className="eyebrow">
                    {marketData?.companyName || 'Stock Research Studio'}
                  </p>
                  <h1>
                    {ticker || 'TCS'} <span>{marketData?.symbol || 'NSE / GLOBAL'}</span>
                  </h1>
                  <p className="subtle">
                    {marketData?.available
                      ? `${marketData.source || 'Yahoo Finance'} · live market data`
                      : 'Enter any stock symbol above and click "Run analysis"'}
                  </p>
                </div>
                <div className="quote">
                  <strong>{priceDisplay}</strong>
                  {changeDisplay && (
                    <span style={{ color: isPositiveChange ? '#56e5a9' : '#f87171' }}>
                      {changeDisplay}
                    </span>
                  )}
                  <button
                    className="primary"
                    type="button"
                    onClick={() => runAnalysis()}
                    disabled={isRunning}
                  >
                    {isRunning
                      ? isSynthesizing
                        ? 'Writing Master Verdict…'
                        : `Running specialists (${completed}/${agents.length})…`
                      : 'Run analysis'}
                  </button>
                </div>
              </section>

              {/* Interactive Price & Momentum Chart */}
              {marketData?.history && marketData.history.length > 0 && (
                <PriceChart
                  history={marketData.history}
                  currency={marketData.currency || 'INR'}
                  sma20={marketData.technicals?.sma20}
                  sma50={marketData.technicals?.sma50}
                  rsi={marketData.technicals?.rsi}
                />
              )}

              {/* Beginner Metric Chips */}
              {marketData?.available && (
                <div className="stats-strip">
                  {marketData.fiftyTwoWeekHigh != null && marketData.fiftyTwoWeekLow != null && (
                    <div className="metric-chip">
                      <span>52-Week Range</span>
                      <strong>
                        {currencySymbol}{marketData.fiftyTwoWeekLow.toFixed(0)} – {currencySymbol}{marketData.fiftyTwoWeekHigh.toFixed(0)}
                      </strong>
                    </div>
                  )}
                  {fund?.trailingPE != null && (
                    <div className="metric-chip accent">
                      <span>Valuation (P/E)</span>
                      <strong>
                        {fund.trailingPE}
                        <em>{fund.trailingPE < 25 ? 'Fairly priced' : 'Higher growth'}</em>
                      </strong>
                    </div>
                  )}
                  {fund?.profitMargins != null && (
                    <div className="metric-chip" title="Net Profit Margin: percentage of revenue left as clear profit after deducting all operating costs, interest, and taxes.">
                      <span>Net Profit Margin</span>
                      <strong>{fund.profitMargins}% <em>Net Bottom-Line</em></strong>
                    </div>
                  )}
                  {fund?.operatingMargins != null && (
                    <div className="metric-chip" title="Operating Profit Margin: profit generated from core business operations before taxes and interest.">
                      <span>Operating Profit Margin</span>
                      <strong>{fund.operatingMargins}% <em>Core Operations</em></strong>
                    </div>
                  )}
                  {fund?.debtToEquity != null && (
                    <div className="metric-chip">
                      <span>Debt Safety</span>
                      <strong>
                        {fund.debtToEquity < 50 ? 'Very Safe / Low Debt' : 'Moderate Debt'}
                      </strong>
                    </div>
                  )}
                  {fund?.dividendYield != null && fund.dividendYield > 0 && (
                    <div className="metric-chip">
                      <span>Dividend (Cash Payout)</span>
                      <strong>{fund.dividendYield}% / yr</strong>
                    </div>
                  )}
                  {fund?.analystRating && (
                    <div className="metric-chip accent">
                      <span>Analyst Consensus</span>
                      <strong style={{ textTransform: 'uppercase' }}>
                        {fund.analystRating}
                        {fund.targetPrice ? ` (Target ${currencySymbol}${fund.targetPrice})` : ''}
                      </strong>
                    </div>
                  )}
                </div>
              )}

              {/* Latest Headline Banner */}
              {latestHeadline && (
                <div className="news-strip">
                  <span className="news-tag">LATEST NEWS</span>
                  <span className="news-headline">{latestHeadline}</span>
                </div>
              )}

              {/* Pipeline Status */}
              <section className="pipeline">
                <div>
                  <span className={hasRun ? 'status-dot done' : 'status-dot'} />{' '}
                  <b>Specialist Pipeline Status</b>
                </div>
                <p>
                  {error ??
                    (hasRun
                      ? 'Consensus ready for review'
                      : isRunning
                      ? isSynthesizing
                        ? 'Combining all specialist insights into comprehensive investment thesis…'
                        : `Running specialist ${completed + 1} of ${agents.length}: ${agents[completed]?.name ?? 'Specialist'}…`
                      : 'Click "Run analysis" to research this stock with clear, beginner-friendly insights.')}
                </p>
              </section>

              {/* Grid: 5 Specialists + Master Synthesis */}
              <section className="analysis-grid">
                <div className="panel agents-panel">
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">Specialist AI Agents</p>
                      <h2>Specialist Analysis Team</h2>
                    </div>
                    <span>
                      {completed}/{agents.length} COMPLETE
                    </span>
                  </div>
                  <div className="agent-list">
                    {agents.map((agent) => (
                      <AgentCard
                        key={agent.id}
                        agent={agent}
                        status={statuses[agent.id] ?? 'idle'}
                      />
                    ))}
                  </div>
                </div>

                <aside className="panel synthesis">
                  <p className="eyebrow">Master Investment Summary</p>
                  <h2>
                    {isRunning
                      ? isSynthesizing
                        ? 'Writing Master Verdict…'
                        : `Gathering Research (${completed}/${agents.length} Specialists)…`
                      : hasRun
                        ? synthesis.verdict
                        : 'Ready to Research'}
                  </h2>
                  <div className="score">
                    {hasRun ? synthesis.confidence : '—'}
                    <small>/100 confidence</small>
                  </div>
                  <p>{synthesis.summary}</p>

                  {/* Personalized Comfort Fit Box */}
                  {synthesis.personalizedFit && (
                    <div
                      style={{
                        margin: '14px 0',
                        padding: '12px 14px',
                        borderRadius: '8px',
                        background: synthesis.personalizedFit.isGoodMatch !== false
                          ? 'rgba(16, 185, 129, 0.1)'
                          : 'rgba(239, 68, 68, 0.1)',
                        border: synthesis.personalizedFit.isGoodMatch !== false
                          ? '1px solid rgba(16, 185, 129, 0.3)'
                          : '1px solid rgba(239, 68, 68, 0.3)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{
                          fontSize: '11px',
                          textTransform: 'uppercase',
                          fontWeight: 700,
                          color: synthesis.personalizedFit.isGoodMatch !== false ? '#34d399' : '#f87171',
                        }}>
                          🎯 PERSONALIZED FIT FOR {userProfile?.name?.toUpperCase() || 'YOU'}
                        </span>
                        <span style={{
                          fontSize: '11px',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: 'rgba(255, 255, 255, 0.1)',
                          color: '#e2e8f0',
                        }}>
                          {userProfile?.risk_comfort || 'Moderate'} Investor
                        </span>
                      </div>
                      <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#f1f5f9', lineHeight: 1.5 }}>
                        {synthesis.personalizedFit.explanation || synthesis.personalizedFit.fitVerdict}
                      </p>
                    </div>
                  )}

                  {synthesis.recommendation && (
                    <div
                      style={{
                        marginTop: '16px',
                        padding: '12px',
                        borderRadius: '6px',
                        background: 'rgba(56, 189, 248, 0.08)',
                        border: '1px solid rgba(56, 189, 248, 0.25)',
                      }}
                    >
                      <p style={{ margin: 0, fontSize: '11px', color: '#8ed5ff', fontWeight: 600 }}>
                        RECOMMENDED ACTION:
                      </p>
                      <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#e2e8f0' }}>
                        {synthesis.recommendation}
                      </p>
                      {synthesis.time_horizon && (
                        <p style={{ margin: '6px 0 0', fontSize: '11px', color: '#94a3b8' }}>
                          Timeframe: <b>{synthesis.time_horizon}</b>
                        </p>
                      )}
                    </div>
                  )}

                  {synthesis.catalysts && synthesis.catalysts.length > 0 && (
                    <>
                      <div className="divider" />
                      <h3>What Could Push Price Up (Growth Factors)</h3>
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
                      <h3>What Could Go Wrong (Downside Risks)</h3>
                      <ul>
                        {synthesis.risks.map((risk, index) => (
                          <li key={index}>{risk}</li>
                        ))}
                      </ul>
                    </>
                  )}

                  <div className="divider" />
                  <h3>Safety Rules for Investors</h3>
                  <ul>
                    <li>Never invest money you need in the short term</li>
                    <li>Start with small positions rather than all at once</li>
                    <li>Diversify across different companies and sectors</li>
                  </ul>

                  <button
                    className="secondary"
                    type="button"
                    disabled={!hasRun}
                    onClick={async () => {
                      await addJournalEntry({
                        ticker: ticker,
                        action: 'REVIEWED / THESIS SAVED',
                        priceAtDecision: marketData?.price,
                        verdictSummary: `${synthesis.verdict} (${synthesis.confidence}% Confidence)`,
                        notes: `${synthesis.summary} Action advice: ${synthesis.recommendation || 'N/A'}`,
                        confidence: synthesis.confidence,
                      })
                      setActiveTab('decision-log')
                    }}
                  >
                    Save to My Investment Journal →
                  </button>
                </aside>
              </section>
            </div>
          )}
        </div>
      </section>

      {/* 4-Step Welcoming Onboarding & Profile Setup Modal */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        initialProfile={userProfile}
        isEditMode={Boolean(userProfile && userProfile.is_onboarded)}
        onComplete={(updated) => {
          setUserProfile(updated)
          setIsOnboardingOpen(false)
        }}
        onClose={() => setIsOnboardingOpen(false)}
      />
    </main>
  )
}

export default App
