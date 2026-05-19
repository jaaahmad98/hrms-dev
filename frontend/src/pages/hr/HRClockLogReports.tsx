import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Label } from '../../components/ui/label';
import { Skeleton } from '../../components/ui/skeleton';
import { DataTable } from '../../components/ui/data-table';
import { useAttendanceTableColumns } from '../../components/staff/AttendanceTableColumns';
import { AttendanceTableSkeleton } from '../../components/staff/AttendanceTableSkeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';
import { PageHeader } from '../../components/ui/page-header';
import {
  Calendar,
  Clock,
  User,
  Filter,
  Download,
  CheckCircle,
  FileText,
  FileSpreadsheet,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { attendanceService, type AttendanceRecord } from '../../services/attendance';
import { userService } from '../../services/user';
import { companyService } from '../../services/company';
import { toast } from 'sonner';
import type { ExportColumn } from '../../utils/exportUtils';
import {
  exportAttendanceCSV,
  exportAttendancePDF,
  exportCompanyAttendanceCSV,
  exportCompanyAttendancePDF,
} from '../../utils/attendanceExportUtils';

interface ClockLogStaff {
  id: number;
  username: string;
  role: string;
  profile: { companyFK: number; staff_id: number };
}

interface HRClockLogReportsProps {
  user: {
    type: 'hr';
    profile: { companyFK: number };
  };
}

const monthOptions = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

const HRClockLogReports: React.FC<HRClockLogReportsProps> = ({ user }) => {
  const [users, setUsers] = useState<ClockLogStaff[]>([]);
  const [selectedUser, setSelectedUser] = useState<ClockLogStaff | null>(null);
  const [clockLogs, setClockLogs] = useState<AttendanceRecord[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [totalRecords, setTotalRecords] = useState(0);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [hasAppliedFilter, setHasAppliedFilter] = useState(false);
  const [companyData, setCompanyData] = useState<any>(null);

  const tableLoading = useDelayedLoading({ delay: 800 });
  const cardsLoading = useDelayedLoading({ delay: 800 });

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);

  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    {
      header: 'Date',
      accessorKey: 'clock_in_time',
      cell: (value: any) => new Date(value).toLocaleDateString(),
    },
    {
      header: 'Clock In',
      accessorKey: 'clock_in_time',
      cell: (value: any) => new Date(value).toLocaleTimeString(),
    },
    {
      header: 'Clock Out',
      accessorKey: 'clock_out_time',
      cell: (value: any) => (value ? new Date(value).toLocaleTimeString() : 'N/A'),
    },
    { header: 'Total Hours', accessorKey: 'total_hours', cell: (value: any) => value || 'N/A' },
    { header: 'Location', accessorKey: 'location_name', cell: (value: any) => value || 'N/A' },
    { header: 'Status', accessorKey: 'status' },
    { header: 'Notes', accessorKey: 'notes', cell: (value: any) => value || 'N/A' },
  ];

  const { columns } = useAttendanceTableColumns();

  useEffect(() => {
    loadUsers();
    loadCompany();
  }, []);

  useEffect(() => {
    if (!selectedUser) {
      setClockLogs([]);
      setTotalRecords(0);
      setHasAppliedFilter(false);
    } else {
      setHasAppliedFilter(false);
    }
  }, [selectedUser]);

  const loadCompany = async () => {
    try {
      const result = await companyService.getCompany(user.profile.companyFK);
      if (!('error' in result)) {
        setCompanyData(result.company);
      }
    } catch (error) {
      console.error('Failed to load company info:', error);
    }
  };

  const loadUsers = async () => {
    try {
      setIsLoadingUsers(true);
      const result = await userService.listUsersByCompany(user.profile.companyFK, 1, 1000);
      if (result.error) {
        toast.error(`Failed to load users: ${result.error}`);
        return;
      }
      const transformed: ClockLogStaff[] =
        result.users?.map((detailed) => ({
          id: detailed.staff.id,
          username: detailed.staff.username,
          role: detailed.staff.role_name,
          profile: { companyFK: user.profile.companyFK, staff_id: detailed.staff.id },
        })) || [];
      const employees = transformed.filter((u) => {
        const role = u.role?.toLowerCase();
        return role === 'employee' || role === 'staff';
      });
      setUsers(employees);
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Failed to load users');
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const fetchClockLogs = async () => {
    if (!selectedUser) {
      setClockLogs([]);
      setTotalRecords(0);
      return;
    }

    try {
      const startTime = Date.now();
      const result = await attendanceService.getClockLogsByMonthYear(
        selectedUser.id,
        selectedMonth,
        selectedYear
      );
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 800 - elapsed);
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }

      if (result.error) {
        toast.error(result.error);
        tableLoading.stopLoading();
        cardsLoading.stopLoading();
        return;
      }

      const filtered = (result.clockLogs || []).filter((log) => {
        const d = new Date(log.clock_in_time);
        const m = d.getUTCMonth() + 1;
        const y = d.getUTCFullYear();
        return m === selectedMonth && y === selectedYear;
      });
      setClockLogs(filtered);
      setTotalRecords(filtered.length);
    } catch (error) {
      console.error('Fetch clock logs error:', error);
      toast.error('Failed to fetch clock log records');
    } finally {
      tableLoading.stopLoading();
      cardsLoading.stopLoading();
    }
  };

  const handleUserChange = (userId: string) => {
    const found = users.find((u) => u.id.toString() === userId);
    setSelectedUser(found || null);
  };

  const handleApplyFilter = async () => {
    if (!selectedUser) return;
    tableLoading.startLoading();
    cardsLoading.startLoading();
    await new Promise((resolve) => setTimeout(resolve, 100));
    await fetchClockLogs();
    setHasAppliedFilter(true);
  };

  const handleExportCSV = () => {
    if (!selectedUser || !companyData) return;
    const [firstName, ...rest] = (selectedUser.username || '').trim().split(/\s+/);
    const exportUser = {
      id: selectedUser.id,
      username: selectedUser.username,
      role: selectedUser.role,
      first_name: firstName || '',
      last_name: rest.join(' ') || '',
      staff: {
        staff_id: String(selectedUser.profile.staff_id),
      },
    };
    exportAttendanceCSV({
      user: exportUser,
      company: companyData,
      clockLogs,
      selectedMonth,
      selectedYear,
      monthOptions,
    });
    toast.success('CSV file exported successfully');
  };

  const handleExportPDF = () => {
    if (!selectedUser || !companyData) return;
    try {
      const [firstName, ...rest] = (selectedUser.username || '').trim().split(/\s+/);
      const exportUser = {
        id: selectedUser.id,
        username: selectedUser.username,
        role: selectedUser.role,
        first_name: firstName || '',
        last_name: rest.join(' ') || '',
        staff: {
          staff_id: String(selectedUser.profile.staff_id),
        },
      };
      exportAttendancePDF({
        user: exportUser,
        company: companyData,
        clockLogs,
        selectedMonth,
        selectedYear,
        monthOptions,
      });
      toast.success('PDF file exported successfully');
    } catch (error) {
      console.error('PDF export error:', error);
      toast.error('Failed to export PDF');
    }
  };

  const handleBulkExportCSV = async () => {
    if (!companyData) {
      toast.error('Company info not loaded yet');
      return;
    }
    try {
      toast.loading('Generating bulk CSV report...', { id: 'bulk-csv' });
      const result = await attendanceService.getCompanyAttendanceData(
        user.profile.companyFK,
        selectedMonth,
        selectedYear
      );
      if (result.error) {
        toast.error(result.error, { id: 'bulk-csv' });
        return;
      }
      await exportCompanyAttendanceCSV({
        company: companyData,
        attendanceData: result.attendanceData || {},
        staffNames: (result as any).staffNames || {},
        selectedMonth,
        selectedYear,
        monthOptions,
      });
      toast.success('Bulk CSV exported successfully', { id: 'bulk-csv' });
    } catch (error) {
      console.error('Bulk CSV export error:', error);
      toast.error('Failed to export bulk CSV', { id: 'bulk-csv' });
    }
  };

  const handleBulkExportPDF = async () => {
    if (!companyData) {
      toast.error('Company info not loaded yet');
      return;
    }
    try {
      toast.loading('Generating bulk PDF report...', { id: 'bulk-pdf' });
      const result = await attendanceService.getCompanyAttendanceData(
        user.profile.companyFK,
        selectedMonth,
        selectedYear
      );
      if (result.error) {
        toast.error(result.error, { id: 'bulk-pdf' });
        return;
      }
      await exportCompanyAttendancePDF({
        company: companyData,
        attendanceData: result.attendanceData || {},
        staffNames: (result as any).staffNames || {},
        staffSummaries: (result as any).staffSummaries || {},
        selectedMonth,
        selectedYear,
        monthOptions,
      });
      toast.success('Bulk PDF exported successfully', { id: 'bulk-pdf' });
    } catch (error) {
      console.error('Bulk PDF export error:', error);
      toast.error('Failed to export bulk PDF', { id: 'bulk-pdf' });
    }
  };

  const calculateTotalHours = (logs: AttendanceRecord[]) => {
    const totalMinutes = logs.reduce((total, log) => {
      if (log.total_hours) {
        const [hours, minutes] = log.total_hours.toString().split(':').map(Number);
        return total + hours * 60 + minutes;
      }
      return total;
    }, 0);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}:${minutes.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clock Log Reports"
        description="View, filter, and export staff clock log reports"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">Bulk Export</span>
              <span className="sm:hidden">Export</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleBulkExportCSV}>
              <FileSpreadsheet className="w-4 h-4 mr-2" />
              Export All Staff CSV
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleBulkExportPDF}>
              <FileText className="w-4 h-4 mr-2" />
              Export All Staff PDF
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </PageHeader>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Filter className="w-4 h-4 sm:w-5 sm:h-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-4">
            <div className="w-full">
              <Label htmlFor="user-select">Select Staff Member</Label>
              {isLoadingUsers ? (
                <Skeleton className="h-10 w-full mt-2" />
              ) : (
                <Select onValueChange={handleUserChange}>
                  <SelectTrigger className="mt-2 w-full">
                    <SelectValue placeholder="Choose staff member" />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((u) => (
                      <SelectItem key={u.id} value={u.id.toString()}>
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4" />
                          <span className="truncate">{u.username}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Label htmlFor="month-select">Month</Label>
                    <Select
                      value={selectedMonth.toString()}
                      onValueChange={(v) => {
                        setSelectedMonth(parseInt(v));
                        setHasAppliedFilter(false);
                      }}
                    >
                      <SelectTrigger className="mt-2 w-full">
                        <SelectValue placeholder="Month" />
                      </SelectTrigger>
                      <SelectContent>
                        {monthOptions.map((m) => (
                          <SelectItem key={m.value} value={m.value.toString()}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex-1">
                    <Label htmlFor="year-select">Year</Label>
                    <Select
                      value={selectedYear.toString()}
                      onValueChange={(v) => {
                        setSelectedYear(parseInt(v));
                        setHasAppliedFilter(false);
                      }}
                    >
                      <SelectTrigger className="mt-2 w-full">
                        <SelectValue placeholder="Year" />
                      </SelectTrigger>
                      <SelectContent>
                        {yearOptions.map((y) => (
                          <SelectItem key={y} value={y.toString()}>
                            {y}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="flex items-end">
                <Button
                  onClick={handleApplyFilter}
                  size="sm"
                  className="w-full h-10"
                  disabled={!selectedUser || tableLoading.showSkeleton}
                >
                  {tableLoading.showSkeleton ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Loading...
                    </>
                  ) : (
                    'Apply Filters'
                  )}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {!cardsLoading.showSkeleton && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <Calendar className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                    Total Records
                  </p>
                  <p className="text-xl sm:text-2xl font-bold truncate">{totalRecords}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <Clock className="h-6 w-6 sm:h-8 sm:w-8 text-green-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                    Total Hours
                  </p>
                  <p className="text-xl sm:text-2xl font-bold truncate">
                    {calculateTotalHours(clockLogs)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="sm:col-span-2 lg:col-span-1">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <CheckCircle className="h-6 w-6 sm:h-8 sm:w-8 text-orange-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                    On Time Rate
                  </p>
                  <p className="text-xl sm:text-2xl font-bold truncate">
                    {clockLogs.length > 0
                      ? Math.round(
                          (clockLogs.filter((log) => log.status === 'on_time').length /
                            clockLogs.length) *
                            100
                        )
                      : 0}
                    %
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tableLoading.showSkeleton ? (
        <AttendanceTableSkeleton />
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <User className="w-4 h-4 sm:w-5 sm:h-5" />
                Clock Log Records
              </CardTitle>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!selectedUser || !hasAppliedFilter || clockLogs.length === 0}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Export
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleExportCSV}>
                    <FileSpreadsheet className="w-4 h-4 mr-2" />
                    Export CSV
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleExportPDF}>
                    <FileText className="w-4 h-4 mr-2" />
                    Export PDF
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {!selectedUser ? (
              <div className="text-center py-8">
                <User className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Select a Staff Member</h3>
                <p className="text-sm text-muted-foreground">
                  Choose a staff member to view their clock log records.
                </p>
              </div>
            ) : !hasAppliedFilter ? (
              <div className="text-center py-8">
                <Filter className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Apply Filters</h3>
                <p className="text-sm text-muted-foreground">
                  Select a month and year, then click Apply Filters.
                </p>
              </div>
            ) : clockLogs.length === 0 ? (
              <div className="text-center py-8">
                <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Records Found</h3>
                <p className="text-sm text-muted-foreground">
                  No clock log records found for {selectedUser.username} in{' '}
                  {monthOptions.find((m) => m.value === selectedMonth)?.label} {selectedYear}.
                </p>
              </div>
            ) : (
              <DataTable
                columns={columns}
                data={clockLogs}
                exportColumns={exportColumns}
                exportFilename={`${selectedUser.username}-clock-logs-${selectedYear}-${selectedMonth
                  .toString()
                  .padStart(2, '0')}`}
                searchKey="search"
                searchPlaceholder="Search by date, location, status, or notes..."
                searchFilter={(data, searchValue) => {
                  if (!searchValue) return data;
                  const term = searchValue.toLowerCase();
                  return data.filter((record) => {
                    const date = new Date(record.clock_in_time);
                    const formattedDate = date.toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    });
                    return (
                      formattedDate.includes(term) ||
                      record.location_name?.toLowerCase().includes(term) ||
                      record.status?.toLowerCase().includes(term) ||
                      record.notes?.toLowerCase().includes(term) ||
                      false
                    );
                  });
                }}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default HRClockLogReports;
