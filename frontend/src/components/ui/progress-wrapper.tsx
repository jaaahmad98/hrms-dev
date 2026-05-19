import React from 'react';
import { cn } from '../../lib/utils';

interface ProgressWrapperProps {
  children: React.ReactNode;
  progress: number; // 0-100
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const ProgressWrapper: React.FC<ProgressWrapperProps> = ({
  children,
  progress,
  size = 'md',
  className
}) => {
  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12 sm:w-14 sm:h-14',
    lg: 'w-16 h-16 sm:w-18 sm:h-18'
  };

  const strokeWidth = size === 'sm' ? 2 : size === 'md' ? 3 : 4;
  const radius = size === 'sm' ? 14 : size === 'md' ? 20 : 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDasharray = circumference;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className={cn('relative', sizeClasses[size], className)}>
      {/* Progress Circle Background */}
      <svg
        className="absolute inset-0 w-full h-full transform -rotate-90"
        viewBox={`0 0 ${(radius + strokeWidth) * 2} ${(radius + strokeWidth) * 2}`}
      >
        {/* Background circle */}
        <circle
          cx={radius + strokeWidth}
          cy={radius + strokeWidth}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          fill="none"
          className="text-muted-foreground/20"
        />
        {/* Progress circle */}
        <circle
          cx={radius + strokeWidth}
          cy={radius + strokeWidth}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={strokeDasharray}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className={cn(
            'transition-all duration-300 ease-in-out',
            progress === 100 
              ? 'text-green-500' 
              : progress >= 75 
                ? 'text-blue-500' 
                : progress >= 50 
                  ? 'text-yellow-500' 
                  : 'text-red-500'
          )}
        />
      </svg>
      
      {/* Content - Profile Icon */}
      <div className="relative z-10 w-full h-full flex items-center justify-center">
        {children}
      </div>
      
      {/* Percentage Text Outside */}
      <div className="absolute -bottom-2 -right-2 bg-white dark:bg-gray-800 border-2 border-white dark:border-gray-800 rounded-full w-8 h-8 flex items-center justify-center shadow-lg z-30">
        <span className={cn(
          'text-xs font-bold',
          progress === 100 
            ? 'text-green-600' 
            : progress >= 75 
              ? 'text-blue-600' 
              : progress >= 50 
                ? 'text-yellow-600' 
                : 'text-red-600'
        )}>
          {progress}%
        </span>
      </div>
    </div>
  );
};

export default ProgressWrapper;
