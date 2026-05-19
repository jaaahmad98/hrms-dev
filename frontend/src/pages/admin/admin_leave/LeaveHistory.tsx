import React, { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Label } from '../../../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { DataTable } from '../../../components/ui/data-table';
import { Skeleton } from '../../../components/ui/skeleton';
import { type LeaveRequest } from '../../../services/leave';
import { type LeaveManagementProps } from './types';
import { userService } from '../../../services/user';
import { createLeaveRequestColumns } from './LeaveRequestColumns';
import { filterLeaveHistoryRequests, getRecentMonthOptions } from '../../../utils/leaveHistoryFilters';
import { toast } from 'sonner';
import { Download } from 'lucide-react';
import LeaveHistoryExportModal, { type LeaveHistoryExportFilters } from '../../../components/leave/LeaveHistoryExportModal';
import { exportLeaveHistoryToPDF, type ExportColumn } from '../../../utils/exportUtils';
import { format } from 'date-fns';

interface LeaveHistoryProps extends LeaveManagementProps {
  onViewDetails: (request: LeaveRequest) => void;
  isLoading?: boolean;
  onApplyStatus?: (status: string, companyId: number | null) => Promise<LeaveRequest[]>;
  onResetFilters?: (companyId: number | null) => LeaveRequest[];
}

interface StaffOption {
  id: number;
  name: string;
}

const LeaveHistory: React.FC<LeaveHistoryProps> = ({
  leaveRequests,
  companies,
  onViewDetails,
  isLoading = false,
  onApplyStatus,
  onResetFilters,
}) => {
  const [selectedCompany, setSelectedCompany] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedStaff, setSelectedStaff] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [filteredResults, setFilteredResults] = useState<LeaveRequest[]>([]);
  const [hasAppliedFilters, setHasAppliedFilters] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Fetch staff from API when company is selected
  useEffect(() => {
    const fetchStaff = async () => {
      if (selectedCompany === null) {
        setStaffList([]);
        setSelectedStaff('all');
        return;
      }

      setLoadingStaff(true);
      try {
        const result = await userService.listUsersByCompany(selectedCompany, 1, 1000);
        
        if (result.error) {
          toast.error(result.error);
          setStaffList([]);
          return;
        }

        if (result.users) {
          // Get unique staff names from leave requests for this company
          const company = companies.find((c) => c.id === selectedCompany);
          const leaveRequestStaffNames = new Set(
            leaveRequests
              .filter((req) => company && req.company_name === company.company_name)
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
  }, [selectedCompany, companies, leaveRequests]);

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
    { header: "Company", accessorKey: "company_name", cell: (value) => value || "N/A" },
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

    if (filters.companyId) {
      const company = companies.find((c) => c.id === filters.companyId);
      if (company) {
        filtered = filtered.filter((request) => request.company_name === company.company_name);
      }
    }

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

  const loadStaffOptions = async (companyId: number): Promise<StaffOption[]> => {
    const result = await userService.listUsersByCompany(companyId, 1, 1000);
    if (result.error || !result.users) {
      toast.error(result.error || "Failed to fetch staff list");
      return [];
    }

    const company = companies.find((c) => c.id === companyId);
    const leaveRequestStaffNames = new Set(
      leaveRequests
        .filter((req) => company && req.company_name === company.company_name)
        .map((req) => req.staff_name)
        .filter((name): name is string => name !== undefined && name !== null)
    );

    const staffMap = new Map<string, StaffOption>();
    leaveRequestStaffNames.forEach((staffName) => {
      staffMap.set(staffName, { id: 0, name: staffName });
    });

    result.users.forEach((user) => {
      const matchingName = Array.from(leaveRequestStaffNames).find((name) =>
        name.toLowerCase().includes(user.staff.username.toLowerCase()) ||
        user.staff.username.toLowerCase().includes(name.toLowerCase().split(' ')[0])
      );

      if (matchingName) {
        const existing = staffMap.get(matchingName);
        if (existing) {
          existing.id = user.staff.id;
        }
      } else {
        staffMap.set(user.staff.username, {
          id: user.staff.id,
          name: user.staff.username,
        });
      }
    });

    return Array.from(staffMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  };

  const applyFilters = async () => {
    const baseRequests =
      selectedStatus === 'all'
        ? onResetFilters?.(selectedCompany) ?? leaveRequests
        : (await onApplyStatus?.(selectedStatus, selectedCompany)) ?? leaveRequests;

    let filtered = filterLeaveHistoryRequests(baseRequests, {
      monthValue: selectedMonth,
      staffName: selectedStaff,
    });

    // Company filter
    if (selectedCompany !== null) {
      const company = companies.find((c) => c.id === selectedCompany);
      if (company) {
        filtered = filtered.filter((request) => request.company_name === company.company_name);
      }
    }

    setFilteredResults(filtered);
    setHasAppliedFilters(true);
  };

  const resetFilters = () => {
    setSelectedCompany(null);
    setSelectedMonth('all');
    setSelectedStaff('all');
    setSelectedStatus('all');
    const baseRequests = onResetFilters?.(null) ?? leaveRequests;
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
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-2">
              <Label htmlFor="history-company">Company</Label>
              <Select
                value={selectedCompany?.toString() || 'all'}
                onValueChange={(value) => {
                  setSelectedCompany(value === 'all' ? null : parseInt(value));
                  // Reset staff selection when company changes
                  setSelectedStaff('all');
                }}
              >
                <SelectTrigger id="history-company" className="w-full">
                  <SelectValue placeholder="All Companies" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Companies</SelectItem>
                  {companies.map((company) => (
                    <SelectItem key={company.id} value={company.id.toString()}>
                      {company.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="history-month">Month</Label>
              <Select
                value={selectedMonth}
                onValueChange={setSelectedMonth}
              >
                <SelectTrigger id="history-month" className="w-full">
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
              <Label htmlFor="history-staff">Staff</Label>
              <Select
                value={selectedStaff}
                onValueChange={setSelectedStaff}
                disabled={selectedCompany === null || loadingStaff}
              >
                <SelectTrigger id="history-staff" className="w-full">
                  <SelectValue placeholder={loadingStaff ? "Loading..." : selectedCompany === null ? "Select Company First" : "Select Staff"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Staff</SelectItem>
                  {staffList.length > 0 ? (
                    staffList.map((staff) => (
                      <SelectItem key={staff.id} value={staff.name}>
                        {staff.name}
                      </SelectItem>
                    ))
                  ) : selectedCompany !== null && !loadingStaff ? (
                    <SelectItem value="none" disabled>
                      No staff available
                    </SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="history-status">Status</Label>
              <Select
                value={selectedStatus}
                onValueChange={setSelectedStatus}
              >
                <SelectTrigger id="history-status" className="w-full">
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
                  selectedCompany === null &&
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
        role="admin"
        yearOptions={yearOptions}
        monthOptions={exportMonthOptions}
        statusOptions={statusOptions}
        staffOptions={staffList}
        companyOptions={companies.map((company) => ({
          id: company.id,
          name: company.company_name,
        }))}
        onLoadStaffOptions={loadStaffOptions}
        onApplyFilters={getExportHistoryData}
        onExport={(data, filters) => {
          const selectedCompany =
            filters.companyId !== undefined && filters.companyId !== null
              ? companies.find((company) => company.id === filters.companyId)
              : null;
          const companyName = selectedCompany?.company_name || "All Companies";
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

export default LeaveHistory;

