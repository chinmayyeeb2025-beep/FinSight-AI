import { useEffect, useState } from 'react'
import {
  addJournalEntry,
  deleteJournalEntry,
  fetchJournal,
  type JournalDbEntry,
} from '../lib/dataApi'

interface DecisionLogViewProps {
  onSelectTicker: (ticker: string) => void
}

type DisplayJournalItem = {
  id: string | number
  date: string
  ticker: string
  action: string
  priceAtDecision: string
  verdictSummary: string
  myNote: string
  confidence: number
}

export function DecisionLogView({ onSelectTicker }: DecisionLogViewProps) {
  const [logs, setLogs] = useState<DisplayJournalItem[]>([])
  const [loading, setLoading] = useState(true)
  const [newNote, setNewNote] = useState({
    ticker: '',
    action: 'BOUGHT',
    note: '',
  })
  const [showAddForm, setShowAddForm] = useState(false)

  const loadData = async () => {
    setLoading(true)
    const dbEntries = await fetchJournal()
    const mapped: DisplayJournalItem[] = dbEntries.map((e: JournalDbEntry) => ({
      id: e.id || Date.now(),
      date: e.created_at
        ? new Date(e.created_at).toLocaleDateString('en-IN', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : 'Saved in DB',
      ticker: e.ticker,
      action: e.action,
      priceAtDecision: e.price_at_decision ? `₹${e.price_at_decision}` : 'Tracked Entry',
      verdictSummary: e.verdict_summary || 'Logged by Investor',
      myNote: e.notes || 'No custom notes provided.',
      confidence: e.confidence || 75,
    }))
    setLogs(mapped)
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNote.ticker.trim()) return

    await addJournalEntry({
      ticker: newNote.ticker.toUpperCase().trim(),
      action: newNote.action,
      notes: newNote.note,
      verdictSummary: 'Logged directly in Investment Journal',
      confidence: 75,
    })

    setNewNote({ ticker: '', action: 'BOUGHT', note: '' })
    setShowAddForm(false)
    loadData()
  }

  const handleDeleteEntry = async (id: string | number) => {
    await deleteJournalEntry(id)
    setLogs((prev) => prev.filter((l) => l.id !== id))
  }

  return (
    <div className="view-content">
      {/* Header */}
      <section className="welcome-banner">
        <div>
          <div className="crumb">
            INVESTMENT JOURNAL <span>·</span> DECISION HISTORY
          </div>
          <h1>My Investment Journal</h1>
          <p className="subtle">
            All your notes, decisions, and past AI recommendations are securely saved. Reviewing your reasoning builds long-term investing discipline.
          </p>
        </div>

        <button
          type="button"
          className="primary"
          onClick={() => setShowAddForm((v) => !v)}
        >
          {showAddForm ? 'Close Form' : '+ Write Journal Note'}
        </button>
      </section>

      {/* Add Note Form Modal/Card */}
      {showAddForm && (
        <form onSubmit={handleSaveNote} className="panel journal-form-panel">
          <h3>Record an Investment Decision</h3>
          <div className="journal-form-grid">
            <div>
              <label className="eyebrow">Ticker Symbol</label>
              <input
                value={newNote.ticker}
                onChange={(e) =>
                  setNewNote({ ...newNote, ticker: e.target.value.toUpperCase() })
                }
                placeholder="e.g. TCS, RELIANCE"
                required
              />
            </div>
            <div>
              <label className="eyebrow">Action Taken</label>
              <select
                value={newNote.action}
                onChange={(e) =>
                  setNewNote({ ...newNote, action: e.target.value })
                }
              >
                <option value="BOUGHT">Bought Shares</option>
                <option value="HELD">Decided to Hold &amp; Wait</option>
                <option value="SOLD">Took Profit / Sold</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop: '12px' }}>
            <label className="eyebrow">My Reason / Rationale</label>
            <textarea
              value={newNote.note}
              onChange={(e) => setNewNote({ ...newNote, note: e.target.value })}
              placeholder="Why did you make this decision? (e.g. AI confirmed safe balance sheet and good profit margin...)"
              rows={3}
            />
          </div>
          <div style={{ marginTop: '14px', display: 'flex', gap: '8px' }}>
            <button type="submit" className="primary">
              Save Decision Log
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

      {/* Stats Summary */}
      <section className="portfolio-stats-grid">
        <div className="stat-card">
          <span className="eyebrow">Total Recorded Decisions</span>
          <strong className="stat-big-val">{logs.length}</strong>
          <small className="stat-sub">Reviewing past moves prevents mistakes</small>
        </div>

        <div className="stat-card">
          <span className="eyebrow">Journal Status</span>
          <strong className="stat-big-val text-green">ACTIVE &amp; SYNCED</strong>
          <small className="stat-sub text-green">Auto-save enabled</small>
        </div>

        <div className="stat-card">
          <span className="eyebrow">Core Rule Remembered</span>
          <strong className="stat-big-val text-blue">STAY PATIENT</strong>
          <small className="stat-sub">Never buy out of excitement or fear</small>
        </div>
      </section>

      {/* Decision Cards List */}
      <div className="journal-list">
        {loading ? (
          <p style={{ padding: '24px', color: '#87929a' }}>Loading journal notes…</p>
        ) : logs.length === 0 ? (
          <div className="panel" style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8' }}>
            <div style={{ fontSize: '32px', marginBottom: '8px' }}>📝</div>
            <h3 style={{ margin: '0 0 6px', color: '#f1f5f9', fontSize: '16px' }}>
              Your investment journal is empty
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
              You haven&apos;t recorded any investment notes yet. Click <strong>+ Write Investment Note</strong> above, or save AI research theses directly from the Stock Research Studio.
            </p>
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="panel journal-entry-card">
              <div className="journal-card-top">
                <div className="journal-header-left">
                  <span className="stock-avatar">{log.ticker.slice(0, 2)}</span>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <h2>{log.ticker}</h2>
                      <span className="action-badge">{log.action}</span>
                      <span className="date-tag">{log.date}</span>
                    </div>
                    <p className="verdict-quote">&quot;{log.verdictSummary}&quot;</p>
                  </div>
                </div>

                <div className="journal-header-right">
                  <span className="change-tag pos">Recorded Decision</span>
                  <button
                    type="button"
                    className="delete-icon-btn"
                    onClick={() => handleDeleteEntry(log.id)}
                    title="Delete note"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="journal-note-body">
                <p>
                  <b>My Notes:</b> {log.myNote}
                </p>
              </div>

              <div className="journal-card-footer">
                <button
                  type="button"
                  className="table-action-btn"
                  onClick={() => onSelectTicker(log.ticker)}
                >
                  Re-Analyze {log.ticker} with AI →
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
