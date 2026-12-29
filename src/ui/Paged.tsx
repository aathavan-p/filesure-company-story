import { type ReactNode, useState } from 'react'

// Only mount the current page. Each option describes the source range on that page.
export function Paged<T>({
  items,
  label,
  children,
  size = 20,
}: {
  items: T[]
  label: string
  children: (item: T, i: number) => ReactNode
  size?: number
}) {
  const [index, setIndex] = useState(0)
  const start = index * size
  if (items.length <= size) return <>{items.map(children)}</>
  return (
    <>
      <label className="pager">
        {label}
        <select value={index} onChange={(event) => setIndex(Number(event.target.value))}>
          {Array.from({ length: Math.ceil(items.length / size) }, (_, i) => (
            <option key={i} value={i}>
              {i * size + 1}–{Math.min((i + 1) * size, items.length)} of {items.length}
            </option>
          ))}
        </select>
      </label>
      {items.slice(start, start + size).map((item, i) => children(item, start + i))}
    </>
  )
}
