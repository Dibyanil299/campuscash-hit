import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
          <div className="cc-card p-6 max-w-md w-full space-y-4 text-center">
            <div className="h-11 w-11 rounded-2xl bg-red-500/15 text-red-400 mx-auto flex items-center justify-center">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-ink">Something went wrong</h2>
              <p className="text-xs text-muted">{this.state.message}</p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="cc-btn-primary inline-flex items-center gap-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reload CAMPUSCASH</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
