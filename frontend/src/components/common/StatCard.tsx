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
  { card: string; icon: string; stroke: string; glow: string }
> = {
  cyan: {
    card: 'bg-gradient-to-br from-[#12263E] via-[#111D30] to-[#0E2938] border-[#38BDF8]/30',
    icon: 'bg-[#38BDF8]/15 border-[#38BDF8]/35 text-[#38BDF8]',
    stroke: '#38BDF8',
    glow: 'hover:border-[#38BDF8]/55 hover:shadow-[0_14px_36px_rgba(56,189,248,0.16)]',
  },
  violet: {
    card: 'bg-gradient-to-br from-[#1C1F3E] via-[#111D30] to-[#1E1A3B] border-[#9275F5]/35',
    icon: 'bg-[#9275F5]/18 border-[#9275F5]/40 text-[#B49FFF]',
    stroke: '#9275F5',
    glow: 'hover:border-[#9275F5]/60 hover:shadow-[0_14px_36px_rgba(146,117,245,0.18)]',
  },
  emerald: {
    card: 'bg-gradient-to-br from-[#102930] via-[#111D30] to-[#0F2A26] border-[#23C6B7]/30',
    icon: 'bg-[#23C6B7]/15 border-[#23C6B7]/35 text-[#23C6B7]',
    stroke: '#23C6B7',
    glow: 'hover:border-[#23C6B7]/55 hover:shadow-[0_14px_36px_rgba(35,198,183,0.16)]',
  },
  blue: {
    card: 'bg-gradient-to-br from-[#13223E] via-[#111D30] to-[#122745] border-[#3B82F6]/30',
    icon: 'bg-[#3B82F6]/15 border-[#3B82F6]/35 text-[#60A5FA]',
    stroke: '#3B82F6',
    glow: 'hover:border-[#3B82F6]/55 hover:shadow-[0_14px_36px_rgba(59,130,246,0.16)]',
  },
  amber: {
    card: 'bg-gradient-to-br from-[#26212C] via-[#111D30] to-[#271F21] border-[#F5B94C]/30',
    icon: 'bg-[#F5B94C]/15 border-[#F5B94C]/35 text-[#F5B94C]',
    stroke: '#F5B94C',
    glow: 'hover:border-[#F5B94C]/55 hover:shadow-[0_14px_36px_rgba(245,185,76,0.16)]',
  },
  rose: {
    card: 'bg-gradient-to-br from-[#271A2E] via-[#111D30] to-[#291926] border-[#F16D7A]/30',
    icon: 'bg-[#F16D7A]/15 border-[#F16D7A]/35 text-[#F16D7A]',
    stroke: '#F16D7A',
    glow: 'hover:border-[#F16D7A]/55 hover:shadow-[0_14px_36px_rgba(241,109,122,0.16)]',
  },
  pink: {
    card: 'bg-gradient-to-br from-[#251A36] via-[#111D30] to-[#281A2E] border-[#EC4899]/30',
    icon: 'bg-[#EC4899]/15 border-[#EC4899]/35 text-[#F472B6]',
    stroke: '#EC4899',
    glow: 'hover:border-[#EC4899]/55 hover:shadow-[0_14px_36px_rgba(236,72,153,0.16)]',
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
  const chosenAccent: StatAccent = accent || (highlight ? 'violet' : 'cyan');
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
        'relative overflow-hidden rounded-3xl border p-5 sm:p-6 shadow-[0_16px_38px_rgba(4,9,20,0.42)] transition-all duration-300 hover:-translate-y-1',
        style.card,
        style.glow,
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-20 blur-2xl"
        style={{ backgroundColor: style.stroke }}
      />
      <div className="flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-3">
          <div
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border',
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
          <p className="text-sm font-medium text-[#A9B7CA]">{title}</p>
          <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#F4F7FC] sm:text-[34px]">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 truncate text-[13px] font-medium text-[#A9B7CA]">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
};
