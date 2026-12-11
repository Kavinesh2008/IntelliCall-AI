import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/cn';

const BAR_HEIGHTS = [28, 62, 44, 88, 54, 96, 68, 40, 82, 58, 92, 48, 72, 36, 64, 42];

export const CallWaveform: React.FC<{
  active?: boolean;
  color?: 'teal' | 'cyan' | 'emerald' | 'blue' | 'violet';
  bars?: number;
  className?: string;
}> = ({ active = false, color = 'cyan', bars = 16, className }) => {
  const shouldReduce = useReducedMotion();
  const barColor =
    color === 'blue'
      ? 'bg-[#38BDF8]'
      : color === 'violet'
        ? 'bg-[#9275F5]'
        : color === 'emerald'
          ? 'bg-[#35C98A]'
          : color === 'cyan'
            ? 'bg-[#38BDF8]'
            : 'bg-[#23C6B7]';

  return (
    <div
      className={cn('flex h-10 items-center justify-center gap-1.5', className)}
      aria-label={active ? 'Active audio waveform' : 'Idle audio waveform'}
    >
      {BAR_HEIGHTS.slice(0, bars).map((h, idx) => (
        <motion.span
          key={idx}
          className={cn('w-1.5 rounded-full transition-opacity', barColor, active ? 'opacity-95' : 'opacity-35')}
          initial={{ height: `${Math.max(18, Math.round(h * 0.35))}%` }}
          animate={
            active && !shouldReduce
              ? {
                  height: [
                    `${Math.max(20, Math.round(h * 0.35))}%`,
                    `${h}%`,
                    `${Math.max(25, Math.round(h * 0.5))}%`,
                  ],
                }
              : { height: active ? `${Math.round(h * 0.7)}%` : '26%' }
          }
          transition={
            active && !shouldReduce
              ? {
                  duration: 0.75 + (idx % 4) * 0.14,
                  repeat: Infinity,
                  repeatType: 'reverse',
                  ease: 'easeInOut',
                  delay: idx * 0.04,
                }
              : { duration: 0.2 }
          }
        />
      ))}
    </div>
  );
};
