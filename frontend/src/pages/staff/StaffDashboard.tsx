import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { dashboardService } from '../../services/dashboard';
import { attendanceService } from '../../services/attendance';
import { getCurrentPosition } from '../../utils/geolocation';
import { findNearestLocation, formatDistance } from '../../utils/locationUtils';
import type { StaffLocation } from '../../types/staffLocation';

// Import new components
import LocationMapLeaflet from '../../components/staff/LocationMapLeaflet';
import StatsCards from '../../components/staff/StatsCards';
import RecentActivitiesCard from '../../components/staff/RecentActivitiesCard';
import LoadingSkeleton from '../../components/staff/LoadingSkeleton';
import LateClockInDialog from '../../components/staff/LateClockInDialog';
import EarlyCheckoutDialog from '../../components/staff/EarlyCheckoutDialog';
import { PageHeader } from '../../components/ui/page-header';

interface StaffDashboardProps {
  user: {
    type: 'admin' | 'hr' | 'employee';
    email: string;
    name: string;
    staff_id: number;
  };
}

interface StaffDashboardData {
  success: boolean;
  message: string;
  staff_info: {
    staff_id: number;
    staff_name: string;
    full_name?: string;
    role: string;
    department: string;
    company: string;
  };
  current_status: {
    clock_status: 'clocked_in' | 'clocked_out' | 'not_clocked_in';
    current_location: string;
    current_time: string;
    today_date: string;
  };
  today_shift: {
    id: number;
    start_time: string;
    end_time: string;
    grace_period_minutes: number;
    is_active: boolean;
    location_name: string;
    location_latitude: number | null;
    location_longitude: number | null;
    location_radius?: number | null;
    location_address?: string | null;
    shift_name: string;
  } | null;
  current_location_info: {
    id: number;
    name: string;
    address: string;
    latitude: number;
    longitude: number;
  };
  upcoming_shifts: Array<{
    id: number;
    date: string;
    start_time: string;
    end_time: string;
    location_name: string;
    location_latitude: number;
    location_longitude: number;
    location_radius?: number | null;
    location_address?: string | null;
    shift_name: string;
  }>;
  recent_activities: Array<{
    id: number;
    date: string;
    location_name: string;
    clock_in_time: string;
    clock_out_time: string;
    status: 'on_time' | 'late';
    total_hours: string;
  }>;
  work_hours: {
    weekly_hours: string;
    weekly_hours_formatted: string;
  };
  late_hours: {
    total_late_hours: string;
    weekly_late_hours: string;
    total_late_hours_formatted: string;
    weekly_late_hours_formatted: string;
  };
}

