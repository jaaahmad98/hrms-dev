// Utility functions for geolocation validation

export interface LocationCoordinates {
  latitude: number;
  longitude: number;
  radius: number; // in meters
}

export interface UserCoordinates {
  latitude: number;
  longitude: number;
}

// Calculate distance between two coordinates using Haversine formula
export function calculateDistance(
  userLat: number,
  userLng: number,
  locationLat: number,
  locationLng: number
): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (userLat * Math.PI) / 180;
  const φ2 = (locationLat * Math.PI) / 180;
  const Δφ = ((locationLat - userLat) * Math.PI) / 180;
  const Δλ = ((locationLng - userLng) * Math.PI) / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) *
    Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

// Check if user is within radius of any assigned location
export function isWithinLocationRadius(
  userCoords: UserCoordinates,
  locations: LocationCoordinates[]
): { isValid: boolean; nearestLocation?: LocationCoordinates; distance?: number } {
  if (locations.length === 0) {
    return { isValid: false };
  }

  let nearestDistance = Infinity;
  let nearestLocation: LocationCoordinates | undefined;

  for (const location of locations) {
    const distance = calculateDistance(
      userCoords.latitude,
      userCoords.longitude,
      location.latitude,
      location.longitude
    );

    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestLocation = location;
    }

    // If user is within radius of this location, they can clock in/out
    if (distance <= location.radius) {
      return {
        isValid: true,
        nearestLocation: location,
        distance: Math.round(distance)
      };
    }
  }

  return {
    isValid: false,
    nearestLocation,
    distance: Math.round(nearestDistance)
  };
}

// Get user's current position using browser geolocation API
export function getCurrentPosition(): Promise<UserCoordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });
      },
      (error) => {
        let errorMessage = 'Unable to retrieve your location';
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location access denied by user';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information is unavailable';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out';
            break;
        }
        
        reject(new Error(errorMessage));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      }
    );
  });
}

// Format distance for display
export function formatDistance(distance: number): string {
  if (distance < 1000) {
    return `${distance}m`;
  } else {
    return `${(distance / 1000).toFixed(1)}km`;
  }
}









