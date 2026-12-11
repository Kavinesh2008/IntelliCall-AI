import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export const ErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-600/35 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-200">
    <div className="flex items-center gap-2.5">
      <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <Button
        variant="secondary"
        size="sm"
        onClick={onRetry}
        leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
      >
        Retry
      </Button>
    )}
  </div>
);
