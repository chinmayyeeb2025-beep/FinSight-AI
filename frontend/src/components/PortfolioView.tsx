import { useEffect, useState } from 'react'
import {
  deletePortfolioHolding,
  fetchPortfolio,
  fetchUserProfile,
  savePortfolioHolding,
  type PortfolioDbHolding,
  type UserProfile,
} from '../lib/dataApi'

interface PortfolioViewProps {
  onSelectTicker: (ticker: string) => void
}

export function PortfolioView({ onSelectTicker }: PortfolioViewProps) {
  const [holdings, setHoldings] = useState<PortfolioDbHolding[]>([])
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newHolding, setNewHolding] = useState({
    symbol: '',
    company_name: '',
    shares: '',
    avg_buy_price: '',
  })

  const loadData = async () => {
    setLoading(true)
    const [dbHoldings, userProfile] = await Promise.all([
      fetchPortfolio(),
      fetchUserProfile(),
    ])
    setHoldings(dbHoldings)
    setProfile(userProfile)
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleAddHolding = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newHolding.symbol.trim() || !newHolding.shares || !newHolding.avg_buy_price) return

    await savePortfolioHolding({
      symbol: newHolding.symbol.toUpperCase().trim(),
      company_name: newHolding.company_name.trim() || `${newHolding.symbol.toUpperCase()} Stock`,
      shares: Number(newHolding.shares),
      avg_buy_price: Number(newHolding.avg_buy_price),
      notes: 'Added to Portfolio',
    })

    setNewHolding({ symbol: '', company_name: '', shares: '', avg_buy_price: '' })
    setShowAddForm(false)
    loadData()
  }

  const handleDeleteHolding = async (symbol: string) => {
    await deletePortfolioHolding(symbol)
    setHoldings((prev) => prev.filter((h) => h.symbol !== symbol))
  }

  // Real calculations
  const curSym = profile?.currency === 'USD' ? '$' : '₹'
  const cashBalance = profile?.starting_cash || 0
  const totalInvested = holdings.reduce(
    (sum, h) => sum + h.shares * h.avg_buy_price,
    0,
  )
  const totalAssets = totalInvested + cashBalance
  const stockPct = totalAssets > 0 ? Math.round((totalInvested / totalAssets) * 100) : 0
  const cashPct = totalAssets > 0 ? 100 - stockPct : (cashBalance > 0 ? 100 : 0)

  return (
    <div className="view-content">
      {/* Header */}
      <section className="welcome-banner">
        <div>
          <div className="crumb">
            PORTFOLIO <span>·</span> ACTIVE HOLDINGS
          </div>
          <h1>My Investment Portfolio</h1>
          <p className="subtle">
            All your holdings and buy prices are automatically saved. Track your allocation and check company safety ratings with AI anytime.
          </p>
        </div>

        <button
          type="button"
          className="primary"
          onClick={() => setShowAddForm((v) => !v)}
        >
          {showAddForm ? 'Close Form' : '+ Add Stock Holding'}
        </button>
      </section>

      {/* Add Holding Form */}
      {showAddForm && (
        <form onSubmit={handleAddHolding} className="panel journal-form-panel">
          <h3>Add a Stock Holding</h3>
          <div className="journal-form-grid">
            <div>
              <label className="eyebrow">Ticker Symbol *</label>
              <input
                value={newHolding.symbol}
                onChange={(e) =>
                  setNewHolding({ ...newHolding, symbol: e.target.value.toUpperCase() })
                }
                placeholder="e.g. TCS, INFY, AAPL"
                required
              />
            </div>
            <div>
              <label className="eyebrow">Company Name (Optional)</label>
              <input
                value={newHolding.company_name}
                onChange={(e) =>
                  setNewHolding({ ...newHolding, company_name: e.target.value })
                }
                placeholder="e.g. Tata Consultancy Services"
              />
            </div>
            <div>
              <label className="eyebrow">Number of Shares *</label>
              <input
                type="number"
                step="any"
                min="0.0001"
                value={newHolding.shares}
                onChange={(e) =>
                  setNewHolding({ ...newHolding, shares: e.target.value })
                }
                placeholder="e.g. 10"
                required
              />
            </div>
            <div>
              <label className="eyebrow">Average Buy Price ({curSym}) *</label>
              <input
                type="number"
                step="any"
                min="0.01"
                value={newHolding.avg_buy_price}
                onChange={(e) =>
                  setNewHolding({ ...newHolding, avg_buy_price: e.target.value })
                }
                placeholder="e.g. 2100.50"
                required
              />
            </div>
          </div>
          <div style={{ marginTop: '14px', display: 'flex', gap: '8px' }}>
            <button type="submit" className="primary">
              Save Holding
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setShowAddForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* 4 Summary Cards */}
      <section className="portfolio-stats-grid">
        <div className="stat-card">
          <span className="eyebrow">Total Invested in Stocks</span>
          <strong className="stat-big-val">
            {curSym}{totalInvested.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </strong>
          <small className="stat-sub">Across {holdings.length} companies</small>
        </div>

        <div className="stat-card">
          <span className="eyebrow">Cash &amp; Liquid Reserves</span>
          <strong className="stat-big-val text-green">
            {curSym}{cashBalance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </strong>
          <small className="stat-sub text-green">Available capital</small>
        </div>

        <div className="stat-card">
          <span className="eyebrow">Total Tracked Assets</span>
          <strong className="stat-big-val text-blue">
            {curSym}{totalAssets.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </strong>
          <small className="stat-sub">Stocks + Cash balance</small>
        </div>

        <div className="stat-card">
          <span className="eyebrow">Risk Comfort Profile</span>
          <strong className="stat-big-val text-blue">
            {(profile?.risk_comfort || 'MODERATE').toUpperCase()} ({profile?.risk_score ?? 65}/100)
          </strong>
          <small className="stat-sub">{profile?.primary_goal || 'Balanced Growth'}</small>
        </div>
      </section>

      {/* Where Your Money Is Invested (Asset Allocation) */}
      <div className="panel allocation-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Portfolio Balance Check</span>
            <h2>Where Your Money Is Invested</h2>
          </div>
          {totalAssets > 0 && (
            <div className="allocation-tags">
              <span className="alloc-pill equity">Stocks {stockPct}%</span>
              <span className="alloc-pill cash">Cash Reserve {cashPct}%</span>
            </div>
          )}
        </div>

        {totalAssets === 0 ? (
          <div style={{ padding: '24px 0', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
            No investments or cash added yet. Click <strong>+ Add Stock Holding</strong> above to start building your portfolio.
          </div>
        ) : (
          <div className="allocation-bar-wrapper">
            <div className="allocation-bar">
              {stockPct > 0 && (
                <div style={{ width: `${stockPct}%` }} className="bar-part equity" title={`Stocks: ${stockPct}%`} />
              )}
              {cashPct > 0 && (
                <div style={{ width: `${cashPct}%` }} className="bar-part cash" title={`Cash: ${cashPct}%`} />
              )}
            </div>
            <p className="subtle" style={{ marginTop: '10px', fontSize: '12px' }}>
              ✓ <b>Asset Allocation:</b> You have {stockPct}% invested in stocks and {cashPct}% held in cash reserves.
            </p>
          </div>
        )}
      </div>

      {/* Holdings Table */}
      <div className="panel dashboard-table-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Stocks You Own</span>
            <h2>My Holdings</h2>
          </div>
          <span>{holdings.length} Positions</span>
        </div>

        <div className="watchlist-table-wrap">
          {loading ? (
            <p style={{ padding: '24px', color: '#87929a' }}>Loading your holdings…</p>
          ) : holdings.length === 0 ? (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8' }}>
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>📂</div>
              <h3 style={{ margin: '0 0 6px', color: '#f1f5f9', fontSize: '16px' }}>
                Your portfolio is currently empty
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                You haven&apos;t recorded any stocks yet. Click <strong>+ Add Stock Holding</strong> above to enter your shares and buy prices.
              </p>
            </div>
          ) : (
            <table className="watchlist-table">
              <thead>
                <tr>
                  <th>Stock</th>
                  <th>Quantity</th>
                  <th>Avg Buy Price</th>
                  <th>Total Invested</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((h) => {
                  const investedVal = h.shares * h.avg_buy_price
                  return (
                    <tr key={h.symbol}>
                      <td>
                        <div className="stock-cell">
                          <span className="stock-avatar">{h.symbol.slice(0, 2)}</span>
                          <div>
                            <strong>{h.symbol}</strong>
                            <span>{h.company_name || `${h.symbol} Stock`}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{h.shares} shares</strong>
                      </td>
                      <td>
                        <strong>{curSym}{h.avg_buy_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                      </td>
                      <td>
                        <strong className="text-blue">
                          {curSym}{investedVal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </strong>
                      </td>
                      <td>
                        <span className="signal-badge" style={{ background: 'rgba(56, 189, 248, 0.1)', color: '#38bdf8' }}>
                          HOLDING
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="action-button-group">
                          <button
                            type="button"
                            className="table-action-btn"
                            onClick={() => onSelectTicker(h.symbol)}
                            title="Analyze this company with 5 AI agents"
                          >
                            AI Check →
                          </button>
                          <button
                            type="button"
                            className="delete-icon-btn"
                            onClick={() => handleDeleteHolding(h.symbol)}
                            title="Remove from portfolio"
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
