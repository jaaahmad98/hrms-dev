import React from 'react';
import { Card, CardContent, CardHeader } from '../ui/card';
import { Skeleton } from '../ui/skeleton';

const LoadingSkeleton: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Location Map and Stats Cards - Same Line */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
        {/* Location Map Skeleton - Left Side */}
        <div className="lg:col-span-2 h-full">
          <Card className="overflow-hidden flex flex-col h-full">
            <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 flex-grow flex flex-col min-h-[400px] sm:min-h-[500px]">
              {/* Header Skeleton */}
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-8 w-48" />
                  <Skeleton className="h-4 w-32" />
                </div>
                <Skeleton className="h-10 w-10 rounded-xl" />
              </div>
              
              {/* Date and Time Skeleton */}
              <div className="bg-muted/50 rounded-xl p-4 border">
                <div className="text-center space-y-2">
                  <Skeleton className="h-4 w-48 mx-auto" />
                  <Skeleton className="h-10 w-32 mx-auto" />
                </div>
              </div>
              
              {/* Map Skeleton */}
              <div className="flex-grow min-h-[300px] sm:min-h-[350px] bg-muted/30 rounded-2xl flex items-center justify-center">
                <div className="text-center space-y-4">
                  <Skeleton className="h-16 w-16 rounded-2xl mx-auto" />
                  <Skeleton className="h-6 w-32" />
                  <Skeleton className="h-4 w-48" />
                </div>
              </div>
              
              {/* Clock Button Skeleton */}
              <div className="sticky bottom-0 z-50 bg-card pt-4 -mx-4 px-4 pb-4 border-t border-border sm:relative sm:bg-transparent sm:border-t-0 sm:pt-0 sm:-mx-0 sm:px-0 sm:pb-0">
                <Skeleton className="h-16 w-full rounded-2xl" />
              </div>
            </div>
          </Card>
        </div>

        {/* Stats Cards and Recent Activities - Right Side */}
        <div className="lg:col-span-1 space-y-6 h-full flex flex-col">
          {/* Stats Cards Skeleton - 2x2 Grid */}
          <div className="grid grid-cols-2 gap-4">
            {[...Array(4)].map((_, index) => (
              <Card key={index} className="h-full">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-8 w-16" />
                    </div>
                    <Skeleton className="h-8 w-8" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          
          {/* Recent Activities Skeleton */}
          <Card className="h-full flex flex-col">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-5" />
                <Skeleton className="h-6 w-32" />
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col">
              <div className="space-y-3 flex-1">
                {[...Array(4)].map((_, index) => (
                  <div key={index} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                    <Skeleton className="w-2 h-2 rounded-full" />
                    <div className="flex-1 space-y-1">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Current Status Skeleton - Full Width */}
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-4 w-40" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-4 w-36" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default LoadingSkeleton;
