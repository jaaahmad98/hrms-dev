import { tokenService } from './token';
import type { ApiError } from '../types/user';
import type { CompanyApiError } from '../types/company';
import type { ProfileApiError } from '../types/profile';
import type { DepartmentApiError } from '../types/department';
import type { LocationApiError } from '../types/location';
import type { ShiftApiError, StaffShiftApiError } from '../types/shift';
import type { StaffLocationApiError } from '../types/staffLocation';
import type { PositionApiError } from '../types/position';
import { API_BASE_URL } from '../config/env';

export { API_BASE_URL };

export interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  fieldErrors?: ApiError | CompanyApiError | ProfileApiError | DepartmentApiError | LocationApiError | ShiftApiError | StaffShiftApiError | StaffLocationApiError | PositionApiError;
  status: number;
}

class ApiService {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  // Get headers with authorization if token exists
  private getHeaders(
    includeAuth: boolean = true,
    contentType: 'json' | 'none' = 'json'
  ): HeadersInit {
    const headers: HeadersInit = {};
    if (contentType === 'json') {
      headers['Content-Type'] = 'application/json';
    }

    if (includeAuth) {
      const token = tokenService.getAccessToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    return headers;
  }

  // Make HTTP request
  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    includeAuth: boolean = true,
    contentType: 'json' | 'none' = 'json'
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    
    const config: RequestInit = {
      ...options,
      headers: {
        ...this.getHeaders(includeAuth, contentType),
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, config);
      console.log(`API ${options.method || 'GET'} ${endpoint} - Status: ${response.status}`);
      
      // Handle 204 No Content responses (no JSON body)
      if (response.status === 204) {
        return {
          status: response.status,
        };
      }

      // Some upstream servers (Apache/Passenger, etc.) return HTML for 404s.
      // Parse defensively so we still propagate the real HTTP status.
      let data: any = {};
      try {
        data = await response.json();
      } catch {
        data = {};
      }
      console.log(`API response data:`, data);

      if (!response.ok && (!data || Object.keys(data).length === 0)) {
        return {
          error:
            response.status === 404
              ? 'Endpoint not found'
              : `Request failed with status ${response.status}`,
          status: response.status,
        };
      }

      // Handle 201 Created status as success
      if (response.status === 201) {
        return {
          data,
          status: response.status,
        };
      }

      if (!response.ok) {
        // Handle structured error responses from Django REST Framework
        let errorMessage = 'An error occurred';
        let fieldErrors: ApiError | CompanyApiError | ProfileApiError | DepartmentApiError | LocationApiError | ShiftApiError | StaffShiftApiError | StaffLocationApiError | PositionApiError | undefined;

        if (data.detail) {
          // Single error message
          errorMessage = data.detail;
        } else if (data.error) {
          // Generic error field
          errorMessage = data.error;
        } else if (data.username || data.password || data.roleFk || data.departmentFK || data.companyFK) {
          // Field-specific errors for user operations
          fieldErrors = {
            company_name: data.company_name || '',
            username: data.username,
            password: data.password,
            roleFk: data.roleFk,
            departmentFK: data.departmentFK,
            companyFK: data.companyFK
          };
          // Create a general error message from field errors
          const fieldErrorMessages: string[] = [];
          if (data.username) fieldErrorMessages.push(`Username: ${Array.isArray(data.username) ? data.username.join(', ') : data.username}`);
          if (data.password) fieldErrorMessages.push(`Password: ${Array.isArray(data.password) ? data.password.join(', ') : data.password}`);
          if (data.roleFk) fieldErrorMessages.push(`Role: ${Array.isArray(data.roleFk) ? data.roleFk.join(', ') : data.roleFk}`);
          if (data.departmentFK) fieldErrorMessages.push(`Department: ${Array.isArray(data.departmentFK) ? data.departmentFK.join(', ') : data.departmentFK}`);
          if (data.companyFK) fieldErrorMessages.push(`Company: ${Array.isArray(data.companyFK) ? data.companyFK.join(', ') : data.companyFK}`);
          errorMessage = fieldErrorMessages.join('; ');
        } else if (data.company_name || data.company_address1 || data.company_address2 || data.company_address3 || data.company_phone || data.company_email) {
          // Field-specific errors for company operations
          fieldErrors = {
            detail: data.detail,
            error: data.error,
            company_name: data.company_name,
            company_address1: data.company_address1,
            company_address2: data.company_address2,
            company_address3: data.company_address3,
            company_phone: data.company_phone,
            company_email: data.company_email
          } as CompanyApiError;
          // Create a general error message from field errors
          const fieldErrorMessages: string[] = [];
          if (data.company_name) fieldErrorMessages.push(`Company Name: ${Array.isArray(data.company_name) ? data.company_name.join(', ') : data.company_name}`);
          if (data.company_address1) fieldErrorMessages.push(`Address 1: ${Array.isArray(data.company_address1) ? data.company_address1.join(', ') : data.company_address1}`);
          if (data.company_address2) fieldErrorMessages.push(`Address 2: ${Array.isArray(data.company_address2) ? data.company_address2.join(', ') : data.company_address2}`);
          if (data.company_address3) fieldErrorMessages.push(`Address 3: ${Array.isArray(data.company_address3) ? data.company_address3.join(', ') : data.company_address3}`);
          if (data.company_phone) fieldErrorMessages.push(`Phone: ${Array.isArray(data.company_phone) ? data.company_phone.join(', ') : data.company_phone}`);
          if (data.company_email) fieldErrorMessages.push(`Email: ${Array.isArray(data.company_email) ? data.company_email.join(', ') : data.company_email}`);
          errorMessage = fieldErrorMessages.join('; ');
        } else if (data.staffFK || data.departmentFK || data.full_name || data.email) {
          // Field-specific errors for profile operations
          fieldErrors = {
            detail: data.detail,
            error: data.error,
            staffFK: data.staffFK,
            departmentFK: data.departmentFK,
            companyFK: data.companyFK,
            full_name: data.full_name,
            gender: data.gender,
            position: data.position,
            email: data.email,
            phone_number: data.phone_number,
            current_address1: data.current_address1,
            current_address2: data.current_address2,
            current_address3: data.current_address3,
            mailing_address1: data.mailing_address1,
            mailing_address2: data.mailing_address2,
            mailing_address3: data.mailing_address3,
            home_phone: data.home_phone,
            race: data.race,
            marital_status: data.marital_status,
            date_of_birth: data.date_of_birth,
            place_of_birth: data.place_of_birth,
            nationality: data.nationality,
            religion: data.religion,
            ic_number: data.ic_number,
            kwsp_number: data.kwsp_number,
            socso_number: data.socso_number,
            father_name: data.father_name,
            father_occupation: data.father_occupation,
            health_status: data.health_status,
            health_description: data.health_description,
            date_of_joining: data.date_of_joining,
            bank_name: data.bank_name,
            bank_account_number: data.bank_account_number
          } as ProfileApiError;
          // Create a general error message from field errors
          const fieldErrorMessages: string[] = [];
          if (data.staffFK) fieldErrorMessages.push(`Staff: ${Array.isArray(data.staffFK) ? data.staffFK.join(', ') : data.staffFK}`);
          if (data.departmentFK) fieldErrorMessages.push(`Department: ${Array.isArray(data.departmentFK) ? data.departmentFK.join(', ') : data.departmentFK}`);
          if (data.full_name) fieldErrorMessages.push(`Full Name: ${Array.isArray(data.full_name) ? data.full_name.join(', ') : data.full_name}`);
          if (data.email) fieldErrorMessages.push(`Email: ${Array.isArray(data.email) ? data.email.join(', ') : data.email}`);
          errorMessage = fieldErrorMessages.join('; ');
        } else if (data.department_name || data.department_location || data.companyFK) {
          // Field-specific errors for department operations
          fieldErrors = {
            detail: data.detail,
            error: data.error,
            department_name: data.department_name,
            department_location: data.department_location,
            companyFK: data.companyFK
          } as DepartmentApiError;
          // Create a general error message from field errors
          const fieldErrorMessages: string[] = [];
          if (data.department_name) fieldErrorMessages.push(`Department Name: ${Array.isArray(data.department_name) ? data.department_name.join(', ') : data.department_name}`);
          if (data.department_location) fieldErrorMessages.push(`Department Location: ${Array.isArray(data.department_location) ? data.department_location.join(', ') : data.department_location}`);
          if (data.companyFK) fieldErrorMessages.push(`Company: ${Array.isArray(data.companyFK) ? data.companyFK.join(', ') : data.companyFK}`);
          errorMessage = fieldErrorMessages.join('; ');
        } else if (data.location_name || data.location_type || data.latitude || data.longitude || data.radius || data.address1 || data.address2 || data.address3 || data.companyFK) {
          // Field-specific errors for location operations
          fieldErrors = {
            detail: data.detail,
            error: data.error,
            location_name: data.location_name,
            location_type: data.location_type,
            latitude: data.latitude,
            longitude: data.longitude,
            radius: data.radius,
            address1: data.address1,
            address2: data.address2,
            address3: data.address3,
            companyFK: data.companyFK
          } as LocationApiError;
          // Create a general error message from field errors
          const fieldErrorMessages: string[] = [];
          if (data.location_name) fieldErrorMessages.push(`Location Name: ${Array.isArray(data.location_name) ? data.location_name.join(', ') : data.location_name}`);
          if (data.location_type) fieldErrorMessages.push(`Location Type: ${Array.isArray(data.location_type) ? data.location_type.join(', ') : data.location_type}`);
          if (data.latitude) fieldErrorMessages.push(`Latitude: ${Array.isArray(data.latitude) ? data.latitude.join(', ') : data.latitude}`);
          if (data.longitude) fieldErrorMessages.push(`Longitude: ${Array.isArray(data.longitude) ? data.longitude.join(', ') : data.longitude}`);
          if (data.radius) fieldErrorMessages.push(`Radius: ${Array.isArray(data.radius) ? data.radius.join(', ') : data.radius}`);
          if (data.address1) fieldErrorMessages.push(`Address 1: ${Array.isArray(data.address1) ? data.address1.join(', ') : data.address1}`);
          if (data.address2) fieldErrorMessages.push(`Address 2: ${Array.isArray(data.address2) ? data.address2.join(', ') : data.address2}`);
          if (data.address3) fieldErrorMessages.push(`Address 3: ${Array.isArray(data.address3) ? data.address3.join(', ') : data.address3}`);
          if (data.companyFK) fieldErrorMessages.push(`Company: ${Array.isArray(data.companyFK) ? data.companyFK.join(', ') : data.companyFK}`);
          errorMessage = fieldErrorMessages.join('; ');
        } else if (data.shift_name || data.shift_type || data.start_hour || data.end_hour || data.companyFK || data.is_active || data.description) {
          // Field-specific errors for shift operations
          fieldErrors = {
            detail: data.detail,
            error: data.error,
            shift_name: data.shift_name,
            shift_type: data.shift_type,
            start_hour: data.start_hour,
            end_hour: data.end_hour,
            companyFK: data.companyFK,
            is_active: data.is_active,
            description: data.description
          } as ShiftApiError;
          // Create a general error message from field errors
          const fieldErrorMessages: string[] = [];
          if (data.shift_name) fieldErrorMessages.push(`Shift Name: ${Array.isArray(data.shift_name) ? data.shift_name.join(', ') : data.shift_name}`);
          if (data.shift_type) fieldErrorMessages.push(`Shift Type: ${Array.isArray(data.shift_type) ? data.shift_type.join(', ') : data.shift_type}`);
          if (data.start_hour) fieldErrorMessages.push(`Start Hour: ${Array.isArray(data.start_hour) ? data.start_hour.join(', ') : data.start_hour}`);
          if (data.end_hour) fieldErrorMessages.push(`End Hour: ${Array.isArray(data.end_hour) ? data.end_hour.join(', ') : data.end_hour}`);
          if (data.companyFK) fieldErrorMessages.push(`Company: ${Array.isArray(data.companyFK) ? data.companyFK.join(', ') : data.companyFK}`);
          if (data.is_active) fieldErrorMessages.push(`Active Status: ${Array.isArray(data.is_active) ? data.is_active.join(', ') : data.is_active}`);
          if (data.description) fieldErrorMessages.push(`Description: ${Array.isArray(data.description) ? data.description.join(', ') : data.description}`);
          errorMessage = fieldErrorMessages.join('; ');
        } else if (data.staffFK || data.locationFK || data.shiftFK || data.start_date || data.end_date || data.days_of_week || data.is_active || data.notes) {
          // Field-specific errors for staff shift operations
          fieldErrors = {
            detail: data.detail,
            error: data.error,
            staffFK: data.staffFK,
            locationFK: data.locationFK,
            shiftFK: data.shiftFK,
            start_date: data.start_date,
            end_date: data.end_date,
            days_of_week: data.days_of_week,
            is_active: data.is_active,
            notes: data.notes
          } as StaffShiftApiError;
          // Create a general error message from field errors
          const fieldErrorMessages: string[] = [];
          if (data.staffFK) fieldErrorMessages.push(`Staff: ${Array.isArray(data.staffFK) ? data.staffFK.join(', ') : data.staffFK}`);
          if (data.locationFK) fieldErrorMessages.push(`Location: ${Array.isArray(data.locationFK) ? data.locationFK.join(', ') : data.locationFK}`);
          if (data.shiftFK) fieldErrorMessages.push(`Shift: ${Array.isArray(data.shiftFK) ? data.shiftFK.join(', ') : data.shiftFK}`);
          if (data.start_date) fieldErrorMessages.push(`Start Date: ${Array.isArray(data.start_date) ? data.start_date.join(', ') : data.start_date}`);
          if (data.end_date) fieldErrorMessages.push(`End Date: ${Array.isArray(data.end_date) ? data.end_date.join(', ') : data.end_date}`);
          if (data.days_of_week) fieldErrorMessages.push(`Days of Week: ${Array.isArray(data.days_of_week) ? data.days_of_week.join(', ') : data.days_of_week}`);
          if (data.is_active) fieldErrorMessages.push(`Active Status: ${Array.isArray(data.is_active) ? data.is_active.join(', ') : data.is_active}`);
          if (data.notes) fieldErrorMessages.push(`Notes: ${Array.isArray(data.notes) ? data.notes.join(', ') : data.notes}`);
          errorMessage = fieldErrorMessages.join('; ');
        } else if (data.staffFK || data.locationFK || data.assigned_date) {
          // Field-specific errors for staff location operations
          fieldErrors = {
            detail: data.detail,
            error: data.error,
            staffFK: data.staffFK,
            locationFK: data.locationFK,
            assigned_date: data.assigned_date
          } as StaffLocationApiError;
          // Create a general error message from field errors
          const fieldErrorMessages: string[] = [];
          if (data.staffFK) fieldErrorMessages.push(`Staff: ${Array.isArray(data.staffFK) ? data.staffFK.join(', ') : data.staffFK}`);
          if (data.locationFK) fieldErrorMessages.push(`Location: ${Array.isArray(data.locationFK) ? data.locationFK.join(', ') : data.locationFK}`);
          if (data.assigned_date) fieldErrorMessages.push(`Assigned Date: ${Array.isArray(data.assigned_date) ? data.assigned_date.join(', ') : data.assigned_date}`);
          errorMessage = fieldErrorMessages.join('; ');
        } else if (data.name || data.position_name) {
          // Field-specific errors for position operations
          // Backend may return 'name' or frontend may expect 'position_name'
          fieldErrors = {
            detail: data.detail,
            error: data.error,
            position_name: data.name || data.position_name, // Map 'name' to 'position_name' for frontend
            annual_leave: data.annual_leave,
            medical_leave: data.medical_leave,
            compassionate_leave: data.compassionate_leave,
            companyFK: data.companyFK
          } as PositionApiError;
          // Create a general error message from field errors
          const fieldErrorMessages: string[] = [];
          if (data.name || data.position_name) {
            const nameError = data.name || data.position_name;
            fieldErrorMessages.push(`Position Name: ${Array.isArray(nameError) ? nameError.join(', ') : nameError}`);
          }
          if (data.annual_leave) fieldErrorMessages.push(`Annual Leave: ${Array.isArray(data.annual_leave) ? data.annual_leave.join(', ') : data.annual_leave}`);
          if (data.medical_leave) fieldErrorMessages.push(`Medical Leave: ${Array.isArray(data.medical_leave) ? data.medical_leave.join(', ') : data.medical_leave}`);
          if (data.compassionate_leave) fieldErrorMessages.push(`Compassionate Leave: ${Array.isArray(data.compassionate_leave) ? data.compassionate_leave.join(', ') : data.compassionate_leave}`);
          if (data.companyFK) fieldErrorMessages.push(`Company: ${Array.isArray(data.companyFK) ? data.companyFK.join(', ') : data.companyFK}`);
          errorMessage = fieldErrorMessages.join('; ');
        }

        return {
          error: errorMessage,
          fieldErrors,
          status: response.status,
        };
      }

      return {
        data,
        status: response.status,
      };
    } catch (error) {
      console.error('API request failed:', error);
      return {
        error: 'Network error. Please check your connection.',
        status: 0,
      };
    }
  }

