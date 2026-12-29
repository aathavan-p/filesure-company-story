import { Award, ShieldAlert, ShieldCheck, TrendingUp, Coins, ArrowRight } from 'lucide-react'
import { computeHighlights, money, type Story } from './story'
import type { StoryYear } from '../domain/types'

function validProfitCountLabel(story: Story) {
  const profitable = story.years.filter(
    (y) => y.financials?.profit != null && !y.financials.unitReview && y.financials.profit > 0,
  ).length
  return `${profitable} ${profitable === 1 ? 'yr' : 'yrs'}`
}

export function HeroSparkline({
  years,
  selected,
  select,
}: {
  years: StoryYear[]
  selected: number
  select: (year: number) => void
}) {
  const usable = years.filter((y) => y.financials?.revenue != null && !y.financials.unitReview)
  if (years.length < 2 || usable.length < 2 || years.length > 24) return null

  const maxRev = Math.max(...usable.map((y) => Math.max(0, y.financials?.revenue ?? 0)), 1)
  const width = 260
  const height = 44
  const padX = 10
  const padY = 8
  const innerW = width - padX * 2
  const innerH = height - padY * 2

  const pts = years.map((y, i) => {
    const x = padX + (years.length === 1 ? innerW / 2 : (i / (years.length - 1)) * innerW)
    const rev = y.financials?.revenue
    const flagged = y.financials?.unitReview
    const hasPoint = rev != null && !flagged
    const norm = hasPoint ? Math.max(0, rev) / maxRev : 0
    const cy = padY + (1 - norm) * innerH
    return { y, x, cy, hasPoint, flagged, missing: rev == null }
  })

  // Build contiguous line segments skipping missing/flagged years
  const segments: string[] = []
  let current: string[] = []
  for (const p of pts) {
    if (p.hasPoint) {
      current.push(`${current.length === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.cy.toFixed(1)}`)
    } else if (current.length) {
      segments.push(current.join(' '))
      current = []
    }
  }
  if (current.length) segments.push(current.join(' '))

  // Area under the main path if single continuous curve
  const firstGood = pts.find((p) => p.hasPoint)
  const lastGood = [...pts].reverse().find((p) => p.hasPoint)
  const areaPath =
    segments.length === 1 && firstGood && lastGood
      ? `${segments[0]} L${lastGood.x.toFixed(1)},${(height - padY).toFixed(1)} L${firstGood.x.toFixed(1)},${(height - padY).toFixed(1)} Z`
      : null

  return (
    <div className="hero-spark" aria-label="Revenue trajectory sparkline">
      <div className="hero-spark-label">
        <span>Revenue arc</span>
        <span>
          FY {years[0]!.label} → {years.at(-1)!.label}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-hidden="true">
        <defs>
          <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6ee7c0" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#6ee7c0" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        {areaPath && <path d={areaPath} fill="url(#sparkFill)" />}
        {(() => {
          const goodPts = pts.filter((p) => p.hasPoint)
          if (goodPts.length < 2) return null
          const fullDashed = goodPts
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.cy.toFixed(1)}`)
            .join(' ')
          return (
            <path
              d={fullDashed}
              fill="none"
              stroke="rgba(110, 231, 192, 0.38)"
              strokeWidth="1.5"
              strokeDasharray="3 4"
              strokeLinecap="round"
            />
          )
        })()}
        {segments.map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke="#6ee7c0"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {pts.map((p) => {
          const active = p.y.year === selected
          if (!p.hasPoint) {
            return (
              <circle
                key={p.y.year}
                cx={p.x}
                cy={height - padY}
                r={active ? 4 : 2.8}
                fill={p.flagged ? '#fbbf24' : 'transparent'}
                stroke={p.flagged ? '#063730' : 'rgba(255,255,255,0.45)'}
                strokeWidth="1.4"
                strokeDasharray={p.flagged ? undefined : '1.5 1.5'}
                className="spark-dot"
                onClick={() => select(p.y.year)}
              />
            )
          }
          return (
            <g key={p.y.year} className="spark-node" onClick={() => select(p.y.year)}>
              {active && (
                <circle cx={p.x} cy={p.cy} r={8} fill="rgba(110, 231, 192, 0.28)" />
              )}
              <circle
                cx={p.x}
                cy={p.cy}
                r={active ? 4.4 : 2.8}
                fill={active ? '#ffffff' : '#6ee7c0'}
                stroke="#063730"
                strokeWidth={active ? 1.8 : 1.1}
              />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function MarginRing({ pct }: { pct?: number | null }) {
  if (pct == null || !Number.isFinite(pct)) return null
  const clamped = Math.max(-100, Math.min(100, pct))
  const r = 13
  const c = 2 * Math.PI * r
  const filled = (Math.abs(clamped) / 100) * c
  const isNeg = clamped < 0
  return (
    <svg className="margin-ring" viewBox="0 0 34 34" aria-hidden="true">
      <circle
        cx="17"
        cy="17"
        r={r}
        fill="none"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="4.2"
      />
      <circle
        cx="17"
        cy="17"
        r={r}
        fill="none"
        stroke={isNeg ? '#fda4af' : '#6ee7c0'}
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeDasharray={`${Math.max(filled, 3.5)} ${c}`}
        transform="rotate(-90 17 17)"
      />
    </svg>
  )
}

export function StoryHighlights({
  story,
  select,
  openQuality,
}: {
  story: Story
  select: (year: number) => void
  openQuality: () => void
}) {
  if (story.years.length < 2) return null
  const { peakRev, firstProfit, bestProfit, totalRaised, raisedYear, reviewCount, explainedCount } =
    computeHighlights(story)

  const cards: {
    key: string
    icon: typeof TrendingUp
    tone: 'emerald' | 'teal' | 'gold' | 'amber' | 'slate'
    label: string
    value: string
    sub: string
    onClick: () => void
  }[] = []

  if (peakRev?.financials?.revenue != null) {
    cards.push({
      key: 'peak-rev',
      icon: TrendingUp,
      tone: 'emerald',
      label: 'Peak revenue',
      value: money(peakRev.financials.revenue),
      sub: 'FY ' + peakRev.label,
      onClick: () => select(peakRev.year),
    })
  }

  if (bestProfit && firstProfit) {
    const isSame = bestProfit.year === firstProfit.year
    cards.push({
      key: 'profit-peak',
      icon: Award,
      tone: 'teal',
      label: isSame ? 'Profit milestone' : 'Highest profit',
      value: money(bestProfit.financials?.profit),
      sub: isSame ? 'FY ' + bestProfit.label : `FY ${bestProfit.label} · Profitable ${validProfitCountLabel(story)}`,
      onClick: () => select(bestProfit.year),
    })
  }

  if (totalRaised > 0 && raisedYear) {
    cards.push({
      key: 'capital',
      icon: Coins,
      tone: 'gold',
      label: 'Equity raised',
      value: money(totalRaised),
      sub: 'FY ' + raisedYear.label,
      onClick: () => select(raisedYear.year),
    })
  }

  cards.push({
    key: 'quality',
    icon: reviewCount > 0 ? ShieldAlert : ShieldCheck,
    tone: reviewCount > 0 ? 'amber' : 'emerald',
    label: 'Data health',
    value: reviewCount > 0 ? `${reviewCount.toLocaleString('en-IN')} to review` : 'All clear',
    sub:
      story.findings.length === 0
        ? 'No filing issues'
        : `${explainedCount.toLocaleString('en-IN')} explained`,
    onClick: openQuality,
  })

  return (
    <section className="highlights" aria-label="Company story highlights">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <button
            key={card.key}
            type="button"
            className={'highlight-card tone-' + card.tone}
            onClick={card.onClick}
          >
            <span className="highlight-icon" aria-hidden="true">
              <Icon size={18} />
            </span>
            <span className="highlight-body">
              <span className="highlight-label">{card.label}</span>
              <strong className="highlight-value">{card.value}</strong>
              <span className="highlight-sub">{card.sub}</span>
            </span>
            <ArrowRight size={15} className="highlight-arrow" aria-hidden="true" />
          </button>
        )
      })}
    </section>
  )
}
