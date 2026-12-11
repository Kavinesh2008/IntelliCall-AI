import React from 'react';
import { cn } from '../../utils/cn';

type BadgeVariant = 'emerald' | 'neutral' | 'amber' | 'rose' | 'sky' | 'violet';

const variantMap: Record<BadgeVariant, string> = {
  emerald: 'border-[#10B981]/35 bg-[#10B981]/15 text-[#065F46]',
  neutral: 'border-[#526478]/25 bg-[#526478]/12 text-[#A5B4C8]',
  amber: 'border-[#F59E0B]/45 bg-[#F59E0B]/18 text-[#92400E]',
  rose: 'border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#9F1239]',
  sky: 'border-[#3B6FF5]/35 bg-[#3B6FF5]/15 text-[#1E40AF]',
  violet: 'border-[#7C6FF6]/40 bg-[#7C6FF6]/15 text-[#4C1D95]',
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
      'inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-semibold tracking-wide',
      variantMap[variant],
      className
    )}
  >
    {children}
  </span>
);
