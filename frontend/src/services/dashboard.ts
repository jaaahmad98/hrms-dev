import { apiService } from './api';

export interface KeyMetrics {
  total_users: number;
  total_admins: number;
  active_companies: number;
  total_departments: number;
  total_locations: number;
  active_shifts: number;
  today_clock_ins: number;
}

export interface RecentActivity {
  staff_name: string;
  location_name: string;
  clock_in_time: string;
  clock_out_time: string | null;
  status: 'clock_in' | 'clock_out';
  date: string;
}

export interface CompanyOverview {
  company_name: string;
  staff_count: number;
  departments_count: number;
  locations_count: number;
}

export interface AdminDashboardData {
  key_metrics: KeyMetrics;
  recent_activities: RecentActivity[];
  company_overview: CompanyOverview[];
}

export interface AdminDashboardResponse {
  success: boolean;
  data: AdminDashboardData;
  message: string;
}

// HR Company Dashboard types based on API docs
// HR Company Dashboard types based on API example
export interface HRCompanyInfo {
  id: number;
  name: string;
  address: string;
  phone: string;
  email: string;
  address1: string;
  address2: string;
  address3: string;
}

export interface HRUserInfo {
  user_id: number;
  username: string;
  role: string;
}

export interface HROverview {
  total_staff: number;
  total_departments: number;
  current_date: string; // YYYY-MM-DD
  current_time: string; // ISO
}

export interface HRDepartmentItem {
  id: number;
  name: string;
  staff_count: number;
}

export interface HRTodayAttendance {
  clocked_in: number;
  clocked_out: number;
  absent: number;
  total: number;
  staff_details?: HRStaffDetails;
}

export interface HRMonthlyStatistics {
  total_work_days: number;
  total_work_hours: string;
  average_attendance_rate: number;
}

export interface HRStaffBasicDetail {
  staff_id: number;
  username: string;
  full_name: string;
  phone_number: string;
  email: string;
  department: string;
  department_id: number;
  position: string;
  status: string; // 'clocked_in' | 'clocked_out' | 'absent'
  clock_in_time?: string;
  clock_out_time?: string;
  total_hours?: string;
}

export interface HRStaffDetails {
  clocked_in_staff: HRStaffBasicDetail[];
  clocked_out_staff: HRStaffBasicDetail[];
  absent_staff: HRStaffBasicDetail[];
}

export interface HRActiveShiftItem {
  staff_name: string;
  location: string;
  location_latitude: number;
  location_longitude: number;
  shift_time: string;
}

export interface HRActiveShiftsToday {
  count: number;
  shifts: HRActiveShiftItem[];
}

export interface HRLateArrivalDetail {
  staff_id: number;
  staff_name: string;
  department: string;
  shift_start: string;
  clock_in_time: string;
  grace_period_minutes: number;
  late_by_minutes: number;
}

export interface HRLateArrivals {
  count: number;
  details: HRLateArrivalDetail[];
}

export interface HRRecentActivityRecord {
  id: number;
  staff_id: number;
  staff_name: string;
  department: string;
  location_name: string;
  clock_in_time: string;
  clock_out_time: string | null;
  status: string; // 'late' | 'on_time' | etc
  total_hours: string | null;
}

export interface HRRecentActivities {
  count: number;
  activities: HRRecentActivityRecord[];
}

export interface HRUpcomingShiftItem {
  id: number;
  staff_id: number;
  staff_name: string;
  department: string;
  date: string; // YYYY-MM-DD
  start_time: string;
  end_time: string;
  location_name: string;
  location_latitude: number;
  location_longitude: number;
  shift_name: string;
}

export interface HRUpcomingShifts {
  count: number;
  shifts: HRUpcomingShiftItem[];
}

export interface HRDepartmentPerformanceItem {
  department_id: number;
  department_name: string;
  staff_count: number;
  attendance_rate: number;
}

export interface HRNotificationItem {
  type: string; // 'warning' | 'info' | etc
  message: string;
  timestamp: string;
}

export interface HRQuickActions {
  can_view_staff_list: boolean;
  can_view_attendance_reports: boolean;
  can_manage_shifts: boolean;
  can_view_analytics: boolean;
}

