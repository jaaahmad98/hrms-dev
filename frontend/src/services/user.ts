import { apiService } from './api';
import type {
  User,
  DetailedUser,
  CreateUserRequest,
  UpdateUserRequest,
  CreateUserResponse,
  UpdateUserResponse,
  DeleteUserResponse,
  ListUsersResponse,
  ListUsersByCompanyResponse,
  ApiError
} from '../types/user';

export type { DetailedUser } from '../types/user';

export interface StaffRole {
  id: number;
  role_name: string;
}

const getFriendlyErrorMessage = (error: string | string[]): string => {
  // Handle array of errors
  if (Array.isArray(error)) {
    return error.join(', ');
  }

  const errorMap: Record<string, string> = {
    'Authentication credentials were not provided.': 'Please login to perform this action',
    'You do not have permission to perform this action.': 'You do not have permission to perform this action',
    'User not found': 'User not found',
    'This field is required.': 'This field is required',
    'Network error. Please check your connection.': 'Unable to connect to the server. Please check your internet connection and try again',
    'staff with this username already exists.': 'This username is already taken. Please choose a different username.',
    'A user with this username already exists.': 'This username is already taken. Please choose a different username.',
    'Username already exists.': 'This username is already taken. Please choose a different username.'
  };

  return errorMap[error] || error;
};

const getDeviceInfo = (): string => {
  return navigator.userAgent;
};

export const userService = {
  // List staff roles (HR, Employee, etc.)
  async listStaffRoles(): Promise<{ roles: StaffRole[]; error?: never } | { roles?: never; error: string }> {
    try {
      const response = await apiService.get<{ roles: StaffRole[] }>('/list-staff-roles/');

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data?.roles) {
        return { error: 'Failed to fetch staff roles' };
      }

      return { roles: response.data.roles };
    } catch (error) {
      console.error('List staff roles error:', error);
      return { error: 'Failed to fetch staff roles. Please try again.' };
    }
  },

  // List all users with pagination
  async listUsers(page: number = 1, pageSize: number = 100): Promise<{ users: User[]; pagination?: any; error?: never } | { users?: never; pagination?: never; error: string }> {
    try {
      const response = await apiService.get<ListUsersResponse>(`/list-users/?page=${page}&page_size=${pageSize}`);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch users' };
      }

      return { 
        users: response.data.users,
        pagination: response.data.pagination 
      };
    } catch (error) {
      console.error('List users error:', error);
      return { error: 'Failed to fetch users. Please try again.' };
    }
  },

  // List users by company ID (Enhanced with detailed information)
  async listUsersByCompany(companyId: number, page: number = 1, pageSize: number = 100): Promise<{ users: DetailedUser[]; pagination?: any; companyInfo?: any; error?: never } | { users?: never; pagination?: never; companyInfo?: never; error: string }> {
    try {
      const response = await apiService.get<ListUsersByCompanyResponse>(`/get-users-by-company/${companyId}/?page=${page}&page_size=${pageSize}`);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch company users' };
      }

      return { 
        users: response.data.users,
        pagination: response.data.pagination,
        companyInfo: response.data.company_info
      };
    } catch (error) {
      console.error('List company users error:', error);
      return { error: 'Failed to fetch company users. Please try again.' };
    }
  },

  // List admin users only
  async listAdminUsers(page: number = 1, pageSize: number = 100): Promise<{ users: User[]; pagination?: any; error?: never } | { users?: never; pagination?: never; error: string }> {
    try {
      const response = await apiService.get<ListUsersResponse>(`/list-admin-users/?page=${page}&page_size=${pageSize}`);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch admin users' };
      }

      return { 
        users: response.data.admin_users || response.data.users,
        pagination: response.data.pagination
      };
    } catch (error) {
      console.error('List admin users error:', error);
      return { error: 'Failed to fetch admin users. Please try again.' };
    }
  },

  // Create a new user
  async createUser(userData: Omit<CreateUserRequest, 'device_info'>): Promise<{ user: User; error?: never } | { user?: never; error: string }> {
    try {
      // Don't send device_info when creating a new user
      // Device info should only be captured during login
      const requestData: CreateUserRequest = {
        ...userData
        // device_info is optional and not included for new user creation
      };

      const response = await apiService.post<CreateUserResponse>('/create-user/', requestData);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const userFieldErrors = response.fieldErrors as ApiError;
          let errorMessage = '';
          if (userFieldErrors.username) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.username) + ' ';
          }
          if (userFieldErrors.password) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.password) + ' ';
          }
          if (userFieldErrors.roleFk) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.roleFk) + ' ';
          }

          if (userFieldErrors.departmentFK) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.departmentFK) + ' ';
          }
          if (userFieldErrors.companyFK) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.companyFK) + ' ';
          }
          return { error: errorMessage.trim() };
        }
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create user' };
      }

      // Note: Profile creation is handled by the calling component
      // This service only creates the user account

      return { user: response.data.user };
    } catch (error) {
      console.error('Create user error:', error);
      return { error: 'Failed to create user. Please try again.' };
    }
  },

  // Update an existing user
  async updateUser(staffId: number, userData: Omit<UpdateUserRequest, 'device_info'>): Promise<{ user: User; error?: never } | { user?: never; error: string }> {
    try {
      const deviceInfo = getDeviceInfo();
      
      // Only include password if it's provided and not empty
      const requestData: UpdateUserRequest = {
        username: userData.username,
        roleFk: userData.roleFk,
        device_info: deviceInfo
      };

      // Only add password to request if it's provided and not empty
      if (userData.password && userData.password.trim() !== '') {
        requestData.password = userData.password;
      }

      const response = await apiService.post<UpdateUserResponse>(`/update-user/${staffId}/`, requestData);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const userFieldErrors = response.fieldErrors as ApiError;
          let errorMessage = '';
          if (userFieldErrors.username) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.username) + ' ';
          }
          if (userFieldErrors.password) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.password) + ' ';
          }
          if (userFieldErrors.roleFk) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.roleFk) + ' ';
          }

          if (userFieldErrors.departmentFK) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.departmentFK) + ' ';
          }
          if (userFieldErrors.companyFK) {
            errorMessage += getFriendlyErrorMessage(userFieldErrors.companyFK) + ' ';
          }
          return { error: errorMessage.trim() };
        }
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update user' };
      }

      return { user: response.data.user };
    } catch (error) {
      console.error('Update user error:', error);
      return { error: 'Failed to update user. Please try again.' };
    }
  },

  // Delete a user
  async deleteUser(staffId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<DeleteUserResponse>(`/delete-user/${staffId}/`, {});

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete user error:', error);
      return { error: 'Failed to delete user. Please try again.' };
    }
  },

  // Reset device info for a user
  async resetDeviceInfo(staffId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/reset-device-info/${staffId}/`, {});

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Reset device info error:', error);
      return { error: 'Failed to reset device info. Please try again.' };
    }
  }
};
