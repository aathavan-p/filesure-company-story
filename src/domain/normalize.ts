import { z } from 'zod'
import type { Details, Filing, Finding } from './types'

const name = z.string().trim().min(1)
const count = z.number().int().nonnegative()
export const envelope = z.object({
  company: name,
  note: z.string().optional(),
  filings: z.array(z.unknown()),
})
const date = z
  .string()
  .transform((s) => s.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1'))
  .pipe(z.iso.date())
const fiscalYear = z
  .string()
  .regex(/^[1-9]\d{3}-\d{2}$/)
  .refine((s) => String(Number(s.slice(0, 4)) + 1).slice(-2) === s.slice(-2))
const base = z.looseObject({
  id: name,
  form: name,
  filed: date,
  financial_year: fiscalYear.nullish(),
})
type Row = z.infer<typeof base>

function amount(value: unknown, scale: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || scale === 0) return null
  const rupees = value * scale
  const rounded = Math.round(rupees)
  // Allow floating-point noise in decimal lakh and crore conversions.
  return Number.isSafeInteger(rounded) && Math.abs(rupees - rounded) < 1e-6 ? rounded : null
}

function details(r: Row): Details {
  switch (r.form) {
    case 'Accounts': {
      const unit = typeof r.unit === 'string' ? r.unit.trim().toLowerCase() : ''
      const scale =
        unit === 'rupees' ? 1 : unit === 'lakhs' ? 100000 : unit === 'crores' ? 10000000 : 0
      return {
        kind: 'accounts',
        revenue: amount(r.revenue, scale),
        profit: amount(r.profit, scale),
        unit,
        revised: typeof r.note === 'string' && r.note.trim().toLowerCase() === 'revised',
      }
    }
    case 'Incorporation':
      return {
        kind: 'incorporation',
        directors: z.array(name).parse(r.directors),
        capital: count.parse(r.capital_inr),
      }
    case 'Annual return':
      return { kind: 'return', shareholders: count.parse(r.shareholders) }
    case 'Share allotment':
      return { kind: 'shares', shares: count.parse(r.shares), raised: count.parse(r.raised_inr) }
    case 'Loan registered':
    case 'Loan repaid':
      return {
        kind: 'loan',
        action: r.form === 'Loan registered' ? 'registered' : 'repaid',
        lender: name.parse(r.lender),
        amount: count.parse(r.amount_inr),
      }
    case 'Director joined':
    case 'Director left':
      return {
        kind: 'director',
        action: r.form === 'Director joined' ? 'joined' : 'left',
        name: name.parse(r.name),
      }
    default:
      return { kind: 'other' }
  }
}

function yearOf(r: Row) {
  if (r.form === 'Accounts' || r.form === 'Annual return')
    return Number(fiscalYear.parse(r.financial_year).slice(0, 4))
  return Number(r.filed.slice(0, 4)) - (Number(r.filed.slice(5, 7)) < 4 ? 1 : 0)
}

export function normalize(sources: unknown[], findings: Finding[]) {
  const groups = new Map<string, Map<string, Filing>>()
  const invalidIds = new Set<string>()
  sources.forEach((source, i) => {
    const rows = [i + 1]
    try {
      const r = base.parse(source)
      const year = yearOf(r)
      const filing: Filing = {
        id: r.id,
        filed: r.filed,
        form: r.form,
        year,
        rows,
        details: details(r),
      }
      if ((source as Row).filed !== r.filed)
        findings.push({
          code: 'date-format',
          status: 'explained',
          rows: [...rows],
          years: [year],
          message: 'This filing used day/month/year.',
          handling: 'Converted to ' + r.filed + ' before checking for duplicates.',
        })
      const variants = groups.get(r.id) ?? new Map<string, Filing>()
      // Include unrecognized fields in the comparison to avoid silently dropping evidence.
      const key = JSON.stringify(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      const previous = variants.get(key)
      if (previous) previous.rows.push(i + 1)
      else variants.set(key, filing)
      groups.set(r.id, variants)
    } catch (error) {
      if (!(error instanceof z.ZodError)) throw error
      const identity = z.object({ id: name }).safeParse(source)
      if (identity.success) invalidIds.add(identity.data.id)
      const field = error.issues[0]?.path.join('.') || 'filing details or financial year'
      findings.push({
        code: 'invalid-row',
        status: 'review',
        years: [],
        rows,
        message: 'Invalid ' + field + ' at row ' + (i + 1) + '.',
        handling: 'Kept the source row and excluded it from the timeline.',
      })
    }
  })

  const filings: Filing[] = []
  for (const [id, variants] of groups) {
    const records = [...variants.values()]
    if (records.length > 1 || invalidIds.has(id)) {
      findings.push({
        code: 'id-conflict',
        status: 'review',
        years: [...new Set(records.map((f) => f.year))],
        rows: records.flatMap((f) => f.rows),
        message: 'Conflicting records for ' + id + '.',
        handling: 'Withheld this ID from the timeline and calculations.',
      })
      continue
    }
    const f = records[0]!
    const ref = { rows: f.rows, years: [f.year] }
    if (f.rows.length > 1)
      findings.push({
        ...ref,
        code: 'duplicate',
        status: 'explained',
        message: id + ' appears ' + f.rows.length + ' times.',
        handling: 'Counted once after checking all normalized fields.',
      })
    if (f.details.kind === 'other')
      findings.push({
        ...ref,
        code: 'unknown-form',
        status: 'review',
        message: 'Unrecognized form ' + f.form + '.',
        handling: 'Kept as an event without inferring its meaning.',
      })
    if (f.details.kind === 'accounts' && (f.details.revenue === null || f.details.profit === null))
      findings.push({
        ...ref,
        code: 'invalid-amount',
        status: 'review',
        message: 'Missing or unsupported amount or unit in ' + id + '.',
        handling: 'Unavailable figures and dependent calculations are blank.',
      })
    filings.push(f)
  }
  filings.sort((a, b) => a.filed.localeCompare(b.filed) || a.id.localeCompare(b.id))
  return { filings, uniqueIds: new Set([...groups.keys(), ...invalidIds]).size }
}
