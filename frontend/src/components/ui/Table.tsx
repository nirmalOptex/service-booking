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
    <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-xs">
      <table className="min-w-full text-sm">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.header} scope="col" className={clsx('px-5 pt-5 pb-3 text-left text-xs font-medium text-slate-400', c.className)}>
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
              className={clsx('group/row border-t border-slate-100 transition-colors duration-200 hover:bg-paper/70', onRowClick && 'cursor-pointer')}
            >
              {columns.map((c) => (
                <td key={c.header} className={clsx('whitespace-nowrap px-5 py-4 text-slate-700', c.className)}>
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
