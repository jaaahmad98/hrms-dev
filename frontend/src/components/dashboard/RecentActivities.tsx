import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/card';
import { Badge } from '../ui/badge';
import { Clock3, MapPin } from 'lucide-react';

interface Activity {
  staff_name: string;
  location_name: string;
  clock_in_time: string;
  clock_out_time: string | null;
  status: 'clock_in' | 'clock_out';
  date: string;
}

interface RecentActivitiesProps {
  activities: Activity[];
  isLoading?: boolean;
}

export const RecentActivities: React.FC<RecentActivitiesProps> = ({
  activities,
  isLoading = false
}) => {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Activities</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(4)].map((_, index) => (
              <div key={index} className="flex items-center gap-3 p-2 rounded-lg">
                <div className="h-8 w-8 bg-muted animate-pulse rounded-full"></div>
                <div className="flex-1">
                  <div className="h-4 w-24 bg-muted animate-pulse rounded mb-1"></div>
                  <div className="h-3 w-32 bg-muted animate-pulse rounded mb-1"></div>
                  <div className="h-3 w-20 bg-muted animate-pulse rounded"></div>
                </div>
                <div className="h-5 w-16 bg-muted animate-pulse rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (activities.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Activities</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12">
            <Clock3 className="h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-muted-foreground text-center">No Recent Activities</p>
            <p className="text-sm text-muted-foreground text-center mt-1">
              Staff activities will appear here
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activities</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 max-h-80 overflow-y-auto">
          {activities.slice(0, 4).map((activity, index) => (
            <div key={index} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-xs font-semibold">
                {activity.staff_name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {activity.staff_name}
                </p>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  <span className="truncate">{activity.location_name}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {activity.clock_in_time} - {activity.clock_out_time || 'Ongoing'}
                </p>
              </div>
              <Badge 
                variant={activity.status === 'clock_in' ? 'default' : 'secondary'}
                className="text-xs"
              >
                {activity.status === 'clock_in' ? 'Clock In' : 'Clock Out'}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default RecentActivities;










