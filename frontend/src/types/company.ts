export interface Company {
  id: number;
  company_name: string;
  company_address1: string;
  company_address2: string;
  company_address3: string;
  company_phone: string;
  company_email: string;
  full_address: string;
  statistics: {
    total_departments: number;
    total_locations: number;
    total_staff: number;
    total_shifts: number;
  };
}

export interface CreateCompanyRequest {
  company_name: string;
  company_address1: string;
  company_address2: string;
  company_address3: string;
  company_phone: string;
  company_email: string;
}

export interface UpdateCompanyRequest {
  company_name?: string;
  company_address1?: string;
  company_address2?: string;
  company_address3?: string;
  company_phone?: string;
  company_email?: string;
}

export interface CreateCompanyResponse {
  message: string;
  company: Company;
}

export interface UpdateCompanyResponse {
  message: string;
  company: Company;
}

export interface DeleteCompanyResponse {
  message: string;
}

export interface ListCompaniesResponse {
  success: boolean;
  message: string;
  pagination: {
    current_page: number;
    page_size: number;
    total_companies: number;
    total_pages: number;
    has_next: boolean;
    has_previous: boolean;
    next_page: number | null;
    previous_page: number | null;
  };
  companies: Company[];
}

export interface GetCompanyResponse {
  success: boolean;
  message: string;
  data: {
    company: {
      id: number;
      name: string;
      address: string;
      phone: string;
      email: string;
      address1: string;
      address2: string;
      address3: string;
    };
    statistics: {
      total_departments: number;
      total_locations: number;
      total_shifts: number;
      total_staff: number;
    };
    departments: Array<{
      id: number;
      department_name: string;
    }>;
    locations: Array<{
      id: number;
      location_name: string;
    }>;
    shifts: Array<{
      id: number;
      shift_name: string;
    }>;
  };
}

export interface CompanyApiError {
  detail?: string;
  error?: string;
  company_name?: string[];
  company_address1?: string[];
  company_address2?: string[];
  company_address3?: string[];
  company_phone?: string[];
  company_email?: string[];
}















