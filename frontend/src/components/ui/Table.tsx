import clsx from 'clsx'
import type { CSSProperties, ReactNode } from 'react'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  className?: string
}

interface Props<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string | number
  onRowClick?: (row: T) => void
}

export function Table<T>({ columns, rows, rowKey, onRowClick }: Props<T>) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-2">
      <table className="min-w-full border-separate border-spacing-y-2 text-sm">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.header} scope="col" className={clsx('px-5 pb-1 text-left text-xs font-medium text-slate-400', c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="stagger">
          {rows.map((row, i) => (
            <tr
              key={rowKey(row)}
              style={{ '--i': i } as CSSProperties}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={clsx('group/row transition-transform duration-300 ease-(--ease-out-expo) hover:-translate-y-0.5', onRowClick && 'cursor-pointer')}
            >
              {columns.map((c) => (
                <td key={c.header} className={clsx('border-y border-slate-200/70 bg-white px-5 py-4 whitespace-nowrap text-slate-700 transition-[background-color,border-color] duration-300 first:rounded-l-2xl first:border-l last:rounded-r-2xl last:border-r group-hover/row:border-ink/30', c.className)}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
