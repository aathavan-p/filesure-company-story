import { useLayoutEffect, useRef } from 'react'
import { CheckCircle2, ChevronDown, TriangleAlert, X } from 'lucide-react'
import type { Filing } from '../domain/types'
import { date, fy, labels, money, type Story } from './story'
import { Paged } from './Paged'

export type Panel = { kind: 'quality'; year?: number } | { kind: 'source'; filing: Filing }

function Records({ rows, sources }: { rows: number[]; sources: unknown[] }) {
  return (
    <>
      <Paged items={rows} label="Source records">
        {(row) => (
          <details className="raw" key={row}>
            <summary>
              Source row {row} · {sourceName(sources[row - 1])}
            </summary>
            <pre>{JSON.stringify(sources[row - 1], null, 2)}</pre>
          </details>
        )}
      </Paged>
    </>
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
  const findings = [...review, ...story.findings.filter((f) => f.status === 'explained')]
  if (panel.kind === 'quality' && panel.year !== undefined) {
    const year = panel.year
    findings.sort((a, b) => Number(b.years.includes(year)) - Number(a.years.includes(year)))
  }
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
          <h2 id="panel-title">
            {panel.kind === 'quality'
              ? 'Data quality'
              : 'Filing ' +
                (panel.filing.id.length > 26
                  ? panel.filing.id.slice(0, 23) + '…'
                  : panel.filing.id)}
          </h2>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </header>
        {panel.kind === 'source' ? (
          <>
            <h3>
              {panel.filing.form} · FY {fy(panel.filing.year)}
            </h3>
            <p>Filed {date(panel.filing.filed)}</p>
            <Paged items={panel.filing.rows} label="Source records" size={5}>
              {(row) => <pre key={row}>{JSON.stringify(story.sources[row - 1], null, 2)}</pre>}
            </Paged>
          </>
        ) : (
          <>
            <p>
              {story.sources.length.toLocaleString('en-IN')}{' '}
              {story.sources.length === 1 ? 'record' : 'records'} ·{' '}
              {story.uniqueIds.toLocaleString('en-IN')} distinct{' '}
              {story.uniqueIds === 1 ? 'ID' : 'IDs'} · {review.length.toLocaleString('en-IN')} for
              review
            </p>
            {findings.length === 0 && <p>No issues detected in the supplied filings.</p>}
            <Paged items={findings} label="Filing notes">
              {(f, i) => (
                <details
                  className="finding"
                  key={i}
                  open={panel.year !== undefined ? f.years.includes(panel.year) : i === 0}
                >
                  <summary>
                    {f.status === 'review' ? (
                      <TriangleAlert color="#ad6000" />
                    ) : (
                      <CheckCircle2 color="#00705d" />
                    )}
                    <span>
                      {labels[f.code]}
                      <small>
                        {f.years.map((y) => 'FY ' + fy(y) + ' · ')}
                        {f.status === 'review' ? 'Needs review' : 'Explained'}
                      </small>
                    </span>
                    <ChevronDown />
                  </summary>
                  <p>{f.message}</p>
                  {f.code === 'possible-unit-error' && (
                    <dl className="comparison">
                      {story.years
                        .filter((y) => Math.abs(y.year - f.years[0]!) <= 1)
                        .map((y) => (
                          <div key={y.year}>
                            <dt>FY {y.label}</dt>
                            <dd>{money(y.financials?.revenue)}</dd>
                          </div>
                        ))}
                    </dl>
                  )}
                  <p>
                    <strong>How we handled it</strong>
                    <br />
                    {f.handling}
                  </p>
                  <Records rows={f.rows} sources={story.sources} />
                </details>
              )}
            </Paged>
          </>
        )}
        <p className="muted">{story.note}</p>
      </div>
    </dialog>
  )
}
