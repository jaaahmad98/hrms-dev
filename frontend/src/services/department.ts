import { apiService } from './api';
import { companyService } from './company';
import type {
  Department,
  DepartmentListResponse,
  AllDepartmentsListResponse,
  CreateDepartmentRequest,
  UpdateDepartmentRequest,
  CreateDepartmentResponse,
  UpdateDepartmentResponse,
  DeleteDepartmentResponse,
  GetDepartmentResponse,
  DepartmentApiError
} from '../types/department';

const getFriendlyDepartmentErrorMessage = (error: string | string[]): string => {
  if (Array.isArray(error)) {
    return error.join(', ');
  }

  const errorMap: Record<string, string> = {
    'Authentication credentials were not provided.': 'Please login to perform this action',
    'You do not have permission to perform this action.': 'You do not have permission to perform this action',
    'Department not found': 'Department not found',
    'Company not found': 'Company not found',
    'This field is required.': 'This field is required',
    'Network error. Please check your connection.': 'Unable to connect to the server. Please check your internet connection and try again',
  };

  return errorMap[error] || error;
};

/** Fallback when production API predates `list-all-departments/`. */
async function listAllDepartmentsViaCompanies(): Promise<
  { departments: Department[]; error?: never } | { departments?: never; error: string }
> {
  const companiesResult = await companyService.listCompanies(1, 2000);
  if (companiesResult.error) {
    return { error: companiesResult.error };
  }

  const companies = companiesResult.companies;
  if (!companies) {
    return { error: 'Failed to fetch companies' };
  }

  const allDepartments: Department[] = [];
  for (const company of companies) {
    const result = await departmentService.listDepartmentsByCompany(company.id);
    if (result.error) {
      return { error: result.error };
    }
    if (result.departments) {
      allDepartments.push(
        ...result.departments.map((dept) => ({
          ...dept,
          companyFK: company.id,
          company: { id: company.id, company_name: company.company_name },
        }))
      );
    }
  }

  return { departments: allDepartments };
}

export const departmentService = {
  // List departments by company
  async listDepartmentsByCompany(companyId: number): Promise<{ departments: Department[]; error?: never } | { departments?: never; error: string }> {
    try {
      const response = await apiService.get<DepartmentListResponse>(`/list-departments/company/${companyId}/`);

      if (response.error) {
        return { error: getFriendlyDepartmentErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch departments' };
      }

      return { departments: response.data.data.departments };
    } catch (error) {
      console.error('List departments by company error:', error);
      return { error: 'Failed to fetch departments. Please try again.' };
    }
  },

  // List ALL departments across every company (admin only).
  async listAllDepartments(): Promise<{ departments: Department[]; error?: never } | { departments?: never; error: string }> {
    try {
      const response = await apiService.get<AllDepartmentsListResponse>('/list-all-departments/');

      // Older deployed APIs may not include this route yet.
      if (response.status === 404) {
        return listAllDepartmentsViaCompanies();
      }

      if (response.error) {
        return { error: getFriendlyDepartmentErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch departments' };
      }

      return { departments: response.data.data.departments };
    } catch (error) {
      console.error('List all departments error:', error);
      return { error: 'Failed to fetch departments. Please try again.' };
    }
  },

  // Create a new department
  async createDepartment(departmentData: CreateDepartmentRequest): Promise<{ department: Department; error?: never } | { department?: never; error: string } | { fieldErrors?: DepartmentApiError; error?: never }> {
    try {
      const response = await apiService.post<CreateDepartmentResponse>('/create-department/', departmentData);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const departmentFieldErrors = response.fieldErrors as DepartmentApiError;
          // Return field errors for form validation
          return { fieldErrors: departmentFieldErrors };
        }
        return { error: getFriendlyDepartmentErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create department' };
      }

      return { department: response.data.department };
    } catch (error) {
      console.error('Create department error:', error);
      return { error: 'Failed to create department. Please try again.' };
    }
  },

  // Get department details
  async getDepartment(departmentId: number): Promise<{ department: Department; error?: never } | { department?: never; error: string }> {
    try {
      const response = await apiService.get<GetDepartmentResponse>(`/get-department/${departmentId}/`);

      if (response.error) {
        return { error: getFriendlyDepartmentErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch department details' };
      }

      return { department: response.data.department };
    } catch (error) {
      console.error('Get department error:', error);
      return { error: 'Failed to fetch department details. Please try again.' };
    }
  },

  // Update an existing department
  async updateDepartment(departmentId: number, departmentData: UpdateDepartmentRequest): Promise<{ department: Department; error?: never } | { department?: never; error: string } | { fieldErrors?: DepartmentApiError; error?: never }> {
    try {
      const response = await apiService.post<UpdateDepartmentResponse>(`/update-department/${departmentId}/`, departmentData);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const departmentFieldErrors = response.fieldErrors as DepartmentApiError;
          // Return field errors for form validation
          return { fieldErrors: departmentFieldErrors };
        }
        return { error: getFriendlyDepartmentErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update department' };
      }

      return { department: response.data.department };
    } catch (error) {
      console.error('Update department error:', error);
      return { error: 'Failed to update department. Please try again.' };
    }
  },

  // Delete a department
  async deleteDepartment(departmentId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<DeleteDepartmentResponse>(`/delete-department/${departmentId}/`, {});

      if (response.error) {
        return { error: getFriendlyDepartmentErrorMessage(response.error) };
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
      console.error('Delete department error:', error);
      return { error: 'Failed to delete department. Please try again.' };
    }
  }
};

