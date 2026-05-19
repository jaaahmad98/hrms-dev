// import React from 'react';
import { DataTableColumnHeader } from '../ui/data-table-column-header';
import { 
  Calendar,
  Clock,
  MapPin,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import type { AttendanceRecord } from '../../types/attendance';
import type { ColumnDef } from '@tanstack/react-table';

const useAttendanceTableColumns = () => {
  const formatTime = (timeString: string) => {
    return new Date(timeString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  const formatDate = (timeString: string) => {
    return new Date(timeString).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'on_time':
        return (
          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
            <CheckCircle className="w-3 h-3 mr-1" />
            On Time
          </span>
        );
      case 'late':
        return (
          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
            <AlertCircle className="w-3 h-3 mr-1" />
            Late
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
            <CheckCircle className="w-3 h-3 mr-1" />
            Completed
          </span>
        );
      case 'active':
        return (
          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
            <Clock className="w-3 h-3 mr-1" />
            Active
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200">
            {status}
          </span>
        );
    }
  };

  const columns: ColumnDef<AttendanceRecord>[] = [
    {
      accessorKey: "date",
      id: "date",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Date" />
      ),
      cell: ({ row }) => {
        const record = row.original;
        return (
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-blue-100 flex items-center justify-center">
              <Calendar className="w-3 h-3 sm:w-4 sm:h-4 text-blue-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium text-sm">{formatDate(record.clock_in_time)}</div>
              <div className="text-xs text-muted-foreground">ID: {record.id}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "clock_in_time",
      id: "clock_in",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Clock In" />
      ),
      cell: ({ row }) => {
        const record = row.original;
        return (
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-green-600" />
            <span className="font-mono text-sm">{formatTime(record.clock_in_time)}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "clock_out_time",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Clock Out" />
      ),
      cell: ({ row }) => {
        const record = row.original;
        return record.clock_out_time ? (
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-red-600" />
            <span className="font-mono text-sm">{formatTime(record.clock_out_time)}</span>
          </div>
        ) : (
          <span className="text-muted-foreground text-sm">-</span>
        );
      },
    },
    {
      accessorKey: "total_hours",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Total Hours" />
      ),
      cell: ({ row }) => {
        const record = row.original;
        return record.total_hours ? (
          <span className="font-mono text-sm">{record.total_hours}</span>
        ) : (
          <span className="text-muted-foreground text-sm">-</span>
        );
      },
    },
    {
      accessorKey: "location_name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Location" />
      ),
      cell: ({ row }) => {
        const record = row.original;
        return record.location_name ? (
          <div className="flex items-center space-x-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            <span className="text-sm">{record.location_name}</span>
          </div>
        ) : (
          <span className="text-muted-foreground text-sm">-</span>
        );
      },
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const record = row.original;
        return getStatusBadge(record.status);
      },
    },
    {
      accessorKey: "notes",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Notes" />
      ),
      cell: ({ row }) => {
        const record = row.original;
        return record.notes ? (
          <span className="text-sm text-muted-foreground max-w-[200px] truncate block">
            {record.notes}
          </span>
        ) : (
          <span className="text-muted-foreground text-sm">-</span>
        );
      },
    },
  ];

  return { columns };
};

export { useAttendanceTableColumns };
export default useAttendanceTableColumns;


