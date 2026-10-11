import React, { useState } from 'react'
import type { UserProfile } from '../lib/dataApi'

interface OnboardingModalProps {
  isOpen: boolean
  initialProfile?: UserProfile | null
  isEditMode?: boolean
  onComplete: (profile: UserProfile) => void
  onClose?: () => void
}

const STARTER_POPULAR_STOCKS = [
  { symbol: 'TATASTEEL', name: 'Tata Steel Limited (TISCO)', category: 'Metals & Infrastructure', defaultPrice: 174 },
  { symbol: 'TCS', name: 'Tata Consultancy Services', category: 'IT & Cloud Giant', defaultPrice: 2076 },
  { symbol: 'INFY', name: 'Infosys Limited', category: 'Software & Digital Tech', defaultPrice: 1780 },
  { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd.', category: 'Reliable Banking Pillar', defaultPrice: 1685 },
  { symbol: 'RELIANCE', name: 'Reliance Industries', category: 'Diversified Energy & Telecom', defaultPrice: 2820 },
  { symbol: 'SBIN', name: 'State Bank of India (SBI)', category: 'Public Banking Anchor', defaultPrice: 810 },
  { symbol: 'TATAMOTORS', name: 'Tata Motors Limited', category: 'Automotive & EV Leader', defaultPrice: 980 },
  { symbol: 'ITC', name: 'ITC Limited', category: 'FMCG & Consumer Defensive', defaultPrice: 485 },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd.', category: 'Private Sector Banking', defaultPrice: 1240 },
  { symbol: 'LT', name: 'Larsen & Toubro', category: 'Infrastructure & Engineering', defaultPrice: 3600 },
  { symbol: 'BHARTIARTL', name: 'Bharti Airtel', category: 'Telecom & Digital Services', defaultPrice: 1650 },
  { symbol: 'AAPL', name: 'Apple Inc.', category: 'Global Consumer Tech', defaultPrice: 225 },
  { symbol: 'MSFT', name: 'Microsoft Corporation', category: 'Enterprise Cloud & AI', defaultPrice: 415 },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', category: 'Semiconductors & AI Chips', defaultPrice: 125 },
]

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  initialProfile,
  isEditMode = false,
  onComplete,
  onClose,
}) => {
  const [step, setStep] = useState(1)
  const [name, setName] = useState(initialProfile?.name || '')
  const [email, setEmail] = useState(initialProfile?.email || '')
  const [currency, setCurrency] = useState<'INR' | 'USD'>(initialProfile?.currency || 'INR')
  const [experienceLevel, setExperienceLevel] = useState<'Beginner' | 'Intermediate' | 'Experienced'>(
    initialProfile?.experience_level || 'Beginner',
  )

  // Step 2: Goal & Risk
  const [primaryGoal, setPrimaryGoal] = useState(
    initialProfile?.primary_goal || 'Balanced Long-Term Growth',
  )
  const [reactionToDrop, setReactionToDrop] = useState<'panic' | 'calm' | 'buyMore'>(
    initialProfile?.risk_comfort === 'Careful & Safe'
      ? 'panic'
      : initialProfile?.risk_comfort === 'High Growth'
        ? 'buyMore'
        : 'calm',
  )

  // Step 3: Capital, Custom Stocks & Popular Starters
  const [startingCash, setStartingCash] = useState<number>(initialProfile?.starting_cash || 0)
  const [selectedStarters, setSelectedStarters] = useState<string[]>([])
  const [sharesCount, setSharesCount] = useState<Record<string, number>>({})

  // Custom stock entry
  const [customTicker, setCustomTicker] = useState('')
  const [customShares, setCustomShares] = useState('')
  const [customPrice, setCustomPrice] = useState('')
  const [customStocks, setCustomStocks] = useState<
    Array<{ symbol: string; companyName: string; shares: number; avgBuyPrice: number }>
  >([])

  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isOpen) return null

  // Calculate Risk Comfort
  let riskComfort: 'Careful & Safe' | 'Moderate' | 'High Growth' = 'Moderate'
  let riskScore = 65
  if (reactionToDrop === 'panic') {
    riskComfort = 'Careful & Safe'
    riskScore = 35
  } else if (reactionToDrop === 'buyMore') {
    riskComfort = 'High Growth'
    riskScore = 85
  }

  const handleToggleStock = (sym: string) => {
    if (selectedStarters.includes(sym)) {
      setSelectedStarters(selectedStarters.filter((s) => s !== sym))
    } else {
      setSelectedStarters([...selectedStarters, sym])
      if (!sharesCount[sym]) {
        setSharesCount({ ...sharesCount, [sym]: 10 })
      }
    }
  }

  const handleAddCustomStock = () => {
    const sym = customTicker.trim().toUpperCase()
    const sh = Number(customShares)
    const pr = Number(customPrice)
    if (!sym || isNaN(sh) || sh <= 0) return

    setCustomStocks((prev) => [
      ...prev.filter((s) => s.symbol !== sym),
      {
        symbol: sym,
        companyName: `${sym} Stock`,
        shares: sh,
        avgBuyPrice: !isNaN(pr) && pr > 0 ? pr : 100,
      },
    ])
    setCustomTicker('')
    setCustomShares('')
    setCustomPrice('')
  }

  const handleRemoveCustomStock = (sym: string) => {
    setCustomStocks((prev) => prev.filter((s) => s.symbol !== sym))
  }

  const handleSubmit = async () => {
    setIsSubmitting(true)
    try {
      const starterHoldings = selectedStarters.map((sym) => {
        const item = STARTER_POPULAR_STOCKS.find((s) => s.symbol === sym)
        return {
          symbol: sym,
          companyName: item?.name || sym,
          shares: sharesCount[sym] || 5,
          avgBuyPrice: item?.defaultPrice || 1000,
        }
      })

      const combinedHoldings = [...starterHoldings, ...customStocks]

      // Watchlist includes whatever user chose to hold or track
      const initialWatchlist = combinedHoldings.map((h) => ({
        symbol: h.symbol,
        companyName: h.companyName,
        category: 'bullish',
      }))

      const finalProfile: UserProfile = {
        name: name.trim() || 'Investor',
        email: email.trim(),
        currency,
        experience_level: experienceLevel,
        primary_goal: primaryGoal,
        risk_comfort: riskComfort,
        risk_score: riskScore,
        starting_cash: Number(startingCash) || 0,
        is_onboarded: 1,
      }

      const res = await fetch('http://localhost:3001/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...finalProfile,
          initialHoldings: isEditMode || combinedHoldings.length === 0 ? undefined : combinedHoldings,
          initialWatchlist: isEditMode || initialWatchlist.length === 0 ? undefined : initialWatchlist,
        }),
      })

      if (res.ok) {
        const data = await res.json()
        onComplete(data.profile || finalProfile)
      } else {
        onComplete(finalProfile)
      }
    } catch (err) {
      console.error('Failed to complete onboarding:', err)
      onComplete({
        name: name.trim() || 'Investor',
        currency,
        experience_level: experienceLevel,
        primary_goal: primaryGoal,
        risk_comfort: riskComfort,
        risk_score: riskScore,
        starting_cash: Number(startingCash) || 0,
        is_onboarded: 1,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const totalHeldCount = selectedStarters.length + customStocks.length

  return (
    <div
      className="onboarding-overlay"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(5, 10, 20, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '20px',
      }}
    >
      <div
        className="onboarding-card"
        style={{
          background: 'linear-gradient(145deg, #121826, #0b0f19)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '20px',
          width: '100%',
          maxWidth: '720px',
          padding: '36px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7)',
          color: '#f1f5f9',
          position: 'relative',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        {/* Header with Step Indicator */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div>
            <span
              style={{
                fontSize: '11px',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                color: '#38bdf8',
                fontWeight: 700,
              }}
            >
              {isEditMode ? 'Personal Profile Settings' : 'Welcome to FinSight AI'}
            </span>
            <h2 style={{ margin: '4px 0 0', fontSize: '24px', fontWeight: 700 }}>
              {step === 1 && '👋 Tell Us About Yourself'}
              {step === 2 && '🎯 Your Investment Goal & Comfort Zone'}
              {step === 3 && '💼 Your Starting Capital & Any Owned Stocks'}
              {step === 4 && '✨ Ready! Your Personalized FinSight AI'}
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '13px', color: '#94a3b8' }}>Step {step} of 4</span>
            {isEditMode && onClose && (
              <button
                onClick={onClose}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '20px',
                  cursor: 'pointer',
                  marginLeft: '12px',
                }}
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div
          style={{
            width: '100%',
            height: '6px',
            background: 'rgba(255, 255, 255, 0.08)',
            borderRadius: '3px',
            marginBottom: '28px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${(step / 4) * 100}%`,
              background: 'linear-gradient(90deg, #38bdf8, #818cf8)',
              transition: 'width 0.3s ease',
            }}
          />
        </div>

        {/* STEP 1: Basic Info */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <p style={{ color: '#94a3b8', fontSize: '14px', lineHeight: 1.5, margin: 0 }}>
              Let&apos;s set up your profile so the 5 AI agents address you personally and format prices in your preferred currency.
            </p>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px', color: '#cbd5e1' }}>
                Your Name / Preferred Nickname *
              </label>
              <input
                type="text"
                placeholder="e.g. Chinmay"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#fff',
                  fontSize: '15px',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px', color: '#cbd5e1' }}>
                Email Address (Optional)
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#fff',
                  fontSize: '15px',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#cbd5e1' }}>
                Preferred Currency
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <button
                  type="button"
                  onClick={() => setCurrency('INR')}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: currency === 'INR' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                    border: currency === 'INR' ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.1)',
                    color: currency === 'INR' ? '#38bdf8' : '#94a3b8',
                    cursor: 'pointer',
                    fontWeight: 600,
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  <span style={{ fontSize: '18px' }}>₹</span> Indian Rupee (INR)
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: currency === 'USD' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                    border: currency === 'USD' ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.1)',
                    color: currency === 'USD' ? '#38bdf8' : '#94a3b8',
                    cursor: 'pointer',
                    fontWeight: 600,
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  <span style={{ fontSize: '18px' }}>$</span> US Dollar (USD)
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#cbd5e1' }}>
                How Familiar Are You with Investing?
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                {[
                  { level: 'Beginner' as const, icon: '🌱', title: 'Beginner', desc: 'Brand new, explain terms simply' },
                  { level: 'Intermediate' as const, icon: '📈', title: 'Intermediate', desc: 'Hold some stocks or funds' },
                  { level: 'Experienced' as const, icon: '💼', title: 'Experienced', desc: 'Familiar with markets' },
                ].map((item) => (
                  <div
                    key={item.level}
                    onClick={() => setExperienceLevel(item.level)}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      background: experienceLevel === item.level ? 'rgba(129, 140, 248, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                      border: experienceLevel === item.level ? '1px solid #818cf8' : '1px solid rgba(255, 255, 255, 0.08)',
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '20px', marginBottom: '4px' }}>{item.icon}</div>
                    <div style={{ fontWeight: 600, fontSize: '13px', color: '#f8fafc' }}>{item.title}</div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>{item.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Goal & Risk Comfort */}
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            <div
              style={{
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.2)',
                borderRadius: '12px',
                padding: '12px 16px',
                fontSize: '13px',
                color: '#bae6fd',
                lineHeight: 1.5,
              }}
            >
              💡 <strong>Why we ask this:</strong> Just like driving, some people prefer steady cruising while others enjoy faster speeds. This tells the AI to never recommend volatile stocks that might give you stress.
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, marginBottom: '10px', color: '#f1f5f9' }}>
                1. What is your primary investing goal?
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {[
                  { id: 'Safe & Steady Income', label: '🏦 Safe & Steady Income', desc: 'Protect my hard-earned savings, earn regular dividends, and avoid big drops.' },
                  { id: 'Balanced Long-Term Growth', label: '🚀 Balanced Long-Term Growth', desc: 'Build steady wealth over 3 to 5+ years with established market leaders.' },
                  { id: 'Maximum Capital Growth', label: '⚡ Maximum Capital Growth', desc: 'Aim for higher returns, and I am comfortable with short-term price swings.' },
                ].map((g) => (
                  <div
                    key={g.id}
                    onClick={() => setPrimaryGoal(g.id)}
                    style={{
                      padding: '12px 16px',
                      borderRadius: '10px',
                      background: primaryGoal === g.id ? 'rgba(56, 189, 248, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                      border: primaryGoal === g.id ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.08)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: '14px', color: '#f8fafc' }}>{g.label}</div>
                    <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '3px' }}>{g.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, marginBottom: '10px', color: '#f1f5f9' }}>
                2. If the stock market drops 10% in a week, what would you naturally do?
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {[
                  {
                    id: 'panic' as const,
                    badge: 'Careful & Safe',
                    desc: 'I would feel anxious and consider selling to avoid losing more money.',
                  },
                  {
                    id: 'calm' as const,
                    badge: 'Moderate & Balanced',
                    desc: 'I would stay calm and wait patiently for good companies to recover.',
                  },
                  {
                    id: 'buyMore' as const,
                    badge: 'High Growth Adventurous',
                    desc: 'I would be happy and look for great stocks at a discounted price!',
                  },
                ].map((opt) => (
                  <div
                    key={opt.id}
                    onClick={() => setReactionToDrop(opt.id)}
                    style={{
                      padding: '12px 16px',
                      borderRadius: '10px',
                      background: reactionToDrop === opt.id ? 'rgba(129, 140, 248, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                      border: reactionToDrop === opt.id ? '1px solid #818cf8' : '1px solid rgba(255, 255, 255, 0.08)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: '14px', color: '#f8fafc' }}>{opt.desc}</span>
                      <span
                        style={{
                          fontSize: '11px',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: 'rgba(255, 255, 255, 0.1)',
                          color: '#cbd5e1',
                        }}
                      >
                        {opt.badge}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Calculated Risk Gauge preview */}
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Calculated Risk Comfort Level</div>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#38bdf8', marginTop: '2px' }}>
                  {riskComfort} (Score: {riskScore}/100)
                </div>
              </div>
              <div style={{ fontSize: '12px', color: '#cbd5e1', maxWidth: '300px', textAlign: 'right' }}>
                {riskComfort === 'Careful & Safe' && '🛡️ AI will prioritize established companies with strong dividends and zero drama.'}
                {riskComfort === 'Moderate' && '⚖️ AI will look for a solid balance of safety and dependable long-term gains.'}
                {riskComfort === 'High Growth' && '🚀 AI will highlight fast-expanding companies with larger upside potential.'}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Capital & Any Stocks Being Invested */}
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            <p style={{ color: '#94a3b8', fontSize: '14px', lineHeight: 1.5, margin: 0 }}>
              Record your initial cash capital, plus any stock you currently hold. You can add <strong>any custom company</strong> or choose from popular market leaders!
            </p>

            {/* Cash in Hand */}
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px', color: '#cbd5e1' }}>
                Investment Capital / Cash in Hand
              </label>
              <div style={{ position: 'relative' }}>
                <span
                  style={{
                    position: 'absolute',
                    left: '16px',
                    top: '12px',
                    fontSize: '16px',
                    color: '#94a3b8',
                    fontWeight: 600,
                  }}
                >
                  {currency === 'INR' ? '₹' : '$'}
                </span>
                <input
                  type="number"
                  placeholder="e.g. 50000"
                  value={startingCash || ''}
                  onChange={(e) => setStartingCash(Number(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '12px 16px 12px 36px',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.8)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#fff',
                    fontSize: '16px',
                    fontWeight: 600,
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Custom Stock Adder: Allows entering ANY company in the world! */}
            <div
              style={{
                background: 'rgba(56, 189, 248, 0.05)',
                border: '1px solid rgba(56, 189, 248, 0.2)',
                borderRadius: '12px',
                padding: '16px',
              }}
            >
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 700, color: '#38bdf8', marginBottom: '4px' }}>
                ➕ Specify Any Company You Own
              </label>
              <span style={{ fontSize: '12px', color: '#94a3b8', display: 'block', marginBottom: '12px' }}>
                Type any stock ticker (e.g. TATASTEEL, ITC, SBIN, MARUTI, MSFT, MRF) to record your real-life holdings:
              </span>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.5fr auto', gap: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Ticker (e.g. TATASTEEL)"
                  value={customTicker}
                  onChange={(e) => setCustomTicker(e.target.value.toUpperCase())}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: 'rgba(15, 23, 42, 0.9)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#fff',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
                <input
                  type="number"
                  placeholder="Shares (e.g. 10)"
                  value={customShares}
                  min="1"
                  onChange={(e) => setCustomShares(e.target.value)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: 'rgba(15, 23, 42, 0.9)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#fff',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
                <input
                  type="number"
                  placeholder={`Buy Price (${currency === 'INR' ? '₹' : '$'})`}
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: 'rgba(15, 23, 42, 0.9)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#fff',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddCustomStock}
                  style={{
                    padding: '10px 16px',
                    borderRadius: '8px',
                    background: '#38bdf8',
                    color: '#0f172a',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  + Add Stock
                </button>
              </div>

              {/* Display Custom Added Stocks */}
              {customStocks.length > 0 && (
                <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span style={{ fontSize: '11px', color: '#38bdf8', textTransform: 'uppercase', fontWeight: 700 }}>
                    Custom Holdings Added ({customStocks.length}):
                  </span>
                  {customStocks.map((stock) => (
                    <div
                      key={stock.symbol}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        border: '1px solid rgba(56, 189, 248, 0.3)',
                        fontSize: '13px',
                      }}
                    >
                      <div>
                        <strong>{stock.symbol}</strong>
                        <span style={{ color: '#94a3b8', marginLeft: '8px' }}>
                          {stock.shares} shares @ {currency === 'INR' ? '₹' : '$'}{stock.avgBuyPrice}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomStock(stock.symbol)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#f87171',
                          cursor: 'pointer',
                          fontWeight: 700,
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Popular Companies Quick-Picks */}
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px', color: '#cbd5e1' }}>
                Or Select From Top Popular Market Leaders (Optional)
              </label>
              <span style={{ fontSize: '12px', color: '#94a3b8', display: 'block', marginBottom: '10px' }}>
                Click any of these {STARTER_POPULAR_STOCKS.length} reputable companies to add them quickly:
              </span>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '8px',
                  maxHeight: '220px',
                  overflowY: 'auto',
                  paddingRight: '4px',
                }}
              >
                {STARTER_POPULAR_STOCKS.map((stock) => {
                  const isChecked = selectedStarters.includes(stock.symbol)
                  return (
                    <div
                      key={stock.symbol}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: isChecked ? 'rgba(56, 189, 248, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                        border: isChecked ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(255, 255, 255, 0.06)',
                      }}
                    >
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flex: 1 }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleStock(stock.symbol)}
                          style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                        />
                        <div style={{ overflow: 'hidden' }}>
                          <strong style={{ fontSize: '13px', color: '#fff', display: 'block' }}>{stock.symbol}</strong>
                          <span style={{ fontSize: '11px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{stock.name}</span>
                        </div>
                      </label>
                      {isChecked && (
                        <input
                          type="number"
                          min="1"
                          title="Share quantity"
                          value={sharesCount[stock.symbol] || 10}
                          onChange={(e) => setSharesCount({ ...sharesCount, [stock.symbol]: Number(e.target.value) })}
                          style={{
                            width: '44px',
                            padding: '3px 4px',
                            borderRadius: '4px',
                            background: 'rgba(15, 23, 42, 0.8)',
                            border: '1px solid rgba(255, 255, 255, 0.2)',
                            color: '#fff',
                            textAlign: 'center',
                            fontSize: '12px',
                            marginLeft: '6px',
                          }}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Review & Personalized Confirmation */}
        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.15), rgba(129, 140, 248, 0.15))',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                borderRadius: '16px',
                padding: '24px',
              }}
            >
              <div style={{ fontSize: '13px', color: '#38bdf8', fontWeight: 600, textTransform: 'uppercase' }}>
                Profile Summary
              </div>
              <h3 style={{ margin: '4px 0 16px', fontSize: '22px', color: '#fff' }}>
                Welcome, {name.trim() || 'Investor'}! 🎉
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', fontSize: '13px' }}>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block' }}>Risk Persona:</span>
                  <strong style={{ color: '#38bdf8', fontSize: '15px' }}>
                    {riskComfort} ({riskScore}/100)
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block' }}>Primary Goal:</span>
                  <strong style={{ color: '#f8fafc', fontSize: '15px' }}>{primaryGoal}</strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block' }}>Investing Experience:</span>
                  <strong style={{ color: '#f8fafc', fontSize: '15px' }}>{experienceLevel}</strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block' }}>Starting Capital:</span>
                  <strong style={{ color: '#10b981', fontSize: '15px' }}>
                    {currency === 'INR' ? '₹' : '$'}{startingCash.toLocaleString()}
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block' }}>Stocks Selected:</span>
                  <strong style={{ color: '#f8fafc', fontSize: '15px' }}>
                    {totalHeldCount > 0 ? `${totalHeldCount} companies recorded` : 'Starting fresh (0 stocks)'}
                  </strong>
                </div>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '16px',
                fontSize: '13px',
                color: '#cbd5e1',
                lineHeight: 1.6,
              }}
            >
              ✨ <strong>How FinSight AI is personalized for you:</strong>
              <ul style={{ margin: '8px 0 0', paddingLeft: '20px' }}>
                <li>Whenever you search any stock, the <strong>Synthesis Agent</strong> checks if it matches your <strong>{riskComfort}</strong> comfort level.</li>
                <li>Your portfolio holdings and cash balance are automatically saved to your profile.</li>
                <li>Explanations will use basic English suited to your <strong>{experienceLevel}</strong> level.</li>
              </ul>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '32px',
            paddingTop: '20px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              style={{
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#cbd5e1',
                padding: '10px 20px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '14px',
              }}
            >
              ← Back
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 1 && !name.trim()) {
                  setName('Investor')
                }
                setStep(step + 1)
              }}
              style={{
                background: 'linear-gradient(135deg, #38bdf8, #2563eb)',
                border: 'none',
                color: '#fff',
                padding: '10px 24px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '14px',
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)',
              }}
            >
              Continue →
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              style={{
                background: 'linear-gradient(135deg, #10b981, #059669)',
                border: 'none',
                color: '#fff',
                padding: '12px 28px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '15px',
                boxShadow: '0 4px 16px rgba(16, 185, 129, 0.4)',
              }}
            >
              {isSubmitting ? 'Personalizing...' : 'Launch My FinSight AI Dashboard ✨'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
