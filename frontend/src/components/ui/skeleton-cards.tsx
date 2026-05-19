import React from 'react';
import { Card, CardContent, CardHeader } from './card';

interface SkeletonCardProps {
  count?: number;
  className?: string;
}

export const SkeletonCards: React.FC<SkeletonCardProps> = ({ 
  count = 6, 
  className = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" 
}) => {
  return (
    <div className={className}>
      {[...Array(count)].map((_, index) => (
        <Card key={index}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 animate-pulse rounded"></div>
            <div className="h-8 w-8 bg-gray-200 dark:bg-gray-700 animate-pulse rounded"></div>
          </CardHeader>
          <CardContent>
            <div className="h-8 w-16 bg-gray-200 dark:bg-gray-700 animate-pulse rounded mb-2"></div>
            <div className="h-3 w-32 bg-gray-200 dark:bg-gray-700 animate-pulse rounded"></div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export const SkeletonTable: React.FC<{ rows?: number }> = ({ rows = 5 }) => {
  return (
    <div className="space-y-3">
      {[...Array(rows)].map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <div className="h-8 w-8 bg-muted animate-pulse rounded-full"></div>
          <div className="flex-1">
            <div className="h-4 w-32 bg-muted animate-pulse rounded mb-1"></div>
            <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
          </div>
        </div>
      ))}
    </div>
  );
};

export const SkeletonList: React.FC<{ items?: number }> = ({ items = 3 }) => {
  return (
    <div className="space-y-4">
      {[...Array(items)].map((_, index) => (
        <div key={index} className="flex items-center justify-between p-3 rounded-lg border border-border/50">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 bg-muted animate-pulse rounded"></div>
            <div>
              <div className="h-4 w-32 bg-muted animate-pulse rounded mb-1"></div>
              <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
            </div>
          </div>
          <div className="h-4 w-8 bg-muted animate-pulse rounded"></div>
        </div>
      ))}
    </div>
  );
};

export const SkeletonStats: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-6">
      {[...Array(count)].map((_, index) => (
        <div key={index} className="text-center">
          <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-full bg-muted animate-pulse mx-auto mb-2 sm:mb-3"></div>
          <div className="h-6 sm:h-8 bg-muted animate-pulse rounded mb-1 sm:mb-2"></div>
          <div className="h-3 sm:h-4 bg-muted animate-pulse rounded w-12 sm:w-16 mx-auto"></div>
        </div>
      ))}
    </div>
  );
};

export const SkeletonForm: React.FC<{ fields?: number }> = ({ fields = 4 }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {[...Array(fields)].map((_, index) => (
        <div key={index} className="space-y-2">
          <div className="h-4 w-20 bg-muted animate-pulse rounded"></div>
          <div className="h-10 w-full bg-muted animate-pulse rounded"></div>
        </div>
      ))}
    </div>
  );
};




