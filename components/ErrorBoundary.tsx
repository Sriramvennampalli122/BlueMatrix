import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  constructor(props: Props) {
    super(props);
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    const { hasError, error } = (this as any).state;
    const { children } = (this as any).props;

    if (hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-8 bg-[#001220]">
          <div className="glass-card p-10 rounded-[2.5rem] border border-red-500/30 max-w-2xl w-full">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 bg-red-500/10 rounded-xl flex items-center justify-center text-2xl">⚠️</div>
              <h2 className="text-xl font-black text-white uppercase tracking-widest">System Failure</h2>
            </div>
            <p className="text-[#7395ae] text-sm leading-relaxed mb-8">
              A critical exception has occurred in the surveillance matrix. Our automated recovery protocols are attempting to stabilize the environment.
            </p>
            <div className="p-6 bg-black/40 rounded-2xl border border-white/5 mb-8">
              <p className="text-[10px] font-mono text-red-400 break-all">
                {error?.toString()}
              </p>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-4 bg-[#00a8e8] text-[#001220] rounded-xl font-black text-xs uppercase tracking-widest hover:bg-[#00d4ff] transition-all"
            >
              Reboot Matrix
            </button>
          </div>
        </div>
      );
    }

    return children;
  }
}

export default ErrorBoundary;