const StaffDashboard: React.FC<StaffDashboardProps> = ({ user }) => {
  const [dashboardData, setDashboardData] = useState<StaffDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isClockedIn, setIsClockedIn] = useState(false);
  const [isClockLoading, setIsClockLoading] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [hasCompletedToday, setHasCompletedToday] = useState(false);
  const [lastClickTime, setLastClickTime] = useState(0);
  const [assignedLocations, setAssignedLocations] = useState<StaffLocation[]>([]);
  const [locationValidation, setLocationValidation] = useState<{
    isValid: boolean;
    nearestLocation?: { name: string; distance: number };
    error?: string;
  }>({ isValid: false });
  const [isValidatingLocation, setIsValidatingLocation] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null>(null);
  const [showLateDialog, setShowLateDialog] = useState(false);
  const [pendingClockInData, setPendingClockInData] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [showEarlyCheckoutDialog, setShowEarlyCheckoutDialog] = useState(false);
  const [pendingClockOutData, setPendingClockOutData] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);


  // Monitor clock status changes
  useEffect(() => {
    console.log('Clock status changed:', isClockedIn);
  }, [isClockedIn]);


  // Load dashboard data
  useEffect(() => {
    const loadInitialData = async () => {
      await Promise.all([
        loadDashboardData(),
        getUserCurrentLocation()
      ]);
    };
    loadInitialData();
  }, []);


  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      
      // Load staff dashboard data
      const dashboardResponse = await dashboardService.getStaffDashboard();
      console.log('Dashboard data loaded:', dashboardResponse);
      setDashboardData(dashboardResponse);

      // Update clock status from dashboard data
      if (dashboardResponse) {
        const clockStatus = dashboardResponse.current_status?.clock_status;
        const isClockedIn = clockStatus === 'clocked_in';
        setIsClockedIn(isClockedIn);
        
        // Check if user has completed attendance for today
        const isComplete = clockStatus === 'clocked_out';
        const hasCompletedToday = isComplete;
        setIsComplete(isComplete);
        setHasCompletedToday(hasCompletedToday);
        
        console.log('Clock status from dashboard:', { isClockedIn, isComplete, hasCompletedToday });
      }

      // Use location data from dashboard response
      if (dashboardResponse?.today_shift) {
        const todayShift = dashboardResponse.today_shift;
        const apiRadius = todayShift.location_radius;
        const resolvedRadius =
          apiRadius != null && Number.isFinite(Number(apiRadius)) && Number(apiRadius) > 0
            ? Number(apiRadius)
            : 200;
        const locationData: StaffLocation[] = [{
          id: todayShift.id,
          staffFK: user.staff_id,
          staff_username: dashboardResponse.staff_info.staff_name,
          staff_email: '',
          locationFK: todayShift.id,
          location_name: todayShift.location_name,
          location_address: todayShift.location_address?.trim() || '',
          location_latitude: todayShift.location_latitude ?? undefined,
          location_longitude: todayShift.location_longitude ?? undefined,
          location_radius: resolvedRadius,
          company_name: dashboardResponse.staff_info.company,
          assigned_date: dashboardResponse.current_status.today_date
        }];
        
        console.log('Location data from dashboard:', locationData);
        setAssignedLocations(locationData);
        await validateCurrentLocation(locationData);
      } else {
        setAssignedLocations([]);
        setLocationValidation({
          isValid: false,
          error: 'No assigned locations found'
        });
      }
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };


  // Check if user is clocking in late
  const isLateForShift = (): boolean => {
    // Use today_shift from new API structure
    const shiftData = dashboardData?.today_shift;
    if (!shiftData?.start_time) {
      console.log('No shift start time available');
      return false;
    }
    
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes(); // Convert to minutes
    
    // Parse shift start time (assuming format like "09:00" or "9:00 AM")
    const shiftStartTime = shiftData.start_time;
    console.log('Shift start time from API:', shiftStartTime);
    
    const [timePart, period] = shiftStartTime.split(' ');
    console.log('Parsed time parts:', { timePart, period });
    
    let shiftHour: number, shiftMinute: number;
    
    if (period) {
      // Handle AM/PM format
      const [hour, minute] = timePart.split(':').map(Number);
      shiftHour = period.toUpperCase() === 'PM' && hour !== 12 ? hour + 12 : 
                  period.toUpperCase() === 'AM' && hour === 12 ? 0 : hour;
      shiftMinute = minute || 0;
    } else {
      // Handle 24-hour format (including with seconds like "09:00:00")
      const timeParts = timePart.split(':');
      shiftHour = parseInt(timeParts[0], 10);
      shiftMinute = parseInt(timeParts[1], 10) || 0;
    }
    
    const shiftStartMinutes = shiftHour * 60 + shiftMinute;
    
    // Get grace period from shift data, default to 5 minutes if not available
    const gracePeriodMinutes = shiftData.grace_period_minutes ?? 5;
    
    console.log('Time comparison:', {
      currentTime: `${now.getHours()}:${now.getMinutes().toString().padStart(2, '0')}`,
      currentTimeMinutes: currentTime,
      shiftStartTime: `${shiftHour}:${shiftMinute.toString().padStart(2, '0')}`,
      shiftStartMinutes: shiftStartMinutes,
      gracePeriodMinutes: gracePeriodMinutes,
      isLate: currentTime > shiftStartMinutes + gracePeriodMinutes,
      gracePeriod: shiftStartMinutes + gracePeriodMinutes
    });
    
    // Consider late if more than grace period minutes after shift start
    return currentTime > shiftStartMinutes + gracePeriodMinutes;
  };

  const formatTimeForDisplay = (): string => {
    const now = new Date();
    return now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const formatShiftTime = (shiftTime: string): string => {
    // Parse shift time (assuming format like "09:00:00")
    const [timePart] = shiftTime.split(' ');
    const timeParts = timePart.split(':');
    const hour = parseInt(timeParts[0], 10);
    const minute = parseInt(timeParts[1], 10) || 0;

    // Convert to 12-hour format
    const date = new Date();
    date.setHours(hour, minute, 0, 0);

    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  // Check if user is checking out before shift end time
  const isEarlyCheckout = (): boolean => {
    const currentShift = dashboardData?.today_shift;
    if (!currentShift?.end_time) return false;

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();

    // Parse shift end time (format: "17:00:00" or "5:00 PM")
    const endTimeStr = currentShift.end_time;
    let shiftEndHour: number, shiftEndMinute: number;

    if (endTimeStr.includes(':')) {
      // Handle "HH:mm:ss" format
      const [timePart] = endTimeStr.split(' ');
      const timeParts = timePart.split(':');
      shiftEndHour = parseInt(timeParts[0], 10);
      shiftEndMinute = parseInt(timeParts[1], 10) || 0;
    } else {
      // Handle 12-hour format (fallback)
      const endTime = new Date(`2000-01-01 ${endTimeStr}`);
      shiftEndHour = endTime.getHours();
      shiftEndMinute = endTime.getMinutes();
    }

    const shiftEndTime = shiftEndHour * 60 + shiftEndMinute;

    // Allow 5 minutes grace period before shift end
    return currentTime < (shiftEndTime - 5);
  };

  // Get current time formatted for display
  const getCurrentTimeFormatted = (): string => {
    return new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const validateCurrentLocation = async (locations: StaffLocation[]) => {
    if (locations.length === 0) {
      setLocationValidation({ 
        isValid: false, 
        error: 'No assigned locations found' 
      });
      return;
    }

    try {
      setIsValidatingLocation(true);
      const userCoords = await getCurrentPosition();
      
      // Only use real coordinates from API - filter out locations without coordinates
      const locationsWithCoords = locations.filter(loc => 
        loc.location_latitude && loc.location_longitude
      ).map(loc => ({
        ...loc,
        latitude: loc.location_latitude!,
        longitude: loc.location_longitude!,
        radius: loc.location_radius || 200 // Default radius if not provided
      }));

      // If no locations have coordinates, show error
      if (locationsWithCoords.length === 0) {
        setLocationValidation({
          isValid: false,
          error: 'No locations with coordinates found. Please contact admin to set up location coordinates.'
        });
        return;
      }


      // Find the nearest location
      const nearest = findNearestLocation(
        userCoords.latitude, 
        userCoords.longitude, 
        locationsWithCoords
      );


      if (nearest && nearest.location_name && nearest.distance !== undefined) {
        // Check if user is within the radius of the nearest location
        const isWithinRadius = nearest.radius ? nearest.distance <= nearest.radius : false;
        
        // Debug logging
        console.log('Location Validation Debug:', {
          nearestLocation: nearest.location_name,
          distance: nearest.distance,
          radius: nearest.radius,
          isWithinRadius: isWithinRadius,
          distanceInMeters: Math.round(nearest.distance),
          radiusInMeters: Math.round(nearest.radius || 0)
        });
        
        setLocationValidation({
          isValid: isWithinRadius,
          nearestLocation: {
            name: nearest.location_name,
            distance: nearest.distance
          },
          error: isWithinRadius ? undefined : `You are ${formatDistance(nearest.distance)} away. Must be within ${formatDistance(nearest.radius || 0)} radius to clock in.`
        });
      } else {
        setLocationValidation({
          isValid: false,
          error: 'No valid locations found within range'
        });
      }
    } catch (error) {
      console.error('Location validation error:', error);
      setLocationValidation({
        isValid: false,
        error: error instanceof Error ? error.message : 'Failed to validate location'
      });
    } finally {
      setIsValidatingLocation(false);
    }
  };

  // Silent refresh without loading state (for periodic updates)
  const loadDashboardDataSilently = useCallback(async () => {
    try {
      // Load staff dashboard data
      const dashboardResponse = await dashboardService.getStaffDashboard();
      console.log('Dashboard data refreshed silently:', dashboardResponse);
      setDashboardData(dashboardResponse);

      // Update clock status from dashboard data
      if (dashboardResponse) {
        const clockStatus = dashboardResponse.current_status?.clock_status;
        const isClockedIn = clockStatus === 'clocked_in';
        setIsClockedIn(isClockedIn);
        
        // Check if user has completed attendance for today
        const isComplete = clockStatus === 'clocked_out';
        const hasCompletedToday = isComplete;
        setIsComplete(isComplete);
        setHasCompletedToday(hasCompletedToday);
      }

      if (dashboardResponse?.today_shift) {
        const todayShift = dashboardResponse.today_shift;
        const apiRadius = todayShift.location_radius;
        const resolvedRadius =
          apiRadius != null && Number.isFinite(Number(apiRadius)) && Number(apiRadius) > 0
            ? Number(apiRadius)
            : 200;
        const locationData: StaffLocation[] = [{
          id: todayShift.id,
          staffFK: user.staff_id,
          staff_username: dashboardResponse.staff_info.staff_name,
          staff_email: '',
          locationFK: todayShift.id,
          location_name: todayShift.location_name,
          location_address: todayShift.location_address?.trim() || '',
          location_latitude: todayShift.location_latitude ?? undefined,
          location_longitude: todayShift.location_longitude ?? undefined,
          location_radius: resolvedRadius,
          company_name: dashboardResponse.staff_info.company,
          assigned_date: dashboardResponse.current_status.today_date
        }];
        
        setAssignedLocations(locationData);
        await validateCurrentLocation(locationData);
      } else {
        setAssignedLocations([]);
        setLocationValidation({
          isValid: false,
          error: 'No assigned locations found'
        });
      }

    } catch (error) {
      console.error('Error refreshing dashboard data silently:', error);
      // Don't show error toast for silent refresh
    }
  }, [user.staff_id, validateCurrentLocation]);

  // Periodically refresh dashboard data to stay in sync with server (without loading state)
  useEffect(() => {
    const interval = setInterval(() => {
      loadDashboardDataSilently();
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, [loadDashboardDataSilently]);

  const handleClockIn = async () => {
    // Prevent rapid clicking (debounce)
    const now = Date.now();
    if (now - lastClickTime < 2000) { // 2 second debounce
      toast.error('Please wait before clicking again');
      return;
    }
    setLastClickTime(now);

    // Prevent double clicks and multiple clock ins
    if (isClockLoading || isComplete || hasCompletedToday || isClockedIn) {
      if (isClockedIn) {
        toast.error('You are already clocked in!');
      }
      return;
    }

    // Check location validation first
    if (!locationValidation.isValid) {
      toast.error(locationValidation.error || 'You must be at an assigned location to clock in');
      return;
    }

    try {
      setIsClockLoading(true);
      
      // Get current position for clock in
      const userCoords = await getCurrentPosition();
      
      // Find the nearest valid location
      const nearestLocation = assignedLocations.find(loc => 
        locationValidation.nearestLocation?.name === loc.location_name
      );

      if (!nearestLocation) {
        toast.error('No valid location found for clock in');
        return;
      }

      // Check if user is late for their shift
      const isLate = isLateForShift();
      console.log('Late check result:', isLate);
      
      if (isLate) {
        console.log('User is late, showing dialog');
        // Store the clock in data and show late dialog
        setPendingClockInData({
          latitude: userCoords.latitude,
          longitude: userCoords.longitude
        });
        setShowLateDialog(true);
        setIsClockLoading(false);
        return;
      } else {
        console.log('User is on time, proceeding with normal clock in');
      }

      // If not late, proceed with normal clock in
      await performClockIn({
        latitude: userCoords.latitude,
        longitude: userCoords.longitude
      });

    } catch (error) {
      console.error('Clock in error:', error);
      toast.error('Failed to clock in. Please try again.');
    } finally {
      setIsClockLoading(false);
    }
  };

  const performClockIn = async (clockInData: { latitude: number; longitude: number }, notes?: string) => {
    try {
      const response = await attendanceService.clockIn({
        latitude: clockInData.latitude,
        longitude: clockInData.longitude,
        device_info: navigator.userAgent,
        ...(notes && { notes })
      });

      console.log('Clock in response:', response);

      if (response.error) {
        console.error('Clock in error:', response.error);
        toast.error(response.error);
      } else {
        console.log('Clock in successful, updating state...');
        toast.success('Clocked in successfully!');
        setIsClockedIn(true);
        setIsComplete(false); // Reset complete status when clocking in
        setHasCompletedToday(false);
        console.log('Clock status updated to: true');
        // Refresh dashboard data silently
        await loadDashboardDataSilently();
      }
    } catch (error) {
      console.error('Clock in error:', error);
      toast.error('Failed to clock in. Please try again.');
    }
  };

  const handleLateClockInConfirm = async (reason: string) => {
    if (!pendingClockInData) return;
    
    setIsClockLoading(true);
    setShowLateDialog(false);
    
    await performClockIn(pendingClockInData, `Late reason : ${reason}`);
    
    setPendingClockInData(null);
    setIsClockLoading(false);
  };

  const handleLateClockInCancel = () => {
    setShowLateDialog(false);
    setPendingClockInData(null);
    setIsClockLoading(false);
  };

  const handleEarlyCheckoutConfirm = async () => {
    if (!pendingClockOutData) return;

    setShowEarlyCheckoutDialog(false);
    await performClockOut(pendingClockOutData);
    setPendingClockOutData(null);
  };

  const handleEarlyCheckoutCancel = () => {
    setShowEarlyCheckoutDialog(false);
    setPendingClockOutData(null);
  };

  const handleClockOut = async () => {
    // Prevent rapid clicking (debounce)
    const now = Date.now();
    if (now - lastClickTime < 2000) { // 2 second debounce
      toast.error('Please wait before clicking again');
      return;
    }
    setLastClickTime(now);

    // Prevent double clicks and multiple clock outs
    if (isClockLoading || isComplete || hasCompletedToday || !isClockedIn) {
      if (!isClockedIn) {
        toast.error('You are not clocked in!');
      }
      return;
    }

    try {
      // Get current position for clock out (API requires location data)
      const userCoords = await getCurrentPosition();
      
      // Find the nearest valid location
      const nearestLocation = assignedLocations.find(loc => 
        locationValidation.nearestLocation?.name === loc.location_name
      );

      if (!nearestLocation) {
        toast.error('No valid location found for clock out');
        return;
      }

      // Check if user is checking out early
      if (isEarlyCheckout()) {
        // Store clock out data and show confirmation dialog
        setPendingClockOutData({
          latitude: userCoords.latitude,
          longitude: userCoords.longitude
        });
        setShowEarlyCheckoutDialog(true);
        return;
      }

      // Proceed with normal clock out
      await performClockOut({
        latitude: userCoords.latitude,
        longitude: userCoords.longitude
      });
    } catch (error) {
      console.error('Clock out error:', error);
      if (error instanceof Error && error.message.includes('location')) {
        toast.error('Location access required for clock out. Please enable location services.');
      } else {
        toast.error('Failed to clock out. Please try again.');
      }
    }
  };

  // Centralized clock out function
  const performClockOut = async (clockOutData: {
    latitude: number;
    longitude: number;
  }) => {
    try {
      setIsClockLoading(true);

      console.log('Clock out request:', {
        latitude: clockOutData.latitude,
        longitude: clockOutData.longitude
      });

      const response = await attendanceService.clockOut({
        latitude: clockOutData.latitude,
        longitude: clockOutData.longitude
      });

      console.log('Clock out response:', response);

      if (response.error) {
        console.error('Clock out error:', response.error);
        toast.error(response.error);
      } else {
        console.log('Clock out successful, updating state...');
        toast.success('Clocked out successfully!');
        // Immediately set completion status to prevent further clicks
        setIsClockedIn(false);
        setIsComplete(true);
        setHasCompletedToday(true);
        console.log('Clock status updated to: false, marked as complete');
        // Refresh dashboard data silently
        await loadDashboardDataSilently();
      }
    } catch (error) {
      console.error('Clock out error:', error);
      if (error instanceof Error && error.message.includes('location')) {
        toast.error('Location access required for clock out. Please enable location services.');
      } else {
        toast.error('Failed to clock out. Please try again.');
      }
    } finally {
      setIsClockLoading(false);
    }
  };


  const getUserCurrentLocation = async (): Promise<{
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null> => {
    try {
      const position = await getCurrentPosition();
      const location = {
        latitude: position.latitude,
        longitude: position.longitude,
        accuracy: 10 // Default accuracy since UserCoordinates doesn't include it
      };
      setUserLocation(location);
      return location;
    } catch (error) {
      console.error('Error getting current location:', error);
      setUserLocation(null);
      return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader 
        title="Staff Dashboard" 
        description="Manage your attendance and view your work status"
      />
      
      {isLoading ? (
        <LoadingSkeleton />
      ) : (
        <>
          {/* Location Map and Stats Cards - Same Line */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
            {/* Location Map with Clock Functionality */}
            <div className="lg:col-span-2 h-full">
              <LocationMapLeaflet
                userLocation={userLocation}
                assignedLocations={assignedLocations}
                isValidatingLocation={isValidatingLocation}
                onRefreshLocation={async () => {
                  await getUserCurrentLocation();
                  await validateCurrentLocation(assignedLocations);
                }}
                isClockedIn={isClockedIn}
                isClockLoading={isClockLoading}
                isComplete={isComplete}
                locationValidation={locationValidation}
                onClockIn={handleClockIn}
                onClockOut={handleClockOut}
                userName={dashboardData?.staff_info?.full_name || dashboardData?.staff_info?.staff_name || user.name}
                currentShift={dashboardData?.today_shift ?? undefined}
              />
            </div>

            {/* Stats Cards and Recent Activities */}
            <div className="lg:col-span-1 space-y-6 h-full flex flex-col">
              {/* Updated to use new API format with weekly hours and late hours */}
              <StatsCards
                department={dashboardData?.staff_info?.department}
                company={dashboardData?.staff_info?.company}
                weeklyHours={dashboardData?.work_hours?.weekly_hours_formatted || '0h 0m'}
                lateHours={dashboardData?.late_hours?.weekly_late_hours_formatted || '0h 0m'}
              />
              
              {/* Recent Activities */}
              <RecentActivitiesCard
                activities={dashboardData?.recent_activities}
              />
            </div>
          </div>
        </>
      )}

      {/* Late Clock-In Dialog */}
      <LateClockInDialog
        isOpen={showLateDialog}
        onClose={handleLateClockInCancel}
        onConfirm={handleLateClockInConfirm}
        shiftStartTime={formatShiftTime(dashboardData?.today_shift?.start_time || '')}
        currentTime={formatTimeForDisplay()}
        isSubmitting={isClockLoading}
      />

      {/* Early Checkout Dialog */}
      <EarlyCheckoutDialog
        isOpen={showEarlyCheckoutDialog}
        onClose={handleEarlyCheckoutCancel}
        onConfirm={handleEarlyCheckoutConfirm}
        shiftEndTime={formatShiftTime(dashboardData?.today_shift?.end_time || '')}
        currentTime={getCurrentTimeFormatted()}
        isSubmitting={isClockLoading}
      />
    </div>
  );
};

export default StaffDashboard;