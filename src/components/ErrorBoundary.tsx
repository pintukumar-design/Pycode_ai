import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected interface error occurred.';
    try {
      const parsed = JSON.parse(readable) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.operationType) {
        readable = `Database request (${parsed.operationType}) failed at ${parsed.path || 'unknown path'}: ${parsed.error || 'permission denied'}`;
      }
    } catch {
      // Keep original error message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error): void {
    console.error('[PYCODE AI] ErrorBoundary caught:', error);
  }

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#090d18] p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Something went wrong
            </h1>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white pycode-gradient hover:opacity-95 transition min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4" />
            Reload app
          </button>
        </div>
      </div>
    );
  }
}
