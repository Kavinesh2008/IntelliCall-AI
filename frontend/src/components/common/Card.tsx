import React from 'react';
import { cn } from '../../utils/cn';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
}

export const Card: React.FC<CardProps> = ({ elevated = false, className, children, ...props }) => {
  return (
    <div
      className={cn(
        'rounded-3xl p-5 sm:p-6 transition-all duration-200',
        elevated ? 'neu-elevated' : 'neu-surface',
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
  <div className={cn('mb-5 flex flex-wrap items-start justify-between gap-3', className)}>
    <div>
      <h3 className="font-display text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-[19px]">
        {title}
      </h3>
      {description && <p className="mt-0.5 text-sm text-[#A5B4C8]">{description}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);
