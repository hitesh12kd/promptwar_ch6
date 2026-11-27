/**
 * src/components/ErrorBoundary.tsx
 * Catches runtime errors in the React tree and shows a friendly fallback.
 * Required by the quality bar — prevents a single component crash from
 * taking down the entire app.
 */

import { Component, type ReactNode, type ErrorInfo } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

/** Catches errors anywhere in its child component tree. */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): State {
    const msg = error instanceof Error ? error.message : 'An unexpected error occurred.';
    return { hasError: true, errorMessage: msg };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div
            role="alert"
            className="flex min-h-screen flex-col items-center justify-center gap-4 bg-black p-6 text-white"
          >
            <h1 className="text-2xl font-bold">Something went wrong</h1>
            <p className="max-w-sm text-center text-sm text-gray-400">{this.state.errorMessage}</p>
            <button
              className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-black"
              onClick={() => window.location.reload()}
            >
              Reload app
            </button>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
