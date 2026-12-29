import type { Result, StoryYear, Filing, FindingCode } from '../domain/types'

export type Story = Exclude<Result, { status: 'invalid' }>
export type Selection = { years: StoryYear[]; selected: number; select: (year: number) => void }
export const fy = (year: number) => year + '–' + String(year + 1).slice(-2)
export const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
export const format = (value: number) => number.format(value).replace('-', '−')
const lakhNumber = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 5 })
export const lakhs = (value?: number | null) =>
  value == null ? '—' : lakhNumber.format(value / 100000).replace('-', '−')
export function money(value?: number | null, full = false) {
  if (value == null) return '—'
  const magnitude = Math.abs(value)
  const sign = value < 0 ? '−' : ''
  const crore = magnitude >= 1e7
  const lakh = magnitude >= 1e5
  const unit = crore ? (full ? ' crore' : ' Cr') : lakh ? (full ? ' lakh' : ' L') : ''
  return sign + '₹' + format(magnitude / (crore ? 1e7 : lakh ? 1e5 : 1)) + unit
}
export const exact = (value?: number | null) =>
  value == null ? 'Unavailable' : (value < 0 ? '−' : '') + '₹' + format(Math.abs(value))
export const percent = (n?: number | null) => (n == null ? '—' : n.toFixed(2) + '%')
export function describe(f: Filing) {
  const d = f.details
  switch (d.kind) {
    case 'incorporation':
      return (
        'Incorporated with ' +
        d.directors.join(' and ') +
        ' as directors and ' +
        money(d.capital, true) +
        ' in capital.'
      )
    case 'director':
      return d.name + ' ' + d.action + '.'
    case 'shares':
      return format(d.shares) + ' shares allotted, raising ' + money(d.raised, true) + '.'
    case 'loan':
      return money(d.amount, true) + ' loan ' + d.action + ' · ' + d.lender
    case 'return':
      return 'Annual return recorded ' + format(d.shareholders) + ' shareholders.'
    case 'accounts':
      return (
        (d.revised ? 'Revised accounts' : 'Accounts') +
        ' · Revenue ' +
        exact(d.revenue) +
        ' · Profit ' +
        exact(d.profit)
      )
    default:
      return f.form
  }
}

export function titleFor(
  y: StoryYear,
  firstProfit: number | undefined,
  firstCrore: number | undefined,
) {
  const f = y.financials
  if (f?.unitReview) return 'Reported unit needs review'
  const events = y.filings.map((item) => item.details)
  if (events.some((d) => d.kind === 'incorporation')) return 'Company incorporated'
  const shares = events.find((d) => d.kind === 'shares')
  if (shares) return money(shares.raised, true) + ' raised'
  const changes = events.filter((d) => d.kind === 'director').map((d) => d.name + ' ' + d.action)
  if (changes.length > 2 || changes.some((change) => change.length > 70))
    return (
      format(changes.length) + (changes.length === 1 ? ' director change' : ' director changes')
    )
  if (changes.length) return changes.join(', ')
  if (f?.profit != null) {
    if (f.profit < 0) return money(-f.profit, true) + ' loss'
    if (y.year === firstCrore)
      return 'Profit ' + (f.profit === 1e7 ? 'reached' : 'crossed') + ' ₹1 crore'
    if (y.year === firstProfit) return 'First reported profit'
  }
  if (f?.revenue != null) return 'Revenue reached ' + money(f.revenue, true)
  if (y.filings.some((item) => item.details.kind === 'accounts') && !f)
    return 'Conflicting accounts'
  if (f) return 'Accounts filed'
  const form = y.filings[0]?.form
  return form && form.length > 80 ? 'Other filing' : (form ?? 'No filings available')
}

export function headlines(years: StoryYear[]) {
  const firstProfit = years.find((y) => (y.financials?.profit ?? 0) > 0)?.year
  const firstCrore = years.find((y) => (y.financials?.profit ?? 0) >= 1e7)?.year
  let lastProfit: number | null = null
  return new Map(
    years.map((y) => {
      let title = titleFor(y, firstProfit, firstCrore)
      const p = y.financials?.profit
      if (p != null && !y.financials?.unitReview) {
        if (
          lastProfit !== null &&
          lastProfit < 0 &&
          p > 0 &&
          y.year !== firstProfit &&
          title.startsWith('Revenue reached')
        )
          title = 'Back in profit'
        lastProfit = p
      }
      return [y.year, title]
    }),
  )
}

export const labels: Record<FindingCode, string> = {
  'invalid-row': 'Invalid filing',
  'date-format': 'Date format standardized',
  duplicate: 'Duplicate filing',
  'id-conflict': 'Conflicting filing ID',
  'unknown-form': 'Unrecognized form',
  units: 'Mixed monetary units',
  'invalid-amount': 'Unavailable amount',
  revised: 'Revised accounts',
  'account-conflict': 'Conflicting accounts',
  'missing-accounts': 'Missing accounts',
  'possible-unit-error': 'Check the reported unit',
  'loan-order': 'Loan dates need review',
}

export type ChapterKind =
  | 'unit-review'
  | 'incorporation'
  | 'shares'
  | 'director'
  | 'loan'
  | 'profit-milestone'
  | 'loss'
  | 'accounts'
  | 'other'

export function chapterKind(y: StoryYear): ChapterKind {
  if (y.financials?.unitReview) return 'unit-review'
  const kinds = y.filings.map((f) => f.details.kind)
  if (kinds.includes('incorporation')) return 'incorporation'
  if (kinds.includes('shares')) return 'shares'
  if (kinds.includes('director')) return 'director'
  if (kinds.includes('loan')) return 'loan'
  if (y.financials?.profit != null) {
    if (y.financials.profit < 0) return 'loss'
    if (y.financials.profit > 0) return 'profit-milestone'
  }
  if (y.financials) return 'accounts'
  return 'other'
}

export function compactDelta(pct?: number | null) {
  if (pct == null || !Number.isFinite(pct)) return null
  if (pct === 0) return '0.0%'
  const sign = pct > 0 ? '+' : '−'
  const abs = Math.abs(pct)
  if (abs < 0.05) return sign + '<0.1%'
  if (abs >= 1000) return sign + format(Math.round(abs)) + '%'
  return (
    sign +
    abs.toLocaleString('en-IN', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) +
    '%'
  )
}

export function computeHighlights(story: Story) {
  const validRev = story.years.filter((y) => y.financials?.revenue != null && !y.financials.unitReview)
  const peakRev = validRev.reduce<StoryYear | null>(
    (best, y) => ((y.financials?.revenue ?? -Infinity) > (best?.financials?.revenue ?? -Infinity) ? y : best),
    null,
  )
  const validProfit = story.years.filter(
    (y) => y.financials?.profit != null && !y.financials.unitReview && y.financials.profit > 0,
  )
  const firstProfit = validProfit[0] ?? null
  const bestProfit = validProfit.reduce<StoryYear | null>(
    (best, y) => ((y.financials?.profit ?? -Infinity) > (best?.financials?.profit ?? -Infinity) ? y : best),
    null,
  )
  const totalRaised = story.years.reduce((sum, y) => {
    for (const f of y.filings) {
      if (f.details.kind === 'shares') sum += f.details.raised
    }
    return sum
  }, 0)
  const raisedYear = story.years.find((y) => y.filings.some((f) => f.details.kind === 'shares')) ?? null
  const reviewCount = story.findings.filter((f) => f.status === 'review').length
  const explainedCount = story.findings.filter((f) => f.status === 'explained').length
  return { peakRev, firstProfit, bestProfit, totalRaised, raisedYear, reviewCount, explainedCount }
}
