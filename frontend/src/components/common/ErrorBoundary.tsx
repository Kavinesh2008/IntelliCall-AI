import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#080D18] p-6">
          <div className="neu-surface max-w-md rounded-2xl p-6 text-center">
            <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-rose-600" />
            <h1 className="font-display text-xl font-bold text-[#F8FAFC]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#A5B4C8]">{this.state.message}</p>
            <Button className="mt-5" onClick={() => window.location.reload()}>
              Reload Workspace
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
