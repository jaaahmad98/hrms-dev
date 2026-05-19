import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { MapPin, RefreshCw, CheckCircle, XCircle, LogIn, LogOut } from 'lucide-react';
import { toast } from 'sonner';

// Leaflet imports
import { MapContainer, TileLayer, Marker, Circle, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './LocationMapLeaflet.css';

// Import utility functions
import { formatDistance } from '../../utils/locationUtils';
import { Card } from '../ui/card';
import LocationPermissionDialog from './LocationPermissionDialog';

interface LocationMapLeafletProps {
  userLocation: {
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null;
  assignedLocations: Array<{
    id: number;
    location_name: string;
    location_address: string;
    company_name: string;
    location_latitude?: number;
    location_longitude?: number;
    location_radius?: number;
  }>;
  isValidatingLocation: boolean;
  onRefreshLocation: () => void;
  // Clock functionality props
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
  // User info for greeting
  userName?: string;
  // Shift information
  currentShift?: {
    id: number;
    start_time: string;
    end_time: string;
    location_name: string;
    shift_name: string;
  };
  /** Optional mailto link for “Contact” actions (HR / admin). */
  attendanceSupportMailto?: string;
}

// Fix for default markers in Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom user location icon
const userLocationIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" fill="#3b82f6" stroke="white" stroke-width="3"/>
      <circle cx="12" cy="12" r="4" fill="white"/>
      <text x="12" y="16" text-anchor="middle" fill="#3b82f6" font-size="8" font-weight="bold">U</text>
    </svg>
  `),
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12]
});

// Custom work location icon
const workLocationIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" fill="#10b981" stroke="white" stroke-width="3"/>
      <circle cx="12" cy="12" r="4" fill="white"/>
      <text x="12" y="16" text-anchor="middle" fill="#10b981" font-size="8" font-weight="bold">W</text>
    </svg>
  `),
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12]
});

