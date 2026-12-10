import React from 'react';
import { cn } from '../../utils/cn';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
}

export const Card: React.FC<CardProps> = ({ elevated = false, className, children, ...props }) => {
  return (
    <div
      className={cn(
        'rounded-2xl border border-white/[0.08] p-5',
        elevated ? 'bg-[#151E19]' : 'bg-[#101714]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, description, action, className }) => (
  <div className={cn('mb-4 flex flex-wrap items-start justify-between gap-3', className)}>
    <div>
      <h3 className="font-display text-base font-semibold text-[#F5F8F6]">{title}</h3>
      {description && <p className="mt-0.5 text-xs text-[#9BAAA2]">{description}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);
