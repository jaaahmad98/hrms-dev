import React, { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card"
import { Label } from "../../ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select"
import { Skeleton } from "../../ui/skeleton"
import { Button } from "../../ui/button"
import { Badge } from "../../ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "../../ui/tooltip"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../ui/dialog"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../../ui/pagination"
import { useAuth } from "../../../hooks/useAuth"
/* [ORIGINAL - DO NOT DELETE YET]
import { apiService } from "../../../services/api"
*/
// [MODIFIED] -> Include API_BASE_URL for resolving leave documents
import { apiService, API_BASE_URL } from "../../../services/api"
import { tokenService } from "../../../services/token"
import { leaveService } from "../../../services/leave"
import { cn } from "../../../lib/utils"
import { Clock, Download, Eye, FileText, Info, Pencil, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import ApplyLeaveModal from "./leave_request_form/ApplyLeaveModal"
import EditLeaveModal, {
  type EditableLeaveRequest,
} from "./leave_request_form/EditLeaveModal"
import ViewLeaveModal, {
  type ViewableLeaveRequest,
} from "./leave_request_form/ViewLeaveModal"
import UploadSignedFormDrawer from "./leave_request_form/UploadSignedFormDrawer"
import LeaveHistoryExportModal, { type LeaveHistoryExportFilters } from "../../leave/LeaveHistoryExportModal"
import { exportLeaveHistoryToPDF, type ExportColumn } from "../../../utils/exportUtils"

interface LeaveRequest {
  request_id: number;
  leave_type?: string;
  leave_type_id?: number;
  start_date: string;
  end_date: string;
  total_days: number;
  status: string;
  reason?: string;
  created_at: string;
  full_name?: string;
  staff_position?: string;
  staff_department?: string;
  company_name?: string;
  is_half_day?: boolean;
  job_taken_over_by?: string;
  attachment?: string | null;
  scanned_form?: string | null;
  signature_status?: string;
  signature_uploaded_at?: string;
  printed_form_at?: string | null;
  uploaded_proof_at?: string | null;
  status_finalized_at?: string | null;
  remarks?: string;
}

interface StaffLeaveDashboardResponse {
  staff_id: number;
  year: number;
  carry_forward_days: number;
  leave_entitled: number;
  total_entitlement: number;
  used_days: number;
  current_balance: number;
  days_applied: number;
  total_balance: number;
  balance_by_type: Record<string, any>;
  latestRequests: LeaveRequest[];
  debug?: Record<string, any>;
}

interface StaffLeaveHistoryResponse {
  staffId: number;
  staffName: string;
  leaveHistory: LeaveRequest[];
  total: number;
}

const LatestLeave: React.FC = () => {
  const { user } = useAuth();
  const HISTORY_PAGE_SIZE = 10
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [leaveHistory, setLeaveHistory] = useState<LeaveRequest[]>([]);
  const [fullLeaveHistory, setFullLeaveHistory] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [historyPage, setHistoryPage] = useState(1)
  const [hasAppliedHistoryFilters, setHasAppliedHistoryFilters] = useState(false);
  const [appliedHistoryFilters, setAppliedHistoryFilters] = useState({
    year: "all",
    month: "all",
    status: "all",
  });
  const [applyLeaveOpen, setApplyLeaveOpen] = useState(false)
  const [editLeaveOpen, setEditLeaveOpen] = useState(false)
  const [editingLeave, setEditingLeave] = useState<EditableLeaveRequest | null>(null)
  const [viewLeaveOpen, setViewLeaveOpen] = useState(false)
  const [viewingLeave, setViewingLeave] = useState<ViewableLeaveRequest | null>(null)
  const [uploadDrawerOpen, setUploadDrawerOpen] = useState(false)
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [uploadingRequestId, setUploadingRequestId] = useState<number | null>(null)
  const [deletingRequestId, setDeletingRequestId] = useState<number | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [requestPendingDelete, setRequestPendingDelete] = useState<LeaveRequest | null>(null)

  const fetchLatestLeaveRequests = async () => {
    try {
      if (!user) {
        console.error('User not available');
        return;
      }

      const response = await apiService.get<StaffLeaveDashboardResponse>(`/staff-leave-dashboard/${user.staff_id}/`);
      
      if (response.error) {
        toast.error(response.error);
        return;
      }

      // The API returns latestRequests which are leave requests submitted today
      const latestRequests = response.data?.latestRequests || [];
      setLeaveRequests(latestRequests);
    } catch (error) {
      console.error("Error fetching latest leave requests:", error)
      toast.error("Failed to fetch latest leave requests")
    } finally {
      setLoading(false);
    }
  };


  const DEFAULT_HISTORY_STATUS = "Approved,Rejected,Pending"

  const fetchLeaveHistory = async (filters?: { year?: string; month?: string; status?: string }) => {
    try {
      if (!user) {
        console.error('User not available');
        return;
      }
      setHistoryLoading(true);
      const params = new URLSearchParams({ status: filters?.status ?? DEFAULT_HISTORY_STATUS });
      if (filters?.year) params.set("year", filters.year);
      if (filters?.month) params.set("month", filters.month);
      const response = await apiService.get<StaffLeaveHistoryResponse>(
        `/staff-leave-history/${user.staff_id}/?${params.toString()}`
      );

      if (response.error) {
        toast.error(response.error);
        return;
      }

      const history = response.data?.leaveHistory || [];
      const isBaseRequest =
        !filters?.year &&
        !filters?.month &&
        (!filters?.status || filters.status === DEFAULT_HISTORY_STATUS);
      if (isBaseRequest) {
        setFullLeaveHistory(history);
      }
      setLeaveHistory(history);
    } catch (error) {
      console.error('Error fetching leave history:', error);
      toast.error('Failed to fetch leave history');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchLatestLeaveRequests();
    fetchLeaveHistory();
  }, [user]);

 
  const applyHistoryFilters = async () => {
    const statusParam =
      selectedStatus === "all" ? DEFAULT_HISTORY_STATUS : selectedStatus;
    setHasAppliedHistoryFilters(true);
    setHistoryPage(1)
    setAppliedHistoryFilters({
      year: selectedYear,
      month: selectedMonth,
      status: selectedStatus,
    });
    await fetchLeaveHistory({
      year: selectedYear !== "all" ? selectedYear : undefined,
      month: selectedMonth !== "all" ? selectedMonth : undefined,
      status: statusParam,
    });
  };

  const resetHistoryFilters = () => {
    setSelectedYear("all");
    setSelectedMonth("all");
    setSelectedStatus("all");
    setHasAppliedHistoryFilters(true);
    setHistoryPage(1)
    setAppliedHistoryFilters({
      year: "all",
      month: "all",
      status: "all",
    });
    if (fullLeaveHistory.length > 0) {
      setLeaveHistory(fullLeaveHistory);
    } else {
      fetchLeaveHistory({ status: DEFAULT_HISTORY_STATUS });
    }
  };

 
  useEffect(() => {
    if (!user?.staff_id) return;
    const intervalId = window.setInterval(() => {
      fetchLatestLeaveRequests();
    }, 60000);
    return () => window.clearInterval(intervalId);
  }, [user?.staff_id]);

  const formatISODate = (value: string) => {
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return value
    return d.toISOString().slice(0, 10)
  }

  const resolveDocumentUrl = (value: string | null | undefined) => {
    const raw = typeof value === "string" ? value.trim() : ""
    if (!raw) return null
    if (/^https?:\/\//i.test(raw)) return raw
    const apiOrigin = API_BASE_URL.replace(/\/api\/?$/, "")
    const prefix = raw.startsWith("/") ? "" : "/"
    return `${apiOrigin}${prefix}${raw}`
  }

  const openDocumentWithAuth = async (url: string | null) => {
    if (!url) return
    try {
      const token = tokenService.getAccessToken()
      if (!token) {
        window.open(url, "_blank", "noopener,noreferrer")
        return
      }
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      if (!response.ok) {
        window.open(url, "_blank", "noopener,noreferrer")
        return
      }
      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      window.open(objectUrl, "_blank", "noopener,noreferrer")
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000)
    } catch (error) {
      console.error("Failed to open document:", error)
      window.open(url, "_blank", "noopener,noreferrer")
    }
  }

  const openDeleteDialog = (request: LeaveRequest) => {
    setRequestPendingDelete(request)
    setDeleteDialogOpen(true)
  }

  const closeDeleteDialog = () => {
    if (deletingRequestId) return
    setDeleteDialogOpen(false)
    setRequestPendingDelete(null)
  }

 
  const executeDeleteRequest = async () => {
    if (!requestPendingDelete) return

    const targetId = requestPendingDelete.request_id
    setDeletingRequestId(targetId)
    try {
      const result = await leaveService.deleteLeaveRequest(targetId)
      if ("error" in result) {
        toast.error(result.error || "Unable to delete leave request.")
        return
      }

      setLeaveRequests((prev) =>
        prev.filter((leave) => leave.request_id !== targetId)
      )
      toast.success("Leave request deleted.")
      setDeleteDialogOpen(false)
      setRequestPendingDelete(null)
    } catch (error) {
      console.error("Delete leave request error:", error)
      toast.error("Failed to delete leave request. Please try again.")
    } finally {
      setDeletingRequestId(null)
    }
  }

  type ActionRequired = "Download Form" | "Upload Signed Form" | "Wait Approval" | null

  const getActionRequired = (request: LeaveRequest): ActionRequired => {
    const status = (request.status || "").toLowerCase()
    const finalized =
      Boolean(request.status_finalized_at) ||
      status.includes("approve") ||
      status.includes("reject")

    if (finalized) return null
    if (!request.printed_form_at) return "Download Form"
    if (!request.uploaded_proof_at) return "Upload Signed Form"
    return "Wait Approval"
  }

  const pendingLeaveRequests = useMemo(() => {
    return leaveRequests.filter((r) => {
      const status = (r.status || "").toLowerCase()
      return !(status.includes("approve") || status.includes("reject"))
    })
  }, [leaveRequests])

  const approvedRejectedHistory = useMemo(() => {
    return leaveHistory.filter((r) => {
      const status = (r.status || "").toLowerCase()
      return status.includes("approve") || status.includes("reject")
    })
  }, [leaveHistory])

  const totalHistoryPages = useMemo(() => {
    return Math.max(1, Math.ceil(approvedRejectedHistory.length / HISTORY_PAGE_SIZE))
  }, [approvedRejectedHistory.length, HISTORY_PAGE_SIZE])

  const paginatedHistory = useMemo(() => {
    const startIndex = (historyPage - 1) * HISTORY_PAGE_SIZE
    return approvedRejectedHistory.slice(startIndex, startIndex + HISTORY_PAGE_SIZE)
  }, [approvedRejectedHistory, historyPage, HISTORY_PAGE_SIZE])

  const historyPageItems = useMemo(() => {
    if (totalHistoryPages <= 5) {
      return Array.from({ length: totalHistoryPages }, (_, idx) => idx + 1)
    }

    const pages = new Set<number>([
      1,
      totalHistoryPages,
      historyPage - 1,
      historyPage,
      historyPage + 1,
    ])
    const sortedPages = Array.from(pages)
      .filter((page) => page >= 1 && page <= totalHistoryPages)
      .sort((a, b) => a - b)

    const items: Array<number | "ellipsis"> = []
    sortedPages.forEach((page, idx) => {
      const prev = sortedPages[idx - 1]
      if (prev !== undefined && page - prev > 1) {
        items.push("ellipsis")
      }
      items.push(page)
    })
    return items
  }, [historyPage, totalHistoryPages])

  useEffect(() => {
    if (historyPage > totalHistoryPages) {
      setHistoryPage(1)
    }
  }, [historyPage, totalHistoryPages])

  const yearOptions = useMemo(() => {
    const years = new Set<number>()
    const source = fullLeaveHistory.length > 0 ? fullLeaveHistory : leaveHistory
    source.forEach((request) => {
      if (!request.created_at) return
      const parsed = new Date(request.created_at)
      if (!Number.isNaN(parsed.getTime())) {
        years.add(parsed.getFullYear())
      }
    })
    return Array.from(years).sort((a, b) => b - a)
  }, [fullLeaveHistory, leaveHistory])

  const monthOptions = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const monthIndex = idx + 1
      const label = new Date(2000, idx, 1).toLocaleDateString("en-US", { month: "long" })
      return { value: String(monthIndex), label }
    })
  }, [])

  const exportColumns: ExportColumn[] = [
    { header: "Leave Type", accessorKey: "leave_type", cell: (value) => value || "Leave Request" },
    { header: "Start Date", accessorKey: "start_date", cell: (value) => (value ? formatISODate(value) : "") },
    { header: "End Date", accessorKey: "end_date", cell: (value) => (value ? formatISODate(value) : "") },
    { header: "Days", accessorKey: "total_days", cell: (value) => (value !== undefined ? String(value) : "") },
    { header: "Date Submitted", accessorKey: "created_at", cell: (value) => (value ? formatISODate(value) : "") },
    { header: "Status", accessorKey: "status" },
    { header: "Remarks", accessorKey: "remarks", cell: (value) => value || "" },
  ];

  const getExportHistoryData = (filters: LeaveHistoryExportFilters) => {
    const base = fullLeaveHistory.length > 0 ? fullLeaveHistory : leaveHistory;
    let filtered = [...base];

    if (filters.status === "all") {
      filtered = filtered.filter((request) => {
        const status = (request.status || "").toLowerCase();
        return status.includes("approve") || status.includes("reject");
      });
    } else {
      filtered = filtered.filter((request) => request.status === filters.status);
    }
    if (filters.year || filters.month) {
      filtered = filtered.filter((request) => {
        if (!request.created_at) return false;
        const parsed = new Date(request.created_at);
        if (Number.isNaN(parsed.getTime())) return false;
        if (filters.year && parsed.getFullYear() !== filters.year) return false;
        if (filters.month && parsed.getMonth() + 1 !== filters.month) return false;
        return true;
      });
    }

    return filtered;
  };

  const statusOptions = useMemo(() => {
    const defaults = ["Approved", "Rejected"];
    const statuses = new Set<string>(defaults);
    const source = fullLeaveHistory.length > 0 ? fullLeaveHistory : leaveHistory;
    source.forEach((request) => {
      if (request.status && request.status.toLowerCase() !== "pending") {
        statuses.add(request.status);
      }
    });
    return Array.from(statuses);
  }, [fullLeaveHistory, leaveHistory]);

  const hasActiveHistoryFilters = useMemo(() => {
    return (
      appliedHistoryFilters.year !== "all" ||
      appliedHistoryFilters.month !== "all" ||
      appliedHistoryFilters.status !== "all"
    )
  }, [appliedHistoryFilters])

  
  const primaryRequest = useMemo(() => {
    if (pendingLeaveRequests.length > 0) {
      return pendingLeaveRequests[0]
    }
    if (leaveRequests.length === 0) return null
    const sorted = [...leaveRequests].sort((a, b) => {
      const aTime = a.created_at ? new Date(a.created_at).getTime() : 0
      const bTime = b.created_at ? new Date(b.created_at).getTime() : 0
      return bTime - aTime
    })
    return sorted[0] ?? null
  }, [leaveRequests, pendingLeaveRequests])

  const isFinalized = useMemo(() => {
    if (!primaryRequest) return false
    const status = (primaryRequest.status || "").toLowerCase()
    return (
      Boolean(primaryRequest.status_finalized_at) ||
      status.includes("approve") ||
      status.includes("reject")
    )
  }, [primaryRequest])

  const globalActiveStep = useMemo(() => {
    if (!primaryRequest) return 0   
    if (isFinalized) return 4
    if (primaryRequest.uploaded_proof_at) return 3
    if (primaryRequest.printed_form_at) return 2
    return 1
  }, [isFinalized, primaryRequest])

  
  const FlowSteps: { label: string; stayPending?: boolean; tone?: "destructive" }[] = [
    { label: "Apply Leave" },
    { label: "Print Form" },
    { label: "Upload Proof" },
    /* [ORIGINAL - DO NOT DELETE YET]
    { label: "Wait Approval", stayPending: true },
    */
    // [MODIFIED] -> Rename status label per HR wording
    { label: "Checked by HR", stayPending: true },
    { label: "Completed" },
  ]

  const getFlowStepState = (idx: number) => {
    if (!primaryRequest) return idx === 0 ? "active" : "upcoming"
    if (idx < globalActiveStep) return "completed"
    if (idx === globalActiveStep) return "active"
    return "upcoming"
  }

  const flowBadgeClass = (
    state: "completed" | "active" | "upcoming",
    step: (typeof FlowSteps)[number]
  ) => {
    if (state === "completed" && step.stayPending && !isFinalized) state = "upcoming"

    if (state === "completed") return "bg-emerald-500/90 text-white border-transparent"
    if (state === "active") {
      if (step.tone === "destructive")
        return "bg-destructive text-destructive-foreground border-destructive shadow-sm"
      return "bg-primary text-primary-foreground border-primary shadow-sm"
    }
    return "bg-background text-muted-foreground border-border"
  }

  const flowLabelClass = (
    state: "completed" | "active" | "upcoming",
    step: (typeof FlowSteps)[number]
  ) => {
    if (state === "completed" && step.stayPending && !isFinalized) state = "upcoming"

    if (state === "completed") {
      if (step.tone === "destructive") return "text-destructive"
      return "text-emerald-600 dark:text-emerald-300"
    }
    if (state === "active") {
      if (step.tone === "destructive") return "text-destructive"
      return "text-foreground"
    }
    return "text-muted-foreground"
  }


  const statusBadgeClass = (statusRaw: string) => {
    const status = (statusRaw || "").toLowerCase()
    if (status.includes("approve"))
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
    if (status.includes("reject"))
      return "bg-destructive/15 text-destructive border-destructive/20"
    if (status.includes("pending"))
      return "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/20"
    return "bg-muted text-foreground border-border"
  }

  const MiniSteps = ["Applied", "Print", "Upload", "Status"] as const

  const getMiniStepIndex = (request: LeaveRequest) => {
    const status = (request.status || "").toLowerCase()
    const finalized =
      Boolean(request.status_finalized_at) ||
      status.includes("approve") ||
      status.includes("reject")
    if (finalized) return 3
    if (request.uploaded_proof_at) return 2
    if (request.printed_form_at) return 1
    return 0
  }

  const monthLabel = useMemo(() => {
    return new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })
  }, [])

  if (loading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader className="pb-2">
            <Skeleton className="h-6 w-56" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="py-10 text-center">
              <Skeleton className="mx-auto mb-4 h-12 w-12 rounded-full" />
              <Skeleton className="mx-auto mb-2 h-6 w-40" />
              <Skeleton className="mx-auto h-4 w-72" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <Skeleton className="h-6 w-56" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="py-10 text-center">
              <Skeleton className="mx-auto mb-4 h-12 w-12 rounded-full" />
              <Skeleton className="mx-auto mb-2 h-6 w-40" />
              <Skeleton className="mx-auto h-4 w-72" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ApplyLeaveModal
        open={applyLeaveOpen}
        onOpenChange={setApplyLeaveOpen}
        staffId={user?.staff_id || 0}
        onSuccess={fetchLatestLeaveRequests}
      />

      <EditLeaveModal
        open={editLeaveOpen}
        onOpenChange={setEditLeaveOpen}
        leave={editingLeave}
        onSuccess={fetchLatestLeaveRequests}
      />

      <ViewLeaveModal
        open={viewLeaveOpen}
        onOpenChange={setViewLeaveOpen}
        leave={viewingLeave}
        staffId={user?.staff_id || 0}
      />
      <UploadSignedFormDrawer
        open={uploadDrawerOpen}
        onOpenChange={setUploadDrawerOpen}
        requestId={uploadingRequestId}
        onUploaded={fetchLatestLeaveRequests}
      />
      {/* Today leave requests (new container) */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <FileText className="h-4 w-4" />
            Today Leave Requests
            <span className="text-xs font-normal text-muted-foreground">
              - {monthLabel}
            </span>
          </CardTitle>
        </CardHeader>

        <CardContent>
          {leaveRequests.length === 0 ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center py-8 text-center">
              <Clock className="mb-4 h-12 w-12 text-muted-foreground" />
              <h3 className="text-lg font-semibold">No Records Found</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                No leave requests found for {monthLabel}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {leaveRequests.slice(0, 5).map((request) => (
                <div
                  key={request.request_id}
                  className="rounded-xl border bg-card p-4 shadow-sm transition-colors hover:bg-muted/30"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {request.leave_type || "Leave Request"}{" "}
                        <span className="font-normal text-muted-foreground">
                          ({formatISODate(request.start_date)} to{" "}
                          {formatISODate(request.end_date)})
                        </span>
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">Days:</span>{" "}
                        {request.total_days}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn("border", statusBadgeClass(request.status))}
                      >
                        Status: {request.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Leave request workflow (existing container) */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg sm:text-xl">Leave Request</CardTitle>
              <p className="text-sm text-muted-foreground">
                Track your request progress and pending actions
              </p>
            </div>
            <Button
              onClick={() => {
                if (!user?.staff_id) {
                  toast.error("User not available")
                  return
                }
                setApplyLeaveOpen(true)
              }}
              className="sm:self-start"
            >
              Apply Leave
            </Button>
          </div>

          {/* Step tracker */}
          <div className="mt-3">
            <div className="relative">
              <div className="absolute left-0 right-0 top-4 h-px bg-border" />
              <div className="relative grid grid-cols-5 gap-2">
                {FlowSteps.map((step, idx) => {
                  const state = getFlowStepState(idx)

                  return (
                    <div key={step.label} className="flex flex-col items-center text-center">
                      <div
                        className={cn(
                          "z-10 flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                          flowBadgeClass(state, step)
                        )}
                        aria-label={`${idx + 1}. ${step.label}`}
                      >
                        {idx + 1}
                      </div>
                      <div
                        className={cn(
                          "mt-2 text-[10px] sm:text-xs font-semibold uppercase tracking-wide transition-colors",
                          flowLabelClass(state, step)
                        )}
                      >
                        {step.label}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Reminder */}
          <div className="rounded-lg border bg-muted/30 px-4 py-3">
            <div className="flex gap-2">
              <Info className="mt-0.5 h-4 w-4 text-primary" />
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Reminder:</span>{" "}
                After applying, print your form from the View button, sign it, upload
                the scanned copy, and wait for admin approval.
              </p>
            </div>
          </div>

          {/* Pending requests */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Pending Requests</h3>
            </div>

            {pendingLeaveRequests.length === 0 ? (
              <div className="text-center py-8">
                <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Records Found</h3>
                <p className="text-sm text-muted-foreground">
                  You don&apos;t have any leave requests to show yet.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingLeaveRequests.map((request) => {
                  const actionRequired = getActionRequired(request)
                  const miniIdx = getMiniStepIndex(request)

                  return (
                    <div
                      key={request.request_id}
                      className="rounded-xl border bg-card p-4 shadow-sm transition-colors hover:bg-muted/30"
                    >
                      {/* Mini progress */}
                      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                        {MiniSteps.map((label, idx) => {
                          const done = idx < miniIdx
                          const active = idx === miniIdx

                          return (
                            <React.Fragment key={label}>
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "inline-flex h-3 w-3 rounded-full border",
                                    done || active
                                      ? "bg-primary border-primary"
                                      : "bg-background border-border"
                                  )}
                                  aria-hidden="true"
                                />
                                <span
                                  className={cn(
                                    active ? "text-foreground font-medium" : ""
                                  )}
                                >
                                  {label}
                                </span>
                              </div>
                              {idx !== MiniSteps.length - 1 && (
                                <span className="mx-1 select-none">→</span>
                              )}
                            </React.Fragment>
                          )
                        })}
                      </div>

                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold">
                              {request.leave_type || "Leave Request"}{" "}
                              <span className="font-normal text-muted-foreground">
                                ({formatISODate(request.start_date)} to{" "}
                                {formatISODate(request.end_date)})
                              </span>
                            </p>

                            <Badge
                              variant="outline"
                              className={cn("border", statusBadgeClass(request.status))}
                            >
                              Status: {request.status}
                            </Badge>

                            {actionRequired && (
                              <Badge
                                variant="secondary"
                                className="gap-1 bg-primary/10 text-primary hover:bg-primary/15"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                Action Required: {actionRequired}
                              </Badge>
                            )}
                          </div>

                          <div className="mt-2 text-sm text-muted-foreground">
                            <span className="font-medium text-foreground">Days:</span>{" "}
                            {request.total_days}
                            {request.reason ? (
                              <>
                                <span className="mx-2 text-border">•</span>
                                <span className="font-medium text-foreground">
                                  Reason:
                                </span>{" "}
                                {request.reason}
                              </>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="View request"
                                onClick={() => {
                                  setViewingLeave(request)
                                  setViewLeaveOpen(true)
                                }}
                              >
                                <Eye />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent sideOffset={6}>View</TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Edit request"
                                disabled={(request.status || "").toLowerCase().includes("approved")}
                                onClick={() => {
                                  setEditingLeave(request)
                                  setEditLeaveOpen(true)
                                }}
                              >
                                <Pencil />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent sideOffset={6}>Edit</TooltipContent>
                          </Tooltip>

                          {(request.status || "").toLowerCase() === "pending" && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label="Delete request"
                                  disabled={deletingRequestId === request.request_id}
                                  onClick={() => openDeleteDialog(request)}
                                >
                                  <Trash2
                                    className={cn(
                                      "text-destructive",
                                      deletingRequestId === request.request_id ? "opacity-50" : ""
                                    )}
                                  />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent sideOffset={6}>Delete</TooltipContent>
                            </Tooltip>
                          )}

                          <Button
                            size="sm"
                            className="gap-2"
                            onClick={() => {
                              setUploadingRequestId(request.request_id)
                              setUploadDrawerOpen(true)
                            }}
                          >
                            <Upload className="h-4 w-4" />
                            Upload
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Leave history */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <Clock className="h-4 w-4" />
              Leave History
            </CardTitle>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setExportModalOpen(true)}>
              <Download className="h-4 w-4" />
              Export PDF
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {historyLoading ? (
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                <div className="space-y-2">
                  <Label htmlFor="staff-history-year">Year</Label>
                  <Select value={selectedYear} onValueChange={setSelectedYear}>
                    <SelectTrigger id="staff-history-year" className="w-full">
                      <SelectValue placeholder="All Years" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Years</SelectItem>
                      {yearOptions.map((year) => (
                        <SelectItem key={year} value={String(year)}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="staff-history-month">Month</Label>
                  <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                    <SelectTrigger id="staff-history-month" className="w-full">
                      <SelectValue placeholder="All Months" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Months</SelectItem>
                      {monthOptions.map((month) => (
                        <SelectItem key={month.value} value={month.value}>
                          {month.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="staff-history-status">Status</Label>
                  <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                    <SelectTrigger id="staff-history-status" className="w-full">
                      <SelectValue placeholder="All Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Approved & Rejected</SelectItem>
                      <SelectItem value="Approved">Approved</SelectItem>
                      <SelectItem value="Rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button
                    type="button"
                    className="w-full"
                    onClick={applyHistoryFilters}
                  >
                    Apply Filters
                  </Button>
                </div>

                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={resetHistoryFilters}
                    disabled={
                      selectedYear === "all" &&
                      selectedMonth === "all" &&
                      selectedStatus === "all"
                    }
                  >
                    Reset Filters
                  </Button>
                </div>
              </div>

              {approvedRejectedHistory.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  {hasActiveHistoryFilters ? (
                    <>
                      <h3 className="text-lg font-semibold mb-2">No records match the filter</h3>
                      <p className="text-sm text-muted-foreground">
                        Try a different month or year.
                      </p>
                    </>
                  ) : (
                    <>
                      <h3 className="text-lg font-semibold mb-2">No leave history yet</h3>
                      <p className="text-sm text-muted-foreground">
                        Approved or rejected requests will appear here.
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-xs uppercase text-muted-foreground">
                      <tr className="border-b">
                        <th className="py-2 text-left font-medium">Leave Type</th>
                        <th className="py-2 text-left font-medium">Start Date</th>
                        <th className="py-2 text-left font-medium">End Date</th>
                        <th className="py-2 text-left font-medium">Days</th>
                        <th className="py-2 text-left font-medium">Date Submitted</th>
                        { /* [ORIGINAL - DO NOT DELETE YET]
                        <th className="py-2 text-left font-medium">Form & Attachment</th>
                        */ }
                        { /* [MODIFIED] -> Split form and attachment into separate columns */ }
                        <th className="py-2 text-left font-medium">Form</th>
                        <th className="py-2 text-left font-medium">Attachment</th>
                        <th className="py-2 text-left font-medium">Status</th>
                        <th className="py-2 text-left font-medium">Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedHistory.map((request) => (
                        <tr key={request.request_id} className="border-b last:border-b-0">
                          <td className="py-3">
                            {request.leave_type || "Leave Request"}
                          </td>
                          <td className="py-3">{formatISODate(request.start_date)}</td>
                          <td className="py-3">{formatISODate(request.end_date)}</td>
                          <td className="py-3">{request.total_days}</td>
                          <td className="py-3">{formatISODate(request.created_at)}</td>
                          <td className="py-3">
                            {(() => {
                              const formUrl = resolveDocumentUrl(request.scanned_form)
                              if (!formUrl) {
                                return <span className="text-muted-foreground">Not Uploaded</span>
                              }
                              return (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openDocumentWithAuth(formUrl)}
                                >
                                  View Form
                                </Button>
                              )
                            })()}
                          </td>
                          <td className="py-3">
                            {(() => {
                              const attachmentUrl = resolveDocumentUrl(request.attachment)
                              if (!attachmentUrl) {
                                return <span className="text-muted-foreground">Not Uploaded</span>
                              }
                              return (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openDocumentWithAuth(attachmentUrl)}
                                >
                                  View Attachment
                                </Button>
                              )
                            })()}
                          </td>
                          <td className="py-3">
                            <Badge
                              variant="outline"
                              className={cn("border", statusBadgeClass(request.status))}
                            >
                              {request.status}
                            </Badge>
                          </td>
                          <td className="py-3 whitespace-pre-wrap">
                            {request.remarks?.trim() ? request.remarks : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {approvedRejectedHistory.length > HISTORY_PAGE_SIZE && (
                <Pagination className="pt-2">
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href="#"
                        onClick={(event) => {
                          event.preventDefault()
                          setHistoryPage((prev) => Math.max(1, prev - 1))
                        }}
                        aria-disabled={historyPage === 1}
                        className={historyPage === 1 ? "pointer-events-none opacity-50" : ""}
                      />
                    </PaginationItem>
                    {historyPageItems.map((item, idx) => {
                      if (item === "ellipsis") {
                        return (
                          <PaginationItem key={`ellipsis-${idx}`}>
                            <PaginationEllipsis />
                          </PaginationItem>
                        )
                      }
                      return (
                        <PaginationItem key={item}>
                          <PaginationLink
                            href="#"
                            isActive={item === historyPage}
                            onClick={(event) => {
                              event.preventDefault()
                              setHistoryPage(item)
                            }}
                          >
                            {item}
                          </PaginationLink>
                        </PaginationItem>
                      )
                    })}
                    <PaginationItem>
                      <PaginationNext
                        href="#"
                        onClick={(event) => {
                          event.preventDefault()
                          setHistoryPage((prev) => Math.min(totalHistoryPages, prev + 1))
                        }}
                        aria-disabled={historyPage === totalHistoryPages}
                        className={historyPage === totalHistoryPages ? "pointer-events-none opacity-50" : ""}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <LeaveHistoryExportModal
        open={exportModalOpen}
        onOpenChange={setExportModalOpen}
        role="staff"
        yearOptions={yearOptions}
        monthOptions={monthOptions}
        statusOptions={statusOptions}
        onApplyFilters={getExportHistoryData}
        onExport={(data, filters) => {
          const companyName = data[0]?.company_name || "Company";
          exportLeaveHistoryToPDF(
            data,
            exportColumns,
            "Leave History Report",
            `leave-history-${filters.year}`,
            companyName,
            {
              year: filters.year,
              month: filters.month,
              status: filters.status,
              companyName,
            }
          );
        }}
      />

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(next) => {
          if (!next) {
            closeDeleteDialog()
          } else {
            setDeleteDialogOpen(true)
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this leave request? This action cannot
              be undone.
            </DialogDescription>
          </DialogHeader>

          {requestPendingDelete && (
            <div className="rounded-md bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                {requestPendingDelete.leave_type || "Leave Request"}
              </p>
              <p>
                {formatISODate(requestPendingDelete.start_date)} to{" "}
                {formatISODate(requestPendingDelete.end_date)}
              </p>
              <p>Total Days: {requestPendingDelete.total_days}</p>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeDeleteDialog}
              disabled={Boolean(deletingRequestId)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={executeDeleteRequest}
              disabled={!requestPendingDelete || Boolean(deletingRequestId)}
            >
              {deletingRequestId ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LatestLeave;

