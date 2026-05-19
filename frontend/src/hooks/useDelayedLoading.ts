import { useState, useEffect } from 'react';

interface UseDelayedLoadingOptions {
  delay?: number;
  initialLoading?: boolean;
}

export const useDelayedLoading = (options: UseDelayedLoadingOptions = {}) => {
  const { delay = 500, initialLoading = false } = options;
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [showSkeleton, setShowSkeleton] = useState(initialLoading);

  const startLoading = () => {
    setIsLoading(true);
    setShowSkeleton(true); // Show skeleton immediately when loading starts
  };

  const stopLoading = () => {
    setIsLoading(false);
    setShowSkeleton(false);
  };

  useEffect(() => {
    if (isLoading) {
      const timer = setTimeout(() => {
        setShowSkeleton(true);
      }, delay);
      
      return () => {
        clearTimeout(timer);
      };
    }
  }, [isLoading, delay]);

  return {
    isLoading,
    showSkeleton,
    startLoading,
    stopLoading
  };
};
