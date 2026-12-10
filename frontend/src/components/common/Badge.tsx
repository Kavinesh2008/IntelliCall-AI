import React from 'react';
import { cn } from '../../utils/cn';

type BadgeVariant = 'emerald' | 'neutral' | 'amber' | 'rose' | 'sky';

const variantMap: Record<BadgeVariant, string> = {
  emerald: 'border-[#00C878]/35 bg-[#00C878]/12 text-[#20E58B]',
  neutral: 'border-white/10 bg-white/5 text-[#9BAAA2]',
  amber: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
  rose: 'border-rose-500/35 bg-rose-500/12 text-rose-300',
  sky: 'border-sky-500/35 bg-sky-500/12 text-sky-300',
};

export const getStatusVariant = (value?: string | null): BadgeVariant => {
  const upper = String(value || '').toUpperCase();
  if (
    [
      'ACTIVE',
      'COMPLETED',
      'CONVERTED',
      'INTERESTED',
      'AVAILABLE',
      'POSITIVE',
      'HIGH',
      'ANSWERED',
    ].includes(upper)
  ) {
    return 'emerald';
  }
  if (['PENDING', 'FOLLOW_UP', 'RESCHEDULED', 'IN_PROGRESS', 'RINGING', 'MEDIUM', 'CALLBACK_REQUESTED'].includes(upper)) {
    return 'amber';
  }
  if (
    [
      'INACTIVE',
      'SUSPENDED',
      'FAILED',
      'OVERDUE',
      'LOST',
      'NOT_INTERESTED',
      'URGENT',
      'NEGATIVE',
      'DO_NOT_CALL',
    ].includes(upper)
  ) {
    return 'rose';
  }
  if (['ASSIGNED', 'CONTACTED', 'INITIATED', 'MOCK', 'TODO', 'NEW'].includes(upper)) {
    return 'sky';
  }
  return 'neutral';
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}> = ({ children, variant = 'neutral', className }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide',
      variantMap[variant],
      className
    )}
  >
    {children}
  </span>
);
