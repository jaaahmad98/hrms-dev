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
import { companyService } from '../../services/company';
import { useAuth } from '../../hooks/useAuth';
import { toast } from 'sonner';
import TodayStaffLeave from './admin_leave/TodayStaffLeave';
import TodayLeaveRequest from './admin_leave/TodayLeaveRequest';
import PendingLeaveRequestsPanel from '../../components/leave/PendingLeaveRequestsPanel';
import LeaveHistory from './admin_leave/LeaveHistory';
import { LeaveRequestDialogs } from './admin_leave/LeaveRequestDialogs';
import ViewLeaveModal, { type ViewableLeaveRequest } from '../../components/staff/staff_leave/leave_request_form/ViewLeaveModal';
import { type Company } from './admin_leave/types';

interface AdminLeaveManagementProps {
  user: {
    type: 'admin';
    staff_id: number;
    profile?: {
      companyFK: number;
    };
  };
}

const AdminLeaveManagement: React.FC<AdminLeaveManagementProps> = () => {
  const { user: authUser } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [historyLeaveRequests, setHistoryLeaveRequests] = useState<LeaveRequest[]>([]);
  const [historyBaseRequests, setHistoryBaseRequests] = useState<LeaveRequest[]>([]);
  const [todayLeaveRequests, setTodayLeaveRequests] = useState<LeaveRequest[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [pendingLeaveRequests, setPendingLeaveRequests] = useState<LeaveRequest[]>([]);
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


  // Fetch companies
  useEffect(() => {
    const fetchCompanies = async () => {
      try {
        const result = await companyService.listCompanies();
        if (result.companies) {
          setCompanies(result.companies);
        }
      } catch (error) {
        console.error('Failed to fetch companies:', error);
      }
    };
    fetchCompanies();
  }, []);

  // Fetch leave requests
  const fetchLeaveRequests = async () => {
    tableLoading.startLoading();

    try {
      // Fetch all leave requests without filters
      const result = await leaveService.getLeaveRequests();

      if (result.error) {
        toast.error(result.error);
        return;
      }

      const requests = result.leaveRequests || [];
      const historyOnly = requests.filter((request) => request.status !== "Pending");
      setLeaveRequests(requests);
      setHistoryLeaveRequests(historyOnly);
      setHistoryBaseRequests(historyOnly);
    } catch (error) {
      console.error('Error fetching leave requests:', error);
      toast.error('Failed to fetch leave requests');
    } finally {
      tableLoading.stopLoading();
    }
  };

  const fetchLeaveCounters = async () => {
    try {
      const result = await leaveService.getLeaveCounters();

      if (result.error) {
        toast.error(result.error);
        return;
      }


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

  const fetchTodayLeaveRequests = async () => {
    setTodayLoading(true);
    try {
      const result = await leaveService.getTodayLeaveRequests();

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
      const result = await leaveService.getPendingLeaveRequests();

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

  useEffect(() => {
    fetchLeaveRequests();
    fetchLeaveCounters();
    fetchTodayLeaveRequests();
    fetchPendingLeaveRequests();
  }, []);

  const applyHistoryStatusFilter = async (status: string, companyId: number | null) => {
    try {
      const result = await leaveService.getLeaveRequests(
        status,
        companyId ?? undefined
      );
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

  const resetHistoryFilters = (_companyId: number | null) => {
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
      fetchLeaveCounters();
      fetchTodayLeaveRequests();
      fetchPendingLeaveRequests();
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
      fetchLeaveCounters();
      fetchTodayLeaveRequests();
      fetchPendingLeaveRequests();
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
        description="Manage and approve leave requests from all companies"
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
      <TodayStaffLeave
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
      <TodayLeaveRequest
        leaveRequests={todayLeaveRequests}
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
          setWaiveSignature(false);
        }}
        onReject={(request) => {
          setSelectedRequest(request);
          setRejectDialogOpen(true);
        }}
        isLoading={pendingLoading}
        enableCompanyFilter
        showCompanyColumn
      />

      {/* Leave History */}
      <LeaveHistory
        leaveRequests={historyLeaveRequests}
        companies={companies}
        onViewDetails={handleViewDetails}
        isLoading={tableLoading.isLoading}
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

export default AdminLeaveManagement;
