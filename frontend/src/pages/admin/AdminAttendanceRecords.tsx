import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Label } from '../../components/ui/label';
import { Skeleton } from '../../components/ui/skeleton';
import { DataTable } from '../../components/ui/data-table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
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
  Building2,
  FileText,
  FileSpreadsheet
} from 'lucide-react';
import { attendanceService, type AttendanceRecord } from '../../services/attendance';
import { userService } from '../../services/user';
import { companyService } from '../../services/company';
import { toast } from 'sonner';
import type { ExportColumn } from '../../utils/exportUtils';
import { exportAttendanceCSV, exportAttendancePDF, exportCompanyAttendanceCSV, exportCompanyAttendancePDF } from '../../utils/attendanceExportUtils';

interface Company {
  id: number;
  company_name: string;
  company_address1?: string;
  company_address2?: string;
  company_address3?: string;
  company_phone?: string;
  company_email?: string;
}

interface User {
  id: number;
  username: string;
  role: string;
  profile: {
    companyFK: number;
    staff_id: number;
  };
}

interface AdminAttendanceRecordsProps {
  user: {
    type: 'admin';
    profile: {
      companyFK: number;
    };
  };
}

const AdminAttendanceRecords: React.FC<AdminAttendanceRecordsProps> = ({ user }) => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [clockLogs, setClockLogs] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [totalRecords, setTotalRecords] = useState(0);
  const [isLoadingCompanies, setIsLoadingCompanies] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [hasAppliedFilter, setHasAppliedFilter] = useState(false);
  const [showInitialSkeleton, setShowInitialSkeleton] = useState(true);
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

  // Get table columns
  const { columns } = useAttendanceTableColumns();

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

  useEffect(() => {
    loadCompanies();
  }, []);

  useEffect(() => {
    // Reset when company changes
    if (!selectedCompany) {
      setUsers([]);
      setSelectedUser(null);
      setClockLogs([]);
      setTotalRecords(0);
      setHasAppliedFilter(false);
    } else {
      setSelectedUser(null);
      setClockLogs([]);
      setTotalRecords(0);
      setHasAppliedFilter(false);
      loadUsers();
    }
  }, [selectedCompany]);

  useEffect(() => {
    // Reset when user changes
    if (!selectedUser) {
      setClockLogs([]);
      setTotalRecords(0);
      setHasAppliedFilter(false);
    } else {
      setHasAppliedFilter(false);
    }
  }, [selectedUser]);

  const loadCompanies = async () => {
    try {
      setIsLoadingCompanies(true);
      const result = await companyService.listCompanies(1, 1000);
      if (result.error) {
        toast.error(`Failed to load companies: ${result.error}`);
        return;
      }
      setCompanies(result.companies || []);
    } catch (error) {
      console.error('Error loading companies:', error);
      toast.error('Failed to load companies');
    } finally {
      setIsLoadingCompanies(false);
      // Add delay for skeleton to show properly
      setTimeout(() => {
        setShowInitialSkeleton(false);
      }, 300);
    }
  };

  const loadUsers = async () => {
    if (!selectedCompany) return;
    
    try {
      setIsLoadingUsers(true);
      const result = await userService.listUsersByCompany(selectedCompany.id, 1, 1000);
      if (result.error) {
        toast.error(`Failed to load users: ${result.error}`);
        return;
      }
      const transformedUsers = result.users?.map(detailedUser => ({
        id: detailedUser.staff.id,
        username: detailedUser.staff.username,
        role: detailedUser.staff.role_name,
        profile: {
          companyFK: selectedCompany.id,
          staff_id: detailedUser.staff.id
        }
      })) || [];
      setUsers(transformedUsers);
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
        
        setClockLogs(result.clockLogs || []);
        setTotalRecords((result as any).totalRecords || (result.clockLogs || []).length);
        
        return; // Early return to avoid duplicate processing
      } else {
        // For automatic changes (month/year/staff), no skeleton loading
        let result = await attendanceService.getClockLogsByMonthYear(selectedUser.id, selectedMonth, selectedYear);
        
        // Process result
        if (result.error) {
          toast.error(result.error);
          return;
        }
        
        setClockLogs(result.clockLogs || []);
        setTotalRecords((result as any).totalRecords || (result.clockLogs || []).length);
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

  const handleCompanyChange = (companyId: string) => {
    const company = companies.find(c => c.id.toString() === companyId);
    setSelectedCompany(company || null);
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

  const handleExportCSV = () => {
    if (!selectedUser || !selectedCompany) return;
    
    const company = companies.find(c => c.id === selectedCompany.id);
    if (!company) return;
    
    exportAttendanceCSV({
      user: selectedUser,
        company: {
          id: company.id,
          company_name: company.company_name,
          company_address1: company.company_address1 || '',
          company_address2: company.company_address2 || '',
          company_address3: company.company_address3 || '',
          company_phone: company.company_phone || '',
          company_email: company.company_email || ''
        },
      clockLogs,
      selectedMonth,
      selectedYear,
      monthOptions
    });
    
    toast.success('CSV file exported successfully');
  };

  const handleExportPDF = () => {
    if (!selectedUser || !selectedCompany) {
      toast.error('Please select a user and company first');
      return;
    }
    
    const company = companies.find(c => c.id === selectedCompany.id);
    if (!company) {
      toast.error('Company not found');
      return;
    }
    
    try {
      exportAttendancePDF({
        user: selectedUser,
        company: {
          id: company.id,
          company_name: company.company_name,
          company_address1: company.company_address1 || '',
          company_address2: company.company_address2 || '',
          company_address3: company.company_address3 || '',
          company_phone: company.company_phone || '',
          company_email: company.company_email || ''
        },
        clockLogs,
        selectedMonth,
        selectedYear,
        monthOptions,
        summary: {
          total_late_hours_formatted: '7h 20m' // This should come from API response
        }
      });
      
      toast.success('PDF file exported successfully');
    } catch (error) {
      console.error('PDF export error:', error);
      toast.error('Failed to export PDF. Please try again.');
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

  // Bulk download functions for HR users
  const handleBulkExportCSV = async () => {
    if (!selectedCompany) {
      toast.error('Please select a company first');
      return;
    }
    
    const company = companies.find(c => c.id === selectedCompany.id);
    if (!company) {
      toast.error('Company not found');
      return;
    }
    
    try {
      toast.loading('Generating bulk CSV report...', { id: 'bulk-csv' });
      
      const result = await attendanceService.getCompanyAttendanceData(selectedCompany.id, selectedMonth, selectedYear);
      
      if (result.error) {
        toast.error(result.error, { id: 'bulk-csv' });
        return;
      }
      
      exportCompanyAttendanceCSV({
        company: {
          id: company.id,
          company_name: company.company_name,
          company_address1: company.company_address1 || '',
          company_address2: company.company_address2 || '',
          company_address3: company.company_address3 || '',
          company_phone: company.company_phone || '',
          company_email: company.company_email || ''
        },
        attendanceData: result.attendanceData || {},
        selectedMonth,
        selectedYear,
        monthOptions
      });
      
      toast.success('Bulk CSV report generated successfully', { id: 'bulk-csv' });
    } catch (error) {
      console.error('Bulk CSV export error:', error);
      toast.error('Failed to generate bulk CSV report', { id: 'bulk-csv' });
    }
  };

  const handleBulkExportPDF = async () => {
    if (!selectedCompany) {
      toast.error('Please select a company first');
      return;
    }
    
    const company = companies.find(c => c.id === selectedCompany.id);
    if (!company) {
      toast.error('Company not found');
      return;
    }
    
    try {
      toast.loading('Generating bulk PDF report...', { id: 'bulk-pdf' });
      
      const result = await attendanceService.getCompanyAttendanceData(selectedCompany.id, selectedMonth, selectedYear);
      
      if (result.error) {
        toast.error(result.error, { id: 'bulk-pdf' });
        return;
      }
      
      await exportCompanyAttendancePDF({
        company: {
          id: company.id,
          company_name: company.company_name,
          company_address1: company.company_address1 || '',
          company_address2: company.company_address2 || '',
          company_address3: company.company_address3 || '',
          company_phone: company.company_phone || '',
          company_email: company.company_email || ''
        },
        attendanceData: result.attendanceData || {},
        selectedMonth,
        selectedYear,
        monthOptions
      });
      
      toast.success('Bulk PDF report generated successfully', { id: 'bulk-pdf' });
    } catch (error) {
      console.error('Bulk PDF export error:', error);
      toast.error('Failed to generate bulk PDF report', { id: 'bulk-pdf' });
    }
  };

  // Initial loading state - show skeleton when page first loads
  if (showInitialSkeleton) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <PageHeader 
          title="Attendance Records" 
          description="View staff clock in/out history across companies"
        >
          <Skeleton className="h-9 w-20" />
        </PageHeader>
        
        {/* Filters Card Skeleton */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-5" />
              <Skeleton className="h-6 w-16" />
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-4">
              {/* Company and Staff Selection Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-10 w-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-10 w-full" />
                </div>
              </div>
              
              {/* Month and Year Selection Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-12" />
                  <Skeleton className="h-10 w-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-12" />
                  <Skeleton className="h-10 w-full" />
                </div>
              </div>
              
              {/* Apply Button */}
              <div className="flex justify-end">
                <Skeleton className="h-10 w-20" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Summary Cards Skeleton */}
        <SummaryCardsSkeleton />
      </div>
    );
  }

  // Data loading state - show skeleton when loading attendance data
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
        description="View staff clock in/out history across companies"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              disabled={!selectedUser || !hasAppliedFilter || clockLogs.length === 0}
              className="flex-1 sm:flex-none"
            >
              <Download className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">Export</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleExportCSV}>
              <FileSpreadsheet className="w-4 h-4 mr-2" />
              Export Individual CSV
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportPDF}>
              <FileText className="w-4 h-4 mr-2" />
              Export Individual PDF
            </DropdownMenuItem>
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

      {/* Filters */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Filter className="w-4 h-4 sm:w-5 sm:h-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-4">
            {/* Company and Staff Selection Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Company Selection */}
              <div className="w-full">
                <Label htmlFor="company-select">Select Company</Label>
                {isLoadingCompanies ? (
                  <Skeleton className="h-10 w-full mt-2" />
                ) : (
                  <Select onValueChange={handleCompanyChange}>
                    <SelectTrigger className="mt-2 w-full">
                      <SelectValue placeholder="Choose company" />
                    </SelectTrigger>
                    <SelectContent>
                      {companies.map((company) => (
                        <SelectItem key={company.id} value={company.id.toString()}>
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4" />
                            <span className="truncate">{company.company_name}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Staff Selection */}
              <div className="w-full">
                <Label htmlFor="user-select">Select Staff Member</Label>
                <Select onValueChange={handleUserChange} disabled={!selectedCompany || isLoadingUsers}>
                  <SelectTrigger className="mt-2 w-full">
                    <SelectValue placeholder="Choose staff member" />
                  </SelectTrigger>
                  <SelectContent>
                    {isLoadingUsers ? (
                      <div className="p-2 text-sm text-muted-foreground">Loading staff members...</div>
                    ) : users.length === 0 ? (
                      <div className="p-2 text-sm text-muted-foreground">No staff members found</div>
                    ) : (
                      users.map((user) => (
                        <SelectItem key={user.id} value={user.id.toString()}>
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4" />
                            <span className="truncate">{user.username}</span>
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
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
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="w-4 h-4 sm:w-5 sm:h-5" />
              Attendance Records
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {!selectedCompany ? (
              <div className="text-center py-8">
                <Building2 className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Select a Company</h3>
                <p className="text-sm text-muted-foreground">
                  Please select a company to view staff attendance records
                </p>
              </div>
            ) : !selectedUser ? (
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

export default AdminAttendanceRecords;
