import React from 'react';
import { Card, CardContent } from '../ui/card';
import { Skeleton } from '../ui/skeleton';

export const SummaryCardsSkeleton: React.FC = () => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-center">
            <Skeleton className="h-6 w-6 sm:h-8 sm:w-8 rounded" />
            <div className="ml-3 sm:ml-4 min-w-0">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-6 w-12" />
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-center">
            <Skeleton className="h-6 w-6 sm:h-8 sm:w-8 rounded" />
            <div className="ml-3 sm:ml-4 min-w-0">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-6 w-12" />
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card className="sm:col-span-2 lg:col-span-1">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-center">
            <Skeleton className="h-6 w-6 sm:h-8 sm:w-8 rounded" />
            <div className="ml-3 sm:ml-4 min-w-0">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-6 w-12" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};



