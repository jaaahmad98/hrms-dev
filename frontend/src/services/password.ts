import { apiService } from './api';

export interface UpdatePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface UpdatePasswordResponse {
  success: boolean;
  message: string;
}

const getFriendlyErrorMessage = (error: string | string[]): string => {
  // Handle array of errors
  if (Array.isArray(error)) {
    return error.join(', ');
  }

  const errorMap: Record<string, string> = {
    'Authentication credentials were not provided.': 'Please login to perform this action',
    'You do not have permission to perform this action.': 'You do not have permission to perform this action',
    'Current password is incorrect.': 'Current password is incorrect',
    'New password is required.': 'New password is required',
    'Current password is required.': 'Current password is required',
    'Password must be at least 6 characters long.': 'Password must be at least 6 characters long',
    'Network error. Please check your connection.': 'Unable to connect to the server. Please check your internet connection and try again'
  };

  return errorMap[error] || error;
};

export const passwordService = {
  // Update own password (for staff users only)
  async updateOwnPassword(request: UpdatePasswordRequest): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<UpdatePasswordResponse>('/update-own-password/', request);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data || !response.data.success) {
        return { error: 'Failed to update password: Invalid response from server' };
      }

      return { success: true };
    } catch (error) {
      console.error('Update password error:', error);
      return { error: 'Failed to update password. Please try again.' };
    }
  }
};



