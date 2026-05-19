export interface AttendanceRecord {
  id: number;
  staff_id: number;
  staff_name: string;
  full_name?: string;
  department?: string;
  company?: string;
  location_id?: number;
  location_name?: string;
  clock_in_time: string;
  clock_out_time?: string;
  total_hours?: number;
  status: 'active' | 'completed' | 'on_time' | 'late';
  notes?: string;
  date?: string;
  clock_in_latitude?: number;
  clock_in_longitude?: number;
  clock_out_latitude?: number;
  clock_out_longitude?: number;
  device_info?: string;
  shift_info?: {
    shift_id: number;
    shift_name: string;
    start_time: string;
    end_time: string;
    grace_period_minutes: number;
  };
  late_hours?: string;
  is_late?: boolean;
  overtime?: {
    id: number;
    overtime_type: string;
    overtime_start_time: string;
    overtime_end_time: string;
    total_overtime_hours: number;
    reason: string;
  } | null;
}

export interface ClockInRequest {
  latitude: number;
  longitude: number;
  device_info: string;
  notes?: string;
}

export interface ClockOutRequest {
  latitude: number;
  longitude: number;
  notes?: string;
}

export interface ClockStatusResponse {
  success: boolean;
  message: string;
  status: 'clocked_in' | 'clocked_out';
  staff_id: number;
  staff_name: string;
  current_location?: string;
  today_records: AttendanceRecord[];
}

export interface AttendanceResponse {
  success: boolean;
  message: string;
  data?: AttendanceRecord;
  clock_log?: AttendanceRecord;
}

export interface AttendanceListResponse {
  success: boolean;
  message: string;
  data?: AttendanceRecord[];
}

export interface ClockHistoryResponse {
  success: boolean;
  clock_logs: AttendanceRecord[];
}

export interface ClockLogsByMonthYearResponse {
  success: boolean;
  message: string;
  summary: {
    total_logs: number;
    total_late_hours?: string;
    total_late_hours_formatted?: string;
    total_overtime_hours?: number;
    total_overtime_hours_formatted?: string;
    overtime_count?: number;
    month: number;
    year: number;
    period: string;
    staff_filter?: {
      staff_id: number;
      username: string;
    };
  };
  pagination: {
    current_page: number;
    page_size: number;
    total_logs: number;
    total_pages: number;
    has_next: boolean;
    has_previous: boolean;
    next_page: number | null;
    previous_page: number | null;
  };
  clock_logs: AttendanceRecord[];
}

export interface StaffClockHistoryResponse {
  success: boolean;
  staff_id: number;
  staff_name: string;
  clock_logs: AttendanceRecord[];
  total_records: number;
}



