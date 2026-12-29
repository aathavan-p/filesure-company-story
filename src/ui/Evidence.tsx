import { useLayoutEffect, useRef, useState } from 'react'
import { Check, CheckCircle2, ChevronDown, Copy, TriangleAlert, X } from 'lucide-react'
import type { Filing } from '../domain/types'
import { date, fy, labels, money, type Story } from './story'
import { Paged } from './Paged'

export type Panel = { kind: 'quality'; year?: number } | { kind: 'source'; filing: Filing }

function JsonBlock({ data }: { data: unknown }) {
  const [copied, setCopied] = useState(false)
  const text = JSON.stringify(data, null, 2)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* ignore clipboard refusal */
    }
  }
  return (
    <div className="json-shell">
      <div className="json-bar">
        <span>JSON</span>
        <button type="button" className="json-copy" onClick={copy}>
          {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre>{text}</pre>
    </div>
  )
}

function Records({ rows, sources }: { rows: number[]; sources: unknown[] }) {
  return (
    <Paged items={rows} label="Source records">
      {(row) => (
        <details className="raw" key={row}>
          <summary>
            Source row {row} · {sourceName(sources[row - 1])}
          </summary>
          <JsonBlock data={sources[row - 1]} />
        </details>
      )}
    </Paged>
  )
}

function sourceName(source: unknown) {
  const id = (source as { id?: unknown } | null)?.id
  return typeof id === 'string' ? id : 'No valid ID'
}

