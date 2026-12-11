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
            className="mb-1.5 block text-sm font-semibold text-[#A5B4C8]"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'w-full text-[15px] text-[#F8FAFC] placeholder:text-[#A5B4C8]/70 transition-all focus:outline-none',
              variant === 'underline'
                ? 'border-b border-[#526478]/40 bg-transparent px-0 py-2.5 focus:border-[#3B6FF5]'
                : 'neu-inset h-11 rounded-2xl px-4 focus:border-[#3B6FF5] focus:ring-2 focus:ring-[#22D3EE]/40',
              rightSlot ? 'pr-11' : '',
              error && 'border-[#F43F5E] focus:ring-[#F43F5E]/25',
              className
            )}
            {...props}
          />
          {rightSlot && (
            <div className="absolute right-3 flex items-center text-[#A5B4C8]">
              {rightSlot}
            </div>
          )}
        </div>
        {error && <p className="mt-1 text-xs font-semibold text-[#E11D48]">{error}</p>}
        {!error && hint && <p className="mt-1 text-xs text-[#A5B4C8]">{hint}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';
