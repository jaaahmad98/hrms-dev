import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Skeleton } from '../../components/ui/skeleton';
import { DataTable } from '../../components/ui/data-table';
import { useAttendanceTableColumns } from '../../components/staff/AttendanceTableColumns';
import { AttendanceTableSkeleton } from '../../components/staff/AttendanceTableSkeleton';
import { SummaryCardsSkeleton } from '../../components/staff/SummaryCardsSkeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';
import { useAuth } from '../../hooks/useAuth';
import { PageHeader } from '../../components/ui/page-header';
import { 
  Calendar, 
  Clock, 
  User, 
  Filter, 
  Download, 
  CheckCircle
} from 'lucide-react';
import { attendanceService, type AttendanceRecord } from '../../services/attendance';
import { toast } from 'sonner';
import type { ExportColumn } from '../../utils/exportUtils';

const AttendanceRecords: React.FC = () => {
  const { user } = useAuth();
  const [clockLogs, setClockLogs] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [totalRecords, setTotalRecords] = useState(0);
  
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

  const fetchClockLogs = async (isFilterChange = false) => {
    try {
      if (!user) {
        console.error('User not available');
        return;
      }
      
      if (isFilterChange) {
        // For filter changes, ensure minimum loading time to show skeleton
        const startTime = Date.now();
        
        // Make API call
        let result = await attendanceService.getClockLogsByMonthYear(user.staff_id, selectedMonth, selectedYear);
        
        // Ensure minimum loading time (800ms) for skeleton to show
        const elapsed = Date.now() - startTime;
        const remainingTime = Math.max(0, 800 - elapsed);
        if (remainingTime > 0) {
          await new Promise(resolve => setTimeout(resolve, remainingTime));
        }
        
        // Process result
        if (result.error) {
          toast.error(result.error);
          return;
        }
        
        setClockLogs(result.clockLogs || []);
        setTotalRecords((result as any).totalRecords || (result.clockLogs || []).length);
        
        return; // Early return to avoid duplicate processing
      } else {
        // For initial load, ensure minimum loading time to show skeleton
        const startTime = Date.now();
        setLoading(true);
        
        // Make API call
        let result = await attendanceService.getClockLogsByMonthYear(user.staff_id, selectedMonth, selectedYear);
        
        // Ensure minimum loading time (500ms) for skeleton to show
        const elapsed = Date.now() - startTime;
        const remainingTime = Math.max(0, 500 - elapsed);
        if (remainingTime > 0) {
          await new Promise(resolve => setTimeout(resolve, remainingTime));
        }
        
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
      if (isFilterChange) {
        tableLoading.stopLoading();
        cardsLoading.stopLoading();
      } else {
        setLoading(false);
        initialLoading.stopLoading();
      }
    }
  };

  const handleFilterChange = async () => {
    // Start loading states
    tableLoading.startLoading();
    cardsLoading.startLoading();
    
    // Add a small delay to ensure skeleton shows
    await new Promise(resolve => setTimeout(resolve, 50));
    
    await fetchClockLogs(true);
  };

  const handleExport = () => {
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
    a.download = `attendance-records-${selectedYear}-${selectedMonth.toString().padStart(2, '0')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    toast.success('Attendance records exported successfully');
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

  useEffect(() => {
    fetchClockLogs();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        {/* Header - Always show, no skeleton */}
        <PageHeader 
          title="Attendance Records" 
          description="View your clock in/out history"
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
        description="View your clock in/out history"
      >
        <Button
          variant="outline"
          size="sm"
          onClick={handleExport}
          disabled={clockLogs.length === 0}
          className="flex-1 sm:flex-none"
        >
          <Download className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline">Export CSV</span>
        </Button>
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
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-3">
              <Select value={selectedMonth.toString()} onValueChange={(value) => {
                setSelectedMonth(parseInt(value));
              }}>
                <SelectTrigger className="w-full sm:w-32">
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
              
              <Select value={selectedYear.toString()} onValueChange={(value) => {
                setSelectedYear(parseInt(value));
              }}>
                <SelectTrigger className="w-full sm:w-24">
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
            
            <Button onClick={handleFilterChange} size="sm" className="w-full sm:w-auto">
              Apply
            </Button>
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
              <span className="text-xs sm:text-sm font-normal text-muted-foreground hidden sm:inline">
                - {monthOptions.find(m => m.value === selectedMonth)?.label} {selectedYear}
              </span>
            </CardTitle>
            <p className="text-xs text-muted-foreground sm:hidden">
              {monthOptions.find(m => m.value === selectedMonth)?.label} {selectedYear}
            </p>
          </CardHeader>
          <CardContent className="pt-0">
            {clockLogs.length === 0 ? (
              <div className="text-center py-8">
                <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Records Found</h3>
                <p className="text-sm text-muted-foreground">
                  No attendance records found for {monthOptions.find(m => m.value === selectedMonth)?.label} {selectedYear}
                </p>
              </div>
            ) : (
              <DataTable
                columns={columns}
                data={clockLogs}
                exportColumns={exportColumns}
                exportFilename={`attendance-records-${selectedYear}-${selectedMonth.toString().padStart(2, '0')}`}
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

export default AttendanceRecords;

// test commit










