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
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('TYPE RUSH ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#17191D] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#24272C] border border-[#363B44] rounded-md p-6 space-y-4">
            <h1 className="font-display font-extrabold text-3xl text-[#FF6B2C]">
              TYPE RUSH — RECOVERY
            </h1>
            <p className="text-sm text-[#A5A9B0]">
              Something interrupted the session. Reload to return safely to the starting grid.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-5 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-sm font-semibold text-white cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
