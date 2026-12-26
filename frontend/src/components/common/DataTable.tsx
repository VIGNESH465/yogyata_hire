import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export interface Column<T> {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  emptyState?: ReactNode;
  /** Optional stacked card renderer for small screens. */
  renderMobileCard?: (row: T) => ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  emptyState,
  renderMobileCard,
}: DataTableProps<T>) {
  if (!data.length) {
    return <>{emptyState ?? null}</>;
  }

  return (
    <div className="yg-card overflow-hidden">
      {renderMobileCard && (
        <div className="space-y-3 p-3 md:hidden">
          {data.map((row) => (
            <div key={rowKey(row)} className="rounded-xl border border-brand-100 bg-white p-4">
              {renderMobileCard(row)}
            </div>
          ))}
        </div>
      )}
      <div className={cn('yg-scroll-thin overflow-x-auto', renderMobileCard && 'hidden md:block')}>
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead>
            <tr className="border-b border-brand-100 bg-brand-50/70">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-brand-900/60',
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-100/80">
            {data.map((row) => (
              <tr key={rowKey(row)} className="transition-colors hover:bg-brand-50/40">
                {columns.map((col) => (
                  <td key={col.key} className={cn('px-5 py-4 align-middle', col.className)}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
