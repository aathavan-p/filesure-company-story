import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Check, Link2, FileQuestion, FileWarning, RefreshCw } from 'lucide-react'
import '@fontsource-variable/inter'
import dataUrl from './data/filings.json?url&no-inline'
import { parseFilings } from './domain/processFilings'
import { date, fy, headlines, money, percent, type Story } from './ui/story'
import { Evidence, type Panel } from './ui/Evidence'
import { Financials } from './ui/Financials'
import { Timeline } from './ui/Timeline'
import './style.css'
import './mobile.css'

function TopBar({ year }: { year?: number }) {
  const [label, setLabel] = useState('Copy link')
  async function copy() {
    const url = new URL(location.href)
    url.hash = year ? 'fy-' + year : ''
    try {
      await navigator.clipboard.writeText(url.href)
      setLabel('Copied')
      setTimeout(() => setLabel('Copy link'), 2000)
    } catch {
      window.prompt('Copy this link', url.href)
    }
  }
  return (
    <header className="top">
      <div className="wrap">
        <div className="brand">
          <img src="/mark.svg" alt="" />
          FileSure
        </div>
        <span className="product">Company story</span>
        <span className="sample">Sample company</span>
        <button className="copy" onClick={copy} aria-live="polite">
          {label === 'Copied' ? <Check /> : <Link2 />}
          {label}
        </button>
      </div>
    </header>
  )
}

