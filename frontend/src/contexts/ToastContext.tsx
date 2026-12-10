import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { cn } from '../utils/cn';

type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, description, variant = 'info' }: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  const variantConfig: Record<ToastVariant, { icon: React.ReactNode; border: string }> = {
    success: {
      icon: <CheckCircle2 className="h-4 w-4 text-[#20E58B]" />,
      border: 'border-[#00C878]/35',
    },
    error: {
      icon: <XCircle className="h-4 w-4 text-rose-400" />,
      border: 'border-rose-500/40',
    },
    warning: {
      icon: <AlertTriangle className="h-4 w-4 text-amber-400" />,
      border: 'border-amber-500/40',
    },
    info: {
      icon: <Info className="h-4 w-4 text-sky-400" />,
      border: 'border-sky-500/40',
    },
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-xl border bg-[#101714]/95 p-3.5 shadow-2xl backdrop-blur-md transition-all',
              variantConfig[t.variant].border
            )}
          >
            <div className="mt-0.5 shrink-0">{variantConfig[t.variant].icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#F5F8F6]">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-[#9BAAA2]">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="rounded-md p-1 text-[#9BAAA2] hover:bg-white/5 hover:text-[#F5F8F6]"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};
