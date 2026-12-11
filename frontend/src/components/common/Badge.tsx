import React from 'react';
import { cn } from '../../utils/cn';

type BadgeVariant = 'emerald' | 'neutral' | 'amber' | 'rose' | 'sky' | 'violet';

const variantMap: Record<BadgeVariant, string> = {
  emerald: 'border-[#35C98A]/35 bg-[#35C98A]/15 text-[#5CE0A8]',
  neutral: 'border-[#A9B7CA]/25 bg-white/[0.06] text-[#A9B7CA]',
  amber: 'border-[#F5B94C]/40 bg-[#F5B94C]/15 text-[#FCD37D]',
  rose: 'border-[#F16D7A]/40 bg-[#F16D7A]/16 text-[#F89AA3]',
  sky: 'border-[#38BDF8]/35 bg-[#38BDF8]/15 text-[#7DD3FC]',
  violet: 'border-[#9275F5]/40 bg-[#9275F5]/16 text-[#C4B5FD]',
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
  if (
    ['PENDING', 'FOLLOW_UP', 'RESCHEDULED', 'IN_PROGRESS', 'RINGING', 'MEDIUM', 'CALLBACK_REQUESTED'].includes(
      upper
    )
  ) {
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
      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide',
      variantMap[variant],
      className
    )}
  >
    {children}
  </span>
);
