import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'pill';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#3B6FF5] to-[#2563EB] text-white font-semibold shadow-[0_8px_22px_rgba(59,111,245,0.38),-3px_-3px_10px_rgba(255,255,255,0.55)] hover:brightness-110 active:scale-[0.98]',
  secondary:
    'neu-elevated text-[#F8FAFC] font-semibold hover:brightness-[1.02] active:scale-[0.98]',
  outline:
    'bg-transparent text-[#F8FAFC] border border-[#3B6FF5]/45 hover:bg-[#3B6FF5]/10 font-semibold',
  ghost:
    'bg-transparent text-[#A5B4C8] hover:text-[#F8FAFC] hover:bg-white/40',
  danger:
    'bg-gradient-to-r from-[#F43F5E] to-[#E11D48] text-white font-semibold shadow-[0_6px_16px_rgba(244,63,94,0.32)] hover:brightness-105',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-[13px] rounded-full',
  md: 'h-11 px-5 text-[15px] rounded-full',
  lg: 'h-12 px-6 text-base rounded-full',
  pill: 'h-12 px-7 text-[15px] rounded-full',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  className,
  disabled,
  children,
  ...props
}) => {
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
};
