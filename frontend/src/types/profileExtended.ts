// Extended profile types for comprehensive profile management

export interface Spouse {
  id: number;
  profileFK: number;
  spouse_name: string;
  spouse_ic_number: string;
  spouse_income: string | number; // Can be string from backend or number for frontend
}

export interface EmergencyContact {
  id: number;
  profileFK: number;
  contact_name: string;
  contact_relationship: string;
  contact_phone: string;
  contact_address1: string;
  contact_address2: string;
  contact_address3: string;
}

export interface Child {
  id: number;
  profileFK: number;
  child_name: string;
  child_ic_number?: string; // Optional as it's not always provided by API
  child_birth_date: string;
}

export interface Education {
  id: number;
  profileFK: number;
  institution_name: string;
  qualification: string;
  start_date: string;
  end_date: string;
}

export interface WorkExperience {
  id: number;
  profileFK: number;
  company_name: string;
  position: string;
  start_date: string;
  end_date: string;
  resign_reason: string;
}

export interface CocurricularActivity {
  id: number;
  profileFK: number;
  institution_name: string;
  qualification: string;
  start_date: string;
  end_date: string;
}

export interface PositionLeaveType {
  leave_type_id: number;
  leave_name: string;
  entitled_days: number;
  position_default?: number;
  staff_entitled_days?: number;
  effective_entitled_days?: number;
  is_overridden?: boolean;
}

// Request types for creating/updating
export interface CreateSpouseRequest {
  profileFK: number;
  spouse_name: string;
  spouse_ic_number: string;
  spouse_income: number;
}

export interface UpdateSpouseRequest {
  spouse_name?: string;
  spouse_ic_number?: string;
  spouse_income?: number;
}

export interface CreateEmergencyContactRequest {
  profileFK: number;
  contact_name: string;
  contact_relationship: string;
  contact_phone: string;
  contact_address1: string;
  contact_address2: string;
  contact_address3: string;
}

export interface UpdateEmergencyContactRequest {
  contact_name?: string;
  contact_relationship?: string;
  contact_phone?: string;
  contact_address1?: string;
  contact_address2?: string;
  contact_address3?: string;
}

export interface CreateChildRequest {
  profileFK: number;
  child_name: string;
  child_ic_number: string;
  child_birth_date: string;
}

export interface UpdateChildRequest {
  child_name?: string;
  child_ic_number?: string;
  child_birth_date?: string;
}

export interface CreateEducationRequest {
  profileFK: number;
  institution_name: string;
  qualification: string;
  start_date: string;
  end_date: string;
}

export interface UpdateEducationRequest {
  institution_name?: string;
  qualification?: string;
  start_date?: string;
  end_date?: string;
}

export interface CreateWorkExperienceRequest {
  profileFK: number;
  company_name: string;
  position: string;
  start_date: string;
  end_date: string;
  resign_reason: string;
}

export interface UpdateWorkExperienceRequest {
  company_name?: string;
  position?: string;
  start_date?: string;
  end_date?: string;
  resign_reason?: string;
}

export interface CreateCocurricularActivityRequest {
  profileFK: number;
  institution_name: string;
  qualification: string;
  start_date: string;
  end_date: string;
}

export interface UpdateCocurricularActivityRequest {
  institution_name?: string;
  qualification?: string;
  start_date?: string;
  end_date?: string;
}

// Response types
export interface SpouseResponse {
  message: string;
  spouse: Spouse;
}

export interface EmergencyContactResponse {
  message: string;
  emergency_contact: EmergencyContact;
}

export interface ChildResponse {
  message: string;
  child: Child;
}

export interface EducationResponse {
  message: string;
  education: Education;
}

export interface WorkExperienceResponse {
  message: string;
  work_experience: WorkExperience;
}

export interface CocurricularActivityResponse {
  message: string;
  cocurricular_activity: CocurricularActivity;
}

// Extended profile with all related data
export interface ExtendedProfile {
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
  
  // Department information
  department_info?: {
    department_id: number;
    department_name: string;
    department_location: string;
    company_id: number;
    company_name: string;
  } | null;
  
  // Position information
  position_info?: {
    position_id: number;
    position_name: string;
    leave_types: PositionLeaveType[];
  } | null;
  
  // Related data arrays
  spouse_info: Spouse[];
  emergency_contacts: EmergencyContact[];
  children_info: Child[];
  education_info: Education[];
  work_experience: WorkExperience[];
  cocurricular_activities: CocurricularActivity[];
}
