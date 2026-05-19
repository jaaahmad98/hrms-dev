import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Label } from '../../components/ui/label';
import { Skeleton } from '../../components/ui/skeleton';
import { DataTable } from '../../components/ui/data-table';
import { useAttendanceTableColumns } from '../../components/staff/AttendanceTableColumns';
import { AttendanceTableSkeleton } from '../../components/staff/AttendanceTableSkeleton';
import { SummaryCardsSkeleton } from '../../components/staff/SummaryCardsSkeleton';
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
  FileSpreadsheet
} from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { attendanceService, type AttendanceRecord } from '../../services/attendance';
import { userService } from '../../services/user';
import { toast } from 'sonner';
import type { ExportColumn } from '../../utils/exportUtils';
import { exportAttendanceCSV, exportAttendancePDF, exportCompanyAttendanceCSV, exportCompanyAttendancePDF } from '../../utils/attendanceExportUtils';

interface User {
  id: number;
  username: string;
  role: string;
  profile: {
    companyFK: number;
    staff_id: number;
  };
}

interface HRAttendanceRecordsProps {
  user: {
    type: 'hr';
    profile: {
      companyFK: number;
    };
  };
}

const HRAttendanceRecords: React.FC<HRAttendanceRecordsProps> = ({ user }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [clockLogs, setClockLogs] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [totalRecords, setTotalRecords] = useState(0);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [hasAppliedFilter, setHasAppliedFilter] = useState(false);
  
  // Separate loading states for different sections
  const initialLoading = useDelayedLoading({ delay: 500, initialLoading: true });
  const tableLoading = useDelayedLoading({ delay: 800 });
  const cardsLoading = useDelayedLoading({ delay: 800 });

  // Export columns configuration
  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    { header: 'Date', accessorKey: 'clock_in_time', cell: (value: any) => new Date(value).toLocaleDateString() },
    { header: 'Clock In', accessorKey: 'clock_in_time', cell: (value: any) => new Date(value).toLocaleTimeString() },
    { header: 'Clock Out', accessorKey: 'clock_out_time', cell: (value: any) => value ? new Date(value).toLocaleTimeString() : 'N/A' },
    { header: 'Total Hours', accessorKey: 'total_hours', cell: (value: any) => value || 'N/A' },
    { header: 'Location', accessorKey: 'location_name', cell: (value: any) => value || 'N/A' },
    { header: 'Status', accessorKey: 'status' },
    { header: 'Notes', accessorKey: 'notes', cell: (value: any) => value || 'N/A' },
  ];

  // Generate year options (current year ± 5 years)
  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);

  // Generate month options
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

  // Get table columns
  const { columns } = useAttendanceTableColumns();

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    // Only clear data when user changes, don't auto-load
    if (!selectedUser) {
      setClockLogs([]);
      setTotalRecords(0);
      setHasAppliedFilter(false);
    } else {
      setHasAppliedFilter(false);
    }
  }, [selectedUser]);

  const loadUsers = async () => {
    try {
      setIsLoadingUsers(true);
      const result = await userService.listUsersByCompany(user.profile.companyFK, 1, 1000);
      if (result.error) {
        toast.error(`Failed to load users: ${result.error}`);
        return;
      }
      console.log('Raw users from API:', result.users);
      console.log('First user structure:', result.users?.[0]);
      
      const transformedUsers = result.users?.map(detailedUser => {
        console.log('Transforming user:', detailedUser);
        return {
          id: detailedUser.staff.id,
          username: detailedUser.staff.username,
          role: detailedUser.staff.role_name,
          profile: {
            companyFK: user.profile.companyFK,
            staff_id: detailedUser.staff.id
          }
        };
      }) || [];
      
      console.log('All users from API:', transformedUsers.map(u => ({ username: u.username, role: u.role })));
      console.log('Raw API result:', result);
      
      // Filter to only show employees (not HR or Admin)
      // Note: Check for different case variations of employee role
      const employeeUsers = transformedUsers.filter(user => {
        const normalizedRole = user.role?.toLowerCase();
        console.log(`Checking user ${user.username}: role="${user.role}" -> normalized="${normalizedRole}"`);
        return normalizedRole === 'employee' || normalizedRole === 'staff';
      });
      console.log('Filtered employee users:', employeeUsers.map(u => ({ username: u.username, role: u.role })));
      
      setUsers(employeeUsers);
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Failed to load users');
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const fetchClockLogs = async (isApplyButtonClick = false) => {
    if (!selectedUser) {
      setClockLogs([]);
      setTotalRecords(0);
      return;
    }
    
    try {
      if (isApplyButtonClick) {
        // For Apply button clicks, show skeleton loading
        const startTime = Date.now();
        
        // Make API call
        let result = await attendanceService.getClockLogsByMonthYear(selectedUser.id, selectedMonth, selectedYear);
        
        // Ensure minimum loading time (800ms) for skeleton to show
        const elapsed = Date.now() - startTime;
        const remainingTime = Math.max(0, 800 - elapsed);
        if (remainingTime > 0) {
          await new Promise(resolve => setTimeout(resolve, remainingTime));
        }
        
        // Process result
        if (result.error) {
          toast.error(result.error);
          // Stop loading states even on error
          tableLoading.stopLoading();
          cardsLoading.stopLoading();
          return;
        }
        
        // Extra safety: filter client-side by selected month/year using UTC to avoid TZ drift
        const filteredLogs = (result.clockLogs || []).filter((log) => {
          const d = new Date(log.clock_in_time);
          const m = d.getUTCMonth() + 1;
          const y = d.getUTCFullYear();
          return m === selectedMonth && y === selectedYear;
        });
        setClockLogs(filteredLogs);
        setTotalRecords(filteredLogs.length);
        
        return; // Early return to avoid duplicate processing
      } else {
        // For automatic changes (month/year/staff), no skeleton loading
        let result = await attendanceService.getClockLogsByMonthYear(selectedUser.id, selectedMonth, selectedYear);
        
        // Process result
        if (result.error) {
          toast.error(result.error);
          return;
        }
        
        const filteredLogs = (result.clockLogs || []).filter((log) => {
          const d = new Date(log.clock_in_time);
          const m = d.getUTCMonth() + 1;
          const y = d.getUTCFullYear();
          return m === selectedMonth && y === selectedYear;
        });
        setClockLogs(filteredLogs);
        setTotalRecords(filteredLogs.length);
      }
    } catch (error) {
      console.error('Error fetching clock logs:', error);
      toast.error('Failed to fetch attendance records');
    } finally {
      if (isApplyButtonClick) {
        tableLoading.stopLoading();
        cardsLoading.stopLoading();
      }
    }
  };

  const handleUserChange = (userId: string) => {
    const user = users.find(u => u.id.toString() === userId);
    setSelectedUser(user || null);
  };

  const handleFilterChange = async () => {
    if (!selectedUser) return;
    
    // Start loading states
    tableLoading.startLoading();
    cardsLoading.startLoading();
    
    // Add a small delay to ensure skeleton shows
    await new Promise(resolve => setTimeout(resolve, 100));
    
    await fetchClockLogs(true);
    setHasAppliedFilter(true);
  };

  const handleExport = () => {
    if (!selectedUser) return;
    
    // Create CSV content
    const headers = ['Date', 'Clock In', 'Clock Out', 'Total Hours', 'Location', 'Status', 'Notes'];
    const csvContent = [
      headers.join(','),
      ...clockLogs.map(log => [
        new Date(log.clock_in_time).toLocaleDateString(),
        new Date(log.clock_in_time).toLocaleTimeString(),
        log.clock_out_time ? new Date(log.clock_out_time).toLocaleTimeString() : 'N/A',
        log.total_hours || 'N/A',
        log.location_name || 'N/A',
        log.status,
        log.notes || 'N/A'
      ].join(','))
    ].join('\n');

    // Create and download file
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedUser.username}-attendance-records-${selectedYear}-${selectedMonth.toString().padStart(2, '0')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
  };

  const handleExportPDF = async () => {
    if (!selectedUser) return;
    try {
      // Try to get company info from localStorage first
      const possibleKeys = ['companyData', 'currentCompany', 'hrms_user'];
      let companyData: any = null;
      for (const key of possibleKeys) {
        const storedData = localStorage.getItem(key);
        if (storedData) {
          try {
            const parsed = JSON.parse(storedData);
            if (parsed.company_name || parsed.company) {
              companyData = parsed.company_name ? parsed : parsed.company;
              break;
            }
          } catch {
            // ignore parse errors
          }
        }
      }

      if (!companyData) {
        const companyService = (await import('../../services/company')).companyService;
        const companyResult = await companyService.getCompany(user.profile.companyFK);
        if ('error' in companyResult) {
          toast.error('Failed to fetch company information');
          return;
        }
        companyData = companyResult.company;
      }

      // Build minimal user info for PDF
      const exportUser = {
        id: selectedUser.id,
        username: selectedUser.username,
        role: selectedUser.role,
        first_name: selectedUser.username.split(' ')[0] || selectedUser.username,
        last_name: selectedUser.username.split(' ').slice(1).join(' ') || ''
      };

      // Try to fetch summary for total late hours
      let summary: any = undefined;
      try {
        const { summary: apiSummary } = await attendanceService.getClockLogsByMonthYear(selectedUser.id, selectedMonth, selectedYear);
        if (apiSummary && apiSummary.total_late_hours_formatted) {
          summary = { total_late_hours_formatted: apiSummary.total_late_hours_formatted };
        }
      } catch {}

      exportAttendancePDF({
        user: exportUser as any,
        company: companyData,
        clockLogs,
        selectedMonth,
        selectedYear,
        monthOptions,
        summary
      });
    } catch (error) {
      console.error('Export PDF error:', error);
    }
  };

  // Bulk download functions for HR users
  const handleBulkExportCSV = async () => {
    try {
      
      // Get company information from localStorage (try multiple possible keys)
      const possibleKeys = ['companyData', 'currentCompany', 'hrms_user'];
      let companyData = null;
      
      for (const key of possibleKeys) {
        const storedData = localStorage.getItem(key);
        if (storedData) {
          try {
            const parsed = JSON.parse(storedData);
            
            // Check if this is company data or user data with company info
            if (parsed.company_name || parsed.company) {
              companyData = parsed.company_name ? parsed : parsed.company;
              break;
            }
          } catch (e) {
            // Ignore parsing errors
          }
        }
      }
      
      if (!companyData) {
        // Fallback to API call if localStorage doesn't have company data
        const companyService = (await import('../../services/company')).companyService;
        const companyResult = await companyService.getCompany(user.profile.companyFK);
        
        if ('error' in companyResult) {
          return;
        }
        companyData = companyResult.company;
        
        // Store the company data in localStorage for future use
        localStorage.setItem('companyData', JSON.stringify(companyData));
      }
      
      // Then get attendance data
      const result = await attendanceService.getCompanyAttendanceData(user.profile.companyFK, selectedMonth, selectedYear);
      
      if (result.error) {
        return;
      }
      
      // Check if there's any attendance data
      const attendanceData = result.attendanceData || {};
      const staffNames = (result as any).staffNames || {};
      const staffSummaries = (result as any).staffSummaries || {};
      const staffCount = Object.keys(attendanceData).length;
      
      if (staffCount === 0) {
        return;
      }
      
      await exportCompanyAttendanceCSV({
        company: companyData,
        attendanceData,
        staffNames,
        selectedMonth,
        selectedYear,
        monthOptions
      });
    } catch (error) {
      console.error('Bulk CSV export error:', error);
    }
  };

  const handleBulkExportPDF = async () => {
    try {
      
      // Get company information from localStorage (try multiple possible keys)
      const possibleKeys = ['companyData', 'currentCompany', 'hrms_user'];
      let companyData = null;
      
      for (const key of possibleKeys) {
        const storedData = localStorage.getItem(key);
        if (storedData) {
          try {
            const parsed = JSON.parse(storedData);
            // Check if this is company data or user data with company info
            if (parsed.company_name || parsed.company) {
              companyData = parsed.company_name ? parsed : parsed.company;
              break;
            }
          } catch (e) {
            // Ignore parsing errors
          }
        }
      }
      
      if (!companyData) {
        // Fallback to API call if localStorage doesn't have company data
        const companyService = (await import('../../services/company')).companyService;
        const companyResult = await companyService.getCompany(user.profile.companyFK);
        
        if ('error' in companyResult) {
          return;
        }
        companyData = companyResult.company;
        
        // Store the company data in localStorage for future use
        localStorage.setItem('companyData', JSON.stringify(companyData));
      }
      
      // Then get attendance data
      const result = await attendanceService.getCompanyAttendanceData(user.profile.companyFK, selectedMonth, selectedYear);
      
      if (result.error) {
        return;
      }
      
      // Check if there's any attendance data
      const attendanceData = result.attendanceData || {};
      const staffNames = (result as any).staffNames || {};
      const staffSummaries = (result as any).staffSummaries || {};
      const staffCount = Object.keys(attendanceData).length;
      
      if (staffCount === 0) {
        return;
      }
      
      // Get the list of staff members for display
      const staffMembers = Object.entries(attendanceData).map(([staffId, logs]) => ({
        staffId: parseInt(staffId),
        name: logs[0]?.staff_name || `Staff ${staffId}`,
        recordCount: logs.length
      }));
      
      // Use company data directly since it's already in the correct format
      const mappedCompany = {
        id: companyData.id,
        company_name: companyData.company_name || 'Company Name',
        company_address1: companyData.company_address1 || '',
        company_address2: companyData.company_address2 || '',
        company_address3: companyData.company_address3 || '',
        company_phone: companyData.company_phone || '',
        company_email: companyData.company_email || ''
      };



      await exportCompanyAttendancePDF({
        company: mappedCompany,
        attendanceData,
        staffNames,
        staffSummaries,
        selectedMonth,
        selectedYear,
        monthOptions
      });
    } catch (error) {
      console.error('Bulk PDF export error:', error);
    }
  };

  const calculateTotalHours = (logs: AttendanceRecord[]) => {
    const totalMinutes = logs.reduce((total, log) => {
      if (log.total_hours) {
        const [hours, minutes] = log.total_hours.toString().split(':').map(Number);
        return total + (hours * 60) + minutes;
      }
      return total;
    }, 0);
    
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}:${minutes.toString().padStart(2, '0')}`;
  };

  if (loading && selectedUser) {
    return (
      <div className="space-y-6">
        {/* Header - Always show, no skeleton */}
        <PageHeader 
          title="Attendance Records" 
          description="View staff clock in/out history"
        >
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-24" />
        </PageHeader>
        
        <Card>
          <CardHeader className="pb-3">
            <Skeleton className="h-6 w-32" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <Skeleton className="h-10 w-full sm:w-40" />
                <Skeleton className="h-10 w-full sm:w-32" />
                <Skeleton className="h-10 w-full sm:w-24" />
              </div>
            </div>
          </CardContent>
        </Card>

        <SummaryCardsSkeleton />

        <AttendanceTableSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader 
        title="Attendance Records" 
        description="View staff clock in/out history"
      />

      {/* Add export button for each attendance record row in the table */}

      {/* Filters */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Filter className="w-4 h-4 sm:w-5 sm:h-5" />
              Filters
            </CardTitle>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export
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
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-4">
            {/* Staff Selection */}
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
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id.toString()}>
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4" />
                          <span className="truncate">{user.username}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Month, Year, and Apply Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Month and Year Column */}
              <div className="space-y-2">
                {/* Month and Year Row */}
                <div className="flex gap-2">
                  {/* Month Selection */}
                  <div className="flex-1">
                    <Label htmlFor="month-select">Month</Label>
                    <Select value={selectedMonth.toString()} onValueChange={(value) => {
                      setSelectedMonth(parseInt(value));
                      setHasAppliedFilter(false);
                    }}>
                      <SelectTrigger className="mt-2 w-full">
                        <SelectValue placeholder="Month" />
                      </SelectTrigger>
                      <SelectContent>
                        {monthOptions.map((month) => (
                          <SelectItem key={month.value} value={month.value.toString()}>
                            {month.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {/* Year Selection */}
                  <div className="flex-1">
                    <Label htmlFor="year-select">Year</Label>
                    <Select value={selectedYear.toString()} onValueChange={(value) => {
                      setSelectedYear(parseInt(value));
                      setHasAppliedFilter(false);
                    }}>
                      <SelectTrigger className="mt-2 w-full">
                        <SelectValue placeholder="Year" />
                      </SelectTrigger>
                      <SelectContent>
                        {yearOptions.map((year) => (
                          <SelectItem key={year} value={year.toString()}>
                            {year}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Apply Button Column */}
              <div className="flex items-end">
                <Button 
                  onClick={handleFilterChange} 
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

      {/* Summary Cards */}
      {cardsLoading.showSkeleton ? (
        <SummaryCardsSkeleton />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <Calendar className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Total Records</p>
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
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Total Hours</p>
                  <p className="text-xl sm:text-2xl font-bold truncate">{calculateTotalHours(clockLogs)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="sm:col-span-2 lg:col-span-1">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <CheckCircle className="h-6 w-6 sm:h-8 sm:w-8 text-orange-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">On Time Rate</p>
                  <p className="text-xl sm:text-2xl font-bold truncate">
                    {clockLogs.length > 0 
                      ? Math.round((clockLogs.filter(log => log.status === 'on_time').length / clockLogs.length) * 100)
                      : 0}%
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Attendance Records Table */}
      {tableLoading.showSkeleton ? (
        <AttendanceTableSkeleton />
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <User className="w-4 h-4 sm:w-5 sm:h-5" />
                Attendance Records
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
                  <DropdownMenuItem onClick={handleExport}>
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
                  Please select a staff member to view their attendance records
                </p>
              </div>
            ) : !hasAppliedFilter ? (
              <div className="text-center py-8">
                <User className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Select a Staff Member</h3>
                <p className="text-sm text-muted-foreground">
                  Please select a staff member to view their attendance records
                </p>
              </div>
            ) : clockLogs.length === 0 ? (
              <div className="text-center py-8">
                <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Records Found</h3>
                <p className="text-sm text-muted-foreground">
                  No attendance records found for {selectedUser.username} in {monthOptions.find(m => m.value === selectedMonth)?.label} {selectedYear}
                </p>
              </div>
            ) : (
              <DataTable
                columns={columns}
                data={clockLogs}
                exportColumns={exportColumns}
                exportFilename={`${selectedUser.username}-attendance-records-${selectedYear}-${selectedMonth.toString().padStart(2, '0')}`}
                searchKey="search"
                searchPlaceholder="Search by date, location, status, or notes..."
                searchFilter={(data, searchValue) => {
                  if (!searchValue) return data;
                  const searchTerm = searchValue.toLowerCase();
                  
                  return data.filter((record) => {
                    // Search by date (dd/mm/yyyy format)
                    const recordDate = new Date(record.clock_in_time);
                    const formattedDate = recordDate.toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric'
                    });
                    const dateMatch = formattedDate.includes(searchTerm);
                    
                    // Search by location
                    const locationMatch = record.location_name?.toLowerCase().includes(searchTerm) || false;
                    
                    // Search by status
                    const statusMatch = record.status?.toLowerCase().includes(searchTerm) || false;
                    
                    // Search by notes
                    const notesMatch = record.notes?.toLowerCase().includes(searchTerm) || false;
                    
                    // Return true if any field matches
                    return dateMatch || locationMatch || statusMatch || notesMatch;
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

export default HRAttendanceRecords;
