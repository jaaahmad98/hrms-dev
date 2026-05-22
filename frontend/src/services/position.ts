import { apiService } from './api';
import type { 
  Position, 
  CreatePositionRequest, 
  UpdatePositionRequest,
  PositionListResponse,
  PositionApiError,
  StaffLeaveEntitlementsResponse,
  StaffLeaveEntitlement
} from '../types/position';

// Helper function to get friendly error messages
const getFriendlyPositionErrorMessage = (error: string): string => {
  const errorLower = error.toLowerCase();
  
  if (errorLower.includes('not found')) {
    return 'Position not found';
  }
  if (errorLower.includes('permission') || errorLower.includes('unauthorized')) {
    return 'You do not have permission to perform this action';
  }
  if (errorLower.includes('validation')) {
    return 'Please check your input and try again';
  }
  
  return error || 'An error occurred. Please try again.';
};

export const positionService = {
  // List positions by company
  async listPositionsByCompany(companyId: number): Promise<{ positions: Position[]; error?: never } | { positions?: never; error: string }> {
    try {
      const response = await apiService.get<PositionListResponse>(`/list-positions/company/${companyId}/`);
      
      if (response.error) {
        return { error: getFriendlyPositionErrorMessage(response.error) };
      }
      
      if (!response.data || !response.data.success) {
        return { error: 'Failed to load positions' };
      }
      
      const positions = response.data.data.positions || [];
      return { positions };
    } catch (error) {
      console.error('List positions error:', error);
      return { error: 'Failed to load positions. Please try again.' };
    }
  },

  // Create a new position
  async createPosition(positionData: CreatePositionRequest): Promise<{ position: Position; error?: never } | { position?: never; error: string } | { fieldErrors?: PositionApiError; error?: never }> {
    try {
      const response = await apiService.post<any>('/create-position/', positionData);
      
      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const positionFieldErrors = response.fieldErrors as PositionApiError;
          return { fieldErrors: positionFieldErrors };
        }
        return { error: getFriendlyPositionErrorMessage(response.error) };
      }
      
      if (!response.data) {
        return { error: 'Failed to create position' };
      }
      
      // Backend returns: { message: '...', position: { id, position_id, position_name, annual_leave, medical_leave, compassionate_leave, companyFK }, entitlements_added: [...] }
      if (!response.data.position) {
        return { error: 'Invalid response format from server' };
      }
      
      // Transform backend response to frontend Position format
      const position: Position = {
        id: response.data.position.id || response.data.position.position_id,
        position_id: response.data.position.position_id || response.data.position.id,
        position_name: response.data.position.position_name,
        description: response.data.position.description,
        annual_leave: response.data.position.annual_leave || 0,
        medical_leave: response.data.position.medical_leave || 0,
        compassionate_leave: response.data.position.compassionate_leave || 0,
        companyFK: response.data.position.companyFK || positionData.companyFK,
        created_at: response.data.position.created_at
      };
      
      return { position };
    } catch (error) {
      console.error('Create position error:', error);
      return { error: 'Failed to create position. Please try again.' };
    }
  },

  // Update an existing position
  async updatePosition(positionId: number, positionData: UpdatePositionRequest): Promise<{ position: Position; error?: never } | { position?: never; error: string } | { fieldErrors?: PositionApiError; error?: never }> {
    try {
      const response = await apiService.post<any>(`/update-position/${positionId}/`, positionData);
      
      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const positionFieldErrors = response.fieldErrors as PositionApiError;
          return { fieldErrors: positionFieldErrors };
        }
        return { error: getFriendlyPositionErrorMessage(response.error) };
      }
      
      if (!response.data) {
        return { error: 'Failed to update position' };
      }
      
      const position: Position = {
        id: response.data.position.id,
        position_id: response.data.position.position_id || response.data.position.id,
        position_name: response.data.position.position_name,
        description: response.data.position.description,
        annual_leave: response.data.position.annual_leave,
        medical_leave: response.data.position.medical_leave,
        compassionate_leave: response.data.position.compassionate_leave,
        companyFK: response.data.position.companyFK,
        created_at: response.data.position.created_at
      };
      
      return { position };
    } catch (error) {
      console.error('Update position error:', error);
      return { error: 'Failed to update position. Please try again.' };
    }
  },

  // Delete a position
  async deletePosition(positionId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<any>(`/delete-position/${positionId}/`, {});
      
      if (response.error) {
        return { error: getFriendlyPositionErrorMessage(response.error) };
      }
      
      return { success: true };
    } catch (error) {
      console.error('Delete position error:', error);
      return { error: 'Failed to delete position. Please try again.' };
    }
  },

  // Get staff leave entitlements
  async getStaffLeaveEntitlements(staffId: number): Promise<{ data: StaffLeaveEntitlementsResponse; error?: never } | { data?: never; error: string }> {
    try {
      const response = await apiService.get<StaffLeaveEntitlementsResponse>(`/staff/${staffId}/leave-entitlements/`);
      
      if (response.error) {
        return { error: getFriendlyPositionErrorMessage(response.error) };
      }
      
      if (!response.data) {
        return { error: 'Failed to load staff leave entitlements' };
      }
      
      return { data: response.data };
    } catch (error) {
      console.error('Get staff leave entitlements error:', error);
      return { error: 'Failed to load staff leave entitlements. Please try again.' };
    }
  },

  // Update staff leave entitlements
  async updateStaffLeaveEntitlements(
    staffId: number, 
    entitlements: Array<{ leave_type_id: number; entitled_days: number }>
  ): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<any>(`/staff/${staffId}/leave-entitlements/update/`, {
        leave_entitlements: entitlements
      });
      
      if (response.error) {
        return { error: getFriendlyPositionErrorMessage(response.error) };
      }
      
      return { success: true };
    } catch (error) {
      console.error('Update staff leave entitlements error:', error);
      return { error: 'Failed to update staff leave entitlements. Please try again.' };
    }
  }
};