  // GET request
  async get<T>(endpoint: string, includeAuth: boolean = true): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' }, includeAuth);
  }

  async getBlob(
    endpoint: string,
    includeAuth: boolean = true
  ): Promise<{ blob?: Blob; error?: string; status: number }> {
    const url = `${this.baseURL}${endpoint}`;
    const headers = this.getHeaders(includeAuth, 'none');

    try {
      const response = await fetch(url, { method: 'GET', headers });
      if (!response.ok) {
        return {
          error: 'Failed to download file.',
          status: response.status,
        };
      }

      const blob = await response.blob();
      return {
        blob,
        status: response.status,
      };
    } catch (error) {
      console.error('API blob request failed:', error);
      return {
        error: 'Network error. Please check your connection.',
        status: 0,
      };
    }
  }

  // POST request
  async post<T>(
    endpoint: string,
    data: any,
    includeAuth: boolean = true
  ): Promise<ApiResponse<T>> {
    return this.request<T>(
      endpoint,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      includeAuth
    );
  }

  // POST multipart/form-data request (for file uploads)
  async postForm<T>(
    endpoint: string,
    data: FormData,
    includeAuth: boolean = true
  ): Promise<ApiResponse<T>> {
    return this.request<T>(
      endpoint,
      {
        method: 'POST',
        body: data,
      },
      includeAuth,
      'none'
    );
  }

  // PUT request
  async put<T>(
    endpoint: string,
    data: any,
    includeAuth: boolean = true
  ): Promise<ApiResponse<T>> {
    return this.request<T>(
      endpoint,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      },
      includeAuth
    );
  }

  // DELETE request
  async delete<T>(endpoint: string, includeAuth: boolean = true): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' }, includeAuth);
  }
}

export const apiService = new ApiService(API_BASE_URL);
