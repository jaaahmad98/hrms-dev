import { apiService } from './api';
import type {
  Location,
  LocationListResponse,
  CreateLocationRequest,
  UpdateLocationRequest,
  CreateLocationResponse,
  UpdateLocationResponse,
  DeleteLocationResponse,
  GetLocationResponse,
  LocationApiError
} from '../types/location';
import type { ListStaffShiftsResponse } from '../types/shift'; // Import for staff shifts

const getFriendlyLocationErrorMessage = (error: string | string[]): string => {
  if (Array.isArray(error)) {
    return error.join(', ');
  }

  const errorMap: Record<string, string> = {
    'Authentication credentials were not provided.': 'Please login to perform this action',
    'You do not have permission to perform this action.': 'You do not have permission to perform this action',
    'Location not found': 'Location not found',
    'Company not found': 'Company not found',
    'This field is required.': 'This field is required',
    'Network error. Please check your connection.': 'Unable to connect to the server. Please check your internet connection and try again',
  };

  return errorMap[error] || error;
};

export const locationService = {
  // List locations by company
  async listLocationsByCompany(companyId: number): Promise<{ locations: Location[]; error?: never } | { locations?: never; error: string }> {
    try {
      const response = await apiService.get<LocationListResponse>(`/list-locations/company/${companyId}/`);

      if (response.error) {
        return { error: getFriendlyLocationErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch locations' };
      }

      return { locations: response.data.locations };
    } catch (error) {
      console.error('List locations by company error:', error);
      return { error: 'Failed to fetch locations. Please try again.' };
    }
  },

  // List ALL locations across every company (admin only).
  async listAllLocations(): Promise<{ locations: Location[]; error?: never } | { locations?: never; error: string }> {
    try {
      const response = await apiService.get<{ locations: Location[] }>('/list-locations/');

      if (response.error) {
        return { error: getFriendlyLocationErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch locations' };
      }

      return { locations: response.data.locations };
    } catch (error) {
      console.error('List all locations error:', error);
      return { error: 'Failed to fetch locations. Please try again.' };
    }
  },

  // Create a new location
  async createLocation(locationData: CreateLocationRequest): Promise<{ location: Location; error?: never } | { location?: never; error: string } | { fieldErrors?: LocationApiError; error?: never }> {
    try {
      console.log('Creating location with data:', locationData);
      const response = await apiService.post<any>('/create-location/', locationData);
      console.log('API response:', response);

      if (response.error) {
        console.log('API returned error:', response.error);
        // Handle field-specific errors
        if (response.fieldErrors) {
          console.log('Field errors found:', response.fieldErrors);
          const locationFieldErrors = response.fieldErrors as LocationApiError;
          // Return field errors for form validation
          return { fieldErrors: locationFieldErrors };
        }
        return { error: getFriendlyLocationErrorMessage(response.error) };
      }

      if (!response.data) {
        console.log('No data in response');
        return { error: 'Failed to create location' };
      }

      console.log('Response data:', response.data);
      
      // Check if the response has the expected structure
      // Backend returns { message: "Location created", data: {...} }
      if (!response.data.data) {
        console.log('No data in response data');
        return { error: 'Invalid response format from server' };
      }

      // Convert the response data to Location format
      const location: Location = {
        id: response.data.data.id,
        location_name: response.data.data.location_name,
        location_type: response.data.data.location_type,
        latitude: response.data.data.latitude,
        longitude: response.data.data.longitude,
        radius: response.data.data.radius,
        address1: response.data.data.address1,
        address2: response.data.data.address2,
        address3: response.data.data.address3,
        companyFK: response.data.data.companyFK
      };

      console.log('Created location object:', location);
      return { location };
    } catch (error) {
      console.error('Create location error:', error);
      return { error: 'Failed to create location. Please try again.' };
    }
  },

  // Get location details
  async getLocation(locationId: number): Promise<{ location: Location; error?: never } | { location?: never; error: string }> {
    try {
      const response = await apiService.get<GetLocationResponse>(`/get-location/${locationId}/`);

      if (response.error) {
        return { error: getFriendlyLocationErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch location details' };
      }

      // Convert the response data to Location format
      const location: Location = {
        id: response.data.data.id,
        location_name: response.data.data.location_name,
        location_type: response.data.data.location_type,
        latitude: response.data.data.latitude,
        longitude: response.data.data.longitude,
        radius: response.data.data.radius,
        address1: response.data.data.address1,
        address2: response.data.data.address2,
        address3: response.data.data.address3,
        companyFK: response.data.data.company_id
      };

      return { location };
    } catch (error) {
      console.error('Get location error:', error);
      return { error: 'Failed to fetch location details. Please try again.' };
    }
  },

  // Update an existing location
  async updateLocation(locationId: number, locationData: UpdateLocationRequest): Promise<{ location: Location; error?: never } | { location?: never; error: string } | { fieldErrors?: LocationApiError; error?: never }> {
    try {
      console.log('Updating location with data:', locationData);
      const response = await apiService.post<UpdateLocationResponse>(`/update-location/${locationId}/`, locationData);
      console.log('Update location API response:', response);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const locationFieldErrors = response.fieldErrors as LocationApiError;
          // Return field errors for form validation
          return { fieldErrors: locationFieldErrors };
        }
        return { error: getFriendlyLocationErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update location' };
      }

      // Check if the response has the expected structure
      if (!response.data.data) {
        console.log('No data in response data');
        return { error: 'Invalid response format from server' };
      }

      console.log('Response data:', response.data.data);

      // Convert the response data to Location format
      const location: Location = {
        id: response.data.data.id,
        location_name: response.data.data.location_name,
        location_type: response.data.data.location_type,
        latitude: response.data.data.latitude,
        longitude: response.data.data.longitude,
        radius: response.data.data.radius,
        address1: response.data.data.address1,
        address2: response.data.data.address2,
        address3: response.data.data.address3,
        companyFK: response.data.data.companyFK
      };

      console.log('Updated location object:', location);
      return { location };
    } catch (error) {
      console.error('Update location error:', error);
      return { error: 'Failed to update location. Please try again.' };
    }
  },

  // Delete a location
  async deleteLocation(locationId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<DeleteLocationResponse>(`/delete-location/${locationId}/`, {});

      if (response.error) {
        return { error: getFriendlyLocationErrorMessage(response.error) };
      }

      // For 204 No Content responses, the response.data will be undefined
      // but the status will be 204, indicating success
      if (response.status === 204 || response.status === 200) {
        return { success: true };
      }

      // If we have data with a message, that's also success
      if (response.data && response.data.message) {
        return { success: true };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete location error:', error);
      return { error: 'Failed to delete location. Please try again.' };
    }
  },

  // Delete location and all associated staff shift assignments
  async deleteLocationWithAssignments(locationId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      // First, get all staff shift assignments for this location
      const staffShiftsResponse = await apiService.get<ListStaffShiftsResponse>('/list-staff-shifts/');
      
      if (staffShiftsResponse.error) {
        console.warn('Could not fetch staff shifts, proceeding with location deletion only');
      }

      // Filter staff shifts for this location
      const locationStaffShifts = staffShiftsResponse.data?.staff_shifts?.filter(
        (shift: any) => shift.locationFK === locationId
      ) || [];

      // Delete all staff shift assignments for this location
      if (locationStaffShifts.length > 0) {
        const deletePromises = locationStaffShifts.map((shift: any) =>
          apiService.post(`/delete-staff-shift/${shift.id}/`, {})
        );
        
        try {
          await Promise.all(deletePromises);
          console.log(`Deleted ${locationStaffShifts.length} staff shift assignments for location ${locationId}`);
        } catch (shiftDeleteError) {
          console.warn('Some staff shift assignments could not be deleted:', shiftDeleteError);
          // Continue with location deletion even if some shift deletions fail
        }
      }

      // Now delete the location itself
      const result = await this.deleteLocation(locationId);
      
      if (result.success) {
        console.log(`Successfully deleted location ${locationId} and ${locationStaffShifts.length} associated staff shift assignments`);
      }
      
      return result;
    } catch (error) {
      console.error('Delete location with assignments error:', error);
      return { error: 'Failed to delete location and associated assignments. Please try again.' };
    }
  }
};
