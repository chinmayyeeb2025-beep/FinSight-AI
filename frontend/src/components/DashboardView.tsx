import { useEffect, useState } from 'react'
import { fetchWatchlist, type WatchlistDbItem } from '../lib/dataApi'

interface DashboardViewProps {
  onSelectTicker: (ticker: string) => void
}

export function DashboardView({ onSelectTicker }: DashboardViewProps) {
  const [watchlist, setWatchlist] = useState<WatchlistDbItem[]>([])

  useEffect(() => {
    fetchWatchlist().then(setWatchlist)
  }, [])
  const coreIndices = [
    {
      name: 'NIFTY 50',
      description: 'Top 50 Indian companies',
      value: '24,835.40',
      change: '+0.64%',
      points: '+158.20 pts',
      isPositive: true,
    },
    {
      name: 'SENSEX',
      description: 'Oldest benchmark of 30 leaders',
      value: '81,420.15',
      change: '+0.58%',
      points: '+470.80 pts',
      isPositive: true,
    },
    {
      name: 'NIFTY BANK',
      description: 'Major banking & finance stocks',
      value: '51,210.80',
      change: '-0.22%',
      points: '-112.40 pts',
      isPositive: false,
    },
    {
      name: 'MARKET VOLATILITY (VIX)',
      description: 'Fear meter: Below 15 is calm & steady',
      value: '13.42',
      change: '-3.10%',
      points: 'Calm Climate',
      isPositive: true,
    },
  ]



  const activeMovers = [
    {
      symbol: 'TATASTEEL',
      company: 'Tata Steel',
      change: '+4.20%',
      note: 'Higher steel demand and price recovery',
    },
    {
      symbol: 'TECHM',
      company: 'Tech Mahindra',
      change: '+3.45%',
      note: 'New enterprise telecom transformation deal',
    },
    {
      symbol: 'INDUSINDBK',
      company: 'IndusInd Bank',
      change: '-1.80%',
      note: 'Short-term profit taking after multi-week rally',
    },
  ]

  return (
    <div className="view-content">
      {/* Top Welcome & Market Climate Strip */}
      <section className="welcome-banner">
        <div>
          <div className="crumb">
            HOME OVERVIEW <span>·</span> TODAY&apos;S MARKET BRIEFING
          </div>
          <h1>
            Overall Market Climate: <span className="highlight-tag">Calm &amp; Healthy Growth</span>
          </h1>
          <p className="subtle">
            The market is in a steady zone with low volatility (low fear). Large companies are
            reporting healthy cash flows, and investor sentiment is positive.
          </p>
        </div>
        <div className="climate-badge-card">
          <span className="eyebrow">Market Fear / Calm Level</span>
          <div className="climate-status">
            <span className="green-pulse" />
            <strong>LOW VOLATILITY (13.4 VIX)</strong>
          </div>
          <small>Safe environment for regular monthly investments</small>
        </div>
      </section>

      {/* Core Market Benchmarks */}
      <div className="section-header-row">
        <div>
          <span className="eyebrow">Benchmark Barometers</span>
          <h2>Major Market Indexes</h2>
        </div>
        <span className="market-live-pill">Live Market Updates</span>
      </div>

      <div className="index-grid">
        {coreIndices.map((idx) => (
          <div key={idx.name} className="index-card">
            <div className="index-card-top">
              <strong>{idx.name}</strong>
              <span className={`pill ${idx.isPositive ? 'positive' : 'caution'}`}>
                {idx.change}
              </span>
            </div>
            <p className="index-sub">{idx.description}</p>
            <div className="index-val-row">
              <span className="index-val">{idx.value}</span>
              <span className="index-pts">{idx.points}</span>
            </div>
          </div>
        ))}
      </div>

      {/* 2-Column Section: Active Watchlist + Market Signals */}
      <div className="dashboard-columns">
        {/* Left: Popular Companies with AI Analysis */}
        <div className="panel dashboard-table-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Popular Companies Ready for Research</span>
              <h2>Active Stocks &amp; AI Verdicts</h2>
            </div>
            <span>Click &apos;Analyze&apos; for any stock</span>
          </div>

          <div className="watchlist-table-wrap">
            {watchlist.length === 0 ? (
              <div style={{ padding: '36px 20px', textAlign: 'center', color: '#94a3b8' }}>
                <div style={{ fontSize: '28px', marginBottom: '8px' }}>👀</div>
                <h3 style={{ margin: '0 0 6px', color: '#f1f5f9', fontSize: '15px' }}>
                  Your tracked stocks list is currently empty
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                  Search any company in the top bar or visit <strong>Watchlist</strong> to start monitoring stocks here.
                </p>
              </div>
            ) : (
              <table className="watchlist-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Status</th>
                    <th>Category</th>
                    <th>Notes</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {watchlist.map((item) => (
                    <tr key={item.symbol}>
                      <td>
                        <div className="stock-info-cell">
                          <span className="stock-avatar">{item.symbol.slice(0, 2)}</span>
                          <div>
                            <strong>{item.symbol}</strong>
                            <small>{item.company_name || `${item.symbol} Stock`}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="change-tag pos">Saved in DB</span>
                      </td>
                      <td>
                        <span className="verdict-pill">
                          {item.category?.toUpperCase() || 'NEUTRAL'}
                        </span>
                      </td>
                      <td>
                        <small className="verdict-desc">{item.notes || 'Tracked in your watchlist'}</small>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="table-action-btn"
                          onClick={() => onSelectTicker(item.symbol)}
                        >
                          Explore &amp; Research →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right: Biggest Price Moves & Beginner Insights */}
        <div className="dashboard-side-col">
          <div className="panel side-panel-box">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Active Today</span>
                <h2>Biggest Price Moves Today</h2>
              </div>
            </div>
            <div className="movers-list">
              {activeMovers.map((m) => (
                <div
                  key={m.symbol}
                  className="mover-row"
                  onClick={() => onSelectTicker(m.symbol)}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="mover-title-row">
                    <strong>{m.symbol}</strong>
                    <span className={m.change.startsWith('+') ? 'pos' : 'neg'}>
                      {m.change}
                    </span>
                  </div>
                  <small>{m.company} · {m.note}</small>
                </div>
              ))}
            </div>
          </div>

          <div className="panel side-panel-box guide-box">
            <span className="eyebrow">Beginner Tip of the Day</span>
            <h3>How to Start Investing Wisely</h3>
            <p>
              &quot;Never try to time the absolute bottom. Investing a fixed small amount every
              month (SIP/dollar-cost averaging) into high-quality companies with low debt always
              beats trying to guess short-term market dips.&quot;
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
