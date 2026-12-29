import { describe, it, expect } from 'vitest'
import raw from '../src/data/filings.json'
import { parseFilings, processFilings } from '../src/domain/processFilings'

function run(filings: unknown[]) {
  const result = processFilings({ company: 'Example', filings })
  if (result.status === 'invalid') throw Error(result.message)
  return result
}
function account(
  year: number,
  revenue: number,
  profit: number,
  extra: Record<string, unknown> = {},
) {
  return {
    form: 'Accounts',
    id: String(year),
    financial_year: year + '-' + String(year + 1).slice(-2),
    filed: year + 1 + '-07-01',
    revenue,
    profit,
    unit: 'rupees',
    ...extra,
  }
}
const story = run(raw.filings)
describe('Tarangini filings', () => {
  it('retains every input row, counts S1081 once and sorts events', () => {
    expect(story.sources).toEqual(raw.filings)
    expect(story.uniqueIds).toBe(18)
    expect(story.years.flatMap((y) => y.filings)).toHaveLength(18)
    expect(story.years[2]?.filings.at(-1)).toMatchObject({
      id: 'S1081',
      filed: '2019-10-29',
      rows: [7, 8],
    })
    expect(story.years[3]?.filings.map((f) => f.id)).toEqual(['S1190', 'S1102', 'S1129'])
  })
  it('uses the audited rupee values across all years', () => {
    expect(
      story.years.map((y) => [
        y.label,
        y.financials?.revenue ?? null,
        y.financials?.profit ?? null,
      ]),
    ).toEqual([
      ['2016–17', 1840000, -310000],
      ['2017–18', 9640000, 410000],
      ['2018–19', 21470000, 1820000],
      ['2019–20', 19830000, -2260000],
      ['2020–21', null, null],
      ['2021–22', 41290000, 2980000],
      ['2022–23', 63800000, 5400000],
      ['2023–24', 891000, 77000],
      ['2024–25', 112460000, 10230000],
    ])
    expect(story.years.at(-1)?.financials?.marginPct).toBeCloseTo(9.1, 2)
  })
  it('keeps both directors in the gap and both statements in the revision year', () => {
    expect(story.years[4]?.filings.map((f) => f.form)).toEqual(['Director left', 'Director joined'])
    expect(story.years[5]?.filings.map((f) => f.id)).toEqual(['S1166', 'S1171'])
    expect(story.years[5]?.financials).toMatchObject({ sourceId: 'S1171', revised: true })
    expect(story.years[5]?.yoy).toBeNull()
  })
  it('reports each audit finding with traceable evidence', () => {
    expect(story.findings.map((f) => f.code).sort()).toEqual([
      'date-format',
      'duplicate',
      'loan-order',
      'missing-accounts',
      'possible-unit-error',
      'revised',
      'units',
    ])
    expect(story.findings.find((f) => f.code === 'loan-order')?.rows).toEqual([15, 9])
    expect(story.findings.find((f) => f.code === 'possible-unit-error')?.rows).toEqual([16, 18, 19])
  })
  it('suppresses unreliable growth and explicitly compares two years', () => {
    expect(story.years[7]?.financials?.unitReview).toBe(true)
    expect(story.years[7]?.yoy).toBeNull()
    expect(story.years[8]?.yoy).toBeNull()
    expect(story.headlineComparison).toMatchObject({ from: 2022, to: 2024 })
    expect(story.headlineComparison?.revenueGrowthPct).toBeCloseTo(76.3, 1)
    expect(story.headlineComparison?.profitGrowthPct).toBeCloseTo(89.4, 1)
  })
  it('does not mutate or depend on input order for accounting', () => {
    const copy = structuredClone(raw.filings).reverse()
    const before = structuredClone(copy)
    expect(run(copy).years.map((y) => y.financials)).toEqual(story.years.map((y) => y.financials))
    expect(copy).toEqual(before)
  })
})

describe('untrusted inputs', () => {
  it('distinguishes malformed, empty and entirely unusable inputs', () => {
    expect(parseFilings('{')).toMatchObject({ status: 'invalid' })
    expect(processFilings({ company: ' ', filings: [] })).toMatchObject({ status: 'invalid' })
    expect(run([]).status).toBe('empty')
    expect(run([null, 42, {}]).status).toBe('unusable')
  })
  it('rejects impossible dates, bad fiscal years and invalid form fields independently', () => {
    const result = run([
      account(2019, 1, 2, { filed: '31/02/2020' }),
      account(2020, 1, 2, { financial_year: '2020-22' }),
      { id: 'X', form: 'Director left', filed: '2020-11-01' },
      account(2021, 10, 1),
    ])
    expect(result.years).toHaveLength(1)
    expect(result.findings.filter((f) => f.code === 'invalid-row')).toHaveLength(3)
  })
  it('groups March and April events separately and preserves unknown forms', () => {
    const events = ['2024-03-31', '2024-04-01'].map((filed) => ({
      filed,
      id: filed,
      form: 'Other',
    }))
    expect(run(events).years.map((y) => y.year)).toEqual([2023, 2024])
  })
  it('withholds conflicting IDs', () => {
    const result = run([account(2020, 10, 1), account(2020, 20, 2)])
    expect(result.findings[0]).toMatchObject({ code: 'id-conflict', rows: [1, 2] })
    expect(result.status).toBe('unusable')
  })
  it('does not guess a winner from filing order alone', () => {
    const result = run([
      account(2020, 10, 1),
      account(2020, 20, 2, { filed: '2021-09-01', id: 'B' }),
    ])
    expect(result.years[0]?.financials).toBeNull()
    expect(result.findings[0]?.code).toBe('account-conflict')
  })
  it('preserves zero and avoids misleading percentages across losses', () => {
    const result = run([account(2020, 0, -10), account(2021, 100, 12)])
    expect(result.years[0]?.financials).toMatchObject({ revenue: 0, marginPct: null })
    expect(result.headlineComparison).toMatchObject({
      revenueGrowthPct: null,
      profitGrowthPct: null,
      profitChange: 22,
    })
  })
  it('preserves valid amounts when the other value is missing and rejects unknown units', () => {
    const result = run([
      account(2020, 10, 0, { profit: null }),
      account(2021, 10, 5, { unit: 'unknown' }),
    ])
    expect(result.years[0]?.financials).toMatchObject({
      revenue: 10,
      profit: null,
      marginPct: null,
    })
    expect(result.years[1]?.financials).toMatchObject({ revenue: null, profit: null })
  })
  it('fills an entirely absent year without inventing a comparison', () => {
    const result = run([account(2020, 10, 5), account(2022, 20, 10)])
    expect(result.years[1]).toMatchObject({ year: 2021, financials: null, filings: [] })
    expect(result.headlineComparison).toBeNull()
  })
  it('finds spikes under different IDs without changing values', () => {
    const result = run([account(2010, 100, 1), account(2011, 15000, 1), account(2012, 110, 1)])
    expect(result.years[1]?.financials).toMatchObject({ unitReview: true, revenue: 15000 })
  })
  it('processes ten thousand events', () => {
    const result = run(
      Array.from({ length: 10000 }, (_, i) => ({
        form: 'Director joined',
        name: 'A',
        filed: '2016-05-21',
        id: String(i),
      })),
    )
    expect(result.years[0]?.filings).toHaveLength(10000)
  })
})
