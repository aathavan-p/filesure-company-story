import { createRoot } from 'react-dom/client'
import json from './data/filings.json?raw'
import { parseFilings } from './domain/processFilings'
import './style.css'

const result = parseFilings(json)
const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
function rupees(value?: number | null) {
  return value == null ? '—' : money.format(value)
}

function Preview() {
  if (result.status === 'invalid')
    return (
      <main>
        <h1>Unable to read the filings</h1>
        <p>{result.message}</p>
      </main>
    )
  const { company, years, findings, sources, uniqueIds } = result
  return (
    <main>
      <header>
        FileSure <span>Filing review</span>
      </header>
      <h1>{company}</h1>
      <p>{result.note}</p>
      <p>
        {sources.length} records · {uniqueIds} distinct IDs · {years.length} financial years
      </p>
      {years.length === 0 ? (
        <p>
          {result.status === 'empty'
            ? 'No filings supplied.'
            : 'No usable filings. Review the source records below.'}
        </p>
      ) : (
        <>
          <h2>Financial history</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Revenue</th>
                  <th>Profit</th>
                  <th>Margin</th>
                  <th>Accounts</th>
                </tr>
              </thead>
              <tbody>
                {[...years].reverse().map(({ year, label, financials: f, filings }) => (
                  <tr key={year} className={f?.unitReview ? 'warning' : ''}>
                    <th scope="row">{label}</th>
                    <td>{rupees(f?.revenue)}</td>
                    <td>{rupees(f?.profit)}</td>
                    <td>{f?.marginPct == null ? '—' : f.marginPct.toFixed(2) + '%'}</td>
                    <td>
                      {f?.sourceId ??
                        (filings.some((item) => item.form === 'Accounts')
                          ? 'Conflicting'
                          : 'Unavailable')}
                      {f?.revised ? ' · Revised' : ''}
                      {f?.unitReview ? ' · Check unit' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <h2>Filing notes</h2>
      {!findings.length && <p>No issues detected in the supplied records.</p>}
      {findings.map((finding, i) => (
        <details key={i}>
          <summary>
            {finding.years.map((y) => y + '–' + String(y + 1).slice(-2)).join(', ')}{' '}
            {finding.message}
          </summary>
          <p>{finding.handling}</p>
          {finding.rows.map((row) => (
            <pre key={row}>
              Row {row}
              {'\n'}
              {JSON.stringify(sources[row - 1], null, 2)}
            </pre>
          ))}
        </details>
      ))}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Preview />)