export function Evidence({
  story,
  panel,
  close,
}: {
  story: Story
  panel: Panel
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [filter, setFilter] = useState<'all' | 'review' | 'explained'>('all')
  useLayoutEffect(() => {
    const node = dialog.current!
    const opener = document.activeElement
    node.showModal()
    return () => {
      node.close()
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [])
  const review = story.findings.filter((f) => f.status === 'review')
  const explained = story.findings.filter((f) => f.status === 'explained')
  const allFindings = [...review, ...explained]
  if (panel.kind === 'quality' && panel.year !== undefined) {
    const year = panel.year
    allFindings.sort((a, b) => Number(b.years.includes(year)) - Number(a.years.includes(year)))
  }
  const findings =
    filter === 'all'
      ? allFindings
      : allFindings.filter((f) => f.status === filter)
  const totalFindings = allFindings.length
  const explainedPct = totalFindings ? Math.round((explained.length / totalFindings) * 100) : 100
  return (
    <dialog
      aria-labelledby="panel-title"
      ref={dialog}
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="panel">
        <header>
          <div>
            <span className="section-eyebrow">
              {panel.kind === 'quality' ? 'Audit trail' : 'Original record'}
            </span>
            <h2 id="panel-title">
              {panel.kind === 'quality'
                ? 'Data quality'
                : 'Filing ' +
                  (panel.filing.id.length > 26
                    ? panel.filing.id.slice(0, 23) + '…'
                    : panel.filing.id)}
            </h2>
          </div>
          <button onClick={close} aria-label="Close">
            <X size={20} />
          </button>
        </header>
        {panel.kind === 'source' ? (
          <>
            <div className="source-meta">
              <h3>
                {panel.filing.form} · FY {fy(panel.filing.year)}
              </h3>
              <p>Filed {date(panel.filing.filed)}</p>
            </div>
            <Paged items={panel.filing.rows} label="Source records" size={5}>
              {(row) => <JsonBlock key={row} data={story.sources[row - 1]} />}
            </Paged>
          </>
        ) : (
          <>
            <div className="health-grid" aria-label="Data summary">
              <div className="health-kpi">
                <span>Records</span>
                <strong>{story.sources.length.toLocaleString('en-IN')}</strong>
              </div>
              <div className="health-kpi">
                <span>Distinct IDs</span>
                <strong>{story.uniqueIds.toLocaleString('en-IN')}</strong>
              </div>
              <div className={'health-kpi' + (review.length > 0 ? ' amber-kpi' : ' ok-kpi')}>
                <span>For review</span>
                <strong>{review.length.toLocaleString('en-IN')}</strong>
              </div>
            </div>
            <p className="sr-only">
              {story.sources.length.toLocaleString('en-IN')}{' '}
              {story.sources.length === 1 ? 'record' : 'records'} ·{' '}
              {story.uniqueIds.toLocaleString('en-IN')} distinct{' '}
              {story.uniqueIds === 1 ? 'ID' : 'IDs'} · {review.length.toLocaleString('en-IN')} for
              review
            </p>
            {totalFindings > 0 && (
              <>
                <div className="health-bar" aria-hidden="true">
                  <span
                    className="health-bar-ok"
                    style={{ width: explainedPct + '%' }}
                  />
                  <span
                    className="health-bar-warn"
                    style={{ width: 100 - explainedPct + '%' }}
                  />
                </div>
                <div className="filter-pills" role="group" aria-label="Filter filing notes">
                  {(
                    [
                      ['all', `All (${totalFindings})`],
                      ['review', `Needs review (${review.length})`],
                      ['explained', `Explained (${explained.length})`],
                    ] as const
                  ).map(([key, text]) => (
                    <button
                      key={key}
                      type="button"
                      className={'filter-pill' + (filter === key ? ' active' : '')}
                      aria-pressed={filter === key}
                      onClick={() => setFilter(key)}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </>
            )}
            {findings.length === 0 && (
              <p className="no-findings">
                {totalFindings === 0
                  ? 'No issues detected in the supplied filings.'
                  : 'No findings match this filter.'}
              </p>
            )}
            <Paged items={findings} label="Filing notes">
              {(f, i) => {
                const compareYears =
                  f.code === 'possible-unit-error'
                    ? story.years.filter((y) => Math.abs(y.year - f.years[0]!) <= 1)
                    : []
                const maxCmp = Math.max(
                  ...compareYears.map((y) => Math.max(0, y.financials?.revenue ?? 0)),
                  1,
                )
                return (
                  <details
                    className={'finding status-' + f.status}
                    key={i}
                    open={panel.year !== undefined ? f.years.includes(panel.year) : i === 0}
                  >
                    <summary>
                      <span className={'finding-icon ' + f.status} aria-hidden="true">
                        {f.status === 'review' ? (
                          <TriangleAlert size={17} />
                        ) : (
                          <CheckCircle2 size={17} />
                        )}
                      </span>
                      <span>
                        {labels[f.code]}
                        <small>
                          {f.years.map((y) => 'FY ' + fy(y) + ' · ')}
                          {f.status === 'review' ? 'Needs review' : 'Explained'}
                        </small>
                      </span>
                      <ChevronDown size={18} />
                    </summary>
                    <p>{f.message}</p>
                    {f.code === 'possible-unit-error' && (
                      <dl className="comparison">
                        {compareYears.map((y) => {
                          const isFlagged = y.year === f.years[0]
                          const pctBar = Math.max(
                            4,
                            Math.round((Math.max(0, y.financials?.revenue ?? 0) / maxCmp) * 100),
                          )
                          return (
                            <div key={y.year} className={isFlagged ? 'cmp-flag' : ''}>
                              <dt>FY {y.label}</dt>
                              <dd>{money(y.financials?.revenue)}</dd>
                              <span className="cmp-track" aria-hidden="true">
                                <span
                                  className="cmp-fill"
                                  style={{ width: pctBar + '%' }}
                                />
                              </span>
                            </div>
                          )
                        })}
                      </dl>
                    )}
                    <div className="handling-box">
                      <strong>How we handled it</strong>
                      <p>{f.handling}</p>
                    </div>
                    <Records rows={f.rows} sources={story.sources} />
                  </details>
                )
              }}
            </Paged>
          </>
        )}
        <p className="muted drawer-note">{story.note}</p>
      </div>
    </dialog>
  )
}
