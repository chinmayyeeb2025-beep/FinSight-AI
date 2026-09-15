const YAHOO_CHART_URL =
  'https://query1.finance.yahoo.com/v8/finance/chart'

function calculateSMA(closes, period) {
  if (closes.length < period) return null

  const recent = closes.slice(-period)

  return recent.reduce((sum, value) => sum + value, 0) / period
}

function calculateRSI(closes, period = 14) {
  if (closes.length <= period) return null

  let gains = 0
  let losses = 0

  for (let i = closes.length - period; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1]

    if (change > 0) {
      gains += change
    } else {
      losses += Math.abs(change)
    }
  }

  if (losses === 0) return 100

  const averageGain = gains / period
  const averageLoss = losses / period

  const relativeStrength = averageGain / averageLoss

  return 100 - 100 / (1 + relativeStrength)
}

function calculateVolatility(closes) {
  if (closes.length < 2) return null

  const returns = []

  for (let i = 1; i < closes.length; i++) {
    returns.push((closes[i] - closes[i - 1]) / closes[i - 1])
  }

  const mean =
    returns.reduce((sum, value) => sum + value, 0) / returns.length

  const variance =
    returns.reduce(
      (sum, value) => sum + Math.pow(value - mean, 2),
      0,
    ) / returns.length

  return Math.sqrt(variance) * Math.sqrt(252)
}

async function getMarketData(ticker) {
  const symbol = `${ticker.toUpperCase()}.NS`

  const url = new URL(`${YAHOO_CHART_URL}/${symbol}`)

  url.searchParams.set('range', '3mo')
  url.searchParams.set('interval', '1d')
  url.searchParams.set('events', 'div,splits')

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
    })

    const data = await response.json()

    if (!response.ok || data.chart?.error) {
      throw new Error(
        data.chart?.error?.description ||
          'Yahoo Finance request failed.',
      )
    }

    const result = data.chart?.result?.[0]

    if (!result) {
      throw new Error(`No market data found for ${symbol}.`)
    }

    const timestamps = result.timestamp || []
    const quote = result.indicators?.quote?.[0]

    if (!quote) {
      throw new Error(`No price data found for ${symbol}.`)
    }

    const history = timestamps
      .map((timestamp, index) => ({
        timestamp,
        open: quote.open?.[index] ?? null,
        high: quote.high?.[index] ?? null,
        low: quote.low?.[index] ?? null,
        close: quote.close?.[index] ?? null,
        volume: quote.volume?.[index] ?? null,
      }))
      .filter((day) => day.close !== null)

    if (history.length === 0) {
      throw new Error(`No usable price history found for ${symbol}.`)
    }

    const closes = history.map((day) => day.close)

    const latest = history[history.length - 1]
    const previous =
      history.length > 1
        ? history[history.length - 2]
        : null

    const changePercent =
      previous
        ? ((latest.close - previous.close) / previous.close) * 100
        : null

    return {
      ticker: ticker.toUpperCase(),
      symbol,
      available: true,

      price: latest.close,
      changePercent,
      volume: latest.volume,

      history,

      technicals: {
        rsi: calculateRSI(closes),
        sma20: calculateSMA(closes, 20),
        sma50: calculateSMA(closes, 50),
        volatility: calculateVolatility(closes),
      },

      source: 'Yahoo Finance',
      fetchedAt: new Date().toISOString(),
    }
  } catch (error) {
    console.error(
      `Market data error for ${ticker}:`,
      error.message,
    )

    return {
      ticker: ticker.toUpperCase(),
      symbol,
      available: false,

      price: null,
      changePercent: null,
      volume: null,
      history: [],

      technicals: {
        rsi: null,
        sma20: null,
        sma50: null,
        volatility: null,
      },

      source: 'Yahoo Finance',
      error: error.message,
      fetchedAt: new Date().toISOString(),
    }
  }
}

module.exports = { getMarketData }
if (require.main === module) {
  getMarketData('TCS')
    .then((data) => {
      console.log('MARKET DATA TEST:')
      console.log(JSON.stringify(data, null, 2))
    })
    .catch((error) => {
      console.error('MARKET DATA TEST FAILED:')
      console.error(error)
    })
}