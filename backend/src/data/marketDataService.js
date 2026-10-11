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

const { getFundamentals } = require('./fundamentalsService')
const { getNews } = require('./newsService')

async function fetchChartData(symbol) {
  const url = new URL(`${YAHOO_CHART_URL}/${symbol}`)
  url.searchParams.set('range', '3mo')
  url.searchParams.set('interval', '1d')
  url.searchParams.set('events', 'div,splits')

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    },
    signal: AbortSignal.timeout(8000),
  })

  const data = await response.json()
  if (!response.ok || data.chart?.error) {
    throw new Error(data.chart?.error?.description || 'Yahoo Finance request failed.')
  }
  const result = data.chart?.result?.[0]
  if (!result) {
    throw new Error(`No market data found for ${symbol}.`)
  }
  return result
}

const TICKER_ALIASES = {
  TISCO: 'TATASTEEL',
  TELCO: 'TATAMOTORS',
  SBI: 'SBIN',
  SBIBANK: 'SBIN',
  HDFC: 'HDFCBANK',
  INFOSYS: 'INFY',
  TATASTEEL: 'TATASTEEL',
  TATAMOTORS: 'TATAMOTORS',
  BAJAJ: 'BAJFINANCE',
  BAJAJFINANCE: 'BAJFINANCE',
  AIRTEL: 'BHARTIARTL',
  BHARTI: 'BHARTIARTL',
  LT: 'LT',
  LNT: 'LT',
  MARUTI: 'MARUTI',
  KOTAK: 'KOTAKBANK',
  ASIANPAINT: 'ASIANPAINT',
  ASIANPAINTS: 'ASIANPAINT',
  ADANI: 'ADANIENT',
  ZOMATO: 'ZOMATO',
  PAYTM: 'PAYTM',
  JIO: 'JIOFIN',
  JIOFINANCIAL: 'JIOFIN',
  WIPRO: 'WIPRO',
  ITC: 'ITC',
}

async function searchTicker(query) {
  if (!query || typeof query !== 'string' || !query.trim()) return []
  const clean = query.trim()

  const doFetch = async (q) => {
    const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return []
    const data = await res.json()
    return (data.quotes || []).filter(
      (item) => item.quoteType === 'EQUITY' || item.quoteType === 'ETF',
    )
  }

  try {
    let quotes = await doFetch(clean)
    if (quotes.length === 0) {
      const simplified = clean
        .replace(/\b(LTD|LIMITED|CORP|CORPORATION|INC|INCORPORATED|PVT|PRIVATE|LLC|CO)\b/gi, '')
        .trim()
      if (simplified && simplified !== clean) {
        quotes = await doFetch(simplified)
      }
    }

    return quotes.map((item) => ({
      symbol: item.symbol,
      displaySymbol: item.symbol.replace(/\.NS$|\.BO$/, ''),
      name: item.shortname || item.longname || item.symbol,
      exchange: item.exchDisp || item.exchange || 'Unknown',
      quoteType: item.quoteType,
    }))
  } catch (_err) {
    return []
  }
}

async function resolveTickerWithYahooSearch(query) {
  const results = await searchTicker(query)
  if (!results || results.length === 0) return null

  const clean = query.trim().toUpperCase()
  // 1. Exact match with symbol or symbol.NS
  const exact = results.find(
    (q) => q.symbol?.toUpperCase() === clean || q.symbol?.toUpperCase() === `${clean}.NS`,
  )
  if (exact) return exact.symbol

  // 2. Prefer Indian exchange ticker (.NS or .BO)
  const indianMatch = results.find(
    (q) => q.symbol?.endsWith('.NS') || q.symbol?.endsWith('.BO'),
  )
  if (indianMatch) return indianMatch.symbol

  // 3. Return top equity match
  return results[0].symbol
}

