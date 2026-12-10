import React from 'react';
import { PhoneCall } from 'lucide-react';
import { cn } from '../../utils/cn';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className }) => {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#20E58B] to-[#00995C] shadow-[0_0_24px_rgba(0,200,120,0.35)]">
        <PhoneCall className="h-4.5 w-4.5 text-[#04120B]" strokeWidth={2.5} />
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-base font-bold tracking-tight text-[#F5F8F6]">
            IntelliCall <span className="text-[#20E58B]">AI</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#9BAAA2]">
            Telecalling ERP & CRM
          </span>
        </div>
      )}
    </div>
  );
};
