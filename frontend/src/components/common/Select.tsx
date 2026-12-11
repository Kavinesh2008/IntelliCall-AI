import React from 'react';
import { cn } from '../../utils/cn';

interface SelectOption {
  label: string;
  value: string;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, placeholder, className, id, ...props }, ref) => {
    const selectId = id || props.name;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="mb-1.5 block text-sm font-semibold text-[#A5B4C8]"
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'neu-inset h-11 w-full rounded-2xl px-3.5 text-[15px] text-[#F8FAFC] transition-all focus:border-[#3B6FF5] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/40',
            error && 'border-[#F43F5E]',
            className
          )}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-[#E8EFF5] text-[#F8FAFC]">
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p className="mt-1 text-xs font-semibold text-[#E11D48]">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';
