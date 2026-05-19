import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { MapPin, RefreshCw, CheckCircle, XCircle } from 'lucide-react';

interface LocationMapProps {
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
  }>;
  isValidatingLocation: boolean;
  onRefreshLocation: () => void;
  onLocationSelect?: (location: any) => void;
}

const LocationMap: React.FC<LocationMapProps> = ({
  userLocation,
  assignedLocations,
  isValidatingLocation,
  onRefreshLocation,
  onLocationSelect
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<any>(null);
  const [markers, setMarkers] = useState<any[]>([]);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  // Initialize map
  useEffect(() => {
    if (!mapRef.current || isMapLoaded) return;

    // Simple map implementation using OpenStreetMap
    const initializeMap = () => {
      const mapElement = mapRef.current;
      if (!mapElement) return;

      // Create a simple map using Leaflet (we'll use a basic implementation)
      const mapContainer = document.createElement('div');
      mapContainer.style.width = '100%';
      mapContainer.style.height = '300px';
      mapContainer.style.borderRadius = '8px';
      mapContainer.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
      mapContainer.style.display = 'flex';
      mapContainer.style.alignItems = 'center';
      mapContainer.style.justifyContent = 'center';
      mapContainer.style.color = 'white';
      mapContainer.style.fontSize = '16px';
      mapContainer.style.fontWeight = '500';
      
      mapElement.appendChild(mapContainer);
      setIsMapLoaded(true);
    };

    initializeMap();
  }, [isMapLoaded]);

  // Update map when user location changes
  useEffect(() => {
    if (!userLocation || !isMapLoaded) return;

    // In a real implementation, you would update the map markers here
    console.log('User location updated:', userLocation);
  }, [userLocation, isMapLoaded]);

  const getLocationStatus = () => {
    if (!userLocation) {
      return {
        isValid: false,
        message: 'Location not available',
        icon: XCircle,
        color: 'text-red-500'
      };
    }

    // For now, just show that location is available
    // In a real implementation, you would check against actual coordinates
    if (assignedLocations.length > 0) {
      return {
        isValid: true,
        message: `Location detected - ${assignedLocations.length} assigned location(s)`,
        icon: CheckCircle,
        color: 'text-green-500'
      };
    }

    return {
      isValid: false,
      message: 'No assigned locations',
      icon: XCircle,
      color: 'text-red-500'
    };
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Radius of the Earth in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c * 1000; // Distance in meters
  };

  const locationStatus = getLocationStatus();
  const StatusIcon = locationStatus.icon;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Location Map
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={onRefreshLocation}
            disabled={isValidatingLocation}
            className="flex items-center gap-2"
          >
            {isValidatingLocation ? (
              <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Map Container */}
        <div 
          ref={mapRef}
          className="w-full h-64 bg-gray-100 dark:bg-gray-800 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center"
        >
          {!isMapLoaded ? (
            <div className="text-center">
              <MapPin className="w-8 h-8 mx-auto mb-2 text-gray-400" />
              <p className="text-sm text-gray-500">Loading map...</p>
            </div>
          ) : (
            <div className="text-center">
              <MapPin className="w-8 h-8 mx-auto mb-2 text-blue-500" />
              <p className="text-sm font-medium">Interactive Map</p>
              <p className="text-xs text-gray-500 mt-1">
                {userLocation 
                  ? `Lat: ${userLocation.latitude.toFixed(4)}, Lng: ${userLocation.longitude.toFixed(4)}`
                  : 'Location not available'
                }
              </p>
            </div>
          )}
        </div>

        {/* Location Status */}
        <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <StatusIcon className={`w-5 h-5 ${locationStatus.color}`} />
          <div className="flex-1">
            <p className={`font-medium ${locationStatus.color}`}>
              {locationStatus.message}
            </p>
            {userLocation && (
              <p className="text-xs text-gray-500 mt-1">
                Accuracy: ±{userLocation.accuracy.toFixed(0)}m
              </p>
            )}
          </div>
        </div>

        {/* Assigned Locations */}
        {assignedLocations.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Assigned Locations:
            </p>
            <div className="space-y-1">
              {assignedLocations.map((location) => (
                <div 
                  key={location.id}
                  className="flex items-center justify-between p-2 bg-white dark:bg-gray-700 rounded border cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                  onClick={() => onLocationSelect?.(location)}
                >
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-blue-500" />
                    <div>
                      <span className="text-sm font-medium">{location.location_name}</span>
                      <p className="text-xs text-gray-500">{location.company_name}</p>
                    </div>
                  </div>
                  <span className="text-xs text-gray-500">
                    {location.location_address}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default LocationMap;
