import { apiService } from './api';
import type {
  Spouse,
  EmergencyContact,
  Child,
  Education,
  WorkExperience,
  CocurricularActivity,
  CreateSpouseRequest,
  UpdateSpouseRequest,
  CreateEmergencyContactRequest,
  UpdateEmergencyContactRequest,
  CreateChildRequest,
  UpdateChildRequest,
  CreateEducationRequest,
  UpdateEducationRequest,
  CreateWorkExperienceRequest,
  UpdateWorkExperienceRequest,
  CreateCocurricularActivityRequest,
  UpdateCocurricularActivityRequest,
  SpouseResponse,
  EmergencyContactResponse,
  ChildResponse,
  EducationResponse,
  WorkExperienceResponse,
  CocurricularActivityResponse
} from '../types/profileExtended';

const getFriendlyErrorMessage = (error: string | string[]): string => {
  if (Array.isArray(error)) {
    return error.join(', ');
  }

  const errorMap: Record<string, string> = {
    'Authentication credentials were not provided.': 'Please login to perform this action',
    'You do not have permission to perform this action.': 'You do not have permission to perform this action',
    'Profile not found': 'Profile not found',
    'This field is required.': 'This field is required',
    'Network error. Please check your connection.': 'Unable to connect to the server. Please check your internet connection and try again',
  };

  return errorMap[error] || error;
};

export const spouseService = {
  async createSpouse(spouseData: CreateSpouseRequest): Promise<{ spouse: Spouse; error?: never } | { spouse?: never; error: string }> {
    try {
      const response = await apiService.post<SpouseResponse>('/create-spouse/', spouseData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create spouse information' };
      }

      return { spouse: response.data.spouse };
    } catch (error) {
      console.error('Create spouse error:', error);
      return { error: 'Failed to create spouse information. Please try again.' };
    }
  },

  async updateSpouse(spouseId: number, spouseData: UpdateSpouseRequest): Promise<{ spouse: Spouse; error?: never } | { spouse?: never; error: string }> {
    try {
      const response = await apiService.post<SpouseResponse>(`/update-spouse/${spouseId}/`, spouseData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update spouse information' };
      }

      return { spouse: response.data.spouse };
    } catch (error) {
      console.error('Update spouse error:', error);
      return { error: 'Failed to update spouse information. Please try again.' };
    }
  },

  async deleteSpouse(spouseId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/delete-spouse/${spouseId}/`, {});

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete spouse error:', error);
      return { error: 'Failed to delete spouse information. Please try again.' };
    }
  }
};

export const emergencyContactService = {
  async createEmergencyContact(contactData: CreateEmergencyContactRequest): Promise<{ emergencyContact: EmergencyContact; error?: never } | { emergencyContact?: never; error: string }> {
    try {
      const response = await apiService.post<EmergencyContactResponse>('/create-emergency-contact/', contactData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create emergency contact' };
      }

      return { emergencyContact: response.data.emergency_contact };
    } catch (error) {
      console.error('Create emergency contact error:', error);
      return { error: 'Failed to create emergency contact. Please try again.' };
    }
  },

  async updateEmergencyContact(contactId: number, contactData: UpdateEmergencyContactRequest): Promise<{ emergencyContact: EmergencyContact; error?: never } | { emergencyContact?: never; error: string }> {
    try {
      const response = await apiService.post<EmergencyContactResponse>(`/update-emergency-contact/${contactId}/`, contactData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update emergency contact' };
      }

      return { emergencyContact: response.data.emergency_contact };
    } catch (error) {
      console.error('Update emergency contact error:', error);
      return { error: 'Failed to update emergency contact. Please try again.' };
    }
  },

  async deleteEmergencyContact(contactId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/delete-emergency-contact/${contactId}/`, {});

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete emergency contact error:', error);
      return { error: 'Failed to delete emergency contact. Please try again.' };
    }
  }
};

