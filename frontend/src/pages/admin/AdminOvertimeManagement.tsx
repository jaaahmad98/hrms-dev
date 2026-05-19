import React, { useEffect, useState, useMemo } from 'react';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { PageHeader } from '../../components/ui/page-header';
import { DataTable } from '../../components/ui/data-table';
import { DataTableColumnHeader } from '../../components/ui/data-table-column-header';
import { Skeleton } from '../../components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { TrendingUp, MoreHorizontal, Trash2, Clock } from 'lucide-react';
import { toast } from 'sonner';
import type { ColumnDef } from '@tanstack/react-table';
import { overtimeService, type OvertimeRecord } from '../../services/overtime';
import type { ExportColumn } from '../../utils/exportUtils';

const formatDateTime = (value: string | null): string => {
  if (!value) return 'N/A';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return 'N/A';
  }
};

const overtimeTypeStyles: Record<string, string> = {
  regular: 'bg-blue-100 text-blue-800 border-blue-200',
  holiday: 'bg-purple-100 text-purple-800 border-purple-200',
  weekend: 'bg-orange-100 text-orange-800 border-orange-200',
};

interface AdminOvertimeManagementProps {
  scope?: 'admin' | 'hr';
}

const AdminOvertimeManagement: React.FC<AdminOvertimeManagementProps> = ({ scope = 'admin' }) => {
  const [records, setRecords] = useState<OvertimeRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalRecords, setTotalRecords] = useState(0);

  const [deletingRecord, setDeletingRecord] = useState<OvertimeRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    { header: 'Staff', accessorKey: 'staff_username' },
    { header: 'Overtime Type', accessorKey: 'overtime_type' },
    {
      header: 'Clock In',
      accessorKey: 'clock_in_time',
      cell: (value: any) => formatDateTime(value),
    },
    {
      header: 'Clock Out',
      accessorKey: 'clock_out_time',
      cell: (value: any) => formatDateTime(value),
    },
    {
      header: 'OT Start',
      accessorKey: 'overtime_start_time',
      cell: (value: any) => formatDateTime(value),
    },
    {
      header: 'OT End',
      accessorKey: 'overtime_end_time',
      cell: (value: any) => formatDateTime(value),
    },
    {
      header: 'Total OT Hours',
      accessorKey: 'total_overtime_hours',
      cell: (value: any) => (value === null || value === undefined ? 'N/A' : String(value)),
    },
    { header: 'Reason', accessorKey: 'reason' },
  ];

  const columns: ColumnDef<OvertimeRecord>[] = useMemo(
    () => [
      {
        accessorKey: 'staff_username',
        header: ({ column }) => <DataTableColumnHeader column={column} title="Staff" />,
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.staff_username}</span>
            <span className="text-xs text-muted-foreground">ID: {row.original.id}</span>
          </div>
        ),
      },
      {
        accessorKey: 'overtime_type',
        header: ({ column }) => <DataTableColumnHeader column={column} title="Type" />,
        cell: ({ row }) => {
          const type = row.original.overtime_type;
          const className = overtimeTypeStyles[type] ?? 'bg-gray-100 text-gray-800 border-gray-200';
          return (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${className}`}
            >
              {type}
            </span>
          );
        },
      },
      {
        accessorKey: 'clock_in_time',
        header: ({ column }) => <DataTableColumnHeader column={column} title="Clock In" />,
        cell: ({ row }) => (
          <span className="text-xs sm:text-sm">{formatDateTime(row.original.clock_in_time)}</span>
        ),
      },
      {
        accessorKey: 'clock_out_time',
        header: ({ column }) => <DataTableColumnHeader column={column} title="Clock Out" />,
        cell: ({ row }) => (
          <span className="text-xs sm:text-sm">{formatDateTime(row.original.clock_out_time)}</span>
        ),
      },
      {
        accessorKey: 'total_overtime_hours',
        header: ({ column }) => <DataTableColumnHeader column={column} title="OT Hours" />,
        cell: ({ row }) => {
          const value = row.original.total_overtime_hours;
          return (
            <Badge variant="secondary" className="font-mono">
              {value === null || value === undefined ? 'N/A' : `${value}h`}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'reason',
        header: ({ column }) => <DataTableColumnHeader column={column} title="Reason" />,
        cell: ({ row }) => (
          <span className="text-xs sm:text-sm line-clamp-2 max-w-[280px]">
            {row.original.reason || 'N/A'}
          </span>
        ),
      },
      {
        id: 'actions',
        enableHiding: false,
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeletingRecord(row.original)}
                className="text-red-600"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete record
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    []
  );

  const loadOvertime = async (page: number = currentPage, size: number = pageSize) => {
    setIsLoading(true);
    setShowSkeleton(true);
    try {
      const result = await overtimeService.listOvertime(page, size);
      if (result.error) {
        toast.error(result.error);
      } else if (result.records) {
        setRecords(result.records);
        if (result.pagination) {
          setTotalPages(result.pagination.total_pages || 0);
          setTotalRecords(result.pagination.total_records || 0);
        }
      }
    } catch (error) {
      console.error('Load overtime error:', error);
      toast.error('Failed to load overtime records');
    } finally {
      setIsLoading(false);
      setTimeout(() => setShowSkeleton(false), 400);
    }
  };

  useEffect(() => {
    loadOvertime(1, pageSize);
  }, []);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    loadOvertime(page, pageSize);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
    loadOvertime(1, size);
  };

  const confirmDelete = async () => {
    if (!deletingRecord) return;
    setIsDeleting(true);
    try {
      const result = await overtimeService.deleteOvertime(deletingRecord.id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Overtime record deleted successfully');
        setDeletingRecord(null);
        loadOvertime(currentPage, pageSize);
      }
    } catch (error) {
      console.error('Delete overtime error:', error);
      toast.error('Failed to delete overtime record');
    } finally {
      setIsDeleting(false);
    }
  };

  const totalOTHours = records.reduce((sum, record) => {
    const value = record.total_overtime_hours;
    if (value === null || value === undefined) return sum;
    const num = typeof value === 'number' ? value : parseFloat(value);
    return sum + (isNaN(num) ? 0 : num);
  }, 0);

  const headerDescription =
    scope === 'hr'
      ? 'Review overtime records for staff in your company'
      : 'Track and manage overtime records across all companies';

  return (
    <div className="space-y-6">
      <PageHeader title="Overtime Management" description={headerDescription} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center">
              <TrendingUp className="h-6 w-6 sm:h-8 sm:w-8 text-orange-600 flex-shrink-0" />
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
              <Clock className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600 flex-shrink-0" />
              <div className="ml-3 sm:ml-4 min-w-0">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                  OT Hours (this page)
                </p>
                <p className="text-xl sm:text-2xl font-bold truncate">{totalOTHours.toFixed(2)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center">
              <TrendingUp className="h-6 w-6 sm:h-8 sm:w-8 text-emerald-600 flex-shrink-0" />
              <div className="ml-3 sm:ml-4 min-w-0">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                  Page {currentPage} of {totalPages || 1}
                </p>
                <p className="text-xl sm:text-2xl font-bold truncate">{records.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-3 sm:p-6">
          {isLoading || showSkeleton ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              {[...Array(5)].map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={records}
              searchKey="staff_username"
              searchPlaceholder="Search by staff..."
              exportColumns={exportColumns}
              exportTitle="Overtime Records"
              exportFilename="overtime-records"
              serverSidePagination={true}
              currentPage={currentPage}
              pageSize={pageSize}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
              emptyMessage="No overtime records found."
            />
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!deletingRecord} onOpenChange={(open) => !open && setDeletingRecord(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Overtime Record</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this overtime record for{' '}
              <strong>{deletingRecord?.staff_username}</strong>? This action will soft-delete the
              record.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminOvertimeManagement;
