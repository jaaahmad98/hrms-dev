import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { CheckCircle, Clock } from 'lucide-react';
import type { AttendanceRecord } from '../../services/attendance';

interface CurrentStatusCardProps {
  currentShift?: {
    shift_name: string;
    start_time: string;
    end_time: string;
  };
  currentAttendance?: AttendanceRecord | null;
}

const CurrentStatusCard: React.FC<CurrentStatusCardProps> = ({
  currentShift,
  currentAttendance
}) => {
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          Current Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {currentShift ? (
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Current Shift</p>
              <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {currentShift.shift_name}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {currentShift.start_time} - {currentShift.end_time}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Today's Attendance</p>
              <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {currentAttendance ? 'Present' : 'Absent'}
              </p>
              {currentAttendance && (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Clocked in at {formatTime(new Date(currentAttendance.clock_in_time))}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-8">
            <Clock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No current shift assigned</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CurrentStatusCard;