export const childService = {
  async createChild(childData: CreateChildRequest): Promise<{ child: Child; error?: never } | { child?: never; error: string }> {
    try {
      const response = await apiService.post<ChildResponse>('/create-child/', childData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create child information' };
      }

      return { child: response.data.child };
    } catch (error) {
      console.error('Create child error:', error);
      return { error: 'Failed to create child information. Please try again.' };
    }
  },

  async updateChild(childId: number, childData: UpdateChildRequest): Promise<{ child: Child; error?: never } | { child?: never; error: string }> {
    try {
      const response = await apiService.post<ChildResponse>(`/update-child/${childId}/`, childData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update child information' };
      }

      return { child: response.data.child };
    } catch (error) {
      console.error('Update child error:', error);
      return { error: 'Failed to update child information. Please try again.' };
    }
  },

  async deleteChild(childId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/delete-child/${childId}/`, {});

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete child error:', error);
      return { error: 'Failed to delete child information. Please try again.' };
    }
  }
};

export const educationService = {
  async createEducation(educationData: CreateEducationRequest): Promise<{ education: Education; error?: never } | { education?: never; error: string }> {
    try {
      const response = await apiService.post<EducationResponse>('/create-education/', educationData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create education information' };
      }

      return { education: response.data.education };
    } catch (error) {
      console.error('Create education error:', error);
      return { error: 'Failed to create education information. Please try again.' };
    }
  },

  async updateEducation(educationId: number, educationData: UpdateEducationRequest): Promise<{ education: Education; error?: never } | { education?: never; error: string }> {
    try {
      const response = await apiService.post<EducationResponse>(`/update-education/${educationId}/`, educationData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update education information' };
      }

      return { education: response.data.education };
    } catch (error) {
      console.error('Update education error:', error);
      return { error: 'Failed to update education information. Please try again.' };
    }
  },

  async deleteEducation(educationId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/delete-education/${educationId}/`, {});

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete education error:', error);
      return { error: 'Failed to delete education information. Please try again.' };
    }
  }
};

export const workExperienceService = {
  async createWorkExperience(workData: CreateWorkExperienceRequest): Promise<{ workExperience: WorkExperience; error?: never } | { workExperience?: never; error: string }> {
    try {
      const response = await apiService.post<WorkExperienceResponse>('/create-work-experience/', workData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create work experience' };
      }

      return { workExperience: response.data.work_experience };
    } catch (error) {
      console.error('Create work experience error:', error);
      return { error: 'Failed to create work experience. Please try again.' };
    }
  },

  async updateWorkExperience(experienceId: number, workData: UpdateWorkExperienceRequest): Promise<{ workExperience: WorkExperience; error?: never } | { workExperience?: never; error: string }> {
    try {
      const response = await apiService.post<WorkExperienceResponse>(`/update-work-experience/${experienceId}/`, workData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update work experience' };
      }

      return { workExperience: response.data.work_experience };
    } catch (error) {
      console.error('Update work experience error:', error);
      return { error: 'Failed to update work experience. Please try again.' };
    }
  },

  async deleteWorkExperience(experienceId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/delete-work-experience/${experienceId}/`, {
        id: experienceId
      });

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete work experience error:', error);
      return { error: 'Failed to delete work experience. Please try again.' };
    }
  }
};

export const cocurricularActivityService = {
  async createCocurricularActivity(activityData: CreateCocurricularActivityRequest): Promise<{ cocurricularActivity: CocurricularActivity; error?: never } | { cocurricularActivity?: never; error: string }> {
    try {
      const response = await apiService.post<CocurricularActivityResponse>('/create-cocurricular/', activityData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create cocurricular activity' };
      }

      return { cocurricularActivity: response.data.cocurricular_activity };
    } catch (error) {
      console.error('Create cocurricular activity error:', error);
      return { error: 'Failed to create cocurricular activity. Please try again.' };
    }
  },

  async updateCocurricularActivity(activityId: number, activityData: UpdateCocurricularActivityRequest): Promise<{ cocurricularActivity: CocurricularActivity; error?: never } | { cocurricularActivity?: never; error: string }> {
    try {
      const response = await apiService.post<CocurricularActivityResponse>(`/update-cocurricular/${activityId}/`, activityData);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update cocurricular activity' };
      }

      return { cocurricularActivity: response.data.cocurricular_activity };
    } catch (error) {
      console.error('Update cocurricular activity error:', error);
      return { error: 'Failed to update cocurricular activity. Please try again.' };
    }
  },

  async deleteCocurricularActivity(activityId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/delete-cocurricular/${activityId}/`, {});

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete cocurricular activity error:', error);
      return { error: 'Failed to delete cocurricular activity. Please try again.' };
    }
  }
};
