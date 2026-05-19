export interface StaffLocation {
  id: number;
  staffFK: number;
  staff_username: string;
  staff_email: string;
  locationFK: number;
  location_name: string;
  location_address: string;
  company_name: string;
  assigned_date: string;
  location_latitude?: number;
  location_longitude?: number;
  location_radius?: number; // in meters
}

export interface CreateStaffLocationRequest {
  staffFK: number;
  locationFK: number;
}

export interface UpdateStaffLocationRequest {
  assigned_date?: string;
}

export interface CreateStaffLocationResponse {
  success: boolean;
  message: string;
  data: StaffLocation;
}

export interface UpdateStaffLocationResponse {
  success: boolean;
  message: string;
  data: StaffLocation;
}

export interface DeleteStaffLocationResponse {
  success: boolean;
  message: string;
}

export interface GetStaffLocationResponse {
  success: boolean;
  data: StaffLocation;
}

export interface StaffLocationApiError {
  staffFK?: string[];
  locationFK?: string[];
  assigned_date?: string[];
}