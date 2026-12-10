import React from 'react';
import { cn } from '../../utils/cn';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  rightSlot?: React.ReactNode;
  variant?: 'default' | 'underline';
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, rightSlot, variant = 'default', className, id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9BAAA2]"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'w-full text-sm text-[#F5F8F6] placeholder:text-[#9BAAA2]/50 transition-colors focus:outline-none',
              variant === 'underline'
                ? 'border-b border-white/15 bg-transparent px-0 py-2.5 focus:border-[#20E58B]'
                : 'h-10 rounded-xl border border-white/10 bg-[#0B100E] px-3.5 focus:border-[#00C878] focus:ring-2 focus:ring-[#00C878]/20',
              rightSlot ? 'pr-10' : '',
              error && (variant === 'underline' ? 'border-rose-500/70' : 'border-rose-500/60'),
              className
            )}
            {...props}
          />
          {rightSlot && (
            <div className="absolute right-2.5 flex items-center text-[#9BAAA2]">
              {rightSlot}
            </div>
          )}
        </div>
        {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
        {!error && hint && <p className="mt-1 text-xs text-[#9BAAA2]">{hint}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';
