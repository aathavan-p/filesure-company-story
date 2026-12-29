import { useState, type CSSProperties } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  TriangleAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { compactDelta, exact, lakhs, money, percent, type Selection } from './story'
import type { StoryYear } from '../domain/types'

type Metric = 'revenue' | 'profit'

function scale(values: number[]) {
  const high = Math.max(...values, 0)
  const low = Math.min(...values, 0)
  const rough = (high - low || 6) / (low < 0 ? 8 : 6)
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 2.5, 5, 10].find((n) => n * power >= rough) ?? 10) * power
  const min = Math.floor(low / step)
  const max = high || low ? Math.ceil(high / step) : 6
  const ticks = Array.from({ length: max - min + 1 }, (_, i) => (min + i) * step)
  const position = (v: number) => (100 * (v / step - min)) / (max - min)
  return { ticks, position }
}

export function Warning() {
  return (
    <TriangleAlert
      className="warn"
      size={20}
      fill="#f4a009"
      stroke="white"
      aria-label="Needs review"
    />
  )
}

function Plot({
  years,
  metric,
  selected,
  select,
  hovered,
  setHovered,
}: {
  metric: Metric
  hovered: number | null
  setHovered: (year: number | null) => void
} & Selection) {
  const values = years.map((y) => (y.financials?.[metric] ?? 0) / 100000)
  const { ticks, position } = scale(values)
  const zero = position(0)
  const title = metric === 'profit' ? 'Profit' : 'Revenue'
  if (!years.some((y) => y.financials?.[metric] != null))
    return (
      <div className="no-data">
        <h3>{title} unavailable</h3>
        <p>No usable {metric} figures for these years.</p>
      </div>
    )
  const activeYear = years.find((y) => y.year === (hovered ?? selected))
  const activeVal = activeYear?.financials?.[metric]
  return (
    <div
      className={'plot ' + metric}
      onMouseLeave={() => setHovered(null)}
    >
      <div className="plot-head">
        <h3>{title} (₹ lakh)</h3>
        {activeYear && (
          <span className="plot-readout" aria-hidden="true">
            FY {activeYear.label}:{' '}
            <strong className={(activeVal ?? 0) < 0 ? 'negative' : ''}>
              {activeVal == null ? 'N/A' : money(activeVal)}
            </strong>
          </span>
        )}
      </div>
      <div className="bars" role="group" aria-label={title + ' by financial year'}>
        {ticks.map((t) => (
          <div
            aria-hidden="true"
            key={t}
            style={{ bottom: position(t) + '%' }}
            className={t === 0 ? 'grid zero' : 'grid'}
          >
            <span>
              {Math.abs(t) >= 10000 || (Math.abs(t) > 0 && Math.abs(t) < 0.01)
                ? t.toExponential(1)
                : Number(t.toPrecision(5)).toLocaleString('en-IN', { maximumFractionDigits: 6 })}
            </span>
          </div>
        ))}
        {years.map((y, i) => {
          const value = values[i]!
          const raw = y.financials?.[metric]
          const missing = raw == null
          const flag = y.financials?.unitReview
          const active = selected === y.year
          const isHovered = hovered === y.year
          const top = position(Math.max(0, value))
          const bottom = position(Math.min(0, value))
          const tooltip = missing
            ? 'N/A'
            : Math.abs(value) > 0 && Math.abs(value) < 0.01
              ? exact(raw)
              : lakhs(raw)
          const tag = tooltip.length > 10 ? value.toExponential(2) : tooltip
          const tick = '’' + y.label.slice(-2)
          return (
            <button
              key={y.year}
              type="button"
              className={'column' + (isHovered ? ' synced-hover' : '')}
              aria-pressed={active}
              onClick={() => select(y.year)}
              onMouseEnter={() => setHovered(y.year)}
              onFocus={() => setHovered(y.year)}
              onBlur={() => setHovered(null)}
              aria-label={
                'FY ' +
                y.label +
                ' ' +
                title +
                ' ' +
                exact(raw) +
                (flag ? ', check unit' : '') +
                ' · ' +
                tag +
                ' ' +
                tick
              }
              title={'FY ' + y.label + ' · ' + exact(raw)}
            >
              {missing ? (
                <span className="bar hatch" />
              ) : (
                <span
                  className={'bar' + (value < 0 ? ' loss' : '')}
                  style={{
                    bottom: bottom + '%',
                    height: Math.abs(position(value) - zero) + '%',
                    minHeight: value !== 0 ? 2 : 0,
                  }}
                />
              )}
              {flag && (
                <span className="flag" style={{ bottom: top + '%' }}>
                  <Warning />
                </span>
              )}
              <span
                className="callout"
                style={{ bottom: 'calc(' + top + '% + ' + (flag ? 34 : 11) + 'px)' }}
              >
                {tag}
              </span>
              <span className="tick">{tick}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Table({ years, selected, select }: Selection) {
  const maxAbsMargin = Math.max(
    ...years.map((y) => Math.abs(y.financials?.marginPct ?? 0)),
    1,
  )
  return (
    <div className="tablebox" role="region" aria-label="Scrollable financial history" tabIndex={0}>
      <table aria-label="Financial figures by year">
        <thead>
          <tr>
            <th>FY</th>
            <th>Revenue (₹ lakh)</th>
            <th>Profit (₹ lakh)</th>
            <th>Margin</th>
          </tr>
        </thead>
        <tbody>
          {[...years].reverse().map((y) => {
            const margin = y.financials?.marginPct
            const barWidth =
              margin != null && Number.isFinite(margin)
                ? Math.min(100, (Math.abs(margin) / maxAbsMargin) * 85)
                : 0
            return (
              <tr
                key={y.year}
                className={selected === y.year ? 'chosen' : ''}
                onClick={() => select(y.year)}
              >
                <th scope="row">
                  <button aria-pressed={selected === y.year}>
                    {y.label}
                    {y.financials?.unitReview && <Warning />}
                  </button>
                </th>
                <td>{lakhs(y.financials?.revenue)}</td>
                <td className={(y.financials?.profit ?? 0) < 0 ? 'negative' : 'positive-num'}>
                  {lakhs(y.financials?.profit)}
                </td>
                <td
                  className={
                    margin == null
                      ? ''
                      : margin < 0
                        ? 'margin-cell neg'
                        : 'margin-cell pos'
                  }
                  style={{ '--margin-w': barWidth + '%' } as CSSProperties}
                >
                  {percent(margin)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function unitNote(y: StoryYear) {
  return (
    'FY ' +
    y.label +
    ' revenue was filed as ' +
    money(y.financials?.revenue, true) +
    '. The unit needs verification.'
  )
}

export function Financials(
  props: Selection & {
    quality: (year?: number) => void
    playing: boolean
    togglePlay: () => void
  },
) {
  const [chart, setChart] = useState(true)
  const [hovered, setHovered] = useState<number | null>(null)
  const { years, selected, select, quality, playing, togglePlay } = props
  const flagged = years.filter((y) => y.financials?.unitReview)
  const issue = flagged.find((y) => y.year === selected) ?? flagged[0]
  const gaps = years.filter((y) => y.financials?.revenue == null || y.financials.profit == null)
  const index = Math.max(
    0,
    years.findIndex((y) => y.year === selected),
  )
  const start = Math.max(0, Math.min(index - 4, years.length - 9))
  const shown = years.slice(start, start + 9)
  const current = years[index]
  const revYoY = compactDelta(current?.yoy?.revenueGrowthPct)
  const canStepPrev = index > 0
  const canStepNext = index < years.length - 1

  return (
    <section id="financials" className="surface-card">
      <div className="section-head">
        <div>
          <span className="section-eyebrow">Performance</span>
          <h2>Financial performance</h2>
        </div>
        <div className="switch" role="group" aria-label="View mode">
          {['Chart', 'Table'].map((label, i) => (
            <button
              key={label}
              aria-pressed={chart === (i === 0)}
              onClick={() => setChart(i === 0)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {years.length > 1 && current && (
        <div className="focus-strip" aria-label="Selected year controls">
          <div className="focus-year">
            <span className="focus-dot" aria-hidden="true" />
            <strong>FY {current.label}</strong>
            {revYoY && current.yoy?.revenueGrowthPct != null && (
              <span
                className={
                  'yoy-pill' +
                  (current.yoy.revenueGrowthPct < 0
                    ? ' neg'
                    : current.yoy.revenueGrowthPct === 0
                      ? ' flat'
                      : '')
                }
              >
                {current.yoy.revenueGrowthPct > 0 ? (
                  <TrendingUp size={13} aria-hidden="true" />
                ) : current.yoy.revenueGrowthPct < 0 ? (
                  <TrendingDown size={13} aria-hidden="true" />
                ) : null}
                {revYoY} YoY
              </span>
            )}
            {current.financials?.unitReview && (
              <span className="yoy-pill warn-pill">Check unit</span>
            )}
          </div>
          <div className="playback-controls">
            <button
              type="button"
              className="step-btn"
              disabled={!canStepPrev}
              onClick={() => canStepPrev && select(years[index - 1]!.year)}
              aria-label="Previous financial year"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={'play-btn' + (playing ? ' is-playing' : '')}
              onClick={togglePlay}
              aria-pressed={playing}
            >
              {playing ? (
                <>
                  <Pause size={14} aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play size={14} aria-hidden="true" />
                  Play story
                </>
              )}
            </button>
            <button
              type="button"
              className="step-btn"
              disabled={!canStepNext}
              onClick={() => canStepNext && select(years[index + 1]!.year)}
              aria-label="Next financial year"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {chart && years.length > 9 && (
        <label className="year-picker">
          Show year{' '}
          <select value={selected} onChange={(e) => props.select(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y.year} value={y.year}>
                {y.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {chart ? (
        <>
          <Plot
            {...props}
            years={shown}
            metric="revenue"
            hovered={hovered}
            setHovered={setHovered}
          />
          <Plot
            {...props}
            years={shown}
            metric="profit"
            hovered={hovered}
            setHovered={setHovered}
          />
        </>
      ) : (
        <Table {...props} />
      )}
      <div className="legend">
        {gaps.length > 0 && (
          <span>
            <i className="hatch" />
            {gaps.length === 1
              ? 'FY ' +
                gaps[0]!.label +
                (gaps[0]!.filings.some((item) => item.form === 'Accounts')
                  ? ' · Missing figures'
                  : ' · No accounts')
              : 'Incomplete figures for ' + gaps.length + ' years'}
          </span>
        )}
        {issue && (
          <span>
            <Warning />
            FY {issue.label} · Check unit
          </span>
        )}
      </div>
      <div className={'notice' + (issue ? ' amber' : ' calm')}>
        {issue && (
          <>
            <Warning />
            <span>{unitNote(issue)}</span>
          </>
        )}
        <button className="text-link" onClick={() => quality(issue?.year)}>
          Review filing notes <ArrowUpRight size={17} />
        </button>
      </div>
    </section>
  )
}
