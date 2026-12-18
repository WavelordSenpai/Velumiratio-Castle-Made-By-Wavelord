import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { addDebugLog, setThreeStatus } from '../utils/errorLogger';

interface SceneErrorBoundaryProps {
  title: string;
  children: React.ReactNode;
  onFallbackAction?: () => void;
  fallbackActionLabel?: string;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  resetKey: number;
}

export class SceneErrorBoundary extends React.Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  constructor(props: SceneErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '', resetKey: 0 };
  }

  static getDerivedStateFromError(error: Error): Partial<SceneErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering interruption',
    };
  }

  componentDidCatch(error: Error) {
    setThreeStatus('Failed');
    addDebugLog('error', this.props.title, error?.message || 'Scene crashed safely inside boundary');
  }

  handleRetry = () => {
    this.setState((prev) => ({
      hasError: false,
      errorMessage: '',
      resetKey: prev.resetKey + 1,
    }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full min-h-[420px] bg-[#0B0908] border-y border-[#D4AF37]/30 flex flex-col items-center justify-center p-6 text-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#1C1610] border border-[#D4AF37]/45 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="font-serif-display text-2xl text-[#F5EFE4]">
              {this.props.title} Paused Safely
            </h3>
            <p className="text-xs text-[#BDB2A1]">
              Your graphics context hit a brief hiccup ({this.state.errorMessage}). You stay right here — tap reload to restore the 3D scene.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload 3D Scene</span>
            </button>
            {this.props.onFallbackAction && this.props.fallbackActionLabel && (
              <button
                type="button"
                onClick={this.props.onFallbackAction}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1A1612] border border-[#D4AF37]/35 text-xs text-[#EAE2D3]"
              >
                {this.props.fallbackActionLabel}
              </button>
            )}
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.resetKey}>{this.props.children}</React.Fragment>;
  }
}
