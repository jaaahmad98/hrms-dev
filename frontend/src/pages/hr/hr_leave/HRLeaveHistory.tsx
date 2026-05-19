import React, { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Label } from '../../../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { DataTable } from '../../../components/ui/data-table';
import { Skeleton } from '../../../components/ui/skeleton';
import { type LeaveRequest } from '../../../services/leave';
import { type HRLeaveManagementProps } from './types';
import { userService } from '../../../services/user';
import { createLeaveRequestColumns } from '../../admin/admin_leave/LeaveRequestColumns';
import { filterLeaveHistoryRequests, getRecentMonthOptions } from '../../../utils/leaveHistoryFilters';
import { toast } from 'sonner';
import { Download } from 'lucide-react';
import LeaveHistoryExportModal, { type LeaveHistoryExportFilters } from '../../../components/leave/LeaveHistoryExportModal';
import { exportLeaveHistoryToPDF, type ExportColumn } from '../../../utils/exportUtils';
import { format } from 'date-fns';

interface HRLeaveHistoryProps extends HRLeaveManagementProps {
  onViewDetails: (request: LeaveRequest) => void;
  isLoading?: boolean;
  companyId: number;
  onApplyStatus?: (status: string, companyId: number) => Promise<LeaveRequest[]>;
  onResetFilters?: (companyId: number) => LeaveRequest[];
}

interface StaffOption {
  id: number;
  name: string;
}

