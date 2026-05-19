import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { PageHeader } from '../../components/ui/page-header';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';
import { 
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';
import { leaveService, type LeaveRequest } from '../../services/leave';
import { useAuth } from '../../hooks/useAuth';
import { toast } from 'sonner';
import HRTodayStaffLeave from './hr_leave/HRTodayStaffLeave';
import HRTodayLeaveRequest from './hr_leave/HRTodayLeaveRequest';
import PendingLeaveRequestsPanel from '../../components/leave/PendingLeaveRequestsPanel';
import HRLeaveHistory from './hr_leave/HRLeaveHistory';
import { LeaveRequestDialogs } from '../admin/admin_leave/LeaveRequestDialogs';
import ViewLeaveModal, { type ViewableLeaveRequest } from '../../components/staff/staff_leave/leave_request_form/ViewLeaveModal';
import { type Company } from './hr_leave/types';

interface HRLeaveManagementProps {
  user: {
    type: 'hr';
    staff_id: number;
    profile: {
      companyFK: number;
    };
  };
}

const HRLeaveManagement: React.FC<HRLeaveManagementProps> = ({ user }) => {
  const { user: authUser } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [historyLeaveRequests, setHistoryLeaveRequests] = useState<LeaveRequest[]>([]);
  const [historyBaseRequests, setHistoryBaseRequests] = useState<LeaveRequest[]>([]);
  const [todayLeaveRequests, setTodayLeaveRequests] = useState<LeaveRequest[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [pendingLeaveRequests, setPendingLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingLeave, setViewingLeave] = useState<ViewableLeaveRequest | null>(null);
  const [viewStaffId, setViewStaffId] = useState<number | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [waiveSignature, setWaiveSignature] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stats, setStats] = useState({
    totalPending: 0,
    totalApproved: 0,
    totalRejected: 0,
  });
  const [todayLoading, setTodayLoading] = useState(false);
  const [pendingLoading, setPendingLoading] = useState(false);

  const tableLoading = useDelayedLoading({ delay: 500 });

  // Set company for HR (single company)
  useEffect(() => {
    // For HR, we only have one company - their own company
    if (user.profile.companyFK) {
      setCompanies([{ id: user.profile.companyFK, company_name: '' }]);
    }
  }, [user.profile.companyFK]);

  // Fetch leave requests filtered by company
  const fetchLeaveRequests = async () => {
    setLoading(true);
    tableLoading.startLoading();

    try {
      // Fetch leave requests filtered by HR's company
      const result = await leaveService.getLeaveRequests(undefined, user.profile.companyFK);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      const requests = result.leaveRequests || [];
      const historyOnly = requests.filter((request) => request.status !== "Pending");
      setLeaveRequests(requests);
      setHistoryLeaveRequests(historyOnly);
      setHistoryBaseRequests(historyOnly);

      // [ORIGINAL - DO NOT DELETE YET]
      // const pending = result.leaveRequests?.filter(r => r.status === 'Pending').length || 0;
      // const approved = result.leaveRequests?.filter(r => r.status === 'Approved').length || 0;
      // const rejected = result.leaveRequests?.filter(r => r.status === 'Rejected').length || 0;
      // setStats({
      //   totalPending: pending,
      //   totalApproved: approved,
      //   totalRejected: rejected,
      // });
    } catch (error) {
      console.error('Error fetching leave requests:', error);
      toast.error('Failed to fetch leave requests');
    } finally {
      setLoading(false);
      tableLoading.stopLoading();
    }
  };

  const fetchTodayLeaveRequests = async () => {
    setTodayLoading(true);
    try {
      const result = await leaveService.getTodayLeaveRequests(user.profile.companyFK);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      setTodayLeaveRequests(result.leaveRequests || []);
    } catch (error) {
      console.error('Error fetching today leave requests:', error);
      toast.error('Failed to fetch today leave requests');
    } finally {
      setTodayLoading(false);
    }
  };

  const fetchPendingLeaveRequests = async () => {
    setPendingLoading(true);
    try {
      const result = await leaveService.getPendingLeaveRequests(user.profile.companyFK);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      setPendingLeaveRequests(result.leaveRequests || []);
    } catch (error) {
      console.error('Error fetching pending leave requests:', error);
      toast.error('Failed to fetch pending leave requests');
    } finally {
      setPendingLoading(false);
    }
  };

  const fetchLeaveCounters = async () => {
    try {
      const result = await leaveService.getLeaveCounters(user.profile.companyFK);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      // [MODIFIED] -> Pull counters from backend to reflect database state
      setStats({
        totalPending: result.counters?.pending ?? 0,
        totalApproved: result.counters?.approved ?? 0,
        totalRejected: result.counters?.rejected ?? 0,
      });
    } catch (error) {
      console.error('Error fetching leave counters:', error);
      toast.error('Failed to fetch leave counters');
    }
  };

  useEffect(() => {
    fetchLeaveRequests();
    fetchLeaveCounters();
    fetchTodayLeaveRequests();
    fetchPendingLeaveRequests();
  }, [user.profile.companyFK]);

  const applyHistoryStatusFilter = async (status: string, companyId: number) => {
    try {
      const result = await leaveService.getLeaveRequests(status, companyId);
      if (result.error) {
        toast.error(result.error);
        return historyLeaveRequests;
      }
      const requests = result.leaveRequests || [];
      setHistoryLeaveRequests(requests);
      return requests;
    } catch (error) {
      console.error('Error fetching filtered leave history:', error);
      toast.error('Failed to fetch filtered leave history');
      return historyLeaveRequests;
    }
  };

  const resetHistoryFilters = (_companyId: number) => {
    setHistoryLeaveRequests(historyBaseRequests);
    return historyBaseRequests;
  };

  useEffect(() => {
    if (!approveDialogOpen) {
      setWaiveSignature(false);
    }
  }, [approveDialogOpen]);

  const handleViewDetails = async (request: LeaveRequest) => {
    try {
      const result = await leaveService.getLeaveRequestDetails(request.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      if (result.leaveRequest) {
        const staffId = result.leaveRequest.staff_id ?? request.staff_id;
        if (!staffId) {
          toast.error('Staff ID not available for this request');
          return;
        }
        const normalized: ViewableLeaveRequest = {
          request_id: result.leaveRequest.request_id ?? result.leaveRequest.id,
          created_at: result.leaveRequest.created_at,
          full_name: result.leaveRequest.full_name ?? result.leaveRequest.staff_name,
          staff_position: result.leaveRequest.staff_position,
          staff_department: result.leaveRequest.staff_department,
          leave_type: result.leaveRequest.leave_type ?? result.leaveRequest.leave_type_name,
          start_date: result.leaveRequest.start_date,
          end_date: result.leaveRequest.end_date,
          total_days: result.leaveRequest.total_days,
          is_half_day: result.leaveRequest.is_half_day,
          reason: result.leaveRequest.reason,
          job_taken_over_by: result.leaveRequest.job_taken_over_by,
          attachment: result.leaveRequest.attachment ?? null,
          scanned_form: result.leaveRequest.scanned_form ?? null,
          printed_form_at: result.leaveRequest.printed_form_at,
          uploaded_proof_at: result.leaveRequest.uploaded_proof_at,
          status_finalized_at: result.leaveRequest.status_finalized_at,
        };
        setSelectedRequest(result.leaveRequest);
        setViewingLeave(normalized);
        setViewStaffId(staffId);
        setViewDialogOpen(true);
      }
    } catch (error) {
      console.error('Error fetching leave request details:', error);
      toast.error('Failed to fetch leave request details');
    }
  };

  const handleApprove = async () => {
    if (!selectedRequest || !authUser?.staff_id) {
      toast.error('Invalid request or user information');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await leaveService.updateLeaveStatus(selectedRequest.id, {
        status: 'Approved',
        approved_by: authUser.staff_id,
        remarks: remarks || undefined,
        waive_signature: waiveSignature,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success('Leave request approved successfully');
      setApproveDialogOpen(false);
      setRemarks('');
      setWaiveSignature(false);
      setSelectedRequest(null);
      fetchLeaveRequests();
      fetchTodayLeaveRequests();
      fetchPendingLeaveRequests();
      fetchLeaveCounters();
    } catch (error) {
      console.error('Error approving leave request:', error);
      toast.error('Failed to approve leave request');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest || !authUser?.staff_id) {
      toast.error('Invalid request or user information');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await leaveService.updateLeaveStatus(selectedRequest.id, {
        status: 'Rejected',
        approved_by: authUser.staff_id,
        remarks: remarks || undefined,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success('Leave request rejected');
      setRejectDialogOpen(false);
      setRemarks('');
      setSelectedRequest(null);
      fetchLeaveRequests();
      fetchTodayLeaveRequests();
      fetchPendingLeaveRequests();
      fetchLeaveCounters();
    } catch (error) {
      console.error('Error rejecting leave request:', error);
      toast.error('Failed to reject leave request');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        description="Manage and approve leave requests for your company"
      />

      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalPending}</div>
            <p className="text-xs text-muted-foreground">Awaiting approval</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.totalApproved}</div>
            <p className="text-xs text-muted-foreground">This period</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.totalRejected}</div>
            <p className="text-xs text-muted-foreground">This period</p>
          </CardContent>
        </Card>
      </div>

      {/* Today Staff Leave */}
      <HRTodayStaffLeave
        leaveRequests={leaveRequests}
        companies={companies}
        onViewDetails={handleViewDetails}
        onApprove={(request) => {
          setSelectedRequest(request);
          setApproveDialogOpen(true);
          setWaiveSignature(false);
        }}
        onReject={(request) => {
          setSelectedRequest(request);
          setRejectDialogOpen(true);
        }}
        isLoading={tableLoading.isLoading}
      />

      {/* Today Leave Request */}
      <HRTodayLeaveRequest
        leaveRequests={todayLeaveRequests}
        companies={companies}
        onViewDetails={handleViewDetails}
        onApprove={(request) => {
          setSelectedRequest(request);
          setApproveDialogOpen(true);
        }}
        onReject={(request) => {
          setSelectedRequest(request);
          setRejectDialogOpen(true);
        }}
        isLoading={todayLoading}
      />

      {/* Pending Leave Request */}
      <PendingLeaveRequestsPanel
        leaveRequests={pendingLeaveRequests}
        companies={companies}
        onViewDetails={handleViewDetails}
        onApprove={(request) => {
          setSelectedRequest(request);
          setApproveDialogOpen(true);
        }}
        onReject={(request) => {
          setSelectedRequest(request);
          setRejectDialogOpen(true);
        }}
        isLoading={pendingLoading}
        enableCompanyFilter={false}
        showCompanyColumn={false}
      />

      {/* Leave History */}
      <HRLeaveHistory
        leaveRequests={historyLeaveRequests}
        companies={companies}
        onViewDetails={handleViewDetails}
        isLoading={tableLoading.isLoading}
        companyId={user.profile.companyFK}
        onApplyStatus={applyHistoryStatusFilter}
        onResetFilters={resetHistoryFilters}
      />

      <ViewLeaveModal
        open={viewDialogOpen}
        onOpenChange={setViewDialogOpen}
        leave={viewingLeave}
        staffId={viewStaffId ?? 0}
      />

      {/* Dialogs */}
      <LeaveRequestDialogs
        selectedRequest={selectedRequest}
        approveDialogOpen={approveDialogOpen}
        rejectDialogOpen={rejectDialogOpen}
        remarks={remarks}
        isSubmitting={isSubmitting}
        onApproveDialogChange={setApproveDialogOpen}
        onRejectDialogChange={setRejectDialogOpen}
        onRemarksChange={setRemarks}
        waiveSignature={waiveSignature}
        onToggleWaiveSignature={setWaiveSignature}
        onApprove={handleApprove}
        onReject={handleReject}
      />
    </div>
  );
};

export default HRLeaveManagement;

