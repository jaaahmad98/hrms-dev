import { apiService } from './api';
import type {
  Company,
  CreateCompanyRequest,
  UpdateCompanyRequest,
  CreateCompanyResponse,
  UpdateCompanyResponse,
  DeleteCompanyResponse,
  ListCompaniesResponse,
  GetCompanyResponse,
  CompanyApiError
} from '../types/company';

const getFriendlyErrorMessage = (error: string | string[]): string => {
  // Handle array of errors
  if (Array.isArray(error)) {
    return error.join(', ');
  }

  const errorMap: Record<string, string> = {
    'Authentication credentials were not provided.': 'Please login to perform this action',
    'You do not have permission to perform this action.': 'You do not have permission to perform this action',
    'Company not found': 'Company not found',
    'This field is required.': 'This field is required',
    'Enter a valid email address.': 'Please enter a valid email address',
    'Network error. Please check your connection.': 'Unable to connect to the server. Please check your internet connection and try again'
  };

  return errorMap[error] || error;
};

export const companyService = {
  // List all companies with pagination
  async listCompanies(page: number = 1, pageSize: number = 10): Promise<{ companies: Company[]; pagination?: any; error?: never } | { companies?: never; pagination?: never; error: string }> {
    try {
      const response = await apiService.get<ListCompaniesResponse>(`/list-companies/?page=${page}&page_size=${pageSize}`);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch companies' };
      }

      return { 
        companies: response.data.companies,
        pagination: response.data.pagination
      };
    } catch (error) {
      console.error('List companies error:', error);
      return { error: 'Failed to fetch companies. Please try again.' };
    }
  },

  // Create a new company
  async createCompany(companyData: CreateCompanyRequest): Promise<{ company: Company; error?: never } | { company?: never; error: string }> {
    try {
      const response = await apiService.post<CreateCompanyResponse>('/create-company/', companyData);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const companyFieldErrors = response.fieldErrors as CompanyApiError;
          let errorMessage = '';
          if (companyFieldErrors.company_name) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_name) + ' ';
          }
          if (companyFieldErrors.company_address1) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_address1) + ' ';
          }
          if (companyFieldErrors.company_address2) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_address2) + ' ';
          }
          if (companyFieldErrors.company_address3) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_address3) + ' ';
          }
          if (companyFieldErrors.company_phone) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_phone) + ' ';
          }
          if (companyFieldErrors.company_email) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_email) + ' ';
          }
          return { error: errorMessage.trim() };
        }
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to create company' };
      }

      return { company: response.data.company };
    } catch (error) {
      console.error('Create company error:', error);
      return { error: 'Failed to create company. Please try again.' };
    }
  },

  // Get company details
  async getCompany(
    companyId: number
  ): Promise<
    | {
        company: any;
        statistics: GetCompanyResponse['data']['statistics'];
        departments: GetCompanyResponse['data']['departments'];
        locations: GetCompanyResponse['data']['locations'];
        shifts: GetCompanyResponse['data']['shifts'];
      }
    | { error: string }
  > {
    try {
      const response = await apiService.get<GetCompanyResponse>(`/get-company/${companyId}/`);

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to fetch company details' };
      }

      // Return all relevant data for mapping
      return {
        company: response.data.data.company,
        statistics: response.data.data.statistics,
        departments: response.data.data.departments,
        locations: response.data.data.locations,
        shifts: response.data.data.shifts
      };
    } catch (error) {
      console.error('Get company error:', error);
      return { error: 'Failed to fetch company details. Please try again.' };
    }
  },

  // Update an existing company
  async updateCompany(companyId: number, companyData: UpdateCompanyRequest): Promise<{ company: Company; error?: never } | { company?: never; error: string }> {
    try {
      const response = await apiService.post<UpdateCompanyResponse>(`/update-company/${companyId}/`, companyData);

      if (response.error) {
        // Handle field-specific errors
        if (response.fieldErrors) {
          const companyFieldErrors = response.fieldErrors as CompanyApiError;
          let errorMessage = '';
          if (companyFieldErrors.company_name) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_name) + ' ';
          }
          if (companyFieldErrors.company_address1) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_address1) + ' ';
          }
          if (companyFieldErrors.company_address2) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_address2) + ' ';
          }
          if (companyFieldErrors.company_address3) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_address3) + ' ';
          }
          if (companyFieldErrors.company_phone) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_phone) + ' ';
          }
          if (companyFieldErrors.company_email) {
            errorMessage += getFriendlyErrorMessage(companyFieldErrors.company_email) + ' ';
          }
          return { error: errorMessage.trim() };
        }
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Failed to update company' };
      }

      return { company: response.data.company };
    } catch (error) {
      console.error('Update company error:', error);
      return { error: 'Failed to update company. Please try again.' };
    }
  },

  // Delete a company
  async deleteCompany(companyId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post<DeleteCompanyResponse>(`/delete-company/${companyId}/`, {});

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete company error:', error);
      return { error: 'Failed to delete company. Please try again.' };
    }
  }
};