export interface HRCompanyDashboardData {
  company_info: HRCompanyInfo;
  hr_user_info: HRUserInfo;
  overview: HROverview;
  departments: HRDepartmentItem[];
  today_attendance: HRTodayAttendance;
  monthly_statistics: HRMonthlyStatistics;
  active_shifts_today: HRActiveShiftsToday;
  late_arrivals: HRLateArrivals;
  recent_activities: HRRecentActivities;
  upcoming_shifts: HRUpcomingShifts;
  department_performance: HRDepartmentPerformanceItem[];
  notifications: HRNotificationItem[];
  quick_actions: HRQuickActions;
}

export interface HRCompanyDashboardResponse extends HRCompanyDashboardData {
  success: boolean;
  message: string;
}

// HR Attendance Trends types based on API docs
export interface HRCompanyInfo {
  id: number;
  name: string;
  address: string;
  phone: string;
  email: string;
  address1: string;
  address2: string;
  address3: string;
}

export interface HRUserInfo {
  user_id: number;
  username: string;
  role: string;
}

export interface HRDailyAttendanceItem {
  date: string; // YYYY-MM-DD
  clocked_in: number;
  clocked_out: number;
  absent: number;
  late_arrivals: number;
  total_hours: string; // duration string
  late_hours: string; // duration string
}

export interface HRPeriodSummary {
  total_clock_ins: number;
  total_work_hours: string;
  total_work_hours_formatted: string;
  total_late_hours: string;
  total_late_hours_formatted: string;
  late_count: number;
  average_attendance_rate: number;
  average_late_rate: number;
}

export interface HRPeriodTrends {
  period_name: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
  total_days: number;
  total_staff: number;
  summary: HRPeriodSummary;
  daily_attendance: HRDailyAttendanceItem[];
}

export interface HRCompanyAttendanceTrendsData {
  company_info: HRCompanyInfo;
  hr_user_info: HRUserInfo;
  trends: {
    one_month: HRPeriodTrends;
    three_months: HRPeriodTrends;
    six_months: HRPeriodTrends;
  };
}

export interface HRCompanyAttendanceTrendsResponse extends HRCompanyAttendanceTrendsData {
  success: boolean;
  message: string;
}

export const dashboardService = {
  // Get admin dashboard data using the dedicated admin dashboard endpoint
  async getAdminDashboard(): Promise<AdminDashboardData> {
    try {
      const response = await apiService.get<AdminDashboardResponse>('/admin-dashboard/');
      
      if (!response.data || !response.data.success) {
        throw new Error('Failed to fetch admin dashboard data');
      }

      return response.data.data;
    } catch (error) {
      console.error('Failed to fetch admin dashboard data:', error);
      throw error;
    }
  },

  // Get HR company dashboard data
  async getHRDashboard(): Promise<HRCompanyDashboardData> {
    try {
      const response = await apiService.get<HRCompanyDashboardResponse>('/hr-company-dashboard/');
      if (!response.data || !response.data.success) {
        throw new Error('Failed to fetch HR dashboard data');
      }
      // Return the HR dashboard payload (excluding the success flag)
      const { success, message, ...rest } = response.data as HRCompanyDashboardResponse;
      return rest;
    } catch (error) {
      console.error('Failed to fetch HR dashboard data:', error);
      throw error;
    }
  },

  // Get HR company attendance trends (daily totals/late for selected month/year)
  async getHRCompanyAttendanceTrends(month?: number, year?: number): Promise<HRCompanyAttendanceTrendsData> {
    try {
      const params: string[] = [];
      if (month) params.push(`month=${month}`);
      if (year) params.push(`year=${year}`);
      const qs = params.length ? `?${params.join('&')}` : '';
      const response = await apiService.get<HRCompanyAttendanceTrendsResponse>(`/hr-company-attendance-trends/${qs}`);
      if (!response.data || !response.data.success) {
        throw new Error('Failed to fetch HR attendance trends');
      }
      const { success, message, ...rest } = response.data as HRCompanyAttendanceTrendsResponse;
      return rest;
    } catch (error) {
      console.error('Failed to fetch HR attendance trends:', error);
      throw error;
    }
  },

  // Get staff dashboard data
  async getStaffDashboard(): Promise<any> {
    try {
      const response = await apiService.get('/staff-dashboard/');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch staff dashboard data:', error);
      throw error;
    }
  }
};
