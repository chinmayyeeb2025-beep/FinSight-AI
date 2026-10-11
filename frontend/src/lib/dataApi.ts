const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export type WatchlistDbItem = {
  id?: number
  symbol: string
  company_name?: string
  category: 'bullish' | 'neutral' | 'caution'
  notes?: string
  created_at?: string
}

export type JournalDbEntry = {
  id?: number | string
  ticker: string
  action: string
  price_at_decision?: number | null
  verdict_summary?: string
  notes?: string
  confidence?: number
  created_at?: string
}

export type PortfolioDbHolding = {
  id?: number
  symbol: string
  company_name?: string
  shares: number
  avg_buy_price: number
  notes?: string
  updated_at?: string
}

// Watchlist API
export async function fetchWatchlist(): Promise<WatchlistDbItem[]> {
  try {
    const res = await fetch(`${API_URL}/api/watchlist`)
    if (!res.ok) throw new Error('Failed to fetch watchlist')
    return await res.json()
  } catch (err) {
    console.warn('Watchlist fetch error:', err)
    return []
  }
}

export async function addWatchlistItem(item: {
  symbol: string
  company_name?: string
  category?: string
  notes?: string
}): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/watchlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    })
    return res.ok
  } catch (err) {
    console.error('Failed to add to watchlist:', err)
    return false
  }
}

export async function deleteWatchlistItem(symbol: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/watchlist/${encodeURIComponent(symbol)}`, {
      method: 'DELETE',
    })
    return res.ok
  } catch (err) {
    console.error('Failed to remove from watchlist:', err)
    return false
  }
}

// Journal API
export async function fetchJournal(): Promise<JournalDbEntry[]> {
  try {
    const res = await fetch(`${API_URL}/api/journal`)
    if (!res.ok) throw new Error('Failed to fetch journal')
    return await res.json()
  } catch (err) {
    console.warn('Journal fetch error:', err)
    return []
  }
}

export async function addJournalEntry(entry: {
  ticker: string
  action: string
  priceAtDecision?: number | null
  verdictSummary?: string
  notes?: string
  confidence?: number
}): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/journal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    })
    return res.ok
  } catch (err) {
    console.error('Failed to save journal entry:', err)
    return false
  }
}

export async function deleteJournalEntry(id: number | string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/journal/${id}`, {
      method: 'DELETE',
    })
    return res.ok
  } catch (err) {
    console.error('Failed to delete journal entry:', err)
    return false
  }
}

// Portfolio API
export async function fetchPortfolio(): Promise<PortfolioDbHolding[]> {
  try {
    const res = await fetch(`${API_URL}/api/portfolio`)
    if (!res.ok) throw new Error('Failed to fetch portfolio')
    return await res.json()
  } catch (err) {
    console.warn('Portfolio fetch error:', err)
    return []
  }
}

export async function savePortfolioHolding(holding: {
  symbol: string
  company_name?: string
  shares: number
  avg_buy_price: number
  notes?: string
}): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/portfolio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(holding),
    })
    return res.ok
  } catch (err) {
    console.error('Failed to save portfolio holding:', err)
    return false
  }
}

export async function deletePortfolioHolding(symbol: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/portfolio/${encodeURIComponent(symbol)}`, {
      method: 'DELETE',
    })
    return res.ok
  } catch (err) {
    console.error('Failed to delete portfolio holding:', err)
    return false
  }
}

// User Profile & Onboarding API
export type UserProfile = {
  id?: number
  name: string
  email?: string
  currency: 'INR' | 'USD'
  experience_level: 'Beginner' | 'Intermediate' | 'Experienced'
  primary_goal: string
  risk_comfort: 'Careful & Safe' | 'Moderate' | 'High Growth'
  risk_score: number
  starting_cash: number
  is_onboarded: number | boolean
  updated_at?: string
}

export async function fetchUserProfile(): Promise<UserProfile | null> {
  try {
    const res = await fetch(`${API_URL}/api/user/profile`)
    if (!res.ok) throw new Error('Failed to fetch profile')
    const data = await res.json()
    return data?.profile || null
  } catch (err) {
    console.warn('Profile fetch error:', err)
    return null
  }
}

export async function saveUserProfile(
  profile: Partial<UserProfile> & {
    initialHoldings?: Array<{ symbol: string; companyName?: string; shares: number; avgBuyPrice: number }>
    initialWatchlist?: Array<{ symbol: string; companyName?: string; category?: string }>
  },
): Promise<UserProfile | null> {
  try {
    const res = await fetch(`${API_URL}/api/user/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    })
    if (!res.ok) throw new Error('Failed to save profile')
    const data = await res.json()
    return data?.profile || null
  } catch (err) {
    console.error('Profile save error:', err)
    return null
  }
}

export async function resetUserProfile(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/user/profile/reset`, {
      method: 'POST',
    })
    return res.ok
  } catch (err) {
    console.error('Profile reset error:', err)
    return false
  }
}

export type SearchTickerResult = {
  symbol: string
  displaySymbol: string
  name: string
  exchange: string
  quoteType?: string
}

export async function searchTickers(query: string): Promise<SearchTickerResult[]> {
  if (!query || !query.trim()) return []
  try {
    const res = await fetch(`${API_URL}/api/search?q=${encodeURIComponent(query.trim())}`)
    if (!res.ok) return []
    const data = await res.json()
    return data.results || []
  } catch (err) {
    console.warn('Ticker search error:', err)
    return []
  }
}