const HRLeaveHistory: React.FC<HRLeaveHistoryProps> = ({
  leaveRequests,
  onViewDetails,
  isLoading = false,
  companyId,
  onApplyStatus,
  onResetFilters,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedStaff, setSelectedStaff] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [filteredResults, setFilteredResults] = useState<LeaveRequest[]>([]);
  const [hasAppliedFilters, setHasAppliedFilters] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Fetch staff from API for HR's company
  useEffect(() => {
    const fetchStaff = async () => {
      setLoadingStaff(true);
      try {
        const result = await userService.listUsersByCompany(companyId, 1, 1000);
        
        if (result.error) {
          toast.error(result.error);
          setStaffList([]);
          return;
        }

        if (result.users) {
          // Get unique staff names from leave requests
          const leaveRequestStaffNames = new Set(
            leaveRequests
              .map((req) => req.staff_name)
              .filter((name): name is string => name !== undefined && name !== null)
          );

          // Create staff list - use names from leave requests (which have full names)
          // and also include usernames from API for staff that might not have leave requests
          const staffMap = new Map<string, StaffOption>();
          
          // First, add all staff names from leave requests (these have proper full names)
          leaveRequestStaffNames.forEach((staffName) => {
            staffMap.set(staffName, {
              id: 0, // We'll try to match with API users
              name: staffName,
            });
          });
          
          // Try to match API users with leave request names by username
          result.users.forEach((user) => {
            const matchingName = Array.from(leaveRequestStaffNames).find((name) =>
              name.toLowerCase().includes(user.staff.username.toLowerCase()) ||
              user.staff.username.toLowerCase().includes(name.toLowerCase().split(' ')[0])
            );
            
            if (matchingName) {
              // Update with actual staff ID
              const existing = staffMap.get(matchingName);
              if (existing) {
                existing.id = user.staff.id;
              }
            } else {
              // Add username if not in leave requests
              staffMap.set(user.staff.username, {
                id: user.staff.id,
                name: user.staff.username,
              });
            }
          });
          
          const staff = Array.from(staffMap.values()).sort((a, b) => 
            a.name.localeCompare(b.name)
          );
          
          setStaffList(staff);
        }
      } catch (error) {
        console.error('Error fetching staff:', error);
        toast.error('Failed to fetch staff list');
        setStaffList([]);
      } finally {
        setLoadingStaff(false);
      }
    };

    fetchStaff();
  }, [companyId, leaveRequests]);

  const monthOptions = getRecentMonthOptions();
  const exportMonthOptions = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const monthIndex = idx + 1;
      const label = new Date(2000, idx, 1).toLocaleDateString("en-US", { month: "long" });
      return { value: String(monthIndex), label };
    });
  }, []);

  const yearOptions = useMemo(() => {
    const years = new Set<number>();
    leaveRequests.forEach((request) => {
      if (!request.created_at) return;
      const parsed = new Date(request.created_at);
      if (!Number.isNaN(parsed.getTime())) {
        years.add(parsed.getFullYear());
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [leaveRequests]);

  const exportColumns: ExportColumn[] = [
    { header: "Staff Name", accessorKey: "staff_name", cell: (value) => value || "N/A" },
    { header: "Leave Type", accessorKey: "leave_type_name", cell: (value) => value || "N/A" },
    { header: "Start Date", accessorKey: "start_date", cell: (value) => (value ? format(new Date(value), "MMM dd, yyyy") : "") },
    { header: "End Date", accessorKey: "end_date", cell: (value) => (value ? format(new Date(value), "MMM dd, yyyy") : "") },
    { header: "Days", accessorKey: "total_days", cell: (value) => (value !== undefined ? String(value) : "") },
    { header: "Remarks", accessorKey: "remarks", cell: (value) => value || "" },
    { header: "Status", accessorKey: "status" },
  ];

  const getExportHistoryData = (filters: LeaveHistoryExportFilters) => {
    let filtered = [...leaveRequests];

    if (filters.status === "all") {
      filtered = filtered.filter((request) => {
        const status = (request.status || "").toLowerCase();
        return status.includes("approve") || status.includes("reject");
      });
    } else {
      filtered = filtered.filter((request) => request.status === filters.status);
    }
    filtered = filterLeaveHistoryRequests(filtered, {
      year: filters.year,
      month: filters.month,
      staffName: filters.staffName,
    });

    return filtered;
  };

  const statusOptions = useMemo(() => {
    const defaults = ["Approved", "Rejected"];
    const statuses = new Set<string>(defaults);
    leaveRequests.forEach((request) => {
      if (request.status && request.status.toLowerCase() !== "pending") {
        statuses.add(request.status);
      }
    });
    return Array.from(statuses);
  }, [leaveRequests]);

  const applyFilters = async () => {
    const baseRequests =
      selectedStatus === 'all'
        ? onResetFilters?.(companyId) ?? leaveRequests
        : (await onApplyStatus?.(selectedStatus, companyId)) ?? leaveRequests;

    const filtered = filterLeaveHistoryRequests(baseRequests, {
      monthValue: selectedMonth,
      staffName: selectedStaff,
    });

    setFilteredResults(filtered);
    setHasAppliedFilters(true);
  };

  const resetFilters = () => {
    setSelectedMonth('all');
    setSelectedStaff('all');
    setSelectedStatus('all');
    const baseRequests = onResetFilters?.(companyId) ?? leaveRequests;
    const filtered = filterLeaveHistoryRequests(baseRequests, {
      monthValue: 'all',
      staffName: 'all',
    });
    setFilteredResults(filtered);
    setHasAppliedFilters(true);
  };

  return (
    <Card>
      <CardHeader>
        { /* [ORIGINAL - DO NOT DELETE YET]
        <CardTitle>Leave History</CardTitle>
        */ }
        { /* [MODIFIED] -> Add Export PDF action in history header */ }
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Leave History</CardTitle>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setExportModalOpen(true)}>
            <Download className="h-4 w-4" />
            Export PDF
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-2">
              <Label htmlFor="hr-history-month">Month</Label>
              <Select
                value={selectedMonth}
                onValueChange={setSelectedMonth}
              >
                <SelectTrigger id="hr-history-month" className="w-full">
                  <SelectValue placeholder="Select Month" />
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
              <Label htmlFor="hr-history-staff">Staff</Label>
              <Select
                value={selectedStaff}
                onValueChange={setSelectedStaff}
                disabled={loadingStaff}
              >
                <SelectTrigger id="hr-history-staff" className="w-full">
                  <SelectValue placeholder={loadingStaff ? "Loading..." : "Select Staff"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Staff</SelectItem>
                  {staffList.length > 0 ? (
                    staffList.map((staff) => (
                      <SelectItem key={staff.id} value={staff.name}>
                        {staff.name}
                      </SelectItem>
                    ))
                  ) : !loadingStaff ? (
                    <SelectItem value="none" disabled>
                      No staff available
                    </SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="hr-history-status">Status</Label>
              <Select
                value={selectedStatus}
                onValueChange={setSelectedStatus}
              >
                <SelectTrigger id="hr-history-status" className="w-full">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Approved & Rejected</SelectItem>
                  <SelectItem value="Approved">Approved</SelectItem>
                  <SelectItem value="Rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2 flex items-end">
              <Button 
                onClick={applyFilters} 
                className="w-full"
                variant="default"
              >
                Apply Filter
              </Button>
            </div>

            <div className="space-y-2 flex items-end">
              <Button
                onClick={resetFilters}
                className="w-full"
                variant="outline"
                disabled={
                  selectedMonth === 'all' &&
                  selectedStaff === 'all' &&
                  selectedStatus === 'all'
                }
              >
                Reset Filters
              </Button>
            </div>
          </div>

          {/* Results Table */}
          {hasAppliedFilters && (
            <div className="mt-6">
              {isLoading ? (
                <div className="space-y-2">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : filteredResults.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-center">
                  <p className="text-muted-foreground text-lg">No results found</p>
                </div>
              ) : (
                <DataTable 
                  columns={createLeaveRequestColumns({ onViewDetails })} 
                  data={filteredResults} 
                />
              )}
            </div>
          )}
        </div>
      </CardContent>
      <LeaveHistoryExportModal
        open={exportModalOpen}
        onOpenChange={setExportModalOpen}
        role="hr"
        yearOptions={yearOptions}
        monthOptions={exportMonthOptions}
        statusOptions={statusOptions}
        staffOptions={staffList}
        onApplyFilters={getExportHistoryData}
        onExport={(data, filters) => {
          const companyName = data[0]?.company_name || leaveRequests[0]?.company_name || "Company";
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
              staffName: filters.staffName,
              companyName,
            }
          );
        }}
      />
    </Card>
  );
};

export default HRLeaveHistory;

