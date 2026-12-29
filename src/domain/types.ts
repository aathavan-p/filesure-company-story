export type FindingCode =
  | 'invalid-row'
  | 'date-format'
  | 'duplicate'
  | 'id-conflict'
  | 'unknown-form'
  | 'units'
  | 'invalid-amount'
  | 'revised'
  | 'account-conflict'
  | 'missing-accounts'
  | 'possible-unit-error'
  | 'loan-order'

export interface Finding {
  code: FindingCode
  status: 'explained' | 'review'
  message: string
  handling: string
  years: number[]
  rows: number[] // 1-based positions in the original filings array
}

export type Details =
  | {
      kind: 'accounts'
      revenue: number | null
      profit: number | null
      revised: boolean
      unit: string
    }
  | { kind: 'return'; shareholders: number }
  | { kind: 'incorporation'; directors: string[]; capital: number }
  | { kind: 'shares'; shares: number; raised: number }
  | { kind: 'loan'; action: 'registered' | 'repaid'; lender: string; amount: number }
  | { kind: 'director'; action: 'joined' | 'left'; name: string }
  | { kind: 'other' }

export interface Filing {
  id: string
  form: string
  filed: string
  year: number // April start year
  rows: number[]
  details: Details
}

export interface Financials {
  sourceId: string
  revenue: number | null
  profit: number | null
  marginPct: number | null
  revised: boolean
  unitReview: boolean
}

export interface Comparison {
  from: number
  to: number
  revenueGrowthPct: number | null
  profitGrowthPct: number | null
  profitChange: number | null
}

export interface StoryYear {
  year: number
  label: string
  filings: Filing[]
  financials: Financials | null
  yoy: Comparison | null
}

export type Result =
  | { status: 'invalid'; message: string }
  | {
      status: 'ready' | 'empty' | 'unusable'
      company: string
      note?: string
      sources: unknown[]
      uniqueIds: number
      years: StoryYear[]
      findings: Finding[]
      headlineComparison: Comparison | null
    }
