import React from 'react';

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
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = `Sync notice (${parsed.operationType || 'read'}): ${parsed.error}`;
      }
    } catch {
      // plain error message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F4] text-[#1A1516] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E6DDD4] rounded-2xl p-8 space-y-4">
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#9E1B32]">
              Edition Notice
            </p>
            <h1 className="font-editorial text-3xl font-semibold">
              We hit a brief interruption loading your archive.
            </h1>
            <p className="text-sm text-[#6B585B] leading-relaxed">{this.state.message}</p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 text-sm font-medium bg-[#9E1B32] text-white rounded-lg hover:bg-[#821528] transition-colors"
              >
                Reload Magazine
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
