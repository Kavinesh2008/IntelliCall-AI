import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginationMeta } from '../../types/api';
import { Button } from './Button';

export const Pagination: React.FC<{
  meta?: PaginationMeta;
  onPageChange: (page: number) => void;
}> = ({ meta, onPageChange }) => {
  if (!meta || meta.total <= 0) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/60/20 pt-4 text-sm text-[#A5B4C8]">
      <span>
        Showing page <strong className="text-[#F8FAFC]">{meta.page}</strong> of{' '}
        <strong className="text-[#F8FAFC]">{meta.totalPages}</strong> ({meta.total} records)
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
          leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
};
