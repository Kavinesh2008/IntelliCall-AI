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
            className="mb-1.5 block text-sm font-medium text-[#A9B7CA]"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'w-full text-[15px] text-[#F4F7FC] placeholder:text-[#A9B7CA]/55 transition-all focus:outline-none',
              variant === 'underline'
                ? 'border-b border-[#A9B7CA]/30 bg-transparent px-0 py-2.5 focus:border-[#38BDF8]'
                : 'neu-inset h-11 rounded-2xl px-4 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25',
              rightSlot ? 'pr-11' : '',
              error && 'border-[#F16D7A] focus:ring-[#F16D7A]/25',
              className
            )}
            {...props}
          />
          {rightSlot && (
            <div className="absolute right-3 flex items-center text-[#A9B7CA]">
              {rightSlot}
            </div>
          )}
        </div>
        {error && <p className="mt-1 text-xs font-medium text-[#F16D7A]">{error}</p>}
        {!error && hint && <p className="mt-1 text-xs text-[#A9B7CA]">{hint}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';
