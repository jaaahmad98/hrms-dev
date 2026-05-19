import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Slider } from '../ui/slider';
import { MapPin, Navigation, Globe, Loader2, Crosshair } from 'lucide-react';
import { toast } from 'sonner';
import { companyService } from '../../services/company';
import type { Company } from '../../types/company';

// Leaflet imports
import { MapContainer, TileLayer, Marker, Circle, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import type { Location, CreateLocationRequest, UpdateLocationRequest } from '../../types/location';

interface LocationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CreateLocationRequest | UpdateLocationRequest) => Promise<{ error?: string; fieldErrors?: any } | void>;
  companyId?: number | null;
  location?: Location | null;
  isLoading?: boolean;
  existingLocations?: Location[];
}

const LOCATION_TYPES = [
  'Headquarters',
  'Branch',
  'Warehouse',
  'Factory',
  'Office',
  'Store',
  'Distribution Center',
  'Workshop',
  'Laboratory',
  'Other'
];

// Fix for default markers in Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom marker icon
const customIcon = new L.Icon({
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  shadowSize: [41, 41]
});

// Map click handler component
const MapClickHandler: React.FC<{
  onLocationSelect: (lat: number, lng: number) => void;
  selectedLocation: { lat: number; lng: number } | null;
}> = ({ onLocationSelect, selectedLocation }) => {
  useMapEvents({
    click: (e) => {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });

  return selectedLocation ? (
    <>
      <Marker 
        position={[selectedLocation.lat, selectedLocation.lng]} 
        icon={customIcon}
      />
    </>
  ) : null;
};

// Map fly to component for programmatic map movement
const MapFlyTo: React.FC<{ center: [number, number]; zoom?: number }> = ({ center, zoom = 15 }) => {
  const map = useMap();
  
  useEffect(() => {
    map.flyTo(center, zoom);
  }, [map, center, zoom]);
  
  return null;
};

// Optimized search result item component
const SearchResultItem = React.memo<{
  result: any;
  onSelect: (result: any) => void;
}>(({ result, onSelect }) => {
  const handleClick = React.useCallback(() => {
    onSelect(result);
  }, [result, onSelect]);

  return (
    <button
      type="button"
      className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition-colors duration-150"
      onClick={handleClick}
    >
      <div className="font-medium text-sm">{result.display_name.split(',')[0]}</div>
      <div className="text-xs text-muted-foreground">
        {result.display_name.split(',').slice(1).join(',')}
      </div>
    </button>
  );
});

SearchResultItem.displayName = 'SearchResultItem';

const LocationFormModal: React.FC<LocationFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  companyId,
  location,
  isLoading = false,
  existingLocations = []
}) => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companiesLoading, setCompaniesLoading] = useState(false);

  const initialCompanyId = companyId ?? location?.companyFK ?? null;

  const [formData, setFormData] = useState<CreateLocationRequest>({
    location_name: '',
    location_type: 'Office',
    latitude: 0,
    longitude: 0,
    radius: 100,
    address1: '',
    address2: '',
    address3: '',
    companyFK: (initialCompanyId ?? 0) as number
  });

  const [originalData, setOriginalData] = useState<CreateLocationRequest>({
    location_name: '',
    location_type: 'Office',
    latitude: 0,
    longitude: 0,
    radius: 100,
    address1: '',
    address2: '',
    address3: '',
    companyFK: (initialCompanyId ?? 0) as number
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([3.1390, 101.6869]); // Default to Malaysia
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const mapRef = useRef<L.Map | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load companies for admin/global create/edit when companyId isn't provided.
  useEffect(() => {
    const needsCompanyPicker = isOpen && !companyId;
    if (!needsCompanyPicker) return;

    let cancelled = false;
    (async () => {
      setCompaniesLoading(true);
      const resp = await companyService.listCompanies(1, 2000);
      if (cancelled) return;
      if ('error' in resp) {
        setCompanies([]);
      } else {
        setCompanies(resp.companies);
      }
      setCompaniesLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, companyId]);

  // Reset form when modal opens/closes or location changes
  useEffect(() => {
    if (isOpen) {
      const initialLat = location?.latitude || 3.1390;
      const initialLng = location?.longitude || 101.6869;
      
      const locationData = {
        location_name: location?.location_name || '',
        location_type: location?.location_type || 'Office',
        latitude: initialLat,
        longitude: initialLng,
        radius: location?.radius || 100,
        address1: location?.address1 || '',
        address2: location?.address2 || '',
        address3: location?.address3 || '',
        companyFK: (companyId ?? location?.companyFK ?? 0) as number
      };

      setFormData(locationData);
      setOriginalData(locationData);

      setSelectedLocation({ lat: initialLat, lng: initialLng });
      setMapCenter([initialLat, initialLng]);
      setErrors({});
      setSearchQuery('');
      setSearchResults([]);
      setShowSearchResults(false);

      // If creating new location, try to get current location
      if (!location) {
        getCurrentLocation();
      }
    }
  }, [isOpen, location, companyId]);

  // Close search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Get user's current location
  const getCurrentLocation = async () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser');
      return;
    }

    setIsGettingLocation(true);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000
        });
      });

      const { latitude, longitude } = position.coords;
      const newCenter: [number, number] = [latitude, longitude];
      
      setMapCenter(newCenter);
      setSelectedLocation({ lat: latitude, lng: longitude });
      setFormData(prev => ({
        ...prev,
        latitude,
        longitude
      }));

      // Don't auto-fill address - let user enter manually
      // await getAddressFromCoords(latitude, longitude);
      
    } catch (error) {
      console.error('Error getting current location:', error);
      // Don't show error toast, just fall back to default location
    } finally {
      setIsGettingLocation(false);
    }
  };

  // Search for locations using OpenStreetMap Nominatim API - optimized
  const searchLocations = React.useCallback(async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    setIsSearching(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
      
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&addressdetails=1`,
        { signal: controller.signal }
      );
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setSearchResults(data);
      setShowSearchResults(true);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.log('Search request was aborted due to timeout');
      } else {
        console.error('Error searching locations:', error);
      }
    } finally {
      setIsSearching(false);
    }
  }, []);



  // Handle search input changes with debounce - optimized for performance
  const handleSearchChange = React.useCallback((value: string) => {
    setSearchQuery(value);
    
    // Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    if (value.trim()) {
      // Show debouncing indicator
      setIsDebouncing(true);
      
      // Set new timeout for debounced search - increased to reduce API calls
      searchTimeoutRef.current = setTimeout(() => {
        setIsDebouncing(false);
        searchLocations(value);
      }, 800); // Increased from 500ms to 800ms for better performance
    } else {
      setIsDebouncing(false);
      setSearchResults([]);
      setShowSearchResults(false);
    }
  }, []);

  // Handle search result selection - optimized for performance
  const handleSearchResultSelect = React.useCallback(async (result: any) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    
    // Batch state updates for better performance
    setSelectedLocation({ lat, lng });
    setFormData(prev => ({
      ...prev,
      latitude: lat,
      longitude: lng
    }));
    
    setMapCenter([lat, lng]);
    setSearchQuery(result.display_name);
    setShowSearchResults(false);
  }, []);

  const handleLocationSelect = React.useCallback((lat: number, lng: number) => {
    setSelectedLocation({ lat, lng });
    setFormData(prev => ({
      ...prev,
      latitude: lat,
      longitude: lng
    }));
    
    // Clear coordinate errors when user selects a location
    if (errors.latitude || errors.longitude) {
      setErrors(prev => ({
        ...prev,
        latitude: '',
        longitude: ''
      }));
    }
  }, [errors.latitude, errors.longitude]);

  const handleRadiusChange = React.useCallback((value: number[]) => {
    const newRadius = value[0];
    setFormData(prev => ({ ...prev, radius: newRadius }));
  }, []);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.companyFK) {
      newErrors.companyFK = 'Company is required';
    }

    if (!formData.location_name.trim()) {
      newErrors.location_name = 'Location name is required';
    } else {
      // Check for duplicate location names within the same company
      const trimmedName = formData.location_name.trim();
      const isDuplicate = existingLocations.some(loc => 
        loc.location_name.toLowerCase() === trimmedName.toLowerCase() && 
        loc.id !== location?.id && // Exclude current location when editing
        loc.companyFK === formData.companyFK
      );
      
      if (isDuplicate) {
        newErrors.location_name = 'Location name already exists in this company';
      }
    }

    if (!formData.location_type) {
      newErrors.location_type = 'Location type is required';
    }

    if (!selectedLocation) {
      newErrors.latitude = 'Please select a location on the map';
      newErrors.longitude = 'Please select a location on the map';
    }

    if (formData.latitude < -90 || formData.latitude > 90) {
      newErrors.latitude = 'Latitude must be between -90 and 90';
    }

    if (formData.longitude < -180 || formData.longitude > 180) {
      newErrors.longitude = 'Longitude must be between -180 and 180';
    }

    if (formData.radius <= 0) {
      newErrors.radius = 'Radius must be greater than 0';
    }

    if (!formData.address1.trim()) {
      newErrors.address1 = 'Address is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate form first
    if (!validateForm()) {
      return; // Stop here if validation fails
    }

    try {
      const result = await onSave(formData);
      
      // Handle field-specific errors from API
      if (result && result.fieldErrors) {
        const newErrors: Record<string, string> = {};
        
        if (result.fieldErrors.location_name) {
          const errorMessage = Array.isArray(result.fieldErrors.location_name) 
            ? result.fieldErrors.location_name.join(', ')
            : result.fieldErrors.location_name;
          newErrors.location_name = errorMessage;
        }
        
        if (result.fieldErrors.location_type) {
          const errorMessage = Array.isArray(result.fieldErrors.location_type) 
            ? result.fieldErrors.location_type.join(', ')
            : result.fieldErrors.location_type;
          newErrors.location_type = errorMessage;
        }

        if (result.fieldErrors.latitude) {
          const errorMessage = Array.isArray(result.fieldErrors.latitude) 
            ? result.fieldErrors.latitude.join(', ')
            : result.fieldErrors.latitude;
          newErrors.latitude = errorMessage;
        }

        if (result.fieldErrors.longitude) {
          const errorMessage = Array.isArray(result.fieldErrors.longitude) 
            ? result.fieldErrors.longitude.join(', ')
            : result.fieldErrors.longitude;
          newErrors.longitude = errorMessage;
        }

        if (result.fieldErrors.radius) {
          const errorMessage = Array.isArray(result.fieldErrors.radius) 
            ? result.fieldErrors.radius.join(', ')
            : result.fieldErrors.radius;
          newErrors.radius = errorMessage;
        }

        if (result.fieldErrors.address1) {
          const errorMessage = Array.isArray(result.fieldErrors.address1) 
            ? result.fieldErrors.address1.join(', ')
            : result.fieldErrors.address1;
          newErrors.address1 = errorMessage;
        }

        if (result.fieldErrors.address2) {
          const errorMessage = Array.isArray(result.fieldErrors.address2) 
            ? result.fieldErrors.address2.join(', ')
            : result.fieldErrors.address2;
          newErrors.address2 = errorMessage;
        }

        if (result.fieldErrors.address3) {
          const errorMessage = Array.isArray(result.fieldErrors.address3) 
            ? result.fieldErrors.address3.join(', ')
            : result.fieldErrors.address3;
          newErrors.address3 = errorMessage;
        }
        
        setErrors(newErrors);
        return; // Don't close modal if there are field errors
      }
      
      // If we reach here, the save was successful
      // The parent component will handle closing the modal
    } catch (error) {
      // Error is handled by the parent component
      console.error('Location save error:', error);
      // Don't close modal on error
    }
  };

  const handleInputChange = React.useCallback((field: keyof CreateLocationRequest, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
    
    // Debounced real-time validation for location name to improve performance
    if (field === 'location_name' && typeof value === 'string') {
      const trimmedName = value.trim();
      if (trimmedName && trimmedName.length > 0) {
        // Use setTimeout to debounce the duplicate check
        const timeoutId = setTimeout(() => {
          const isDuplicate = existingLocations.some(loc => 
            loc.location_name.toLowerCase() === trimmedName.toLowerCase() && 
            loc.id !== location?.id
          );
          
          if (isDuplicate) {
            setErrors(prev => ({ ...prev, location_name: 'Location name already exists in this company' }));
          }
        }, 300); // 300ms debounce for validation
        
        return () => clearTimeout(timeoutId);
      }
    }
  }, [errors, existingLocations, location?.id]);

  // Check if form has changes
  const hasChanges = React.useMemo(() => {
    if (!location) return true; // Always allow save for create mode
    return Object.keys(formData).some(key => {
      const formValue = formData[key as keyof typeof formData];
      const originalValue = originalData[key as keyof typeof originalData];
      return formValue !== originalValue;
    });
  }, [formData, originalData, location]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[900px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            {location ? 'Edit Location' : 'Create Location'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {!companyId && (
            <div className="space-y-2">
              <Label>Company *</Label>
              <Select
                value={formData.companyFK ? String(formData.companyFK) : ''}
                onValueChange={(val) => setFormData(prev => ({ ...prev, companyFK: Number(val) }))}
                disabled={companiesLoading || isLoading}
              >
                <SelectTrigger className={errors.companyFK ? 'border-red-500' : ''}>
                  <SelectValue placeholder={companiesLoading ? 'Loading companies…' : 'Select a company'} />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.companyFK && (
                <p className="text-sm text-red-500">{errors.companyFK}</p>
              )}
            </div>
          )}
                     {/* Search Section */}
           <div className="space-y-4">
             <div className="relative" ref={searchRef}>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Input
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Search for a place, address, or landmark..."
                    className="pr-10"
                  />
                  {(isSearching || isDebouncing) && (
                    <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={getCurrentLocation}
                  disabled={isGettingLocation}
                  title="Use my current location"
                >
                  {isGettingLocation ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Crosshair className="w-4 h-4" />
                  )}
                </Button>
              </div>
              
                             {/* Search Results Dropdown */}
                               {isDebouncing && searchQuery.trim() && (
                  <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-3">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Searching...</span>
                    </div>
                  </div>
                )}
               {showSearchResults && searchResults.length > 0 && !isDebouncing && (
                 <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto">
                   {searchResults.map((result, index) => (
                     <SearchResultItem
                       key={`${result.lat}-${result.lon}-${index}`}
                       result={result}
                       onSelect={handleSearchResultSelect}
                     />
                   ))}
                 </div>
               )}
            </div>
          </div>

          {/* Map Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-muted-foreground" />
              <Label className="text-sm font-medium">Select Location on Map</Label>
            </div>
            <div className="relative">
              <div className="h-[400px] w-full rounded-lg border overflow-hidden">
                <MapContainer
                  center={mapCenter}
                  zoom={13}
                  style={{ height: '100%', width: '100%' }}
                  ref={mapRef}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapClickHandler 
                    onLocationSelect={handleLocationSelect}
                    selectedLocation={selectedLocation}
                  />
                  <MapFlyTo center={mapCenter} />
                  {selectedLocation && (
                    <Circle
                      center={[selectedLocation.lat, selectedLocation.lng]}
                      radius={formData.radius}
                      pathOptions={{
                        color: '#3b82f6',
                        fillColor: '#3b82f6',
                        fillOpacity: 0.2,
                        weight: 2
                      }}
                    />
                  )}
                </MapContainer>
              </div>
              {selectedLocation && (
                <div className="absolute top-2 left-2 bg-white p-2 rounded-lg shadow-md text-xs">
                  <div className="flex items-center gap-1">
                    <Globe className="w-3 h-3 text-blue-600" />
                    <span className="font-medium">Selected Location:</span>
                  </div>
                  <div>Lat: {selectedLocation.lat.toFixed(6)}</div>
                  <div>Lng: {selectedLocation.lng.toFixed(6)}</div>
                </div>
              )}
            </div>
          </div>

          {/* Radius Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Radius (meters)</Label>
              <span className="text-sm text-muted-foreground">{formData.radius}m</span>
            </div>
            <Slider
              value={[formData.radius]}
              onValueChange={handleRadiusChange}
              max={1000}
              min={10}
              step={10}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>10m</span>
              <span>1000m</span>
            </div>
            {errors.radius && (
              <p className="text-sm text-red-500">{errors.radius}</p>
            )}
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="location_name">Location Name *</Label>
              <Input
                id="location_name"
                value={formData.location_name}
                onChange={(e) => handleInputChange('location_name', e.target.value)}
                placeholder="e.g., Main Office"
                className={errors.location_name ? 'border-red-500' : ''}
              />
              {errors.location_name && (
                <p className="text-sm text-red-500">{errors.location_name}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="location_type">Location Type *</Label>
              <Select
                value={formData.location_type}
                onValueChange={(value) => handleInputChange('location_type', value)}
              >
                <SelectTrigger className={errors.location_type ? 'border-red-500' : ''}>
                  <SelectValue placeholder="Select location type" />
                </SelectTrigger>
                <SelectContent>
                  {LOCATION_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.location_type && (
                <p className="text-sm text-red-500">{errors.location_type}</p>
              )}
            </div>
          </div>

          {/* Coordinates Display */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="latitude">Latitude</Label>
              <Input
                id="latitude"
                type="number"
                step="any"
                value={formData.latitude}
                onChange={(e) => handleInputChange('latitude', parseFloat(e.target.value) || 0)}
                placeholder="e.g., 3.1390"
                className={errors.latitude ? 'border-red-500' : ''}
                readOnly
              />
              {errors.latitude && (
                <p className="text-sm text-red-500">{errors.latitude}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="longitude">Longitude</Label>
              <Input
                id="longitude"
                type="number"
                step="any"
                value={formData.longitude}
                onChange={(e) => handleInputChange('longitude', parseFloat(e.target.value) || 0)}
                placeholder="e.g., 101.6869"
                className={errors.longitude ? 'border-red-500' : ''}
                readOnly
              />
              {errors.longitude && (
                <p className="text-sm text-red-500">{errors.longitude}</p>
              )}
            </div>
          </div>

          {/* Address Fields */}
          <div className="space-y-2">
            <Label htmlFor="address1">Address Line 1 *</Label>
            <Input
              id="address1"
              value={formData.address1}
              onChange={(e) => handleInputChange('address1', e.target.value)}
              placeholder="e.g., 123 Main Street"
              className={errors.address1 ? 'border-red-500' : ''}
            />
            {errors.address1 && (
              <p className="text-sm text-red-500">{errors.address1}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="address2">Address Line 2</Label>
            <Input
              id="address2"
              value={formData.address2}
              onChange={(e) => handleInputChange('address2', e.target.value)}
              placeholder="e.g., Level 1, Suite 101"
              className={errors.address2 ? 'border-red-500' : ''}
            />
            {errors.address2 && (
              <p className="text-sm text-red-500">{errors.address2}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="address3">Address Line 3</Label>
            <Input
              id="address3"
              value={formData.address3}
              onChange={(e) => handleInputChange('address3', e.target.value)}
              placeholder="e.g., Business District, 50000"
              className={errors.address3 ? 'border-red-500' : ''}
            />
            {errors.address3 && (
              <p className="text-sm text-red-500">{errors.address3}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || (!!location && !hasChanges)}
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  {location ? 'Updating...' : 'Creating...'}
                </div>
              ) : (
                location ? 'Update Location' : 'Create Location'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default LocationFormModal;
