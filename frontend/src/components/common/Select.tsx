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
            className="mb-1.5 block text-sm font-medium text-[#A9B7CA]"
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'neu-inset h-11 w-full rounded-2xl px-3.5 text-[15px] text-[#F4F7FC] transition-all focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25',
            error && 'border-[#F16D7A]',
            className
          )}
          {...props}
        >
          {placeholder && <option value="" className="bg-[#111D30] text-[#F4F7FC]">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-[#111D30] text-[#F4F7FC]">
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p className="mt-1 text-xs font-medium text-[#F16D7A]">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';
