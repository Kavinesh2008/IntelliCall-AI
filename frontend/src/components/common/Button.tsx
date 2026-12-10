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
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#20E58B] to-[#00C878] text-[#04120B] font-semibold shadow-[0_0_24px_rgba(0,200,120,0.28)] hover:brightness-105 active:scale-[0.99]',
  secondary:
    'bg-[#151E19] text-[#F5F8F6] border border-white/10 hover:bg-[#1B2721] hover:border-white/15',
  outline:
    'bg-transparent text-[#F5F8F6] border border-white/15 hover:border-[#00C878]/50 hover:bg-[#00C878]/10',
  ghost:
    'bg-transparent text-[#9BAAA2] hover:text-[#F5F8F6] hover:bg-white/5',
  danger:
    'bg-rose-500/15 text-rose-300 border border-rose-500/35 hover:bg-rose-500/25',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg',
  md: 'h-10 px-4 text-sm rounded-xl',
  lg: 'h-11 px-6 text-sm rounded-xl',
  pill: 'h-12 px-6 text-sm rounded-full',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  className,
  disabled,
  children,
  ...props
}) => {
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C878]/60 disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
      {children}
    </button>
  );
};
