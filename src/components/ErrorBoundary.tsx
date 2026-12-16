import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#101323] text-[#F5F6F8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/15 p-6 sm:p-8">
            <p className="text-xs font-mono-num text-[#C8F542]">Application Notice</p>
            <h1 className="mt-2 text-xl font-bold text-[#F5F6F8]">
              An unexpected error occurred
            </h1>
            <p className="mt-3 text-sm text-[#9BA3B8] break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="mt-6 rounded-xl bg-[#C8F542] px-5 py-2.5 text-sm font-semibold text-[#101323] cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
