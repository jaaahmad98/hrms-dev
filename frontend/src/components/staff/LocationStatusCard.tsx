import React from 'react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { RefreshCw, MapPin, Navigation } from 'lucide-react';
import { formatDistance } from '../../utils/locationUtils';

interface LocationStatusCardProps {
  locationValidation: {
    isValid: boolean;
    nearestLocation?: { name: string; distance: number };
    error?: string;
  };
  isValidatingLocation: boolean;
  onRefreshLocation: () => void;
  nearbyLocations?: Array<{
    location_name: string;
    distance: number;
    radius?: number;
  }>;
}

const LocationStatusCard: React.FC<LocationStatusCardProps> = ({
  locationValidation,
  isValidatingLocation,
  onRefreshLocation,
  nearbyLocations = []
}) => {
  return (
    <Card className="mb-6">
      <CardContent className="p-4">
        <div className="space-y-4">
          {/* Main Location Status */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${locationValidation.isValid ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <div>
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {locationValidation.isValid ? 'Location Validated' : 'Location Not Validated'}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {locationValidation.isValid 
                    ? `Current location: ${locationValidation.nearestLocation?.name}` 
                    : locationValidation.error || 'Please enable location services to clock in/out'
                  }
                </p>
                {locationValidation.isValid && locationValidation.nearestLocation && (
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    Distance: {formatDistance(locationValidation.nearestLocation.distance)}
                  </p>
                )}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={onRefreshLocation}
              disabled={isValidatingLocation}
            >
              {isValidatingLocation ? (
                <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              Refresh
            </Button>
          </div>

          {/* All Assigned Locations */}
          {nearbyLocations.length > 0 && (
            <div className="border-t pt-4">
              <div className="flex items-center gap-2 mb-3">
                <Navigation className="w-4 h-4 text-blue-500" />
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  All Assigned Locations ({nearbyLocations.length})
                </h4>
              </div>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {nearbyLocations.map((location, index) => (
                  <div key={index} className="p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3 h-3 text-green-500" />
                        <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                          {location.location_name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                          {formatDistance(location.distance)}
                        </span>
                        {location.radius && (
                          <span className="text-xs text-gray-500">
                            (R: {formatDistance(location.radius)})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default LocationStatusCard;