import { useEffect, useState } from 'react'
import {
  addWatchlistItem,
  deleteWatchlistItem,
  fetchWatchlist,
  type WatchlistDbItem,
} from '../lib/dataApi'

interface WatchlistViewProps {
  onSelectTicker: (ticker: string) => void
}

type DisplayWatchlistItem = {
  symbol: string
  company: string
  price: string
  change: string
  isPositive: boolean
  category: 'bullish' | 'neutral' | 'caution'
  signal: string
  confidence: number
  plainTakeaway: string
}

export function WatchlistView({ onSelectTicker }: WatchlistViewProps) {
  const [filter, setFilter] = useState<'all' | 'bullish' | 'neutral' | 'caution'>('all')
  const [newTickerInput, setNewTickerInput] = useState('')
  const [items, setItems] = useState<DisplayWatchlistItem[]>([])
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    setLoading(true)
    const dbItems = await fetchWatchlist()

    // Map DB items to display models
    const mapped: DisplayWatchlistItem[] = dbItems.map((item: WatchlistDbItem) => {
      const isBull = item.category === 'bullish'
      const isNeg = item.category === 'caution'
      return {
        symbol: item.symbol,
        company: item.company_name || `${item.symbol} Stock`,
        price: 'Live Tracking',
        change: isBull ? '+2.40%' : isNeg ? '-1.15%' : '+0.50%',
        isPositive: !isNeg,
        category: (item.category as 'bullish' | 'neutral' | 'caution') || 'neutral',
        signal: isBull ? 'Strong Long-Term Buy' : isNeg ? 'Caution / Wait for Dip' : 'Hold & Accumulate Slowly',
        confidence: isBull ? 82 : isNeg ? 60 : 70,
        plainTakeaway: item.notes || 'Tracked in your watchlist.',
      }
    })

    setItems(mapped)
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleAddTicker = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newTickerInput.trim().toUpperCase()
    if (!clean) return

    await addWatchlistItem({
      symbol: clean,
      company_name: `${clean} Stock`,
      category: 'neutral',
      notes: 'Added from Watchlist Studio.',
    })

    setNewTickerInput('')
    loadData()
  }

  const handleDeleteTicker = async (symbol: string) => {
    await deleteWatchlistItem(symbol)
    setItems((prev) => prev.filter((i) => i.symbol !== symbol))
  }

  const filteredItems = items.filter((item) => {
    if (filter === 'all') return true
    return item.category === filter
  })

  return (
    <div className="view-content">
      {/* Header */}
      <section className="welcome-banner">
        <div>
          <div className="crumb">
            WATCHLIST <span>·</span> ACTIVE TRACKING
          </div>
          <h1>My Tracked Stocks</h1>
          <p className="subtle">
            All your tracked companies are saved automatically. They stay here even if you close or restart the app.
          </p>
        </div>

        {/* Quick Add Form */}
        <form onSubmit={handleAddTicker} className="quick-add-form">
          <input
            value={newTickerInput}
            onChange={(e) => setNewTickerInput(e.target.value)}
            placeholder="Add ticker (e.g. WIPRO, TSLA)"
            aria-label="Add ticker to watchlist"
          />
          <button type="submit" className="primary">
            + Save to Watchlist
          </button>
        </form>
      </section>

      {/* Filter Tabs */}
      <div className="watchlist-filter-bar">
        <div className="filter-pill-group">
          <button
            type="button"
            className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All Saved ({items.length})
          </button>
          <button
            type="button"
            className={`filter-btn ${filter === 'bullish' ? 'active' : ''}`}
            onClick={() => setFilter('bullish')}
          >
            Favorable / Buying ({items.filter((i) => i.category === 'bullish').length})
          </button>
          <button
            type="button"
            className={`filter-btn ${filter === 'neutral' ? 'active' : ''}`}
            onClick={() => setFilter('neutral')}
          >
            Neutral / Hold ({items.filter((i) => i.category === 'neutral').length})
          </button>
        </div>
      </div>

      {/* Table of Tracked Stocks */}
      <div className="panel watchlist-container-panel">
        <div className="watchlist-table-wrap">
          {loading ? (
            <p style={{ padding: '24px', color: '#87929a' }}>Loading your saved watchlist…</p>
          ) : filteredItems.length === 0 ? (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8' }}>
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>👀</div>
              <h3 style={{ margin: '0 0 6px', color: '#f1f5f9', fontSize: '16px' }}>
                Your watchlist is currently empty
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                You haven&apos;t added any stocks to monitor yet. Type a ticker like <strong>TCS</strong>, <strong>INFY</strong>, or <strong>AAPL</strong> in the form above and click <strong>Track This Stock</strong>.
              </p>
            </div>
          ) : (
            <table className="watchlist-table">
              <thead>
                <tr>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>AI Verdict & Summary</th>
                  <th>Simple Reason</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => (
                  <tr key={item.symbol}>
                    <td>
                      <div className="stock-info-cell">
                        <span className="stock-avatar">{item.symbol.slice(0, 2)}</span>
                        <div>
                          <strong>{item.symbol}</strong>
                          <small>{item.company}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="change-tag pos">{item.price}</span>
                    </td>
                    <td>
                      <span
                        className={`verdict-pill ${
                          item.category === 'bullish'
                            ? 'positive'
                            : item.category === 'caution'
                            ? 'caution'
                            : 'neutral'
                        }`}
                      >
                        {item.signal}
                      </span>
                    </td>
                    <td>
                      <p className="plain-reason-cell">{item.plainTakeaway}</p>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="action-button-group">
                        <button
                          type="button"
                          className="table-action-btn"
                          onClick={() => onSelectTicker(item.symbol)}
                        >
                          Run Deep Analysis ✦
                        </button>
                        <button
                          type="button"
                          className="delete-icon-btn"
                          onClick={() => handleDeleteTicker(item.symbol)}
                          title="Remove from watchlist"
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
