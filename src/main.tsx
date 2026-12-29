import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Check,
  Link2,
  FileQuestion,
  FileWarning,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  CalendarDays,
  FileStack,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react'
import '@fontsource-variable/inter'
import dataUrl from './data/filings.json?url&no-inline'
import { parseFilings } from './domain/processFilings'
import { compactDelta, date, fy, headlines, money, percent, type Story } from './ui/story'
import { Evidence, type Panel } from './ui/Evidence'
import { Financials } from './ui/Financials'
import { Timeline } from './ui/Timeline'
import { HeroSparkline, MarginRing, StoryHighlights } from './ui/StoryHighlights'
import './style.css'
import './mobile.css'

function useScrollProgress() {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    let raf = 0
    function update() {
      const el = document.documentElement
      const max = el.scrollHeight - window.innerHeight
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0)
    }
    function onScroll() {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  return progress
}

function TopBar({
  year,
  reviewCount,
  onOpenQuality,
}: {
  year?: number
  reviewCount?: number
  onOpenQuality?: () => void
}) {
  const [label, setLabel] = useState('Copy link')
  const progress = useScrollProgress()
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
        <span className="sample">
          <span className="live-dot" aria-hidden="true" />
          Sample company
        </span>
        {onOpenQuality && reviewCount !== undefined && (
          <button
            type="button"
            className={'health-pill' + (reviewCount > 0 ? ' has-flags' : '')}
            onClick={onOpenQuality}
          >
            {reviewCount > 0 ? (
              <ShieldAlert size={15} aria-hidden="true" />
            ) : (
              <ShieldCheck size={15} aria-hidden="true" />
            )}
            <span>
              {reviewCount > 0 ? `${reviewCount.toLocaleString('en-IN')} to review` : 'Verified'}
            </span>
          </button>
        )}
        <button
          className={'copy' + (label === 'Copied' ? ' copied' : '')}
          onClick={copy}
          aria-live="polite"
        >
          {label === 'Copied' ? <Check /> : <Link2 />}
          {label}
        </button>
      </div>
      <div
        className="scroll-progress"
        aria-hidden="true"
        style={{ transform: `scaleX(${progress})` }}
      />
    </header>
  )
}

