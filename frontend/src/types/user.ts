export interface User {
  id: number;
  username: string;
  roleFk: number;
  role_name: string | null;
  role_id: number | null;
  device_info: string;
}

export interface DetailedUser {
  staff: {
    id: number;
    username: string;
    role_name: string;
    role_id: number;
    device_info: string;
  };
  department?: {
    id: number;
    name: string;
    location: string;
  };
  profile?: {
    position?: string;
  };
  location_assignments: Array<{
    id: number;
    location_name: string;
    location_type: string;
    assigned_date: string;
  }>;
  shift_assignments: Array<{
    id: number;
    location_name: string;
    shift_name: string;
    shift_type: string;
    start_hour: string;
    end_hour: string;
    start_date: string;
    end_date: string;
    days_of_week: string;
    is_active: boolean;
  }>;
}

export interface CreateUserRequest {
  username: string;
  password: string;
  roleFk: number;
  device_info?: string; // Optional for new user creation
  // Profile fields (optional - only needed for profile creation)
  departmentFK?: number;
  companyFK?: number;
}

export interface UpdateUserRequest {
  username: string;
  password?: string; // Optional - leave blank to keep current password
  roleFk: number;
  device_info?: string; // Optional
}

export interface CreateUserResponse {
  message: string;
  user: User;
}

export interface UpdateUserResponse {
  message: string;
  password_updated: boolean;
  user: User;
}

export interface DeleteUserResponse {
  message: string;
}

export interface ListUsersResponse {
  users: User[];
  pagination?: {
    current_page: number;
    page_size: number;
    total_users: number;
    total_pages: number;
    has_next: boolean;
    has_previous: boolean;
    next_page: number | null;
    previous_page: number | null;
  };
  company_info?: {
    company_id: number;
    company_name: string;
  };
  admin_users?: User[];
}

export interface ListUsersByCompanyResponse {
  success: boolean;
  message: string;
  company_info: {
    company_id: number;
    company_name: string;
  };
  pagination: {
    current_page: number;
    page_size: number;
    total_users: number;
    total_pages: number;
    has_next: boolean;
    has_previous: boolean;
    next_page: number | null;
    previous_page: number | null;
  };
  users: DetailedUser[];
}

export interface ApiError {
  company_name?: any;
  detail?: string;
  error?: string;
  username?: string[];
  password?: string[];
  roleFk?: string[];
  departmentFK?: string[];
  companyFK?: string[];
}

export interface Role {
  id: number;
  name: string;
}
