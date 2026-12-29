import { useState } from 'react'
import { ArrowUpRight, TriangleAlert } from 'lucide-react'
import { exact, lakhs, money, percent, type Selection } from './story'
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

function Plot({ years, metric, selected, select }: { metric: Metric } & Selection) {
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
  return (
    <div className={'plot ' + metric}>
      <h3>{title} (₹ lakh)</h3>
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
              className="column"
              aria-pressed={active}
              onClick={() => select(y.year)}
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
                style={{ bottom: 'calc(' + top + '% + ' + (flag ? 32 : 10) + 'px)' }}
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
          {[...years].reverse().map((y) => (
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
              <td className={(y.financials?.profit ?? 0) < 0 ? 'negative' : ''}>
                {lakhs(y.financials?.profit)}
              </td>
              <td>{percent(y.financials?.marginPct)}</td>
            </tr>
          ))}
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

export function Financials(props: Selection & { quality: (year?: number) => void }) {
  const [chart, setChart] = useState(true)
  const { years, selected, quality } = props
  const flagged = years.filter((y) => y.financials?.unitReview)
  const issue = flagged.find((y) => y.year === selected) ?? flagged[0]
  const gaps = years.filter((y) => y.financials?.revenue == null || y.financials.profit == null)
  const index = years.findIndex((y) => y.year === selected)
  const start = Math.max(0, Math.min(index - 4, years.length - 9))
  const shown = years.slice(start, start + 9)
  return (
    <section id="financials">
      <div className="section-head">
        <h2>Financial performance</h2>
        <div className="switch">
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
          <Plot {...props} years={shown} metric="revenue" />
          <Plot {...props} years={shown} metric="profit" />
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
      <div className={'notice' + (issue ? ' amber' : '')}>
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
