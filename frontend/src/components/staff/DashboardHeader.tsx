import React from 'react';
import { PageHeader } from '../ui/page-header';
import ClockStatusCard from './ClockStatusCard';

interface DashboardHeaderProps {
  staffName: string;
  currentTime: Date;
  isClockedIn: boolean;
  isClockLoading: boolean;
  isComplete: boolean;
  locationValidation: {
    isValid: boolean;
    nearestLocation?: { name: string; distance: number };
    error?: string;
  };
  onClockIn: () => void;
  onClockOut: () => void;
}

const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  staffName,
  currentTime,
  isClockedIn,
  isClockLoading,
  isComplete,
  locationValidation,
  onClockIn,
  onClockOut
}) => {
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header - Always show, no skeleton */}
      <PageHeader 
        title="Staff Dashboard" 
        description="Manage your attendance and view your work status"
      />

      {/* Welcome Card with Clock Status - Always show, no skeleton */}
      <div className="bg-card border rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground mb-1">
              Welcome back, {staffName}!
            </h2>
            <p className="text-sm text-muted-foreground">
              {formatDate(currentTime)} • {formatTime(currentTime)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <ClockStatusCard
              isClockedIn={isClockedIn}
              isClockLoading={isClockLoading}
              isComplete={isComplete}
              locationValidation={locationValidation}
              onClockIn={onClockIn}
              onClockOut={onClockOut}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardHeader;




