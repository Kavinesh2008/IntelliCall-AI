import React from 'react';
import { cn } from '../../utils/cn';

export const PageHeader: React.FC<{
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}> = ({ eyebrow, title, description, actions, className }) => (
  <div className={cn('flex flex-wrap items-center justify-between gap-4', className)}>
    <div>
      {eyebrow && (
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#3B6FF5]">
          {eyebrow}
        </p>
      )}
      <h1 className="mt-0.5 font-display text-[28px] font-extrabold tracking-tight text-[#F8FAFC] sm:text-[32px]">
        {title}
      </h1>
      {description && (
        <p className="mt-1 text-[15px] font-medium text-[#A5B4C8] sm:text-base">{description}</p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);