function Summary({
  story,
  titles,
  selected,
  select,
}: {
  story: Story
  titles: Map<number, string>
  selected: number
  select: (year: number) => void
}) {
  const latest = story.years.at(-1)!
  const f = latest.financials
  const comparison = story.headlineComparison
  const pct = comparison?.revenueGrowthPct
  const deltaBadge = compactDelta(pct)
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
      <div className="summary-glow" aria-hidden="true" />
      <div className="summary-lead">
        <div className="summary-eyebrow">
          <span className="summary-chip">
            <Sparkles size={13} aria-hidden="true" />
            Executive snapshot
          </span>
          {deltaBadge && pct != null && (
            <span className={'delta-chip' + (pct < 0 ? ' down' : pct === 0 ? ' flat' : '')}>
              {pct > 0 ? (
                <ArrowUpRight size={14} aria-hidden="true" />
              ) : pct < 0 ? (
                <ArrowDownRight size={14} aria-hidden="true" />
              ) : (
                <Minus size={14} aria-hidden="true" />
              )}
              {deltaBadge} revenue
            </span>
          )}
        </div>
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
        <HeroSparkline years={story.years} selected={selected} select={select} />
      </div>
      <div className="metrics">
        <div className="metrics-head">
          <strong>FY {latest.label}</strong>
          <span className="metrics-tag">Latest filing year</span>
        </div>
        <dl className={metrics.some(([, value]) => value.length > 9) ? 'stacked' : ''}>
          {metrics.map(([name, value]) => (
            <div key={name} className={'metric-tile' + (name === 'Margin' ? ' has-ring' : '')}>
              <dt>{name}</dt>
              <dd>
                <span>{value}</span>
                {name === 'Margin' && <MarginRing pct={f?.marginPct} />}
              </dd>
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
  const [playing, setPlaying] = useState(false)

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

  useEffect(() => {
    if (!playing || years.length < 2) return
    const id = window.setInterval(() => {
      setYear((prev) => {
        const idx = years.findIndex((y) => y.year === prev)
        const nextIdx = idx + 1
        if (nextIdx >= years.length) {
          setPlaying(false)
          return prev
        }
        const nextYear = years[nextIdx]!.year
        history.replaceState(null, '', '#fy-' + nextYear)
        return nextYear
      })
      setExpanded(true)
    }, 1500)
    return () => window.clearInterval(id)
  }, [playing, years])

  const incorporation = years
    .flatMap((y) => y.filings)
    .find((f) => f.details.kind === 'incorporation')
  const reviewCount = story.findings.filter((f) => f.status === 'review').length
  const spanLabel =
    years.length > 1
      ? `${years.length.toLocaleString('en-IN')} FYs covered`
      : years.length === 1
        ? '1 FY covered'
        : null

  function select(year: number) {
    setPlaying(false)
    setYear(year)
    setExpanded(true)
    history.replaceState(null, '', '#fy-' + year)
  }

  function togglePlay() {
    if (years.length < 2) return
    if (!playing) {
      const idx = years.findIndex((y) => y.year === selected)
      if (idx === -1 || idx >= years.length - 1) {
        const firstYear = years[0]!.year
        setYear(firstYear)
        setExpanded(true)
        history.replaceState(null, '', '#fy-' + firstYear)
      }
      setPlaying(true)
    } else {
      setPlaying(false)
    }
  }

  const quality = () => {
    setPlaying(false)
    show({ kind: 'quality' })
  }
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' })
  return (
    <>
      <TopBar
        year={selected}
        reviewCount={years.length > 0 ? reviewCount : undefined}
        onOpenQuality={years.length > 0 ? quality : undefined}
      />
      <main className="wrap">
        <section className="identity">
          <div className="identity-copy">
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
            <p className="identity-meta">
              {incorporation && (
                <span className="meta-chip">
                  <CalendarDays size={15} aria-hidden="true" />
                  Incorporated {date(incorporation.filed)}
                </span>
              )}
              <span className="meta-chip">
                <FileStack size={15} aria-hidden="true" />
                {story.uniqueIds.toLocaleString('en-IN')}{' '}
                {story.findings.some((f) => f.code === 'invalid-row' || f.code === 'id-conflict')
                  ? 'distinct filing IDs'
                  : story.uniqueIds === 1
                    ? 'unique filing'
                    : 'unique filings'}
              </span>
              {spanLabel && <span className="meta-chip subtle">{spanLabel}</span>}
            </p>
          </div>
          <div className="identity-art" aria-hidden="true">
            <img src="/boxes.png" width="1942" height="809" alt="" />
          </div>
        </section>
        {years.length ? (
          <>
            <Summary story={story} titles={titles} selected={selected} select={select} />
            <StoryHighlights story={story} select={select} openQuality={quality} />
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
                quality={(year) => {
                  setPlaying(false)
                  show({ kind: 'quality', year })
                }}
                playing={playing}
                togglePlay={togglePlay}
              />
              <Timeline
                story={story}
                years={years}
                selected={selected}
                expanded={expanded}
                select={(year) => {
                  if (year === selected) {
                    setPlaying(false)
                    setExpanded(!expanded)
                  } else select(year)
                }}
                show={(p) => {
                  setPlaying(false)
                  show(p)
                }}
                titles={titles}
              />
            </div>
          </>
        ) : (
          <section className="empty" role="status">
            <span className="state-orb" aria-hidden="true">
              <FileQuestion size={34} />
            </span>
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

function LoadingSkeleton() {
  return (
    <section className="skeleton-shell" role="status" aria-label="Loading company filings…">
      <div className="skel skel-title" />
      <div className="skel skel-sub" />
      <div className="skel skel-hero" />
      <div className="skel-cols">
        <div className="skel skel-card" />
        <div className="skel skel-card" />
      </div>
      <span className="sr-only">Loading company filings…</span>
    </section>
  )
}

const root = createRoot(document.getElementById('root')!)
async function load() {
  root.render(
    <>
      <TopBar />
      <main className="wrap">
        <LoadingSkeleton />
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
          <section className="empty error-state" role="alert">
            <span className="state-orb error" aria-hidden="true">
              <FileWarning size={34} />
            </span>
            <h1>Unable to read filings</h1>
            <p>{result.message}</p>
            <button className="copy primary-btn" onClick={load}>
              <RefreshCw size={16} />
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
