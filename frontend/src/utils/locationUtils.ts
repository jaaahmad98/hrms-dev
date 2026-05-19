/**
 * Calculate the distance between two coordinates using the Haversine formula
 * @param lat1 Latitude of first point
 * @param lon1 Longitude of first point
 * @param lat2 Latitude of second point
 * @param lon2 Longitude of second point
 * @returns Distance in meters
 */
export const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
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

/**
 * Find the nearest location to the user's current position
 * @param userLat User's latitude
 * @param userLng User's longitude
 * @param locations Array of locations to check against
 * @returns Nearest location with distance information
 */
export const findNearestLocation = (userLat: number, userLng: number, locations: Array<{
  latitude?: number;
  longitude?: number;
  location_name: string;
  radius?: number;
}>): {
  latitude?: number;
  longitude?: number;
  location_name: string;
  radius?: number;
  distance: number;
} | null => {
  let nearestLocation: {
    latitude?: number;
    longitude?: number;
    location_name: string;
    radius?: number;
    distance: number;
  } | null = null;
  let minDistance = Infinity;

  locations.forEach(location => {
    if (location.latitude && location.longitude) {
      const distance = calculateDistance(userLat, userLng, location.latitude, location.longitude);
      if (distance < minDistance) {
        minDistance = distance;
        nearestLocation = {
          ...location,
          distance
        };
      }
    }
  });

  return nearestLocation;
};

/**
 * Filter locations that are within a specified radius
 * @param userLat User's latitude
 * @param userLng User's longitude
 * @param locations Array of locations to check
 * @param maxRadius Maximum radius in meters (default: 1000m = 1km)
 * @returns Array of nearby locations within the radius
 */
export const getNearbyLocations = (
  userLat: number, 
  userLng: number, 
  locations: Array<{
    latitude?: number;
    longitude?: number;
    location_name: string;
    radius?: number;
  }>,
  maxRadius: number = 1000
) => {
  return locations
    .filter(location => {
      if (!location.latitude || !location.longitude) return false;
      const distance = calculateDistance(userLat, userLng, location.latitude, location.longitude);
      return distance <= maxRadius;
    })
    .map(location => ({
      ...location,
      distance: calculateDistance(userLat, userLng, location.latitude!, location.longitude!)
    }))
    .sort((a, b) => a.distance - b.distance);
};

/**
 * Format distance for display
 * @param distance Distance in meters
 * @returns Formatted distance string
 */
export const formatDistance = (distance: number): string => {
  if (distance < 1000) {
    return `${Math.round(distance)}m`;
  } else {
    return `${(distance / 1000).toFixed(1)}km`;
  }
};

/**
 * Check if user is within the allowed radius of a location
 * @param userLat User's latitude
 * @param userLng User's longitude
 * @param locationLat Location's latitude
 * @param locationLng Location's longitude
 * @param allowedRadius Allowed radius in meters (default: 100m)
 * @returns True if user is within radius
 */
export const isWithinRadius = (
  userLat: number, 
  userLng: number, 
  locationLat: number, 
  locationLng: number, 
  allowedRadius: number = 100
): boolean => {
  const distance = calculateDistance(userLat, userLng, locationLat, locationLng);
  return distance <= allowedRadius;
};
