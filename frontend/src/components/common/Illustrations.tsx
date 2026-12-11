import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export const TelecallingHeroIllustration: React.FC<{ className?: string }> = ({ className }) => {
  const shouldReduce = useReducedMotion();

  return (
    <div className={className} aria-hidden="true">
      <svg viewBox="0 0 420 340" fill="none" className="h-full w-full drop-shadow-[0_24px_48px_rgba(56,189,248,0.18)]">
        <defs>
          <linearGradient id="icCoreGrad" x1="60" y1="40" x2="360" y2="300" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9275F5" stopOpacity="0.35" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#23C6B7" stopOpacity="0.3" />
          </linearGradient>
          <linearGradient id="icRingGrad" x1="110" y1="70" x2="310" y2="270" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#9275F5" />
            <stop offset="100%" stopColor="#23C6B7" />
          </linearGradient>
        </defs>

        {/* Ambient glow */}
        <circle cx="210" cy="170" r="135" fill="url(#icCoreGrad)" />

        {/* Concentric orbital rings */}
        <circle cx="210" cy="170" r="118" stroke="url(#icRingGrad)" strokeOpacity="0.28" strokeWidth="1.5" strokeDasharray="6 6" />
        <circle cx="210" cy="170" r="88" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1.5" />

        {/* Central Isometric Hub */}
        <rect x="136" y="102" width="148" height="136" rx="28" fill="#111D30" stroke="url(#icRingGrad)" strokeWidth="2" />
        <rect x="152" y="118" width="116" height="104" rx="20" fill="#172840" stroke="#A9B7CA" strokeOpacity="0.16" />

        {/* Headset / Voice Core */}
        <path
          d="M180 172V162C180 145.431 193.431 132 210 132C226.569 132 240 145.431 240 162V172"
          stroke="#38BDF8"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <rect x="171" y="166" width="16" height="28" rx="8" fill="#9275F5" />
        <rect x="233" y="166" width="16" height="28" rx="8" fill="#23C6B7" />
        <path d="M241 194C241 203 231 208 216 208" stroke="#23C6B7" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="212" cy="208" r="4" fill="#35C98A" />

        {/* Floating Satellite Nodes */}
        <motion.g
          animate={shouldReduce ? undefined : { y: [-4, 4, -4] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <rect x="34" y="66" width="96" height="44" rx="14" fill="#172840" stroke="#9275F5" strokeOpacity="0.55" />
          <circle cx="54" cy="88" r="7" fill="#9275F5" />
          <rect x="68" y="80" width="46" height="6" rx="3" fill="#F4F7FC" fillOpacity="0.85" />
          <rect x="68" y="92" width="32" height="5" rx="2.5" fill="#A9B7CA" fillOpacity="0.6" />
        </motion.g>

        <motion.g
          animate={shouldReduce ? undefined : { y: [4, -4, 4] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <rect x="290" y="218" width="102" height="46" rx="14" fill="#172840" stroke="#23C6B7" strokeOpacity="0.55" />
          <circle cx="310" cy="241" r="7" fill="#35C98A" />
          <rect x="324" y="232" width="52" height="6" rx="3" fill="#F4F7FC" fillOpacity="0.85" />
          <rect x="324" y="244" width="36" height="5" rx="2.5" fill="#38BDF8" fillOpacity="0.7" />
        </motion.g>
      </svg>
    </div>
  );
};
