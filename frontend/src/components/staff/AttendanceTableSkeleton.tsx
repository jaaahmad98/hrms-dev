import React from 'react';
import { Card, CardContent, CardHeader } from '../ui/card';
import { Skeleton } from '../ui/skeleton';

export const AttendanceTableSkeleton: React.FC = () => {
  return (
    <Card>
      <CardHeader className="pb-2">
        <Skeleton className="h-6 w-40" />
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-3">
          {/* Search and controls skeleton */}
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between py-1 sm:py-2 gap-2 sm:gap-3">
            <div className="flex items-center gap-3 sm:gap-4 w-full lg:w-auto">
              <Skeleton className="h-10 w-full lg:w-80" />
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 w-full lg:w-auto">
              <div className="flex items-center space-x-2 w-full sm:w-auto">
                <div className="flex items-center gap-2 w-full sm:w-auto relative">
                  <Skeleton className="h-4 w-8" />
                  <Skeleton className="h-10 w-20" />
                </div>
              </div>
            </div>
          </div>
          
          {/* Table skeleton */}
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
          
          {/* Pagination skeleton */}
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-32" />
            <div className="flex items-center space-x-2">
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-8 w-8" />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};



