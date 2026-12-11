import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/cn';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className }) => {
  const shouldReduce = useReducedMotion();

  return (
    <div className={cn('inline-flex items-center gap-3 select-none group', className)}>
      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#38BDF8]/35 bg-gradient-to-br from-[#162442] via-[#111D30] to-[#0D1627] shadow-[0_6px_24px_rgba(56,189,248,0.28)]">
        <svg viewBox="0 0 40 40" fill="none" className="h-8 w-8" aria-hidden="true">
          <defs>
            <linearGradient id="icLogoGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9275F5" />
              <stop offset="50%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#23C6B7" />
            </linearGradient>
          </defs>
          {/* Outer hexagonal signal ring */}
          <path
            d="M20 4L33 11.5V28.5L20 36L7 28.5V11.5L20 4Z"
            stroke="url(#icLogoGrad)"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          {/* Acoustic wave bars + call arc */}
          <motion.rect
            x="11"
            y="16"
            width="2.6"
            height="8"
            rx="1.3"
            fill="#9275F5"
            animate={shouldReduce ? undefined : { height: [8, 13, 8], y: [16, 13.5, 16] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.rect
            x="16"
            y="12"
            width="2.8"
            height="16"
            rx="1.4"
            fill="url(#icLogoGrad)"
            animate={shouldReduce ? undefined : { height: [16, 20, 16], y: [12, 10, 12] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut', delay: 0.15 }}
          />
          <motion.rect
            x="21.2"
            y="14"
            width="2.8"
            height="12"
            rx="1.4"
            fill="#38BDF8"
            animate={shouldReduce ? undefined : { height: [12, 18, 12], y: [14, 11, 14] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
          />
          <motion.rect
            x="26.4"
            y="17"
            width="2.6"
            height="6"
            rx="1.3"
            fill="#23C6B7"
            animate={shouldReduce ? undefined : { height: [6, 12, 6], y: [17, 14, 17] }}
            transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut', delay: 0.45 }}
          />
          <circle cx="31.5" cy="9.5" r="2.2" fill="#35C98A" />
        </svg>
      </div>

      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-[19px] font-extrabold tracking-tight text-[#F4F7FC]">
            Intelli<span className="bg-gradient-to-r from-[#9275F5] via-[#38BDF8] to-[#23C6B7] bg-clip-text text-transparent">Call</span>{' '}
            <span className="text-xs font-bold uppercase tracking-widest text-[#38BDF8]">AI</span>
          </span>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A9B7CA]">
            Intelligent Voice CRM
          </span>
        </div>
      )}
    </div>
  );
};