async function getMarketData(ticker) {
  let upperTicker = ticker.trim().toUpperCase()
  if (TICKER_ALIASES[upperTicker]) {
    upperTicker = TICKER_ALIASES[upperTicker]
  }
  let activeSymbol = upperTicker

  try {
    // Determine primary and fallback symbols:
    // If user entered a dot (e.g. TCS.NS or BRK.B), use as-is.
    // Otherwise, if typical Indian ticker or symbol, try .NS first, fallback to pure ticker.
    let primarySymbol = upperTicker
    let fallbackSymbol = null

    if (!upperTicker.includes('.')) {
      const knownUSTickers = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'TSLA', 'META', 'SPY', 'QQQ']
      if (knownUSTickers.includes(upperTicker)) {
        primarySymbol = upperTicker
        fallbackSymbol = `${upperTicker}.NS`
      } else {
        primarySymbol = `${upperTicker}.NS`
        fallbackSymbol = upperTicker
      }
    }

    let result = null
    activeSymbol = primarySymbol

    try {
      result = await fetchChartData(primarySymbol)
    } catch (firstErr) {
      if (fallbackSymbol) {
        try {
          result = await fetchChartData(fallbackSymbol)
          activeSymbol = fallbackSymbol
        } catch (_secondErr) {
          // Dynamic discovery: Search Yahoo if direct ticker heuristics failed
          const discoveredSymbol = await resolveTickerWithYahooSearch(ticker)
          if (discoveredSymbol && discoveredSymbol !== primarySymbol && discoveredSymbol !== fallbackSymbol) {
            try {
              result = await fetchChartData(discoveredSymbol)
              activeSymbol = discoveredSymbol
            } catch (_thirdErr) {
              throw new Error(firstErr.message)
            }
          } else {
            throw new Error(firstErr.message)
          }
        }
      } else {
        // Dot was included, but if failed, try dynamic search as well
        const discoveredSymbol = await resolveTickerWithYahooSearch(ticker)
        if (discoveredSymbol && discoveredSymbol !== primarySymbol) {
          result = await fetchChartData(discoveredSymbol)
          activeSymbol = discoveredSymbol
        } else {
          throw firstErr
        }
      }
    }

  const meta = result.meta || {}
  const timestamps = result.timestamp || []
  const quote = result.indicators?.quote?.[0]

  if (!quote) {
    throw new Error(`No price data found for ${activeSymbol}.`)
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
    throw new Error(`No usable price history found for ${activeSymbol}.`)
  }

  const closes = history.map((day) => day.close)
  const latest = history[history.length - 1]
  const previous = history.length > 1 ? history[history.length - 2] : null

  const changePercent = previous
    ? ((latest.close - previous.close) / previous.close) * 100
    : null

  // Fetch fundamentals and news in parallel
  const [fundamentals, news] = await Promise.all([
    getFundamentals(upperTicker, activeSymbol).catch(() => null),
    getNews(upperTicker, meta.shortName || meta.longName || '').catch(() => []),
  ])

  return {
    ticker: upperTicker,
    symbol: activeSymbol,
    companyName: meta.shortName || meta.longName || upperTicker,
    currency: meta.currency || (activeSymbol.endsWith('.NS') ? 'INR' : 'USD'),
    available: true,

    price: latest.close,
    changePercent,
    volume: latest.volume,
    fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh || null,
    fiftyTwoWeekLow: meta.fiftyTwoWeekLow || null,

    history,

    technicals: {
      rsi: calculateRSI(closes),
      sma20: calculateSMA(closes, 20),
      sma50: calculateSMA(closes, 50),
      volatility: calculateVolatility(closes),
    },

    fundamentals: fundamentals || { available: false },
    news: news || [],

    source: 'Yahoo Finance & Live Feeds',
    fetchedAt: new Date().toISOString(),
  }
  } catch (error) {
    console.error(
      `Market data error for ${ticker}:`,
      error.message,
    )

    return {
      ticker: ticker.toUpperCase(),
      symbol: activeSymbol,
      companyName: ticker.toUpperCase(),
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

module.exports = { getMarketData, searchTicker }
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