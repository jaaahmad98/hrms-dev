import { type LeaveRequest } from '../../../services/leave';

export interface Company {
  id: number;
  company_name: string;
}

export interface HRLeaveManagementProps {
  leaveRequests: LeaveRequest[];
  companies: Company[];
  onRefresh?: () => void;
}


