function Summary({ story, titles }: { story: Story; titles: Map<number, string> }) {
  const latest = story.years.at(-1)!
  const f = latest.financials
  const comparison = story.headlineComparison
  const pct = comparison?.revenueGrowthPct
  const metrics = [
    ['Revenue', money(f?.revenue)],
    ['Profit', money(f?.profit)],
    ['Margin', percent(f?.marginPct)],
  ] as const
  const headline =
    f?.profit != null && !f.unitReview
      ? f.profit >= 1e7 &&
        story.years.find((y) => (y.financials?.profit ?? 0) >= 1e7)?.year === latest.year
        ? f.profit === 1e7
          ? 'Profit reached ₹1 crore'
          : 'Profit crossed ₹1 crore'
        : money(Math.abs(f.profit), true) + (f.profit < 0 ? ' loss' : ' in profit')
      : !f
        ? 'Accounts unavailable'
        : titles.get(latest.year)
  return (
    <section className="summary">
      <div>
        <h2>{headline}</h2>
        {comparison && pct != null ? (
          <p>
            Revenue{' '}
            {pct === 0
              ? 'was unchanged'
              : (pct > 0 ? 'grew ' : 'fell ') +
                (Math.abs(pct) < 0.05
                  ? 'less than 0.1'
                  : Math.abs(pct).toLocaleString('en-IN', {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })) +
                '%'}{' '}
            from <span>FY {fy(comparison.from)}</span> to <span>FY {fy(comparison.to)}</span>.
          </p>
        ) : (
          <p>
            {f?.unitReview
              ? 'The reported unit needs verification.'
              : !f
                ? 'No usable accounts for this year.'
                : 'No comparable revenue figures available.'}
          </p>
        )}
      </div>
      <div className="metrics">
        <strong>FY {latest.label}</strong>
        <dl className={metrics.some(([, value]) => value.length > 9) ? 'stacked' : ''}>
          {metrics.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Company({ story }: { story: Story }) {
  const { years } = story
  const [titles] = useState(() => headlines(years))
  const [fullName, setFullName] = useState(false)
  const [selected, setYear] = useState(
    () => years.find((y) => location.hash === '#fy-' + y.year)?.year ?? years.at(-1)?.year ?? 0,
  )
  const [expanded, setExpanded] = useState(true)
  const [panel, show] = useState<Panel | null>(null)
  useEffect(() => {
    function syncHash() {
      const match = years.find((y) => location.hash === '#fy-' + y.year)
      if (match) {
        setYear(match.year)
        setExpanded(true)
      }
    }
    window.addEventListener('hashchange', syncHash)
    return () => window.removeEventListener('hashchange', syncHash)
  }, [years])
  const incorporation = years
    .flatMap((y) => y.filings)
    .find((f) => f.details.kind === 'incorporation')
  function select(year: number) {
    setYear(year)
    setExpanded(true)
    history.replaceState(null, '', '#fy-' + year)
  }
  const quality = () => show({ kind: 'quality' })
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' })
  return (
    <>
      <TopBar year={selected} />
      <main className="wrap">
        <section className="identity">
          <div>
            <h1 className={!fullName && story.company.length > 64 ? 'clamped' : ''}>
              {story.company}
            </h1>
            {story.company.length > 64 && (
              <button
                className="text-link"
                aria-expanded={fullName}
                onClick={() => setFullName(!fullName)}
              >
                {fullName ? 'Shorten name' : 'Show full name'}
              </button>
            )}
            <p>
              {incorporation && (
                <>
                  Incorporated {date(incorporation.filed)} <span>·</span>{' '}
                </>
              )}
              {story.uniqueIds.toLocaleString('en-IN')}{' '}
              {story.findings.some((f) => f.code === 'invalid-row' || f.code === 'id-conflict')
                ? 'distinct filing IDs'
                : story.uniqueIds === 1
                  ? 'unique filing'
                  : 'unique filings'}
            </p>
          </div>
          <img src="/boxes.png" width="1942" height="809" alt="" />
        </section>
        {years.length ? (
          <>
            <Summary story={story} titles={titles} />
            <nav aria-label="Company sections">
              <button onClick={() => jump('financials')}>Financials</button>
              <button
                onClick={() => {
                  setExpanded(true)
                  jump('year-' + selected)
                }}
              >
                Timeline
              </button>
              <button onClick={quality}>Data quality</button>
            </nav>
            <div className="columns">
              <Financials
                years={years}
                selected={selected}
                select={select}
                quality={(year) => show({ kind: 'quality', year })}
              />
              <Timeline
                story={story}
                years={years}
                selected={selected}
                expanded={expanded}
                select={(year) => {
                  if (year === selected) setExpanded(!expanded)
                  else select(year)
                }}
                show={show}
                titles={titles}
              />
            </div>
          </>
        ) : (
          <section className="empty" role="status">
            <FileQuestion size={36} />
            <h2>{story.status === 'empty' ? 'No filings supplied' : 'No usable filings'}</h2>
            <p>
              {story.status === 'empty'
                ? 'No financial figures or events are available for this company yet.'
                : 'We couldn’t build a reliable timeline from these records. Review the filing notes for details.'}
            </p>
            {story.findings.length > 0 && (
              <button onClick={quality} className="text-link">
                Review filing notes
              </button>
            )}
          </section>
        )}
        <footer>
          <span>{story.note}</span>
          {years.length > 0 && (
            <button className="text-link" onClick={quality}>
              Data quality
            </button>
          )}
        </footer>
      </main>
      {panel && <Evidence story={story} panel={panel} close={() => show(null)} />}
    </>
  )
}

const root = createRoot(document.getElementById('root')!)
async function load() {
  root.render(
    <>
      <TopBar />
      <main className="wrap">
        <section className="empty" role="status">
          Loading company filings…
        </section>
      </main>
    </>,
  )
  let result
  try {
    const response = await fetch(dataUrl)
    if (!response.ok) throw Error()
    result = parseFilings(await response.text())
  } catch {
    result = {
      status: 'invalid' as const,
      message: 'The filings file is unavailable. Check your connection and try again.',
    }
  }
  root.render(
    result.status === 'invalid' ? (
      <>
        <TopBar />
        <main className="wrap">
          <section className="empty" role="alert">
            <FileWarning size={36} />
            <h1>Unable to read filings</h1>
            <p>{result.message}</p>
            <button className="copy" onClick={load}>
              <RefreshCw />
              Try again
            </button>
          </section>
        </main>
      </>
    ) : (
      <Company story={result} />
    ),
  )
}
void load()
