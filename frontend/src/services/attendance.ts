import { apiService } from './api';
import type {
  AttendanceRecord,
  ClockInRequest,
  ClockOutRequest,
  ClockStatusResponse,
  AttendanceResponse,
  AttendanceListResponse,
  ClockHistoryResponse,
  ClockLogsByMonthYearResponse,
  StaffClockHistoryResponse
} from '../types/attendance';

// Re-export types for backward compatibility
export type {
  AttendanceRecord,
  ClockInRequest,
  ClockOutRequest,
  ClockStatusResponse,
  AttendanceResponse,
  AttendanceListResponse,
  ClockHistoryResponse,
  ClockLogsByMonthYearResponse,
  StaffClockHistoryResponse
} from '../types/attendance';

export const attendanceService = {
  // Clock in
  async clockIn(request: ClockInRequest): Promise<{ attendance: AttendanceRecord; error?: never } | { attendance?: never; error: string }> {
    try {
      const response = await apiService.post<AttendanceResponse>('/clock-in/', request);

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.success) {
        return { error: 'Failed to clock in: Invalid response from server' };
      }

      // Handle both data and clock_log fields
      const attendance = response.data.data || response.data.clock_log;
      if (!attendance) {
        return { error: 'Failed to clock in: No attendance data received' };
      }

      return { attendance };
    } catch (error) {
      console.error('Clock in error:', error);
      return { error: 'Failed to clock in. Please try again.' };
    }
  },

  // Clock out
  async clockOut(request: ClockOutRequest): Promise<{ attendance: AttendanceRecord; error?: never } | { attendance?: never; error: string }> {
    try {
      const response = await apiService.post<AttendanceResponse>('/clock-out/', request);

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.success) {
        return { error: 'Failed to clock out: Invalid response from server' };
      }

      // Handle both data and clock_log fields
      const attendance = response.data.data || response.data.clock_log;
      if (!attendance) {
        return { error: 'Failed to clock out: No attendance data received' };
      }

      return { attendance };
    } catch (error) {
      console.error('Clock out error:', error);
      return { error: 'Failed to clock out. Please try again.' };
    }
  },

  // Get today's attendance
  async getTodayAttendance(staffId: number): Promise<{ attendance: AttendanceRecord | null; error?: never } | { attendance?: never; error: string }> {
    try {
      const response = await apiService.get<AttendanceResponse>(`/today-attendance/${staffId}/`);

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.success) {
        return { attendance: null };
      }

      return { attendance: response.data.data || null };
    } catch (error) {
      console.error('Get today attendance error:', error);
      return { error: 'Failed to fetch today\'s attendance. Please try again.' };
    }
  },

  // Get attendance history
  async getAttendanceHistory(staffId: number, startDate?: string, endDate?: string): Promise<{ attendance: AttendanceRecord[]; error?: never } | { attendance?: never; error: string }> {
    try {
      let endpoint = `/attendance-history/${staffId}/`;
      const params = new URLSearchParams();
      
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);
      
      if (params.toString()) {
        endpoint += `?${params.toString()}`;
      }

      const response = await apiService.get<AttendanceListResponse>(endpoint);

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.success) {
        return { attendance: [] };
      }

      return { attendance: response.data.data || [] };
    } catch (error) {
      console.error('Get attendance history error:', error);
      return { error: 'Failed to fetch attendance history. Please try again.' };
    }
  },

  // Get current clock status
  async getClockStatus(staffId: number): Promise<{ isClockedIn: boolean; currentAttendance?: AttendanceRecord; error?: never } | { isClockedIn?: never; currentAttendance?: never; error: string }> {
    try {
      const response = await apiService.get<ClockStatusResponse>(`/clock-status/${staffId}/`);

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.success) {
        return { isClockedIn: false };
      }

      // Check if user is clocked in based on status field
      const isClockedIn = response.data.status === 'clocked_in';
      
      // Get the current active attendance record
      // If status is 'clocked_in', find the record without clock_out_time
      // If status is 'clocked_out', find the most recent record (which should have both times)
      let currentAttendance: AttendanceRecord | undefined;
      
      if (isClockedIn) {
        // User is currently clocked in, find the active record
        currentAttendance = response.data.today_records?.find(record => 
          record.clock_out_time === null
        );
      } else {
        // User is clocked out, get the most recent record (completed attendance)
        currentAttendance = response.data.today_records?.[0]; // Most recent record
      }

      console.log('Clock status API response:', response.data);
      console.log('Is clocked in:', isClockedIn);
      console.log('Current attendance:', currentAttendance);

      return { 
        isClockedIn,
        currentAttendance: currentAttendance || undefined
      };
    } catch (error) {
      console.error('Get clock status error:', error);
      return { error: 'Failed to fetch clock status. Please try again.' };
    }
  },

  // Get clock history for current user
  async getClockHistory(): Promise<{ clockLogs: AttendanceRecord[]; error?: never } | { clockLogs?: never; error: string }> {
    try {
      const response = await apiService.get<ClockHistoryResponse>('/clock-history/');

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.success) {
        return { clockLogs: [] };
      }

      return { clockLogs: response.data.clock_logs || [] };
    } catch (error) {
      console.error('Get clock history error:', error);
      return { error: 'Failed to fetch clock history. Please try again.' };
    }
  },

  // Get clock logs by month and year
  async getClockLogsByMonthYear(
    staffId: number,
    month: number,
    year: number
  ): Promise<
    | { clockLogs: AttendanceRecord[]; totalRecords: number; summary?: ClockLogsByMonthYearResponse['summary']; error?: never }
    | { clockLogs?: never; totalRecords?: never; summary?: never; error: string }
  > {
    try {
      console.log(`🔍 Calling clock logs API for staff ${staffId}, month ${month}, year ${year}`);
      
      const requestBody: any = {
        month: month,
        year: year,
        staff_id: staffId
      };

      console.log('Request body:', requestBody);
      const response = await apiService.post<ClockLogsByMonthYearResponse>('/clock-logs-by-month-year/', requestBody);
      console.log('API response:', response);

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.success) {
        return { clockLogs: [], totalRecords: 0 };
      }

      return { 
        clockLogs: response.data.clock_logs || [], 
        totalRecords: response.data.summary?.total_logs || 0,
        summary: response.data.summary
      };
    } catch (error) {
      console.error('Get clock logs by month/year error:', error);
      return { error: 'Failed to fetch clock logs. Please try again.' };
    }
  },

  // Get staff clock history (Admin or Company HR only)
  async getStaffClockHistory(staffId: number): Promise<{ clockLogs: AttendanceRecord[]; staffName: string; totalRecords: number; error?: never } | { clockLogs?: never; staffName?: never; totalRecords?: never; error: string }> {
    try {
      const response = await apiService.get<StaffClockHistoryResponse>(`/staff-clock-history/${staffId}/`);

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data || !response.data.success) {
        return { clockLogs: [], staffName: '', totalRecords: 0 };
      }

      return { 
        clockLogs: response.data.clock_logs || [], 
        staffName: response.data.staff_name || '',
        totalRecords: response.data.total_records || 0 
      };
    } catch (error) {
      console.error('Get staff clock history error:', error);
      return { error: 'Failed to fetch staff clock history. Please try again.' };
    }
  },

  // Get all staff attendance data for a company (bulk download)
  // Includes ALL employees, even those with no logs (empty array)
  async getCompanyAttendanceData(
    companyId: number,
    month: number,
    year: number
  ): Promise<
    | {
        attendanceData: { [staffId: number]: AttendanceRecord[] };
        staffNames: { [staffId: number]: string };
        staffSummaries: { [staffId: number]: { total_late_hours_formatted?: string } };
        error?: never;
      }
    | { attendanceData?: never; staffNames?: never; staffSummaries?: never; error: string }
  > {
    try {
      // First, get all users in the company
      const userService = (await import('./user')).userService;
      const usersResult = await userService.listUsersByCompany(companyId, 1, 1000);
      
      if (usersResult.error) {
        return { error: usersResult.error };
      }

      const users = usersResult.users || [];
      const attendanceData: { [staffId: number]: AttendanceRecord[] } = {};
      const staffNames: { [staffId: number]: string } = {};
      const staffSummaries: { [staffId: number]: { total_late_hours_formatted?: string } } = {};

      // Filter to only get employees (not HR or Admin) and get attendance data for each
      console.log(`Processing ${users.length} users for company ${companyId}`);
      console.log(`Looking for attendance data for month: ${month}, year: ${year}`);
      console.log('Raw users data:', users);
      console.log('First user structure:', users[0]);
      
      for (const user of users) {
        console.log('Processing user:', user);
        
        // Map the user data structure from the API response
        const username = user.staff?.username;
        const role = user.staff?.role_name;
        const staffId = user.staff?.id;
        
        console.log(`Mapped - User: ${username}, Role: ${role}, Staff ID: ${staffId}`);
        console.log(`User object keys:`, Object.keys(user));
        console.log(`User.staff:`, user.staff);
        
        // Only process users with role 'employee' and valid staff_id
        // Note: Check for different case variations of employee role
        const normalizedRole = role?.toLowerCase();
        console.log(`Normalized role: ${normalizedRole}`);
        console.log(`Staff ID check: ${staffId} (type: ${typeof staffId})`);
        console.log(`Role check: ${normalizedRole === 'employee' || normalizedRole === 'staff'}`);
        console.log(`Staff ID check: ${!!staffId}`);
        
        if ((normalizedRole === 'employee' || normalizedRole === 'staff') && staffId) {
          console.log(`✅ Processing staff: ${username} (ID: ${staffId})`);
          staffNames[staffId] = username;
          const clockLogsResult = await this.getClockLogsByMonthYear(staffId, month, year);
          console.log(`API result for ${username}:`, clockLogsResult);
          // Always include staff, even with zero records
          attendanceData[staffId] = !clockLogsResult.error ? (clockLogsResult.clockLogs || []) : [];
          staffSummaries[staffId] = clockLogsResult && !('error' in clockLogsResult) && clockLogsResult.summary
            ? { total_late_hours_formatted: clockLogsResult.summary.total_late_hours_formatted }
            : {};
          if (!clockLogsResult.error && clockLogsResult.clockLogs && clockLogsResult.clockLogs.length > 0) {
            console.log(`✅ Found ${clockLogsResult.clockLogs.length} attendance records for ${username}`);
          } else {
            console.log(`ℹ️ No attendance records for ${username}; including empty dataset`);
          }
        } else {
          console.log(`❌ Skipping ${username} - Role: ${role} (normalized: ${normalizedRole}), Staff ID: ${staffId}`);
          console.log(`❌ Reason: Role check failed: ${normalizedRole === 'employee' || normalizedRole === 'staff'}, Staff ID check failed: ${!!staffId}`);
        }
      }

      console.log(`Total staff processed: ${Object.keys(attendanceData).length}`);
      return { attendanceData, staffNames, staffSummaries };
    } catch (error) {
      console.error('Get company attendance data error:', error);
      return { error: 'Failed to fetch company attendance data. Please try again.' };
    }
  }
};
