import type { Comparison, Financials, Filing, Finding, StoryYear } from './types'

export function selectAccounts(
  filings: Filing[],
  year: number,
  findings: Finding[],
): Financials | null {
  // Filings are already sorted by filing date, oldest first.
  const versions = filings.filter((f) => f.details.kind === 'accounts')
  const latest = versions.at(-1)
  const ref = { years: [year], rows: versions.flatMap((f) => f.rows) }
  if (!latest || latest.details.kind !== 'accounts') {
    findings.push({
      ...ref,
      code: 'missing-accounts',
      status: 'review',
      message: 'No usable accounts for this financial year.',
      handling: 'Left a gap in the charts and skipped comparisons across it.',
    })
    return null
  }
  const { revenue, profit, revised } = latest.details
  if (versions.length > 1 && (!revised || latest.filed === versions.at(-2)?.filed)) {
    findings.push({
      ...ref,
      code: 'account-conflict',
      status: 'review',
      message: 'Multiple statements without a clear final revision.',
      handling: 'Retained all versions without choosing figures.',
    })
    return null
  }
  if (revised)
    findings.push({
      ...ref,
      code: 'revised',
      status: 'explained',
      message: 'Revised accounts filed on ' + latest.filed + '.',
      handling: 'Used ' + latest.id + ' and kept all versions for comparison.',
    })
  return {
    sourceId: latest.id,
    revenue,
    profit,
    revised,
    unitReview: false,
    marginPct: revenue !== null && revenue > 0 && profit !== null ? (profit / revenue) * 100 : null,
  }
}

export function reviewUnits(years: StoryYear[], findings: Finding[]) {
  // A one-year dip or spike of at least 10x against BOTH neighbours is a
  // prompt to inspect the unit. It is never a rule for changing the data.
  for (let i = 1; i < years.length - 1; i++) {
    const current = years[i]!
    const accounts = current.financials
    const before = years[i - 1]!.financials?.revenue
    const after = years[i + 1]!.financials?.revenue
    if (
      !accounts ||
      !accounts.revenue ||
      !before ||
      !after ||
      Math.min(before, after, accounts.revenue) <= 0
    )
      continue
    if (
      accounts.revenue * 10 <= Math.min(before, after) ||
      accounts.revenue >= 10 * Math.max(before, after)
    ) {
      accounts.unitReview = true
      const rows = years
        .slice(i - 1, i + 2)
        .flatMap((y) =>
          y.filings.filter((f) => f.id === y.financials?.sourceId).flatMap((f) => f.rows),
        )
      findings.push({
        code: 'possible-unit-error',
        status: 'review',
        years: [current.year],
        rows,
        message:
          'Revenue differs by at least tenfold from both adjacent years. Check the reported unit.',
        handling: 'Kept the reported figures. Excluded this year from growth comparisons.',
      })
    }
  }
}

function growth(from: number | null, to: number | null) {
  if (from === null || to === null || from <= 0 || to < 0) return null
  return ((to - from) / from) * 100
}

export function compare(a?: StoryYear, b?: StoryYear): Comparison | null {
  const start = a?.financials
  const end = b?.financials
  if (!a || !b || !start || !end || start.unitReview || end.unitReview) return null
  return {
    from: a.year,
    to: b.year,
    revenueGrowthPct: growth(start.revenue, end.revenue),
    profitGrowthPct: growth(start.profit, end.profit),
    profitChange: start.profit !== null && end.profit !== null ? end.profit - start.profit : null,
  }
}
