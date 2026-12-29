import { ChevronRight, ArrowUpRight } from 'lucide-react'
import { Warning } from './Financials'
import { date, describe, money, type Story, type Selection } from './story'
import type { Panel } from './Evidence'
import type { StoryYear } from '../domain/types'

type Props = Selection & { story: Story; titles: Map<number, string>; show: (p: Panel) => void }

function Detail({ y, story, show }: { y: StoryYear } & Pick<Props, 'story' | 'show'>) {
  const f = y.financials
  const notes = story.findings.filter((item) => item.years.includes(y.year))
  return (
    <div className="detail" id={'detail-' + y.year}>
      {y.filings.map((item) => (
        <div key={item.id}>
          {item.details.kind === 'accounts' &&
          item.id === f?.sourceId &&
          y.filings.length === 1 &&
          !f.unitReview &&
          f.revenue !== null ? (
            <p>Revenue reached {money(f.revenue, true)}.</p>
          ) : (
            <p>
              {describe(item)}
              <small>Filed {date(item.filed)}</small>
            </p>
          )}
          <button className="text-link" onClick={() => show({ kind: 'source', filing: item })}>
            View filing {item.id} <ArrowUpRight size={16} />
          </button>
        </div>
      ))}
      {notes.length > 0 && (
        <button className="text-link" onClick={() => show({ kind: 'quality', year: y.year })}>
          Review filing notes <ArrowUpRight size={16} />
        </button>
      )}
    </div>
  )
}

export function Timeline({ years, selected, select, story, titles, show }: Props) {
  const loanYears = new Set(
    story.findings.filter((f) => f.code === 'loan-order').flatMap((f) => f.years),
  )
  return (
    <section id="timeline">
      <h2>Year by year</h2>
      <ol>
        {[...years].reverse().map((y) => {
          const open = y.year === selected
          return (
            <li key={y.year} className={open ? 'current' : ''}>
              <button
                id={'year-' + y.year}
                className="event"
                onClick={() => select(y.year)}
                aria-expanded={open}
                aria-controls={open ? 'detail-' + y.year : undefined}
              >
                <strong>{y.label}</strong>
                <span className="event-text">
                  {titles.get(y.year)}
                  {y.financials?.unitReview && <Warning />}
                  {y.financials?.revised && <span className="badge revised">Revised</span>}
                  {!y.financials && (
                    <span className="badge">
                      {y.filings.some((f) => f.form === 'Accounts')
                        ? 'Accounts unresolved'
                        : 'No accounts'}
                    </span>
                  )}
                  {loanYears.has(y.year) && <span className="badge">Loan dates need review</span>}
                </span>
                <ChevronRight size={20} />
              </button>
              {open && <Detail y={y} story={story} show={show} />}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
