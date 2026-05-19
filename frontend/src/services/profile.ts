import { apiService } from './api';
import type {
  Profile,
  CreateProfileRequest,
  UpdateProfileRequest,
  CreateProfileResponse,
  UpdateProfileResponse,
  DeleteProfileResponse,
  GetProfileResponse,
  ProfileApiError
} from '../types/profile';

const getFriendlyErrorMessage = (error: string | string[]): string => {
  // Handle array of errors
  if (Array.isArray(error)) {
    return error.join(', ');
  }

  const errorMap: Record<string, string> = {
    'Authentication credentials were not provided.': 'Please login to perform this action',
    'You do not have permission to perform this action.': 'You do not have permission to perform this action',
    'Profile not found': 'Profile not found',
    'This field is required.': 'This field is required',
    'Enter a valid email address.': 'Please enter a valid email address',
    'Network error. Please check your connection.': 'Unable to connect to the server. Please check your internet connection and try again'
  };

  return errorMap[error] || error;
};

export const profileService = {
  // Create a new profile
  async createProfile(profileData: CreateProfileRequest): Promise<{ profile: Profile; error?: never } | { profile?: never; error: string }> {
    try {
      const response = await apiService.post<CreateProfileResponse>('/create-profile/', profileData);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const profileFieldErrors = response.fieldErrors as ProfileApiError;
          let errorMessage = '';
          if (profileFieldErrors.staffFK) {
            errorMessage += getFriendlyErrorMessage(profileFieldErrors.staffFK) + ' ';
          }
          if (profileFieldErrors.departmentFK) {
            errorMessage += getFriendlyErrorMessage(profileFieldErrors.departmentFK) + ' ';
          }
          if (profileFieldErrors.full_name) {
            errorMessage += getFriendlyErrorMessage(profileFieldErrors.full_name) + ' ';
          }
          if (profileFieldErrors.email) {
            errorMessage += getFriendlyErrorMessage(profileFieldErrors.email) + ' ';
          }
          return { error: errorMessage.trim() };
        }
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create profile' };
      }

      return { profile: response.data.profile };
    } catch (error) {
      console.error('Create profile error:', error);
      return { error: 'Failed to create profile. Please try again.' };
    }
  },

  // Get profile details
  async getProfile(profileId: number): Promise<{ profile: Profile; error?: never } | { profile?: never; error: string }> {
    try {
      const response = await apiService.get<GetProfileResponse>(`/get-profile/${profileId}/`);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch profile details' };
      }

      return { profile: response.data.profile };
    } catch (error) {
      console.error('Get profile error:', error);
      return { error: 'Failed to fetch profile details. Please try again.' };
    }
  },

  // Get profile by staff ID - this endpoint needs to be implemented in backend
  async getProfileByStaff(staffId: number): Promise<{ profile: any; error?: never } | { profile?: never; error: string }> {
    try {
      const response = await apiService.get<any>(`/get-profile-by-staff/${staffId}/`);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch profile details' };
      }

      // Handle the different response structure from get-profile-by-staff endpoint
      const profileData = response.data.data || response.data;
      
      // Convert the response to include all related data arrays
      const profile = {
        id: profileData.id,
        staffFK: profileData.staff_id,
        departmentFK: profileData.department_info?.department_id || 0,
        companyFK: profileData.department_info?.company_id,
        full_name: profileData.full_name,
        gender: profileData.gender,
        position: profileData.position,
        email: profileData.email,
        phone_number: profileData.phone_number,
        current_address1: profileData.current_address1,
        current_address2: profileData.current_address2,
        current_address3: profileData.current_address3,
        mailing_address1: profileData.mailing_address1,
        mailing_address2: profileData.mailing_address2,
        mailing_address3: profileData.mailing_address3,
        home_phone: profileData.home_phone,
        race: profileData.race,
        marital_status: profileData.marital_status,
        date_of_birth: profileData.date_of_birth,
        place_of_birth: profileData.place_of_birth,
        nationality: profileData.nationality,
        religion: profileData.religion,
        ic_number: profileData.ic_number,
        kwsp_number: profileData.kwsp_number,
        socso_number: profileData.socso_number,
        father_name: profileData.father_name,
        father_occupation: profileData.father_occupation,
        health_status: profileData.health_status,
        health_description: profileData.health_description,
        date_of_joining: profileData.date_of_joining,
        bank_name: profileData.bank_name,
        bank_account_number: profileData.bank_account_number,
        department_info: profileData.department_info || null,
        position_info: profileData.position_info || null,
        spouse_info: profileData.spouse_info || [],
        emergency_contacts: profileData.emergency_contacts || [],
        children_info: profileData.children_info || [],
        education_info: profileData.education_info || [],
        work_experience: profileData.work_experience || [],
        cocurricular_activities: profileData.cocurricular_activities || []
      };

      return { profile };
    } catch (error) {
      console.error('Get profile by staff error:', error);
      return { error: 'Failed to fetch profile details. Please try again.' };
    }
  },




  // Update an existing profile
  async updateProfile(profileId: number, profileData: UpdateProfileRequest): Promise<{ profile: Profile; error?: never } | { profile?: never; error: string }> {
    try {
      const response = await apiService.post<UpdateProfileResponse>(`/update-profile/${profileId}/`, profileData);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const profileFieldErrors = response.fieldErrors as ProfileApiError;
          let errorMessage = '';
          if (profileFieldErrors.staffFK) {
            errorMessage += getFriendlyErrorMessage(profileFieldErrors.staffFK) + ' ';
          }
          if (profileFieldErrors.departmentFK) {
            errorMessage += getFriendlyErrorMessage(profileFieldErrors.departmentFK) + ' ';
          }
          if (profileFieldErrors.full_name) {
            errorMessage += getFriendlyErrorMessage(profileFieldErrors.full_name) + ' ';
          }
          if (profileFieldErrors.email) {
            errorMessage += getFriendlyErrorMessage(profileFieldErrors.email) + ' ';
          }
          return { error: errorMessage.trim() };
        }
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update profile' };
      }

      return { profile: response.data.profile };
    } catch (error) {
      console.error('Update profile error:', error);
      return { error: 'Failed to update profile. Please try again.' };
    }
  },

  // Delete a profile
  async deleteProfile(profileId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<DeleteProfileResponse>(`/delete-profile/${profileId}/`, {});

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete profile error:', error);
      return { error: 'Failed to delete profile. Please try again.' };
    }
  }
};