// Memoized work location marker component for better performance
const WorkLocationMarker = React.memo(({ 
  location, 
  workLocationIcon 
}: { 
  location: {
    lat: number;
    lng: number;
    name: string;
    address: string;
    company: string;
    distance: number;
    radius?: number;
  };
  workLocationIcon: L.Icon;
}) => {
  const labelIcon = useMemo(() => L.divIcon({
    className: 'location-label',
    html: `
      <div style="
        background: rgba(16, 185, 129, 0.9);
        color: white;
        padding: 3px 6px;
        border-radius: 8px;
        font-size: 9px;
        font-weight: 600;
        white-space: nowrap;
        box-shadow: 0 2px 4px rgba(0,0,0,0.3);
        border: 1px solid white;
        text-align: center;
        max-width: 100px;
        overflow: hidden;
        text-overflow: ellipsis;
        word-break: break-word;
        line-height: 1.1;
        transform: translateY(-8px);
      " title="${location.name}">${location.name.length > 12 ? location.name.substring(0, 12) + '...' : location.name}</div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  }), [location.name]);

  return (
    <React.Fragment>
      <Marker position={[location.lat, location.lng]} icon={workLocationIcon}>
        <Popup>
          <div style={{ minWidth: '220px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>{location.name}</h3>
            <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#6b7280' }}>{location.company}</p>
            <p style={{ margin: '0 0 8px 0', fontSize: '11px', color: '#9ca3af' }}>{location.address}</p>
            <div style={{ margin: '8px 0', padding: '4px 8px', background: '#f0fdf4', borderRadius: '4px', fontSize: '10px', color: '#166534' }}>
              Distance: {formatDistance(location.distance)}
            </div>
            {location.radius && (
              <div style={{ padding: '4px 8px', background: '#f3f4f6', borderRadius: '4px', fontSize: '10px', color: '#374151' }}>
                Radius: {formatDistance(location.radius)}
              </div>
            )}
          </div>
        </Popup>
      </Marker>

      {/* Location Name Label - Positioned above the marker */}
      <Marker 
        position={[location.lat + 0.0001, location.lng]} 
        icon={labelIcon}
      />

      {/* Location Radius Circle */}
      {location.radius && (
        <Circle
          center={[location.lat, location.lng]}
          radius={location.radius}
          pathOptions={{
            color: '#10b981',
            fillColor: '#10b981',
            fillOpacity: 0.1,
            weight: 2,
            dashArray: '5, 5'
          }}
        />
      )}
    </React.Fragment>
  );
});


const LocationMapLeaflet: React.FC<LocationMapLeafletProps> = ({
  userLocation,
  assignedLocations,
  isValidatingLocation,
  onRefreshLocation,
  isClockedIn,
  isClockLoading,
  isComplete,
  locationValidation,
  onClockIn,
  onClockOut,
  userName,
  currentShift,
  attendanceSupportMailto
}) => {
  const defaultAttendanceMailto =
    'mailto:?subject=' +
    encodeURIComponent('HRMS - Attendance / shift support') +
    '&body=' +
    encodeURIComponent(
      'Please help with my attendance (shift assignment or work location coordinates).\n\n'
    );
  const contactHref = attendanceSupportMailto ?? defaultAttendanceMailto;

  const assignedHasCoordinates = useMemo(
    () =>
      assignedLocations.some((loc) => {
        const lat = loc.location_latitude;
        const lng = loc.location_longitude;
        return (
          lat != null &&
          lng != null &&
          !Number.isNaN(Number(lat)) &&
          !Number.isNaN(Number(lng))
        );
      }),
    [assignedLocations]
  );

  const [nearbyLocations, setNearbyLocations] = useState<Array<{
    lat: number;
    lng: number;
    name: string;
    address: string;
    company: string;
    distance: number;
    radius?: number;
  }>>([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const mapRef = useRef<L.Map | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([3.1390, 101.6869]); // Default to Kuala Lumpur
  const [hasUserLocation, setHasUserLocation] = useState(false);
  const [showPermissionDialog, setShowPermissionDialog] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [isArrowSpinning, setIsArrowSpinning] = useState(false);

  // Memoize distance calculation to prevent unnecessary recalculations
  const calculateDistance = useCallback((lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Radius of the Earth in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c * 1000; // Distance in meters
  }, []);

  // Memoize location calculations
  const processedLocations = useMemo(() => {
    if (!userLocation || assignedLocations.length === 0) return [];
    
    const userLat = userLocation.latitude;
    const userLng = userLocation.longitude;

    // Only use real coordinates from API - filter out locations without coordinates
    const locationsWithCoords = assignedLocations
      .filter(loc => loc.location_latitude && loc.location_longitude)
      .map(loc => ({
        lat: loc.location_latitude!,
        lng: loc.location_longitude!,
        name: loc.location_name,
        address: loc.location_address,
        company: loc.company_name,
        radius: loc.location_radius || 200
      }));

    // Calculate distances for ALL locations (not just nearby ones)
    return locationsWithCoords
      .map(loc => ({
        ...loc,
        distance: calculateDistance(userLat, userLng, loc.lat, loc.lng)
      }))
      .sort((a, b) => a.distance - b.distance); // Sort by distance but show all
  }, [userLocation, assignedLocations, calculateDistance]);

  // Update processed locations when they change
  useEffect(() => {
    setNearbyLocations(processedLocations);
  }, [processedLocations]);

  // Center map on user location
  const centerMapOnUser = useCallback(() => {
    if (mapRef.current && userLocation) {
      const newCenter: [number, number] = [userLocation.latitude, userLocation.longitude];
      mapRef.current.setView(newCenter, 16); // Zoom level 16 for detailed view
      setMapCenter(newCenter);
      setHasUserLocation(true);
    }
  }, [userLocation]);

  // Center map on work locations if no user location
  const centerMapOnWorkLocations = useCallback(() => {
    if (mapRef.current && assignedLocations.length > 0) {
      // Use the first assigned location as center
      const firstLocation = assignedLocations[0];
      if (firstLocation.location_latitude && firstLocation.location_longitude) {
        const workCenter: [number, number] = [firstLocation.location_latitude, firstLocation.location_longitude];
        mapRef.current.setView(workCenter, 15); // Slightly wider view for work locations
        setMapCenter(workCenter);
        setHasUserLocation(false);
      }
    }
  }, [assignedLocations]);

  // Update time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Center map when user location changes or fallback to work locations
  useEffect(() => {
    if (mapRef.current) {
      if (userLocation) {
        // Always prioritize user location when available
        centerMapOnUser();
      } else if (assignedLocations.length > 0) {
        // Fallback to work locations
        centerMapOnWorkLocations();
      }
    }
  }, [userLocation, assignedLocations, centerMapOnUser, centerMapOnWorkLocations]);

  // Auto-center on user location when map is ready and user location is available
  useEffect(() => {
    if (isMapLoaded && userLocation && mapRef.current) {
      centerMapOnUser();
    }
  }, [isMapLoaded, userLocation, centerMapOnUser]);

  // Initialize location on component mount
  useEffect(() => {
    const initializeLocation = async () => {
      // Always try to get location on mount, even if userLocation exists
      try {
        // Try to get current position to trigger permission request
        await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
          });
        });
        
        // If successful, trigger location refresh
        await onRefreshLocation();
      } catch (error) {
        console.log('Location permission denied or error on init:', error);
        // Show permission dialog immediately if location fails
        if (!showPermissionDialog) {
          setShowPermissionDialog(true);
        }
      }
    };

    // Small delay to ensure component is fully mounted
    const timer = setTimeout(initializeLocation, 500);
    return () => clearTimeout(timer);
  }, []); // Only run on mount

  // Show permission dialog if no location and no work locations after initial load
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!userLocation && assignedLocations.length === 0 && !showPermissionDialog) {
        setShowPermissionDialog(true);
      }
    }, 2000); // Wait 2 seconds after component mount

    return () => clearTimeout(timer);
  }, [userLocation, assignedLocations.length, showPermissionDialog]);

  // Format shift time (e.g., "09:00:00" to "9:00 AM")
  const formatShiftTime = (timeString: string): string => {
    if (!timeString) return '';
    try {
      const [hours, minutes] = timeString.split(':');
      const hour = parseInt(hours, 10);
      const minute = parseInt(minutes, 10);
      const period = hour >= 12 ? 'PM' : 'AM';
      const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
      return `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
    } catch (error) {
      return timeString;
    }
  };

  // Handle map load event
  const handleMapReady = useCallback(() => {
    setIsMapLoaded(true);
  }, []);

  // Request location permission
  const handleRequestPermission = useCallback(async () => {
    setIsRequestingPermission(true);
    try {
      // Try to get current position to trigger permission request
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0
        });
      });
      
      // If successful, update location and close dialog
      console.log('Location permission granted, position:', position);
      
      // Show success message
      toast.success('Location access granted! Updating your position...');
      
      // Update the location in parent component
      await onRefreshLocation();
      
      // Close dialog after successful location update
      setTimeout(() => {
        setShowPermissionDialog(false);
      }, 1000);
      
    } catch (error) {
      console.error('Location permission denied or error:', error);
      // Show error message or keep dialog open
      toast.error('Location access was denied. Please enable location in your browser settings.');
    } finally {
      setIsRequestingPermission(false);
    }
  }, [onRefreshLocation]);

  // Enhanced refresh function that centers map
  const handleRefreshLocation = useCallback(async () => {
    // Start arrow spinning animation
    setIsArrowSpinning(true);
    
    try {
      await onRefreshLocation();
      // Center map on user location after refresh, or fallback to work locations
      setTimeout(() => {
        if (userLocation) {
          centerMapOnUser();
        } else if (assignedLocations.length > 0) {
          centerMapOnWorkLocations();
        } else {
          // No location available, show permission dialog
          setShowPermissionDialog(true);
        }
      }, 1000); // Small delay to ensure location is updated
    } catch (error) {
      console.error('Refresh location error:', error);
      // Show permission dialog if refresh fails
      setShowPermissionDialog(true);
    } finally {
      // Stop arrow spinning after 2 seconds
      setTimeout(() => {
        setIsArrowSpinning(false);
      }, 2000);
    }
  }, [onRefreshLocation, centerMapOnUser, centerMapOnWorkLocations, userLocation, assignedLocations]);



  return (
    <Card className="overflow-hidden flex flex-col h-full">
      <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 flex-grow flex flex-col" style={{ minHeight: '400px' }}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex-1 -mt-2">
            <h1 className="text-lg font-bold text-foreground">
              Hi {userName ? (userName.length > 15 ? userName.substring(0, 15) + '...' : userName) : 'there'}! 👋
            </h1>
            <p className="text-muted-foreground text-xs mt-1">Let's get to work!</p>
          </div>
          <div className="flex items-center justify-center ml-4">
            <button
              onClick={handleRefreshLocation}
              disabled={isValidatingLocation || isArrowSpinning}
              className="w-10 h-10 bg-primary text-primary-foreground rounded-xl flex items-center justify-center hover:bg-primary/90 transition-all duration-200 disabled:opacity-50 shadow-lg hover:shadow-xl hover:scale-105"
            >
              {isValidatingLocation ? (
                <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <RefreshCw 
                  className={`w-5 h-5 text-primary-foreground ${isArrowSpinning ? 'animate-spin' : ''}`}
                />
              )}
            </button>
          </div>
        </div>
        
        {/* Date and Time */}
        <div className="bg-muted/50 rounded-2xl p-4 sm:p-6 border shadow-sm">
          <div className="text-center">
            <p className="text-muted-foreground text-xs sm:text-sm mb-2 font-medium">
              {currentTime.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </p>
            <p className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground mb-3 sm:mb-4">
              {currentTime.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
              })}
            </p>
            {/* Shift Information */}
            {currentShift && (
              <div className="mt-3 sm:mt-4">
                <div className="inline-flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-xs sm:text-sm font-medium border border-green-200 dark:border-green-700 shadow-sm max-w-full">
                  <span className="flex items-center gap-1 flex-shrink-0">
                    <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <span className="hidden xs:inline">Today's Shift</span>
                    <span className="xs:hidden">Shift</span>
                  </span>
                  <span className="font-bold text-xs sm:text-sm truncate">
                    {formatShiftTime(currentShift.start_time)} - {formatShiftTime(currentShift.end_time)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
        {/* Map Container: require GPS or assignment context; separate no-shift vs missing coords */}
        {!userLocation && assignedLocations.length === 0 ? (
          <div className="w-full h-80 rounded-2xl bg-muted/50 border-2 border-dashed border-border flex items-center justify-center">
            <div className="text-center p-8">
              <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                <MapPin className="w-10 h-10 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-3">
                Location Access Required
              </h3>
              <p className="text-muted-foreground leading-relaxed mb-4">
                To use clock in/out features, we need access to your location.
              </p>
              <button
                type="button"
                onClick={() => setShowPermissionDialog(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:bg-primary/90 transition-colors"
              >
                <div className="w-2 h-2 bg-primary-foreground rounded-full animate-pulse"></div>
                <span>Enable Location Access</span>
              </button>
            </div>
          </div>
        ) : assignedLocations.length > 0 && !assignedHasCoordinates ? (
          <div className="w-full h-80 rounded-2xl bg-muted/50 border-2 border-dashed border-border flex items-center justify-center">
            <div className="text-center p-8">
              <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                <MapPin className="w-10 h-10 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-3">
                Work location coordinates missing
              </h3>
              <p className="text-muted-foreground mb-6 max-w-md leading-relaxed">
                Your shift location is not set up with map coordinates yet. Ask HR or an administrator to add latitude, longitude, and radius for this work site.
              </p>
              <a
                href={contactHref}
                className="inline-flex items-center gap-2 px-6 py-3 bg-primary rounded-xl text-primary-foreground font-medium shadow-lg hover:bg-primary/90 transition-all duration-200"
              >
                <div className="w-2 h-2 bg-primary-foreground rounded-full animate-pulse"></div>
                Contact Admin
              </a>
            </div>
          </div>
        ) : assignedLocations.length === 0 && userLocation ? (
          <div className="w-full h-80 rounded-2xl bg-muted/50 border-2 border-dashed border-border flex items-center justify-center">
            <div className="text-center p-8">
              <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                <MapPin className="w-10 h-10 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-3">
                No shift assigned today
              </h3>
              <p className="text-muted-foreground mb-6 max-w-md leading-relaxed">
                There is no active work shift assigned to you for today, so attendance check-in is not available. Contact HR if you believe this is a mistake.
              </p>
              <a
                href={contactHref}
                className="inline-flex items-center gap-2 px-6 py-3 bg-primary rounded-xl text-primary-foreground font-medium shadow-lg hover:bg-primary/90 transition-all duration-200"
              >
                <div className="w-2 h-2 bg-primary-foreground rounded-full animate-pulse"></div>
                Contact HR
              </a>
            </div>
          </div>
        ) : (
            <div className="relative flex-grow map-container" style={{ minHeight: '300px', height: '300px' }}>
              {/* Map Loading Skeleton */}
              {!isMapLoaded && (
                <div className="absolute inset-0 map-loading-skeleton rounded-2xl flex items-center justify-center z-10">
                  <div className="text-center">
                    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p className="text-sm text-muted-foreground">Loading map...</p>
                  </div>
                </div>
              )}
              
              <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-[1000] bg-card backdrop-blur-sm rounded-lg sm:rounded-xl shadow-lg px-2 py-1 sm:px-4 sm:py-2 border">
                <div className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm">
                  <div className="w-2 h-2 sm:w-3 sm:h-3 bg-blue-500 rounded-full"></div>
                  <span className="text-foreground font-medium">Your Location</span>
                </div>
              </div>
              <div className="absolute top-2 right-2 sm:top-4 sm:right-4 z-[1000] bg-card backdrop-blur-sm rounded-lg sm:rounded-xl shadow-lg px-2 py-1 sm:px-4 sm:py-2 border">
                <div className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm">
                  <div className="w-2 h-2 sm:w-3 sm:h-3 bg-green-500 rounded-full"></div>
                  <span className="text-foreground font-medium">Assigned Locations</span>
                </div>
              </div>
              <MapContainer
                center={mapCenter}
                zoom={hasUserLocation ? 18 : (userLocation ? 16 : 15)}
                style={{ 
                  height: '100%', 
                  width: '100%', 
                  borderRadius: '16px',
                  minHeight: '300px'
                }}
                ref={(map) => {
                  if (map) {
                    mapRef.current = map;
                    handleMapReady();
                  }
                }}
                className="rounded-2xl shadow-lg"
                whenReady={handleMapReady}
                zoomControl={true}
                scrollWheelZoom={true}
                doubleClickZoom={true}
                dragging={true}
                touchZoom={true}
                boxZoom={true}
                keyboard={true}
                attributionControl={false}
              >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={19}
              minZoom={10}
              tileSize={256}
              zoomOffset={0}
              updateWhenZooming={false}
              keepBuffer={2}
              maxNativeZoom={18}
            />
            
            {/* User Location Marker - Only show if user location is available */}
            {userLocation && (
              <>
                <Marker position={[userLocation.latitude, userLocation.longitude]} icon={userLocationIcon}>
                  <Popup>
                    <div style={{ minWidth: '200px' }}>
                      <h3 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>Your Location</h3>
                      <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#6b7280' }}>
                        Lat: {userLocation.latitude.toFixed(6)}
                      </p>
                      <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#6b7280' }}>
                        Lng: {userLocation.longitude.toFixed(6)}
                      </p>
                      <div style={{ padding: '4px 8px', background: '#dbeafe', borderRadius: '4px', fontSize: '10px', color: '#1e40af' }}>
                        Current Position
                      </div>
                    </div>
                  </Popup>
                </Marker>

                {/* User Location Label - Positioned above the marker */}
                <Marker 
                  position={[userLocation.latitude + 0.0001, userLocation.longitude]} 
                  icon={L.divIcon({
                    className: 'user-location-label',
                    html: `
                      <div style="
                        background: rgba(59, 130, 246, 0.9);
                        color: white;
                        padding: 3px 6px;
                        border-radius: 8px;
                        font-size: 9px;
                        font-weight: 600;
                        white-space: nowrap;
                        box-shadow: 0 2px 4px rgba(0,0,0,0.3);
                        border: 1px solid white;
                        text-align: center;
                        min-width: 40px;
                        max-width: 60px;
                        transform: translateY(-8px);
                      ">YOU</div>
                    `,
                    iconSize: [0, 0],
                    iconAnchor: [0, 0]
                  })}
                />

                {/* User Location Accuracy Circle */}
                <Circle
                  center={[userLocation.latitude, userLocation.longitude]}
                  radius={userLocation.accuracy}
                  pathOptions={{
                    color: '#3b82f6',
                    fillColor: '#3b82f6',
                    fillOpacity: 0.1,
                    weight: 2
                  }}
                />
              </>
            )}

            {/* All Work Locations - Memoized for performance */}
            {nearbyLocations.map((location, index) => (
              <WorkLocationMarker 
                key={`${location.lat}-${location.lng}-${index}`}
                location={location}
                workLocationIcon={workLocationIcon}
              />
            ))}
          </MapContainer>
            </div>
        )}



        {/* Clock Button - Sticky on Mobile */}
        <div className="sticky bottom-0 z-50 bg-card pt-4 -mx-4 px-4 pb-4 sm:relative sm:bg-transparent sm:pt-0 sm:-mx-0 sm:px-0 sm:pb-0">
          <div className="flex justify-center">
            {isComplete ? (
              <button
                disabled={true}
                className="w-full h-16 bg-green-600 text-white cursor-not-allowed rounded-2xl shadow-xl transition-all duration-300 text-lg font-bold flex items-center justify-center gap-3"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-6 h-6" />
                  <span>Complete</span>
                </div>
              </button>
            ) : isClockedIn ? (
              <button
                onClick={onClockOut}
                disabled={isClockLoading || !locationValidation.isValid}
                className="w-full h-16 bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 disabled:cursor-not-allowed rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 text-lg font-bold flex items-center justify-center gap-3"
              >
                {isClockLoading ? (
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Checking Out...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <LogOut className="w-6 h-6" />
                    <span>Check Out</span>
                  </div>
                )}
              </button>
            ) : (
              <button
                onClick={onClockIn}
                disabled={isClockLoading || !locationValidation.isValid}
                className={`w-full h-16 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 text-lg font-bold flex items-center justify-center gap-3 ${
                  locationValidation.isValid
                    ? 'bg-green-600 hover:bg-green-700 text-white'
                    : 'bg-gray-500 text-white cursor-not-allowed'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isClockLoading ? (
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Checking In...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    {locationValidation.isValid ? (
                      <LogIn className="w-6 h-6" />
                    ) : (
                      <XCircle className="w-6 h-6" />
                    )}
                    <span>{locationValidation.isValid ? 'Check In' : 'Not in Range'}</span>
          </div>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Location Permission Dialog */}
        <LocationPermissionDialog
          isOpen={showPermissionDialog}
          onClose={() => setShowPermissionDialog(false)}
          onRequestPermission={handleRequestPermission}
          onRefresh={handleRefreshLocation}
          isRequesting={isRequestingPermission}
        />
      </div>
    </Card>
  );
};

export default LocationMapLeaflet;
