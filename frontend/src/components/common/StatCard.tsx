import React from 'react';
import { cn } from '../../utils/cn';

export type StatAccent = 'violet' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'blue' | 'pink';

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: string;
  icon: React.ReactNode;
  highlight?: boolean;
  accent?: StatAccent;
  sparkline?: number[];
  className?: string;
}

const ACCENT_MAP: Record<
  StatAccent,
  { card: string; icon: string; stroke: string }
> = {
  blue: {
    card: 'bg-gradient-to-br from-[#EDF3FA]/95 via-[#E1EBF5]/90 to-[#D3E1EE]/90 border-white/80',
    icon: 'bg-gradient-to-br from-[#3B6FF5] to-[#2563EB] text-white shadow-[0_6px_16px_rgba(59,111,245,0.35)]',
    stroke: '#3B6FF5',
  },
  cyan: {
    card: 'bg-gradient-to-br from-[#E7F6FA]/95 via-[#D9EEF5]/90 to-[#CBE6F0]/90 border-white/80',
    icon: 'bg-[#1F2A37] text-[#22D3EE] cyan-glow-ring',
    stroke: '#0891B2',
  },
  violet: {
    card: 'bg-gradient-to-br from-[#EFEFFB]/95 via-[#E3E2F7]/90 to-[#D6D4F2]/90 border-white/80',
    icon: 'bg-gradient-to-br from-[#7C6FF6] to-[#5B4CE6] text-white shadow-[0_6px_16px_rgba(124,111,246,0.32)]',
    stroke: '#7C6FF6',
  },
  emerald: {
    card: 'bg-gradient-to-br from-[#E8F6F0]/95 via-[#D7EFE5]/90 to-[#C8E7DA]/90 border-white/80',
    icon: 'bg-gradient-to-br from-[#10B981] to-[#059669] text-white shadow-[0_6px_16px_rgba(16,185,129,0.3)]',
    stroke: '#10B981',
  },
  amber: {
    card: 'bg-gradient-to-br from-[#FAF3E6]/95 via-[#F5E8D0]/90 to-[#EFE0C0]/90 border-white/80',
    icon: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white shadow-[0_6px_16px_rgba(245,158,11,0.3)]',
    stroke: '#D97706',
  },
  rose: {
    card: 'bg-gradient-to-br from-[#FAEBEE]/95 via-[#F4DCE1]/90 to-[#EED0D6]/90 border-white/80',
    icon: 'bg-gradient-to-br from-[#F43F5E] to-[#E11D48] text-white shadow-[0_6px_16px_rgba(244,63,94,0.3)]',
    stroke: '#E11D48',
  },
  pink: {
    card: 'bg-gradient-to-br from-[#F7EBF8]/95 via-[#EEDCF2]/90 to-[#E5CEEB]/90 border-white/80',
    icon: 'bg-gradient-to-br from-[#EC4899] to-[#DB2777] text-white shadow-[0_6px_16px_rgba(236,72,153,0.3)]',
    stroke: '#DB2777',
  },
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  highlight = false,
  accent,
  sparkline,
  className,
}) => {
  const chosenAccent: StatAccent = accent || (highlight ? 'blue' : 'cyan');
  const style = ACCENT_MAP[chosenAccent];

  const sparkPoints =
    sparkline && sparkline.length >= 2
      ? (() => {
          const max = Math.max(...sparkline, 1);
          const min = Math.min(...sparkline, 0);
          const span = Math.max(max - min, 1);
          return sparkline
            .map((v, i) => {
              const x = (i / (sparkline.length - 1)) * 72;
              const y = 24 - ((v - min) / span) * 20;
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(' ');
        })()
      : null;

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-3xl border p-5 sm:p-6 shadow-[10px_14px_28px_rgba(28,44,62,0.16),-5px_-5px_16px_rgba(255,255,255,0.72)] transition-all duration-300 hover:-translate-y-1',
        style.card,
        className
      )}
    >
      <div className="flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-3">
          <div
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl',
              style.icon
            )}
          >
            {icon}
          </div>
          {sparkPoints && (
            <svg width="74" height="26" viewBox="0 0 74 26" className="shrink-0 opacity-90" aria-hidden="true">
              <polyline
                fill="none"
                stroke={style.stroke}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={sparkPoints}
              />
            </svg>
          )}
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#A5B4C8]">{title}</p>
          <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-[34px]">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 truncate text-[13px] font-medium text-[#A5B4C8]">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
};
