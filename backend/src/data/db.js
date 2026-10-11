const { DatabaseSync } = require('node:sqlite')
const path = require('path')

const dbPath = path.join(__dirname, '..', '..', 'finsight.db')
const db = new DatabaseSync(dbPath)

// Initialize Tables
function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS watchlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT UNIQUE NOT NULL,
      company_name TEXT,
      category TEXT DEFAULT 'neutral',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS journal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticker TEXT NOT NULL,
      action TEXT NOT NULL,
      price_at_decision REAL,
      verdict_summary TEXT,
      notes TEXT,
      confidence INTEGER DEFAULT 75,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS portfolio_holdings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT UNIQUE NOT NULL,
      company_name TEXT,
      shares REAL NOT NULL,
      avg_buy_price REAL NOT NULL,
      notes TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS analysis_cache (
      ticker TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      email TEXT,
      currency TEXT DEFAULT 'INR',
      experience_level TEXT DEFAULT 'Beginner',
      primary_goal TEXT DEFAULT 'Balanced Long-Term Growth',
      risk_comfort TEXT DEFAULT 'Moderate',
      risk_score INTEGER DEFAULT 65,
      starting_cash REAL DEFAULT 50000,
      is_onboarded INTEGER DEFAULT 1,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)
}

// Watchlist Helpers
function getWatchlist() {
  return db.prepare('SELECT * FROM watchlist ORDER BY created_at DESC').all()
}

function addToWatchlist(symbol, companyName = '', category = 'neutral', notes = '') {
  const stmt = db.prepare(`
    INSERT INTO watchlist (symbol, company_name, category, notes)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(symbol) DO UPDATE SET
      company_name = excluded.company_name,
      category = excluded.category,
      notes = excluded.notes
  `)
  return stmt.run(symbol.toUpperCase().trim(), companyName, category, notes)
}

function removeFromWatchlist(symbol) {
  const stmt = db.prepare('DELETE FROM watchlist WHERE symbol = ?')
  return stmt.run(symbol.toUpperCase().trim())
}

// Journal Helpers
function getJournalEntries() {
  return db.prepare('SELECT * FROM journal_entries ORDER BY created_at DESC').all()
}

function addJournalEntry({ ticker, action, priceAtDecision, verdictSummary, notes, confidence }) {
  const stmt = db.prepare(`
    INSERT INTO journal_entries (ticker, action, price_at_decision, verdict_summary, notes, confidence)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  return stmt.run(
    ticker.toUpperCase().trim(),
    action.trim(),
    priceAtDecision || null,
    verdictSummary || '',
    notes || '',
    confidence || 75,
  )
}

function deleteJournalEntry(id) {
  const stmt = db.prepare('DELETE FROM journal_entries WHERE id = ?')
  return stmt.run(id)
}

// Portfolio Helpers
function getPortfolioHoldings() {
  return db.prepare('SELECT * FROM portfolio_holdings ORDER BY symbol ASC').all()
}

function savePortfolioHolding({ symbol, companyName = '', shares, avgBuyPrice, notes = '' }) {
  const stmt = db.prepare(`
    INSERT INTO portfolio_holdings (symbol, company_name, shares, avg_buy_price, notes)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(symbol) DO UPDATE SET
      company_name = excluded.company_name,
      shares = excluded.shares,
      avg_buy_price = excluded.avg_buy_price,
      notes = excluded.notes,
      updated_at = CURRENT_TIMESTAMP
  `)
  return stmt.run(symbol.toUpperCase().trim(), companyName, Number(shares), Number(avgBuyPrice), notes)
}

function deletePortfolioHolding(symbol) {
  const stmt = db.prepare('DELETE FROM portfolio_holdings WHERE symbol = ?')
  return stmt.run(symbol.toUpperCase().trim())
}

// Analysis Cache Helpers
function getCachedAnalysis(ticker) {
  const row = db.prepare(`
    SELECT data, updated_at FROM analysis_cache
    WHERE ticker = ? AND datetime(updated_at, '+2 hours') > datetime('now')
  `).get(ticker.toUpperCase().trim())

  if (row && row.data) {
    try {
      return JSON.parse(row.data)
    } catch {
      return null
    }
  }
  return null
}

function saveAnalysisToCache(ticker, data) {
  const stmt = db.prepare(`
    INSERT INTO analysis_cache (ticker, data, updated_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(ticker) DO UPDATE SET
      data = excluded.data,
      updated_at = CURRENT_TIMESTAMP
  `)
  return stmt.run(ticker.toUpperCase().trim(), JSON.stringify(data))
}

// User Profile Helpers
function getUserProfile() {
  const row = db.prepare('SELECT * FROM user_profile WHERE id = 1').get()
  return row || null
}

function saveUserProfile(data = {}) {
  const name = (data.name || 'Investor').trim()
  const email = (data.email || '').trim()
  const currency = (data.currency || 'INR').trim()
  const experienceLevel = data.experience_level || data.experienceLevel || 'Beginner'
  const primaryGoal = data.primary_goal || data.primaryGoal || 'Balanced Long-Term Growth'
  const riskComfort = data.risk_comfort || data.riskComfort || 'Moderate'
  const riskScore = Number(data.risk_score ?? data.riskScore ?? 65)
  const startingCash = Number(data.starting_cash ?? data.startingCash ?? 50000)
  const isOnboarded = data.is_onboarded !== undefined ? (data.is_onboarded ? 1 : 0) : 1

  const stmt = db.prepare(`
    INSERT INTO user_profile (id, name, email, currency, experience_level, primary_goal, risk_comfort, risk_score, starting_cash, is_onboarded, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      email = excluded.email,
      currency = excluded.currency,
      experience_level = excluded.experience_level,
      primary_goal = excluded.primary_goal,
      risk_comfort = excluded.risk_comfort,
      risk_score = excluded.risk_score,
      starting_cash = excluded.starting_cash,
      is_onboarded = excluded.is_onboarded,
      updated_at = CURRENT_TIMESTAMP
  `)
  stmt.run(name, email, currency, experienceLevel, primaryGoal, riskComfort, riskScore, startingCash, isOnboarded)
  return getUserProfile()
}

function resetUserProfile() {
  db.exec('DELETE FROM user_profile WHERE id = 1')
  return null
}

function clearAllData() {
  db.exec(`
    DELETE FROM user_profile;
    DELETE FROM watchlist;
    DELETE FROM journal_entries;
    DELETE FROM portfolio_holdings;
    DELETE FROM analysis_cache;
  `)
  return true
}

initDb()

module.exports = {
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  getJournalEntries,
  addJournalEntry,
  deleteJournalEntry,
  getPortfolioHoldings,
  savePortfolioHolding,
  deletePortfolioHolding,
  getCachedAnalysis,
  saveAnalysisToCache,
  getUserProfile,
  saveUserProfile,
  resetUserProfile,
  clearAllData,
}
