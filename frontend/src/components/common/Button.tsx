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
    'bg-gradient-to-r from-[#9275F5] via-[#6366F1] to-[#23C6B7] text-white font-semibold shadow-[0_8px_24px_rgba(146,117,245,0.34)] hover:brightness-110 active:scale-[0.98]',
  secondary:
    'bg-[#172840] text-[#F4F7FC] border border-[#A9B7CA]/20 hover:border-[#38BDF8]/45 hover:bg-[#1D314E]',
  outline:
    'bg-transparent text-[#F4F7FC] border border-[#A9B7CA]/25 hover:border-[#23C6B7]/60 hover:bg-[#23C6B7]/10',
  ghost:
    'bg-transparent text-[#A9B7CA] hover:text-[#F4F7FC] hover:bg-white/[0.06]',
  danger:
    'bg-[#F16D7A]/18 text-[#F99AA3] border border-[#F16D7A]/40 hover:bg-[#F16D7A]/28',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-[13px] rounded-xl',
  md: 'h-11 px-4.5 text-[15px] rounded-2xl',
  lg: 'h-12 px-6 text-base rounded-2xl',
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
        'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] disabled:pointer-events-none disabled:opacity-50',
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
