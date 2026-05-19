import { apiService } from './api';

export interface OvertimeRecord {
  id: number;
  clock_logFK: number;
  staff_username: string;
  clock_in_time: string;
  clock_out_time: string | null;
  overtime_type: 'regular' | 'holiday' | 'weekend';
  overtime_start_time: string | null;
  overtime_end_time: string | null;
  total_overtime_hours: string | number | null;
  reason: string;
  is_deleted: boolean;
}

export interface OvertimePagination {
  current_page: number;
  page_size: number;
  total_records: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
  next_page: number | null;
  previous_page: number | null;
}

interface ListOvertimeResponse {
  success: boolean;
  message: string;
  pagination: OvertimePagination;
  overtime_records: OvertimeRecord[];
}

interface StaffOvertimeResponse {
  success: boolean;
  message: string;
  staff_info: { id: number; username: string };
  overtime_records: OvertimeRecord[];
  total_records: number;
}

interface OvertimeMutationResponse {
  success: boolean;
  message?: string;
  error?: string;
}

export const overtimeService = {
  async listOvertime(
    page: number = 1,
    pageSize: number = 10,
    includeDeleted: boolean = false
  ): Promise<{
    records?: OvertimeRecord[];
    pagination?: OvertimePagination;
    error?: string;
  }> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
        include_deleted: includeDeleted ? 'true' : 'false',
      });
      const response = await apiService.get<ListOvertimeResponse>(
        `/list-overtime-records/?${params.toString()}`
      );

      if (response.error) return { error: response.error };
      if (!response.data?.success) {
        return { error: response.data?.message || 'Failed to load overtime records' };
      }

      return {
        records: response.data.overtime_records,
        pagination: response.data.pagination,
      };
    } catch (error) {
      console.error('List overtime error:', error);
      return { error: 'Failed to load overtime records' };
    }
  },

  async getStaffOvertime(staffId: number): Promise<{
    records?: OvertimeRecord[];
    total?: number;
    error?: string;
  }> {
    try {
      const response = await apiService.get<StaffOvertimeResponse>(
        `/get-staff-overtime-records/${staffId}/`
      );

      if (response.error) return { error: response.error };
      if (!response.data?.success) {
        return { error: response.data?.message || 'Failed to load overtime records' };
      }

      return {
        records: response.data.overtime_records,
        total: response.data.total_records,
      };
    } catch (error) {
      console.error('Get staff overtime error:', error);
      return { error: 'Failed to load overtime records' };
    }
  },

  async updateOvertime(
    overtimeId: number,
    data: Partial<Pick<OvertimeRecord, 'overtime_type' | 'reason' | 'is_deleted'>>
  ): Promise<{ success?: boolean; error?: string }> {
    try {
      const response = await apiService.post<OvertimeMutationResponse>(
        `/update-overtime-record/${overtimeId}/`,
        data
      );

      if (response.error) return { error: response.error };
      if (!response.data?.success) {
        return { error: response.data?.error || 'Failed to update overtime record' };
      }
      return { success: true };
    } catch (error) {
      console.error('Update overtime error:', error);
      return { error: 'Failed to update overtime record' };
    }
  },

  async deleteOvertime(overtimeId: number): Promise<{ success?: boolean; error?: string }> {
    try {
      const response = await apiService.post<OvertimeMutationResponse>(
        `/delete-overtime-record/${overtimeId}/`,
        {}
      );

      if (response.error) return { error: response.error };
      if (!response.data?.success) {
        return { error: response.data?.error || 'Failed to delete overtime record' };
      }
      return { success: true };
    } catch (error) {
      console.error('Delete overtime error:', error);
      return { error: 'Failed to delete overtime record' };
    }
  },
};
