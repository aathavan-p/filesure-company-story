import { envelope, normalize } from './normalize'
import { compare, reviewUnits, selectAccounts } from './financials'
import type { Filing, Finding, Result, StoryYear } from './types'

function reviewLoans(filings: Filing[], findings: Finding[]) {
  const early = new Map<string, Filing>()
  // Later registrations are candidates only. There are no loan identifiers.
  for (const f of filings) {
    const loan = f.details
    if (loan.kind !== 'loan') continue
    const key = JSON.stringify([loan.lender.toLowerCase(), loan.amount])
    if (loan.action === 'repaid') {
      if (!early.has(key)) early.set(key, f)
      continue
    }
    const repayment = early.get(key)
    if (repayment && repayment.filed < f.filed) {
      findings.push({
        code: 'loan-order',
        status: 'review',
        years: [...new Set([repayment.year, f.year])],
        rows: [...repayment.rows, ...f.rows],
        message: 'A repayment precedes a registration with the same lender and amount.',
        handling: 'Kept both dates. Without a shared loan ID the balance is unknown.',
      })
      early.delete(key)
    }
  }
}

export function processFilings(input: unknown): Result {
  const parsed = envelope.safeParse(input)
  if (!parsed.success)
    return { status: 'invalid', message: 'Expected a company name and a filings array.' }
  const { company, note, filings: sources } = parsed.data
  const findings: Finding[] = []
  const { filings, uniqueIds } = normalize(sources, findings)
  const byYear = new Map<number, Filing[]>()
  const units = new Set<string>()
  const unitRows: number[] = []
  for (const f of filings) {
    const group = byYear.get(f.year) ?? []
    group.push(f)
    byYear.set(f.year, group)
    if (f.details.kind === 'accounts' && ['rupees', 'lakhs', 'crores'].includes(f.details.unit)) {
      units.add(f.details.unit)
      unitRows.push(f.rows[0]!)
    }
  }
  if (units.size > 1)
    findings.push({
      code: 'units',
      status: 'explained',
      years: [],
      rows: unitRows,
      message: 'Accounts use different monetary units.',
      handling: 'Converted each figure from its declared unit into rupees.',
    })
  reviewLoans(filings, findings)

  const years: StoryYear[] = []
  const keys = [...byYear.keys()]
  const last = Math.max(...keys)
  for (let year = Math.min(...keys); year <= last; year++) {
    const group = byYear.get(year) ?? []
    const financials = selectAccounts(group, year, findings)
    years.push({
      year,
      label: year + '–' + String(year + 1).slice(-2),
      filings: group,
      financials,
      yoy: null,
    })
  }
  reviewUnits(years, findings)
  for (const [i, y] of years.entries()) y.yoy = compare(years[i - 1], y)
  // Only bridge an explicitly flagged outlier, never an absent statement.
  const latest = years.at(-1)
  const headlineComparison = years.at(-2)?.financials?.unitReview
    ? compare(years.at(-3), latest)
    : (latest?.yoy ?? null)
  return {
    status: years.length ? 'ready' : sources.length ? 'unusable' : 'empty',
    company,
    note,
    sources,
    uniqueIds,
    years,
    findings,
    headlineComparison,
  }
}

export function parseFilings(json: string): Result {
  let input: unknown
  try {
    input = JSON.parse(json)
  } catch {
    return { status: 'invalid', message: 'The supplied file is not valid JSON.' }
  }
  return processFilings(input)
}
