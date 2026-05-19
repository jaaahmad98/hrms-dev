import { apiService } from './api';

export interface LeaveRequest {
  id: number;
  request_id?: number;
  profileFK: number;
  staff_id?: number;
  full_name?: string;
  staff_position?: string;
  staff_department?: string;
  staff_name?: string;
  company_name?: string;
  leave_type_id: number;
  leave_type?: string;
  leave_type_name?: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  is_half_day: boolean;
  job_taken_over_by?: string;
  attachment?: string | null;
  scanned_form?: string | null;
  printed_form_at?: string | null;
  uploaded_proof_at?: string | null;
  status_finalized_at?: string | null;
  approved_by?: number;
  approver_name?: string;
  remarks?: string;
  created_at?: string;
  updated_at?: string;
  total_days?: number;
  signature_status?: string;
  signature_uploaded_at?: string;
  signed_form_key?: string;
}

export interface LeaveRequestListResponse {
  leave_requests: LeaveRequest[];
  total?: number;
}

export interface LeaveRequestDetailResponse {
  leave_request: LeaveRequest;
  scanned_form?: string;
}

export interface UpdateLeaveStatusRequest {
  status: 'Approved' | 'Rejected';
  approved_by: number;
  remarks?: string;
  waive_signature?: boolean;
}

export interface SignedFormUploadResult {
  success: boolean;
  message: string;
  file_url?: string;
  signature_status?: string;
  signature_uploaded_at?: string;
}

export interface SignatureAuditEvent {
  id: number;
  action: string;
  description?: string | null;
  metadata?: Record<string, unknown>;
  actor?: string | null;
  created_at: string;
}

export interface SignatureAuditResponse {
  request_id: number;
  signature_status: string;
  events: SignatureAuditEvent[];
}

export interface AdminLeaveDashboardResponse {
  totalPending: number;
  totalApproved: number;
  totalRejected: number;
  pendingRequests: LeaveRequest[];
  approvedThisMonth: LeaveRequest[];
  statistics?: {
    totalRequests: number;
    approvedCount: number;
    rejectedCount: number;
  };
}

export interface LeaveCountersResponse {
  pending: number;
  approved: number;
  rejected: number;
  scope?: {
    role?: string;
    company_id?: number | null;
  };
}

export interface TodayLeaveRequestsResponse {
  date: string;
  count: number;
  leaveRequests: LeaveRequest[];
}

