let cachedCookie = null
let cachedCrumb = null
let crumbExpiry = 0

async function getYahooCrumbAndCookie() {
  const now = Date.now()
  if (cachedCookie && cachedCrumb && now < crumbExpiry) {
    return { cookie: cachedCookie, crumb: cachedCrumb }
  }

  try {
    const sessionRes = await fetch('https://fc.yahoo.com', {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    })
    const cookie = sessionRes.headers.get('set-cookie')
    if (!cookie) return null

    const crumbRes = await fetch('https://query2.finance.yahoo.com/v1/test/getcrumb', {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Cookie: cookie,
      },
    })
    if (!crumbRes.ok) return null

    const crumb = await crumbRes.text()
    if (!crumb || crumb.includes('Too Many Requests') || crumb.includes('error')) {
      return null
    }

    cachedCookie = cookie
    cachedCrumb = crumb
    crumbExpiry = now + 1000 * 60 * 60 // 1 hour cache
    return { cookie, crumb }
  } catch (error) {
    console.warn('Failed to obtain Yahoo crumb:', error.message)
    return null
  }
}

async function fetchYahooFundamentals(symbol) {
  const session = await getYahooCrumbAndCookie()
  if (!session) return null

  try {
    const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${symbol}?crumb=${session.crumb}&modules=financialData,defaultKeyStatistics,summaryDetail`
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Cookie: session.cookie,
      },
      signal: AbortSignal.timeout(6000),
    })

    if (!res.ok) return null
    const json = await res.json()
    const result = json?.quoteSummary?.result?.[0]
    if (!result) return null

    const fin = result.financialData || {}
    const stats = result.defaultKeyStatistics || {}
    const detail = result.summaryDetail || {}

    return {
      available: true,
      source: 'Yahoo Finance Summary',
      trailingPE: detail.trailingPE?.raw ? Number(detail.trailingPE.raw.toFixed(2)) : null,
      forwardPE: detail.forwardPE?.raw ? Number(detail.forwardPE.raw.toFixed(2)) : null,
      priceToBook: stats.priceToBook?.raw ? Number(stats.priceToBook.raw.toFixed(2)) : null,
      dividendYield: detail.dividendYield?.raw
        ? Number((detail.dividendYield.raw * 100).toFixed(2))
        : null,
      profitMargins: fin.profitMargins?.raw
        ? Number((fin.profitMargins.raw * 100).toFixed(2))
        : null,
      operatingMargins: fin.operatingMargins?.raw
        ? Number((fin.operatingMargins.raw * 100).toFixed(2))
        : null,
      grossMargins: fin.grossMargins?.raw
        ? Number((fin.grossMargins.raw * 100).toFixed(2))
        : null,
      returnOnEquity: fin.returnOnEquity?.raw
        ? Number((fin.returnOnEquity.raw * 100).toFixed(2))
        : null,
      debtToEquity: fin.debtToEquity?.raw ? Number(fin.debtToEquity.raw.toFixed(2)) : null,
      revenueGrowth: fin.revenueGrowth?.raw
        ? Number((fin.revenueGrowth.raw * 100).toFixed(2))
        : null,
      targetPrice: fin.targetMeanPrice?.raw ? Number(fin.targetMeanPrice.raw.toFixed(2)) : null,
      analystRating: fin.recommendationKey || null,
      beta: detail.beta?.raw ? Number(detail.beta.raw.toFixed(2)) : null,
    }
  } catch (error) {
    console.warn(`Yahoo fundamentals error for ${symbol}:`, error.message)
    return null
  }
}

async function fetchTwelveDataFundamentals(ticker) {
  const apiKey = process.env.TWELVE_DATA_API_KEY
  if (!apiKey) return null

  try {
    const cleanTicker = ticker.replace(/\.(NS|BO)$/i, '')
    const url = `https://api.twelvedata.com/statistics?symbol=${cleanTicker}&apikey=${apiKey}`
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
    if (!res.ok) return null
    const json = await res.json()
    if (json.status === 'error' || !json.statistics) return null

    const val = json.statistics.valuations_metrics || {}
    const fin = json.statistics.financials || {}
    const stats = json.statistics.stock_statistics || {}

    return {
      available: true,
      source: 'Twelve Data API',
      trailingPE: val.trailing_pe ? parseFloat(val.trailing_pe) : null,
      forwardPE: val.forward_pe ? parseFloat(val.forward_pe) : null,
      priceToBook: val.price_to_book ? parseFloat(val.price_to_book) : null,
      dividendYield: stats.dividend_yield ? parseFloat(stats.dividend_yield) * 100 : null,
      profitMargins: fin.profit_margin ? parseFloat(fin.profit_margin) * 100 : null,
      returnOnEquity: fin.return_on_equity ? parseFloat(fin.return_on_equity) * 100 : null,
      debtToEquity: fin.total_debt_to_equity ? parseFloat(fin.total_debt_to_equity) : null,
      revenueGrowth: fin.quarterly_revenue_growth_yoy
        ? parseFloat(fin.quarterly_revenue_growth_yoy) * 100
        : null,
      targetPrice: stats.analyst_target_price ? parseFloat(stats.analyst_target_price) : null,
      analystRating: null,
      beta: stats.beta ? parseFloat(stats.beta) : null,
    }
  } catch (error) {
    console.warn(`TwelveData fundamentals error for ${ticker}:`, error.message)
    return null
  }
}

async function getFundamentals(ticker, symbol) {
  // 1. Try Yahoo first with resolved symbol (e.g. TCS.NS or AAPL)
  const yahooData = await fetchYahooFundamentals(symbol)
  if (yahooData) return yahooData

  // 2. Try Twelve Data fallback
  const twelveData = await fetchTwelveDataFundamentals(ticker)
  if (twelveData) return twelveData

  return {
    available: false,
    source: 'None',
    trailingPE: null,
    forwardPE: null,
    dividendYield: null,
    profitMargins: null,
    returnOnEquity: null,
    debtToEquity: null,
    targetPrice: null,
    analystRating: null,
    beta: null,
  }
}

module.exports = { getFundamentals }
