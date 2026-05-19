import { apiService } from './api';
import type {
  Shift,
  CreateShiftRequest,
  UpdateShiftRequest,
  CreateShiftResponse,
  UpdateShiftResponse,
  DeleteShiftResponse,
  ListShiftsResponse,
  StaffShift,
  CreateStaffShiftRequest,
  UpdateStaffShiftRequest,
  CreateStaffShiftResponse,
  UpdateStaffShiftResponse,
  ListStaffShiftsResponse,
  ShiftApiError,
  StaffShiftApiError,
} from '../types/shift';

export const shiftService = {
  // Create a new shift
  async createShift(shiftData: CreateShiftRequest): Promise<{ shift: Shift; error?: never } | { shift?: never; error: string; fieldErrors?: ShiftApiError }> {
    try {
      const response = await apiService.post<CreateShiftResponse>('/create-shift/', shiftData);

      if (response.error) {
        return { error: response.error };
      }

      if (response.fieldErrors) {
        return { error: 'Validation failed', fieldErrors: response.fieldErrors as ShiftApiError };
      }

      if (!response.data || !response.data.shift) {
        return { error: 'Failed to create shift: Invalid response format from server' };
      }

      return { shift: response.data.shift };
    } catch (error) {
      console.error('Create shift error:', error);
      return { error: 'Failed to create shift. Please try again.' };
    }
  },

  // Update an existing shift
  async updateShift(shiftId: number, shiftData: UpdateShiftRequest): Promise<{ shift: Shift; error?: never } | { shift?: never; error: string; fieldErrors?: ShiftApiError }> {
    try {
      const response = await apiService.post<UpdateShiftResponse>(`/update-shift/${shiftId}/`, shiftData);

      if (response.error) {
        return { error: response.error };
      }

      if (response.fieldErrors) {
        return { error: 'Validation failed', fieldErrors: response.fieldErrors as ShiftApiError };
      }

      if (!response.data || !response.data.shift) {
        return { error: 'Failed to update shift: Invalid response format from server' };
      }

      return { shift: response.data.shift };
    } catch (error) {
      console.error('Update shift error:', error);
      return { error: 'Failed to update shift. Please try again.' };
    }
  },

  // Delete a shift
  async deleteShift(shiftId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<DeleteShiftResponse>(`/delete-shift/${shiftId}/`, {});

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data) {
        return { error: 'Failed to delete shift: Invalid response format from server' };
      }

      return { success: response.data.success };
    } catch (error) {
      console.error('Delete shift error:', error);
      return { error: 'Failed to delete shift. Please try again.' };
    }
  },

  // List all shifts
  async listShifts(): Promise<{ shifts: Shift[]; error?: never } | { shifts?: never; error: string }> {
    try {
      const response = await apiService.get<ListShiftsResponse>('/list-shifts/');

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.shifts) {
        return { error: 'Failed to load shifts: Invalid response format from server' };
      }

      return { shifts: response.data.shifts };
    } catch (error) {
      console.error('List shifts error:', error);
      return { error: 'Failed to load shifts. Please try again.' };
    }
  },

  // List shifts by company
  async listShiftsByCompany(companyId: number): Promise<{ shifts: Shift[]; error?: never } | { shifts?: never; error: string }> {
    try {
      const response = await apiService.get<ListShiftsResponse>(`/list-shifts/company/${companyId}/`);

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.shifts) {
        return { error: 'Failed to load shifts: Invalid response format from server' };
      }

      return { shifts: response.data.shifts };
    } catch (error) {
      console.error('List shifts by company error:', error);
      return { error: 'Failed to load shifts. Please try again.' };
    }
  },

  // Create staff shift assignment
  async createStaffShift(staffShiftData: CreateStaffShiftRequest): Promise<{ staffShift: StaffShift; error?: never } | { staffShift?: never; error: string; fieldErrors?: StaffShiftApiError }> {
    try {
      const response = await apiService.post<CreateStaffShiftResponse>('/assign-staff-shift/', staffShiftData);

      if (response.error) {
        return { error: response.error };
      }

      if (response.fieldErrors) {
        return { error: 'Validation failed', fieldErrors: response.fieldErrors as StaffShiftApiError };
      }

      // Handle both old and new API response formats
      const staffShiftResponse = response.data?.staff_shift || response.data?.assignment;
      
      if (!response.data || !staffShiftResponse) {
        return { error: 'Failed to assign staff shift: Invalid response format from server' };
      }

      return { staffShift: staffShiftResponse };
    } catch (error) {
      console.error('Create staff shift error:', error);
      return { error: 'Failed to assign staff shift. Please try again.' };
    }
  },

  // Update staff shift assignment
  async updateStaffShift(assignmentId: number, staffShiftData: UpdateStaffShiftRequest): Promise<{ staffShift: StaffShift; error?: never } | { staffShift?: never; error: string; fieldErrors?: StaffShiftApiError }> {
    try {
      const response = await apiService.post<UpdateStaffShiftResponse>(`/update-staff-shift/${assignmentId}/`, staffShiftData);

      if (response.error) {
        return { error: response.error };
      }

      if (response.fieldErrors) {
        return { error: 'Validation failed', fieldErrors: response.fieldErrors as StaffShiftApiError };
      }

      // Handle both old and new API response formats
      const staffShiftResponse = response.data?.staff_shift || response.data?.assignment;
      
      if (!response.data || !staffShiftResponse) {
        return { error: 'Failed to update staff shift: Invalid response format from server' };
      }

      return { staffShift: staffShiftResponse };
    } catch (error) {
      console.error('Update staff shift error:', error);
      return { error: 'Failed to update staff shift. Please try again.' };
    }
  },

  // List staff shifts
  async listStaffShifts(): Promise<{ staffShifts: StaffShift[]; error?: never } | { staffShifts?: never; error: string }> {
    try {
      const response = await apiService.get<ListStaffShiftsResponse>('/list-staff-shifts/');

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.staff_shifts) {
        return { error: 'Failed to load staff shifts: Invalid response format from server' };
      }

      return { staffShifts: response.data.staff_shifts };
    } catch (error) {
      console.error('List staff shifts error:', error);
      return { error: 'Failed to load staff shifts. Please try again.' };
    }
  },

  // Delete staff shift assignment
  async deleteStaffShift(assignmentId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<DeleteShiftResponse>(`/delete-staff-shift/${assignmentId}/`, {});

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data) {
        return { error: 'Failed to delete staff shift: Invalid response format from server' };
      }

      return { success: response.data.success };
    } catch (error) {
      console.error('Delete staff shift error:', error);
      return { error: 'Failed to delete staff shift. Please try again.' };
    }
  },
};




