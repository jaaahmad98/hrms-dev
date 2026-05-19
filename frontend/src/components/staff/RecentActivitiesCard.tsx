import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Activity } from 'lucide-react';

interface RecentActivitiesCardProps {
  activities?: Array<{
    id: number;
    date: string;
    location_name: string;
    clock_in_time: string;
    clock_out_time: string;
    status: 'on_time' | 'late';
    total_hours: string;
  }>;
}

const RecentActivitiesCard: React.FC<RecentActivitiesCardProps> = ({ activities }) => {
  const formatTime = (timeString: string) => {
    try {
      if (!timeString) return 'No Time';
      
      // Handle different date formats
      let date: Date;
      
      // Try parsing as-is first
      date = new Date(timeString);
      
      // If invalid, try common formats
      if (isNaN(date.getTime())) {
        // Try ISO format with timezone
        if (timeString.includes('T') && timeString.includes('Z')) {
          date = new Date(timeString);
        }
        // Try date with time format
        else if (timeString.includes(' ')) {
          date = new Date(timeString);
        }
        // Try just time format (HH:mm:ss)
        else if (timeString.match(/^\d{2}:\d{2}:\d{2}$/)) {
          const today = new Date();
          const [hours, minutes, seconds] = timeString.split(':');
          date = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 
                         parseInt(hours), parseInt(minutes), parseInt(seconds));
        }
        // Try date format (YYYY-MM-DD)
        else if (timeString.match(/^\d{4}-\d{2}-\d{2}$/)) {
          date = new Date(timeString + 'T00:00:00');
        }
        else {
          date = new Date(timeString);
        }
      }
      
      if (isNaN(date.getTime())) {
        console.warn('Could not parse time:', timeString);
        return 'Invalid Time';
      }
      
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      });
    } catch (error) {
      console.error('Error formatting time:', error, 'Input:', timeString);
      return 'Invalid Time';
    }
  };

  const processActivities = (activities: any[]) => {
    if (!activities || !Array.isArray(activities)) return [];
    
    // Debug: Log the raw activities data
    console.log('Recent Activities Raw Data:', activities);
    
    const processedActivities: Array<{
      type: 'clock_in' | 'clock_out';
      time: string;
      location: string;
      status?: 'on_time' | 'late';
    }> = [];
    
    // Process each activity record to create separate clock in and clock out entries
    activities.forEach(activity => {
      // Add clock in activity
      if (activity.clock_in_time) {
        processedActivities.push({
          type: 'clock_in',
          time: activity.clock_in_time,
          location: activity.location_name || 'Unknown Location',
          status: activity.status
        });
      }
      
      // Add clock out activity
      if (activity.clock_out_time) {
        processedActivities.push({
          type: 'clock_out',
          time: activity.clock_out_time,
          location: activity.location_name || 'Unknown Location',
          status: activity.status
        });
      }
    });
    
    // Sort by time descending (most recent first) and take only the 4 most recent
    return processedActivities
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
      .slice(0, 4);
  };

  const processedActivities = processActivities(activities || []);

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="w-5 h-5" />
          Recent Activities
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        {processedActivities.length > 0 ? (
          <div className="space-y-3 flex-1">
            {processedActivities.map((activity, index) => (
              <div key={index} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                <div className={`w-2 h-2 rounded-full ${activity.type === 'clock_in' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {activity.type === 'clock_in' ? 'Clocked In' : 'Clocked Out'}
                    </p>
                    {activity.status && (
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        activity.status === 'on_time' 
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' 
                          : 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200'
                      }`}>
                        {activity.status === 'on_time' ? 'On Time' : 'Late'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatTime(activity.time)} • {activity.location}
                  </p>
                </div>
              </div>
            ))}
            {/* Fill remaining space if less than 4 activities */}
            {processedActivities.length < 4 && (
              <div className="flex-1"></div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-center">
            <div>
              <Activity className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No recent activities</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default RecentActivitiesCard;