import React from 'react';
import { SkeletonBlock } from './LoadingSkeleton';

export interface ColumnDef<T> {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  emptyState,
  onRowClick,
}: {
  data: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyState?: React.ReactNode;
  onRowClick?: (row: T) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-2.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <SkeletonBlock key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className="neu-inset overflow-x-auto rounded-2xl p-1">
      <table className="w-full min-w-[680px] border-collapse text-left text-[15px]">
        <thead>
          <tr className="border-b border-slate-700/60/20 bg-[#BCCBD9]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-3.5 text-[13px] font-bold uppercase tracking-[0.06em] text-[#1E293B] ${col.className || ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#334155]/15">
          {data.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={() => onRowClick?.(row)}
              className={`bg-[#D7E2EC]/85 transition-colors hover:bg-[#E2EAF2] ${
                onRowClick ? 'cursor-pointer' : ''
              }`}
            >
              {columns.map((col) => (
                <td key={col.key} className={`px-4 py-4 align-middle text-[#F8FAFC] ${col.className || ''}`}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
