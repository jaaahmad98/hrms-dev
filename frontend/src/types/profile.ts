export interface Profile {
  id: number;
  staffFK: number;
  departmentFK: number;
  companyFK?: number;
  full_name: string;
  gender?: string;
  position?: string;
  email?: string;
  phone_number?: string;
  current_address1?: string;
  current_address2?: string;
  current_address3?: string;
  mailing_address1?: string;
  mailing_address2?: string;
  mailing_address3?: string;
  home_phone?: string;
  race?: string;
  marital_status?: string;
  date_of_birth?: string;
  place_of_birth?: string;
  nationality?: string;
  religion?: string;
  ic_number?: string;
  kwsp_number?: string;
  socso_number?: string;
  father_name?: string;
  father_occupation?: string;
  health_status?: string;
  health_description?: string;
  date_of_joining?: string;
  bank_name?: string;
  bank_account_number?: string;
}

export interface CreateProfileRequest {
  staffFK: number;
  departmentFK: number;
  companyFK?: number;
  full_name: string;
  gender?: string;
  position?: string;
  email?: string;
  phone_number?: string;
  current_address1?: string;
  current_address2?: string;
  current_address3?: string;
  mailing_address1?: string;
  mailing_address2?: string;
  mailing_address3?: string;
  home_phone?: string;
  race?: string;
  marital_status?: string;
  date_of_birth?: string;
  place_of_birth?: string;
  nationality?: string;
  religion?: string;
  ic_number?: string;
  kwsp_number?: string;
  socso_number?: string;
  father_name?: string;
  father_occupation?: string;
  health_status?: string;
  health_description?: string;
  date_of_joining?: string;
  bank_name?: string;
  bank_account_number?: string;
}

export interface CreateProfileResponse {
  message: string;
  profile: Profile;
}

export interface GetProfileResponse {
  success: boolean;
  profile: Profile;
}

export interface UpdateProfileRequest {
  staffFK?: number;
  departmentFK?: number;
  companyFK?: number;
  full_name?: string;
  gender?: string;
  position?: string;
  email?: string;
  phone_number?: string;
  current_address1?: string;
  current_address2?: string;
  current_address3?: string;
  mailing_address1?: string;
  mailing_address2?: string;
  mailing_address3?: string;
  home_phone?: string;
  race?: string;
  marital_status?: string;
  date_of_birth?: string;
  place_of_birth?: string;
  nationality?: string;
  religion?: string;
  ic_number?: string;
  kwsp_number?: string;
  socso_number?: string;
  father_name?: string;
  father_occupation?: string;
  health_status?: string;
  health_description?: string;
  date_of_joining?: string;
  bank_name?: string;
  bank_account_number?: string;
}

export interface UpdateProfileResponse {
  message: string;
  profile: Profile;
}

export interface DeleteProfileResponse {
  message: string;
}

export interface ProfileApiError {
  detail?: string;
  error?: string;
  staffFK?: string[];
  departmentFK?: string[];
  companyFK?: string[];
  full_name?: string[];
  gender?: string[];
  position?: string[];
  email?: string[];
  phone_number?: string[];
  current_address1?: string[];
  current_address2?: string[];
  current_address3?: string[];
  mailing_address1?: string[];
  mailing_address2?: string[];
  mailing_address3?: string[];
  home_phone?: string[];
  race?: string[];
  marital_status?: string[];
  date_of_birth?: string[];
  place_of_birth?: string[];
  nationality?: string[];
  religion?: string[];
  ic_number?: string[];
  kwsp_number?: string[];
  socso_number?: string[];
  father_name?: string[];
  father_occupation?: string[];
  health_status?: string[];
  health_description?: string[];
  date_of_joining?: string[];
  bank_name?: string[];
  bank_account_number?: string[];
}

