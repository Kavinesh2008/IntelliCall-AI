import React from 'react';
import { Card } from './Card';
import { cn } from '../../utils/cn';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  highlight?: boolean;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  highlight = false,
  className,
}) => (
  <Card
    className={cn(
      'relative overflow-hidden transition-colors hover:border-white/15',
      highlight && 'border-[#00C878]/30 bg-gradient-to-br from-[#101714] to-[#0D1E17]',
      className
    )}
  >
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#9BAAA2]">{title}</p>
        <p className="mt-2 font-display text-2xl font-bold tracking-tight text-[#F5F8F6]">
          {value}
        </p>
        {subtitle && <p className="mt-1 truncate text-xs text-[#9BAAA2]">{subtitle}</p>}
      </div>
      <div
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
          highlight
            ? 'border-[#00C878]/30 bg-[#00C878]/15 text-[#20E58B]'
            : 'border-white/10 bg-[#151E19] text-[#9BAAA2]'
        )}
      >
        {icon}
      </div>
    </div>
  </Card>
);
