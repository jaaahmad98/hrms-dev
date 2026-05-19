import { apiService } from './api';

export interface StaffLocation {
  id: number;
  staffFK: number;
  staff_username: string;
  staff_email: string;
  locationFK: number;
  location_name: string;
  location_address: string;
  company_name: string;
  assigned_date: string;
  location_latitude?: number;
  location_longitude?: number;
  location_radius?: number; // in meters
}

export interface StaffLocationResponse {
  success: boolean;
  data: StaffLocation[];
  count: number;
}

interface ManageStaffLocationsResponse {
  success: boolean;
  data: StaffLocation[];
  count: number;
}

const getFriendlyStaffLocationErrorMessage = (error: string | string[]): string => {
  if (Array.isArray(error)) {
    return error.join(', ');
  }
  return error;
};

export const staffLocationService = {
  // Get all locations assigned to a specific staff member
  async getStaffLocations(staffId: number): Promise<{ locations: StaffLocation[]; error?: never } | { locations?: never; error: string }> {
    try {
      const response = await apiService.get<StaffLocationResponse>(`/list-staff-locations/staff/${staffId}/`);
      
      if (response.error) {
        return { error: response.error };
      }

      if (!response.data?.success) {
        return { error: 'Failed to fetch staff locations' };
      }

      return { locations: response.data.data };
    } catch (error) {
      console.error('Get staff locations error:', error);
      return { error: 'Failed to fetch staff locations. Please try again.' };
    }
  },

  // Create a new staff location assignment
  async createStaffLocation(data: {
    staffFK: number;
    locationFK: number;
    assigned_date: string;
  }): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post('/create-staff-location/', data);
      
      if (response.error) {
        return { error: response.error };
      }

      return { success: true };
    } catch (error) {
      console.error('Create staff location error:', error);
      return { error: 'Failed to create staff location assignment. Please try again.' };
    }
  },

  // Update an existing staff location assignment
  async updateStaffLocation(id: number, data: {
    staffFK?: number;
    locationFK?: number;
    assigned_date?: string;
  }): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/update-staff-location/${id}/`, data);
      
      if (response.error) {
        return { error: response.error };
      }

      return { success: true };
    } catch (error) {
      console.error('Update staff location error:', error);
      return { error: 'Failed to update staff location assignment. Please try again.' };
    }
  },

  // List staff location assignments for a company
  async getStaffLocationsByCompany(companyId: number): Promise<{ locations: StaffLocation[]; error?: never } | { locations?: never; error: string }> {
    try {
      const response = await apiService.get<StaffLocationResponse>(`/list-staff-locations/company/${companyId}/`);

      if (response.error) {
        return { error: response.error };
      }

      return { locations: response.data?.data ?? [] };
    } catch (error) {
      console.error('Get staff locations by company error:', error);
      return { error: 'Failed to fetch staff location assignments. Please try again.' };
    }
  },

  // Delete a staff location assignment
  async deleteStaffLocation(id: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/delete-staff-location/${id}/`, {});
      
      if (response.error) {
        return { error: response.error };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete staff location error:', error);
      return { error: 'Failed to delete staff location assignment. Please try again.' };
    }
  },

  // Manage staff locations using unified API endpoint
  async manageStaffLocations(data: {
    staffFK: number;
    action: 'add' | 'remove' | 'replace';
    location_ids: number[];
  }): Promise<{ success: boolean; data?: any; count?: number; error?: never } | { success?: never; data?: never; count?: never; error: string }> {
    try {
      const response = await apiService.post<ManageStaffLocationsResponse>('/manage-staff-locations/', data);

      if (response.error) {
        return { error: getFriendlyStaffLocationErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to manage staff location assignments' };
      }

      return {
        success: response.data.success,
        data: response.data.data,
        count: response.data.count,
      };
    } catch (error) {
      console.error('Manage staff locations error:', error);
      return { error: 'Failed to manage staff location assignments. Please try again.' };
    }
  }
};