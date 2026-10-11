import { useMemo, useState } from 'react'

export type PricePoint = {
  timestamp: number
  open?: number | null
  high?: number | null
  low?: number | null
  close: number
  volume?: number | null
}

interface PriceChartProps {
  history: PricePoint[]
  currency?: string
  sma20?: number | null
  sma50?: number | null
  rsi?: number | null
}

export function PriceChart({
  history,
  currency = 'INR',
  sma20,
  sma50,
  rsi,
}: PriceChartProps) {
  const [activeRange, setActiveRange] = useState<'1W' | '1M' | '3M'>('1M')
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [showRsi, setShowRsi] = useState(false)
  const [showSma, setShowSma] = useState(true)

  const filteredHistory = useMemo(() => {
    if (!history || history.length === 0) return []
    const count =
      activeRange === '1W' ? 7 : activeRange === '1M' ? 22 : history.length
    return history.slice(-count)
  }, [history, activeRange])

  const currencySymbol = currency === 'USD' ? '$' : '₹'

  if (filteredHistory.length < 2) {
    return (
      <div className="chart-empty-state">
        <p>Price history chart is loading or not available for this instrument.</p>
      </div>
    )
  }

  const prices = filteredHistory.map((p) => p.close)
  const minPrice = Math.min(...prices) * 0.985
  const maxPrice = Math.max(...prices) * 1.015
  const priceRange = maxPrice - minPrice || 1

  const width = 800
  const height = 180

  const points = filteredHistory.map((p, i) => {
    const x = (i / (filteredHistory.length - 1)) * width
    const y = height - ((p.close - minPrice) / priceRange) * height
    return { x, y, ...p }
  })

  const pathD = points.reduce((acc, pt, i) => {
    return i === 0 ? `M ${pt.x},${pt.y}` : `${acc} L ${pt.x},${pt.y}`
  }, '')

  const areaD = `${pathD} L ${width},${height} L 0comma${height} Z`.replace(
    '0comma',
    '0,',
  )

  const firstPrice = filteredHistory[0].close
  const lastPrice = filteredHistory[filteredHistory.length - 1].close
  const isPositive = lastPrice >= firstPrice
  const strokeColor = isPositive ? '#56e5a9' : '#f87171'

  const activePoint =
    hoverIndex !== null && points[hoverIndex]
      ? points[hoverIndex]
      : points[points.length - 1]

  const activeDate = activePoint.timestamp
    ? new Date(activePoint.timestamp * 1000).toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
      })
    : ''

  const changeFromStart =
    ((activePoint.close - firstPrice) / firstPrice) * 100

  return (
    <div className="interactive-chart-card">
      <div className="chart-header">
        <div>
          <div className="chart-title-row">
            <span className="eyebrow">Interactive Price &amp; Trend History</span>
            <span className="period-badge">{activeRange} Trend</span>
          </div>
          <div className="chart-stats-row">
            <strong className="chart-price-display">
              {currencySymbol}
              {activePoint.close.toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </strong>
            <span
              className={`chart-change-pill ${changeFromStart >= 0 ? 'pos' : 'neg'}`}
            >
              {changeFromStart >= 0 ? '↑ +' : '↓ '}
              {changeFromStart.toFixed(2)}% ({activeDate})
            </span>
          </div>
        </div>

        <div className="chart-controls">
          <div className="range-selector">
            {(['1W', '1M', '3M'] as const).map((range) => (
              <button
                key={range}
                type="button"
                className={`range-btn ${activeRange === range ? 'active' : ''}`}
                onClick={() => {
                  setActiveRange(range)
                  setHoverIndex(null)
                }}
              >
                {range}
              </button>
            ))}
          </div>

          <div className="toggle-group">
            <button
              type="button"
              className={`toggle-btn ${showSma ? 'active' : ''}`}
              onClick={() => setShowSma((v) => !v)}
              title="Moving Average shows the smoothed medium-term price trend"
            >
              Smoothed Average (SMA)
            </button>
            <button
              type="button"
              className={`toggle-btn ${showRsi ? 'active' : ''}`}
              onClick={() => setShowRsi((v) => !v)}
              title="RSI shows if a stock is being bought too heavily or heavily sold"
            >
              Buying Momentum (RSI)
            </button>
          </div>
        </div>
      </div>

      {/* Main SVG Area Chart */}
      <div
        className="chart-svg-container"
        onMouseLeave={() => setHoverIndex(null)}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="price-svg"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Background Grid Lines */}
          <line
            x1="0"
            y1={height * 0.25}
            x2={width}
            y2={height * 0.25}
            stroke="#1c2b3c"
            strokeDasharray="4 4"
          />
          <line
            x1="0"
            y1={height * 0.5}
            x2={width}
            y2={height * 0.5}
            stroke="#1c2b3c"
            strokeDasharray="4 4"
          />
          <line
            x1="0"
            y1={height * 0.75}
            x2={width}
            y2={height * 0.75}
            stroke="#1c2b3c"
            strokeDasharray="4 4"
          />

          {/* Area Fill & Price Line */}
          <path d={areaD} fill="url(#chartFill)" />
          <path
            d={pathD}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Optional SMA 20 Guide Line */}
          {showSma && sma20 && (
            <line
              x1="0"
              y1={height - ((sma20 - minPrice) / priceRange) * height}
              x2={width}
              y2={height - ((sma20 - minPrice) / priceRange) * height}
              stroke="#38bdf8"
              strokeDasharray="5 5"
              strokeWidth="1.2"
            />
          )}

          {/* Optional SMA 50 Guide Line */}
          {showSma && sma50 && (
            <line
              x1="0"
              y1={height - ((sma50 - minPrice) / priceRange) * height}
              x2={width}
              y2={height - ((sma50 - minPrice) / priceRange) * height}
              stroke="#a78bfa"
              strokeDasharray="3 3"
              strokeWidth="1.1"
            />
          )}

          {/* Active Hover Dot & Guide Line */}
          {activePoint && (
            <>
              <line
                x1={activePoint.x}
                y1="0"
                x2={activePoint.x}
                y2={height}
                stroke="#64748b"
                strokeDasharray="2 2"
                strokeWidth="1"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="4.5"
                fill={strokeColor}
                stroke="#051424"
                strokeWidth="2"
              />
            </>
          )}

          {/* Transparent interactive hover columns */}
          {points.map((pt, i) => {
            const colWidth = width / points.length
            return (
              <rect
                key={i}
                x={pt.x - colWidth / 2}
                y="0"
                width={colWidth}
                height={height}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onMouseEnter={() => setHoverIndex(i)}
              />
            )
          })}
        </svg>

        {/* Chart Explanatory Legend */}
        <div className="chart-legend">
          <div className="legend-item">
            <span
              className="legend-dot"
              style={{ background: strokeColor }}
            />
            <span>Actual Price</span>
          </div>
          {showSma && sma20 && (
            <div className="legend-item">
              <span
                className="legend-line"
                style={{ borderTop: '2px dashed #38bdf8' }}
              />
              <span>20-Day Average ({currencySymbol}{sma20.toFixed(0)})</span>
            </div>
          )}
          <div className="legend-hint">
            <span>Hover across chart to inspect day-by-day prices</span>
          </div>
        </div>
      </div>

      {/* Beginner Momentum Bar (RSI) Drawer */}
      {showRsi && rsi != null && (
        <div className="rsi-drawer">
          <div className="rsi-header">
            <div>
              <strong>Buying Momentum (RSI): {rsi.toFixed(1)} / 100</strong>
              <p>
                {rsi > 70
                  ? 'Overbought (Stock has risen quickly; might cool down)'
                  : rsi < 30
                  ? 'Oversold (Stock has fallen steeply; might bounce back)'
                  : 'Balanced Momentum (Normal healthy buying interest)'}
              </p>
            </div>
            <span
              className={`rsi-status-pill ${
                rsi > 70 ? 'high' : rsi < 30 ? 'low' : 'mid'
              }`}
            >
              {rsi > 70 ? 'High / Cooling Soon' : rsi < 30 ? 'Bargain Territory' : 'Healthy Zone'}
            </span>
          </div>
          <div className="rsi-bar-track">
            <div className="rsi-zone oversold" title="Oversold zone (Below 30)" />
            <div className="rsi-zone neutral" title="Balanced zone (30 to 70)" />
            <div className="rsi-zone overbought" title="Overbought zone (Above 70)" />
            <div
              className="rsi-pointer"
              style={{ left: `${Math.min(Math.max(rsi, 5), 95)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
