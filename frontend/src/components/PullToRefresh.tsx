import React from 'react';
import { RefreshCw, ArrowDown } from 'lucide-react';
import { usePullToRefresh } from '../hooks/usePullToRefresh';

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
  disabled?: boolean;
  threshold?: number;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  onRefresh,
  children,
  disabled = false,
  threshold = 80
}) => {
  const {
    containerRef,
    isPulling,
    isRefreshing,
    pullDistance,
    refreshProgress,
    shouldTrigger
  } = usePullToRefresh({
    onRefresh,
    threshold,
    disabled
  });

  return (
    <div ref={containerRef} className="relative min-h-screen">
      {/* Pull to refresh indicator */}
      <div
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ease-out ${
          isPulling || isRefreshing ? 'translate-y-0' : '-translate-y-full'
        }`}
        style={{
          transform: `translateY(${isPulling ? Math.min(pullDistance - 60, 0) : 0}px)`
        }}
      >
        <div className="bg-background border-b shadow-sm">
          <div className="flex items-center justify-center py-4">
            <div className="flex items-center gap-3">
              {/* Icon */}
              <div className={`transition-transform duration-200 ${
                isRefreshing ? 'animate-spin' : shouldTrigger ? 'rotate-180' : ''
              }`}>
                {isRefreshing ? (
                  <RefreshCw className="h-5 w-5 text-primary" />
                ) : (
                  <ArrowDown className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
              
              {/* Text */}
              <div className="text-center">
                <p className="text-sm font-medium text-foreground">
                  {isRefreshing 
                    ? 'Refreshing...' 
                    : shouldTrigger 
                      ? 'Release to refresh' 
                      : 'Pull to refresh'
                  }
                </p>
                {isPulling && !isRefreshing && (
                  <div className="w-24 h-1 bg-muted rounded-full mt-1 overflow-hidden">
                    <div 
                      className="h-full bg-primary rounded-full transition-all duration-150"
                      style={{ width: `${refreshProgress}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className={`transition-transform duration-200 ease-out ${
        isPulling ? `translate-y-${Math.min(Math.floor(pullDistance / 10), 8)}` : ''
      }`}>
        {children}
      </div>
    </div>
  );
};

export default PullToRefresh;










