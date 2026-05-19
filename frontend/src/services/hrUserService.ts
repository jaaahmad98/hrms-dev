import { apiService } from './api';
import { userService } from './user';
import type { User, DetailedUser, CreateUserRequest } from '../types/user';

interface HRCreateStaffRequest {
  username: string;
  password: string;
  roleFk: number;
  departmentFK?: number;
  companyFK?: number;
}

interface HRStaffResponse {
  success: boolean;
  message: string;
  user: User;
}

const getFriendlyErrorMessage = (error: string | string[]): string => {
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
    'Username already exists.': 'This username is already taken. Please choose a different username.',
    'HR can only access their own company': 'You can only manage staff in your own company',
    'Company not found': 'Company not found'
  };

  return errorMap[error] || error;
};


// Factory function to create HR user service with user object
export const createHRUserService = (user: { profile: { companyFK: number } }) => ({
  // Create a new staff member for HR's company
  async createStaffMember(staffData: HRCreateStaffRequest): Promise<{ user: User; error?: never } | { user?: never; error: string }> {
    try {
      // Get HR user's company ID directly from their profile
      const companyId = user.profile.companyFK;
      
      if (!companyId) {
        return { error: 'Unable to determine your company. Please contact administrator.' };
      }
      
      // Prepare the request data with company information
      const requestData: CreateUserRequest = {
        username: staffData.username,
        password: staffData.password,
        roleFk: staffData.roleFk,
        companyFK: companyId, // Set to HR's company
        departmentFK: staffData.departmentFK
      };

      const response = await apiService.post<HRStaffResponse>('/create-user/', requestData);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const fieldErrors = response.fieldErrors as any;
          let errorMessage = '';
          
          if (fieldErrors.username) {
            errorMessage += getFriendlyErrorMessage(fieldErrors.username) + ' ';
          }
          if (fieldErrors.password) {
            errorMessage += getFriendlyErrorMessage(fieldErrors.password) + ' ';
          }
          if (fieldErrors.roleFk) {
            errorMessage += getFriendlyErrorMessage(fieldErrors.roleFk) + ' ';
          }
          if (fieldErrors.departmentFK) {
            errorMessage += getFriendlyErrorMessage(fieldErrors.departmentFK) + ' ';
          }
          if (fieldErrors.companyFK) {
            errorMessage += getFriendlyErrorMessage(fieldErrors.companyFK) + ' ';
          }

          return { error: errorMessage.trim() };
        }
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create staff member' };
      }

      return { user: response.data.user };
    } catch (error) {
      console.error('Create staff member error:', error);
      return { error: 'Failed to create staff member. Please try again.' };
    }
  },

  // Get all staff members in HR's company
  async getCompanyStaff(page: number = 1, pageSize: number = 100): Promise<{ users: DetailedUser[]; pagination?: any; companyInfo?: any; error?: never } | { users?: never; pagination?: never; companyInfo?: never; error: string }> {
    try {
      // Get HR user's company ID directly from their profile
      const companyId = user.profile.companyFK;
      
      if (!companyId) {
        return { error: 'Unable to determine your company. Please contact administrator.' };
      }
      
      // Use the existing listUsersByCompany function with the correct company ID
      return await userService.listUsersByCompany(companyId, page, pageSize);
    } catch (error) {
      console.error('Get company staff error:', error);
      return { error: 'Failed to fetch company staff. Please try again.' };
    }
  },

  // Get staff members by department in HR's company
  async getStaffByDepartment(departmentId: number, page: number = 1, pageSize: number = 100): Promise<{ users: User[]; pagination?: any; error?: never } | { users?: never; pagination?: never; error: string }> {
    try {
      const response = await apiService.get<any>(`/list-users/department/${departmentId}/?page=${page}&page_size=${pageSize}`);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch department staff' };
      }

      return { 
        users: response.data.users || [],
        pagination: response.data.pagination 
      };
    } catch (error) {
      console.error('Get department staff error:', error);
      return { error: 'Failed to fetch department staff. Please try again.' };
    }
  },

  // Update staff member (HR can only update staff in their company)
  async updateStaffMember(staffId: number, staffData: Partial<HRCreateStaffRequest>): Promise<{ user: User; error?: never } | { user?: never; error: string }> {
    try {
      // Use the existing updateUser function
      const updateData = {
        username: staffData.username || '',
        password: staffData.password || '',
        roleFk: staffData.roleFk || 0
      };

      return await userService.updateUser(staffId, updateData);
    } catch (error) {
      console.error('Update staff member error:', error);
      return { error: 'Failed to update staff member. Please try again.' };
    }
  },

  // Delete staff member (HR can only delete staff in their company)
  async deleteStaffMember(staffId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      // Use the existing deleteUser function
      return await userService.deleteUser(staffId);
    } catch (error) {
      console.error('Delete staff member error:', error);
      return { error: 'Failed to delete staff member. Please try again.' };
    }
  },

  // Get staff member details
  async getStaffMemberDetails(staffId: number): Promise<{ user: DetailedUser; error?: never } | { user?: never; error: string }> {
    try {
      // Get all company staff and find the specific staff member
      const staffResponse = await this.getCompanyStaff(1, 1000); // Get all staff
      
      if (staffResponse.error) {
        return { error: staffResponse.error };
      }

      const staffMember = staffResponse.users?.find(user => user.staff.id === staffId);
      
      if (!staffMember) {
        return { error: 'Staff member not found in your company' };
      }

      return { user: staffMember };
    } catch (error) {
      console.error('Get staff member details error:', error);
      return { error: 'Failed to fetch staff member details. Please try again.' };
    }
  },

  // Get company statistics
  async getCompanyStaffStatistics(): Promise<{ 
    totalStaff: number; 
    hrStaff: number; 
    regularStaff: number; 
    departmentStats: Array<{ departmentId: number; departmentName: string; staffCount: number }>;
    error?: never 
  } | { 
    totalStaff?: never; 
    hrStaff?: never; 
    regularStaff?: never; 
    departmentStats?: never; 
    error: string 
  }> {
    try {
      const staffResponse = await this.getCompanyStaff(1, 1000); // Get all staff
      
      if (staffResponse.error) {
        return { error: staffResponse.error };
      }

      const users = staffResponse.users || [];
      const totalStaff = users.length;
      const hrStaff = users.filter(user => user.staff.role_name?.toLowerCase() === 'hr').length;
      const regularStaff = users.filter(user => user.staff.role_name?.toLowerCase() === 'employee').length;

      // Group by department
      const departmentMap = new Map<number, { name: string; count: number }>();
      
      users.forEach(user => {
        if (user.department) {
          const deptId = user.department.id;
          const deptName = user.department.name;
          
          if (departmentMap.has(deptId)) {
            departmentMap.get(deptId)!.count++;
          } else {
            departmentMap.set(deptId, { name: deptName, count: 1 });
          }
        }
      });

      const departmentStats = Array.from(departmentMap.entries()).map(([id, data]) => ({
        departmentId: id,
        departmentName: data.name,
        staffCount: data.count
      }));

      return {
        totalStaff,
        hrStaff,
        regularStaff,
        departmentStats
      };
    } catch (error) {
      console.error('Get company staff statistics error:', error);
      return { error: 'Failed to fetch company staff statistics. Please try again.' };
    }
  }
});
