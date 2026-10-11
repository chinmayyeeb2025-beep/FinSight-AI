async function getNews(ticker, companyName = '') {
  try {
    const cleanTicker = ticker.replace(/\.(NS|BO)$/i, '')
    const query = encodeURIComponent(`${cleanTicker} ${companyName || 'stock share market'}`.trim())
    const url = `https://news.google.com/rss/search?q=${query}&hl=en-IN&gl=IN&ceid=IN:en`

    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) return []
    const text = await res.text()

    const items = []
    const itemMatches = [...text.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 5)

    for (const match of itemMatches) {
      const content = match[1]
      const titleMatch = content.match(/<title>(.*?)<\/title>/)
      const pubDateMatch = content.match(/<pubDate>(.*?)<\/pubDate>/)
      const sourceMatch = content.match(/<source[^>]*>(.*?)<\/source>/)

      if (titleMatch) {
        items.push({
          title: titleMatch[1]
            .replace(/&amp;/g, '&')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>'),
          publishedAt: pubDateMatch ? pubDateMatch[1] : null,
          source: sourceMatch ? sourceMatch[1] : 'Financial News',
        })
      }
    }

    return items
  } catch (error) {
    console.warn(`Failed to fetch news for ${ticker}:`, error.message)
    return []
  }
}

module.exports = { getNews }