export const leaveService = {
  // Get all leave requests (for admin - all companies, for HR - their company only)
  async getLeaveRequests(status?: string, companyId?: number): Promise<{ leaveRequests: LeaveRequest[]; error?: never } | { leaveRequests?: never; error: string }> {
    try {
      let endpoint = '/manage-leave-request/';
      const params = new URLSearchParams();
      
      if (status) {
        params.append('status', status);
      }
      if (companyId) {
        params.append('company_id', companyId.toString());
      }
      
      if (params.toString()) {
        endpoint += `?${params.toString()}`;
      }

      const response = await apiService.get<LeaveRequestListResponse>(endpoint);

      if (response.error) {
        return { error: response.error };
      }

      const data = response.data as LeaveRequestListResponse & { leaveRequests?: LeaveRequest[] };
      const leaveRequests = data?.leave_requests ?? data?.leaveRequests ?? [];
      return { leaveRequests };
    } catch (error) {
      console.error('Get leave requests error:', error);
      return { error: 'Failed to fetch leave requests. Please try again.' };
    }
  },

  // Get leave request details
  async getLeaveRequestDetails(requestId: number): Promise<{ leaveRequest: LeaveRequest; error?: never } | { leaveRequest?: never; error: string }> {
    try {
      const response = await apiService.get<LeaveRequestDetailResponse>(`/manage-leave-request/${requestId}/view-form/`);

      if (response.error) {
        return { error: response.error };
      }

      const payload = response.data as LeaveRequestDetailResponse | LeaveRequest;
      if (!payload) {
        return { error: 'Leave request not found' };
      }

      const leaveRequest = 'leave_request' in payload ? payload.leave_request : payload;
      if (!leaveRequest) {
        return { error: 'Leave request not found' };
      }

      return { leaveRequest };
    } catch (error) {
      console.error('Get leave request details error:', error);
      return { error: 'Failed to fetch leave request details. Please try again.' };
    }
  },

  // Update leave request status (approve/reject)
  async updateLeaveStatus(
    requestId: number,
    data: UpdateLeaveStatusRequest
  ): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.post(`/manage-leave-request/${requestId}/update-status/`, data);

      if (response.error) {
        return { error: response.error };
      }

      return { success: true };
    } catch (error) {
      console.error('Update leave status error:', error);
      return { error: 'Failed to update leave status. Please try again.' };
    }
  },

  // Delete leave request
  async deleteLeaveRequest(requestId: number): Promise<{ success: boolean; error?: never } | { success?: never; error: string }> {
    try {
      const response = await apiService.delete(`/leave-application/${requestId}/delete/`, true);

      if (response.error) {
        return { error: response.error };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete leave request error:', error);
      return { error: 'Failed to delete leave request. Please try again.' };
    }
  },

  // Get admin leave dashboard data
  async getAdminLeaveDashboard(staffId: number): Promise<{ dashboard: AdminLeaveDashboardResponse; error?: never } | { dashboard?: never; error: string }> {
    try {
      const response = await apiService.get<AdminLeaveDashboardResponse>(`/admin-leave-dashboard/${staffId}/`);

      if (response.error) {
        return { error: response.error };
      }

      if (!response.data) {
        return { error: 'Failed to load dashboard data' };
      }

      return { dashboard: response.data };
    } catch (error) {
      console.error('Get admin leave dashboard error:', error);
      return { error: 'Failed to fetch dashboard data. Please try again.' };
    }
  },

  async getLeaveCounters(
    companyId?: number
  ): Promise<{ counters: LeaveCountersResponse; error?: never } | { counters?: never; error: string }> {
    try {
      let endpoint = '/leave-request-counters/';
      if (companyId) {
        endpoint += `?company_id=${companyId}`;
      }

      const response = await apiService.get<LeaveCountersResponse>(endpoint);

      if (response.error || !response.data) {
        return { error: response.error || 'Failed to load leave counters.' };
      }

      return { counters: response.data };
    } catch (error) {
      console.error('Get leave counters error:', error);
      return { error: 'Failed to fetch leave counters. Please try again.' };
    }
  },

  async getTodayLeaveRequests(
    companyId?: number
  ): Promise<{ leaveRequests: LeaveRequest[]; date: string; error?: never } | { leaveRequests?: never; date?: never; error: string }> {
    try {
      let endpoint = '/today-leave-requests/';
      if (companyId) {
        endpoint += `?company_id=${companyId}`;
      }

      const response = await apiService.get<TodayLeaveRequestsResponse>(endpoint);

      if (response.error || !response.data) {
        return { error: response.error || 'Failed to load today leave requests.' };
      }

      return {
        leaveRequests: response.data.leaveRequests || [],
        date: response.data.date,
      };
    } catch (error) {
      console.error('Get today leave requests error:', error);
      return { error: 'Failed to fetch today leave requests. Please try again.' };
    }
  },

  async getPendingLeaveRequests(
    companyId?: number
  ): Promise<{ leaveRequests: LeaveRequest[]; error?: never } | { leaveRequests?: never; error: string }> {
    try {
      const params = new URLSearchParams();
      params.append('status', 'Pending');
      if (companyId) {
        params.append('company_id', companyId.toString());
      }

      const endpoint = `/manage-leave-request/?${params.toString()}`;
      const response = await apiService.get<LeaveRequestListResponse>(endpoint);

      if (response.error) {
        return { error: response.error };
      }

      const data = response.data as LeaveRequestListResponse & { leaveRequests?: LeaveRequest[] };
      return { leaveRequests: data?.leave_requests ?? data?.leaveRequests ?? [] };
    } catch (error) {
      console.error('Get pending leave requests error:', error);
      return { error: 'Failed to fetch pending leave requests. Please try again.' };
    }
  },

  async uploadSignedForm(
    requestId: number,
    file: File
  ): Promise<{ result: SignedFormUploadResult; error?: never } | { result?: never; error: string }> {
    try {
      const formData = new FormData();
      formData.append('signed_form', file);

      const response = await apiService.postForm<SignedFormUploadResult>(`/leave-requests/${requestId}/signed-form/`, formData);
      if (response.error || !response.data) {
        return { error: response.error || 'Failed to upload signed form.' };
      }

      return { result: response.data };
    } catch (error) {
      console.error('Upload signed form error:', error);
      return { error: 'Failed to upload signed form. Please try again.' };
    }
  },

  async getSignatureAudit(
    requestId: number
  ): Promise<{ audit: SignatureAuditResponse; error?: never } | { audit?: never; error: string }> {
    try {
      const response = await apiService.get<SignatureAuditResponse>(`/leave-requests/${requestId}/signature-audit/`);
      if (response.error || !response.data) {
        return { error: response.error || 'Failed to load signature audit.' };
      }

      return { audit: response.data };
    } catch (error) {
      console.error('Get signature audit error:', error);
      return { error: 'Failed to load signature audit log.' };
    }
  },
};
