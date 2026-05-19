export interface Shift {
  id: number;
  shift_name: string;
  shift_type: 'morning' | 'afternoon' | 'night' | 'custom';
  start_hour: string;
  end_hour: string;
  grace_period_minutes?: number;
  companyFK: number;
  is_active: boolean;
  description: string;
}

export interface CreateShiftRequest {
  shift_name: string;
  shift_type: 'morning' | 'afternoon' | 'night' | 'custom';
  start_hour: string;
  end_hour: string;
  grace_period_minutes?: number;
  companyFK: number;
  is_active: boolean;
  description: string;
}

export interface UpdateShiftRequest {
  shift_name?: string;
  shift_type?: 'morning' | 'afternoon' | 'night' | 'custom';
  start_hour?: string;
  end_hour?: string;
  grace_period_minutes?: number;
  companyFK?: number;
  is_active?: boolean;
  description?: string;
}

export interface CreateShiftResponse {
  success: boolean;
  message: string;
  shift: Shift;
}

export interface UpdateShiftResponse {
  message: string;
  shift: Shift;
}

export interface DeleteShiftResponse {
  success: boolean;
  message: string;
}

export interface ListShiftsResponse {
  shifts: Shift[];
}

// Staff Shift Assignment types
export interface StaffShift {
  id: number;
  staffFK: number;
  locationFK: number;
  shiftFK: number;
  start_date: string;
  end_date: string;
  days_of_week?: string;
  is_active: boolean;
  notes: string;
}

export interface CreateStaffShiftRequest {
  staffFK: number;
  locationFK: number;
  shiftFK: number;
  start_date: string;
  end_date: string;
  days_of_week?: string;
  is_active: boolean;
  notes: string;
}

export interface UpdateStaffShiftRequest {
  staffFK?: number;
  locationFK?: number;
  shiftFK?: number;
  start_date?: string;
  end_date?: string;
  days_of_week?: string;
  is_active?: boolean;
  notes?: string;
}

export interface CreateStaffShiftResponse {
  message: string;
  staff_shift: StaffShift;
  assignment?: StaffShift; // Alternative property name for API response
}

export interface UpdateStaffShiftResponse {
  message: string;
  staff_shift: StaffShift;
  assignment?: StaffShift; // Alternative property name for API response
}

export interface ListStaffShiftsResponse {
  staff_shifts: StaffShift[];
}

// Error types
export interface ShiftApiError {
  shift_name?: string[];
  shift_type?: string[];
  start_hour?: string[];
  end_hour?: string[];
  grace_period_minutes?: string[];
  companyFK?: string[];
  is_active?: string[];
  description?: string[];
}

export interface StaffShiftApiError {
  staffFK?: string[];
  locationFK?: string[];
  shiftFK?: string[];
  start_time?: string[];
  end_time?: string[];
  start_date?: string[];
  end_date?: string[];
  days_of_week?: string[];
  is_active?: string[];
  notes?: string[];
}




