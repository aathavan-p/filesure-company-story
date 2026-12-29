import {
  ChevronRight,
  ArrowUpRight,
  Building2,
  Coins,
  Users,
  Landmark,
  Award,
  TrendingDown,
  FileSpreadsheet,
  FileText,
  TriangleAlert,
} from 'lucide-react'
import { Warning } from './Financials'
import { Paged } from './Paged'
import {
  chapterKind,
  date,
  describe,
  money,
  type ChapterKind,
  type Story,
  type Selection,
} from './story'
import type { Panel } from './Evidence'
import type { Filing, StoryYear } from '../domain/types'

type Props = Selection & {
  expanded: boolean
  story: Story
  titles: Map<number, string>
  show: (p: Panel) => void
}

const chapterIcons: Record<ChapterKind, typeof FileText> = {
  'unit-review': TriangleAlert,
  incorporation: Building2,
  shares: Coins,
  director: Users,
  loan: Landmark,
  'profit-milestone': Award,
  loss: TrendingDown,
  accounts: FileSpreadsheet,
  other: FileText,
}

function filingIcon(item: Filing) {
  switch (item.details.kind) {
    case 'incorporation':
      return Building2
    case 'shares':
      return Coins
    case 'director':
      return Users
    case 'loan':
      return Landmark
    case 'accounts':
      return FileSpreadsheet
    default:
      return FileText
  }
}

function Detail({ y, story, show }: { y: StoryYear } & Pick<Props, 'story' | 'show'>) {
  const f = y.financials
  const notes = story.findings.filter((item) => item.years.includes(y.year))
  return (
    <div className="detail" id={'detail-' + y.year}>
      <Paged items={y.filings} label="Filings">
        {(item) => {
          const Icon = filingIcon(item)
          const isCleanSingle =
            item.details.kind === 'accounts' &&
            item.id === f?.sourceId &&
            y.filings.length === 1 &&
            !f.unitReview &&
            f.revenue !== null
          return (
            <div key={item.id} className="filing-card">
              <div className="filing-card-row">
                <span className={'filing-icon kind-' + item.details.kind} aria-hidden="true">
                  <Icon size={14} />
                </span>
                <div className="filing-card-copy">
                  {isCleanSingle ? (
                    <p>Revenue reached {money(f.revenue, true)}.</p>
                  ) : (
                    <p>
                      <span className="clamped">{describe(item)}</span>
                      <small>Filed {date(item.filed)}</small>
                    </p>
                  )}
                </div>
              </div>
              <button className="text-link" onClick={() => show({ kind: 'source', filing: item })}>
                View filing {item.id.length > 25 ? item.id.slice(0, 22) + '…' : item.id}{' '}
                <ArrowUpRight size={16} />
              </button>
            </div>
          )
        }}
      </Paged>
      {notes.length > 0 && (
        <button className="text-link" onClick={() => show({ kind: 'quality', year: y.year })}>
          Review filing notes <ArrowUpRight size={16} />
        </button>
      )}
    </div>
  )
}

export function Timeline({ years, selected, expanded, select, story, titles, show }: Props) {
  const loanYears = new Set(
    story.findings.filter((f) => f.code === 'loan-order').flatMap((f) => f.years),
  )
  const descending = [...years].reverse()
  const page = Math.max(0, Math.floor(descending.findIndex((y) => y.year === selected) / 12))
  return (
    <section id="timeline" className="surface-card">
      <div className="section-head">
        <div>
          <span className="section-eyebrow">History</span>
          <h2>Year by year</h2>
        </div>
        <span className="count-pill">
          {years.length.toLocaleString('en-IN')} {years.length === 1 ? 'chapter' : 'chapters'}
        </span>
      </div>
      {years.length > 12 && (
        <label className="pager">
          Timeline years
          <select
            value={page}
            onChange={(event) => select(descending[Number(event.target.value) * 12]!.year)}
          >
            {descending.map(
              (y, i) =>
                i % 12 === 0 && (
                  <option value={i / 12} key={y.year}>
                    {y.label} to {descending[Math.min(i + 11, years.length - 1)]!.label}
                  </option>
                ),
            )}
          </select>
        </label>
      )}
      <ol>
        {descending.slice(page * 12, page * 12 + 12).map((y) => {
          const open = expanded && y.year === selected
          const kind = chapterKind(y)
          const Icon = chapterIcons[kind]
          const snap =
            y.financials?.revenue != null && !y.financials.unitReview
              ? money(y.financials.revenue)
              : null
          return (
            <li key={y.year} className={(open ? 'current ' : '') + 'chapter-' + kind}>
              <button
                id={'year-' + y.year}
                className="event"
                onClick={() => select(y.year)}
                aria-expanded={open}
                aria-controls={open ? 'detail-' + y.year : undefined}
              >
                <span className="event-year">
                  <strong>{y.label}</strong>
                  {snap && !open && <span className="year-snap">{snap}</span>}
                </span>
                <span className="event-text">
                  <span className={'chapter-icon kind-' + kind} aria-hidden="true">
                    <Icon size={14} />
                  </span>
                  <span className="event-copy">
                    {titles.get(y.year)}
                    {y.financials?.unitReview && <Warning />}
                    {y.financials?.revised && <span className="badge revised">Revised</span>}
                    {!y.financials && (
                      <span className="badge muted-badge">
                        {y.filings.some((f) => f.form === 'Accounts')
                          ? 'Accounts unresolved'
                          : 'No accounts'}
                      </span>
                    )}
                    {loanYears.has(y.year) && (
                      <span className="badge amber-badge">Loan dates need review</span>
                    )}
                  </span>
                </span>
                <ChevronRight size={19} className="event-chevron" />
              </button>
              {open && <Detail y={y} story={story} show={show} />}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
