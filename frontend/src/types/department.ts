export interface Department {
  id: number;
  department_name: string;
  department_location: string;
  companyFK?: number;
  total_staff?: number;
  // Populated by the global list-all-departments endpoint (admin view).
  company?: {
    id: number;
    company_name: string;
  };
}

export interface AllDepartmentsListResponse {
  success: boolean;
  message: string;
  data: {
    total_departments: number;
    departments: Department[];
  };
}

export interface CreateDepartmentRequest {
  department_name: string;
  department_location: string;
  companyFK: number;
}

export interface UpdateDepartmentRequest {
  department_name?: string;
  department_location?: string;
  companyFK?: number;
}

export interface CreateDepartmentResponse {
  message: string;
  department: Department;
}

export interface UpdateDepartmentResponse {
  message: string;
  department: Department;
}

export interface DeleteDepartmentResponse {
  message: string;
}

export interface GetDepartmentResponse {
  success: boolean;
  message: string;
  department: Department;
}

export interface DepartmentListResponse {
  success: boolean;
  message: string;
  data: {
    company: {
      id: number;
      company_name: string;
    };
    total_departments: number;
    departments: Department[];
  };
}

export interface DepartmentApiError {
  detail?: string;
  error?: string;
  department_name?: string[];
  department_location?: string[];
  companyFK?: string[];
}
