import React from 'react';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { DataTableColumnHeader } from '../../../components/ui/data-table-column-header';
import { Building2, User, Eye, CheckCircle2, XCircle } from 'lucide-react';
import { type ColumnDef } from '@tanstack/react-table';
import { type LeaveRequest } from '../../../services/leave';
import { format } from 'date-fns';

interface LeaveRequestColumnsProps {
  onViewDetails: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
}

export const getStatusBadge = (status: string) => {
  switch (status) {
    case 'Approved':
      return <Badge className="bg-green-500 hover:bg-green-600">Approved</Badge>;
    case 'Rejected':
      return <Badge className="bg-red-500 hover:bg-red-600">Rejected</Badge>;
    case 'Pending':
      return <Badge className="bg-yellow-500 hover:bg-yellow-600">Pending</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

export const createLeaveRequestColumns = ({
  onViewDetails,
  onApprove,
  onReject,
}: LeaveRequestColumnsProps): ColumnDef<LeaveRequest>[] => [
  {
    accessorKey: 'id',
    header: ({ column }) => <DataTableColumnHeader column={column} title="ID" />,
    cell: ({ row }) => <div className="font-medium">{row.getValue('id')}</div>,
  },
  {
    accessorKey: 'staff_name',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Staff Name" />,
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <User className="w-4 h-4 text-muted-foreground" />
        <span>{row.getValue('staff_name') || 'N/A'}</span>
      </div>
    ),
  },
  {
    accessorKey: 'company_name',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Company" />,
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <Building2 className="w-4 h-4 text-muted-foreground" />
        <span>{row.getValue('company_name') || 'N/A'}</span>
      </div>
    ),
  },
  {
    accessorKey: 'leave_type_name',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Leave Type" />,
    cell: ({ row }) => <div>{row.getValue('leave_type_name') || 'N/A'}</div>,
  },
  {
    accessorKey: 'start_date',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Start Date" />,
    cell: ({ row }) => {
      const date = row.getValue('start_date') as string;
      return date ? format(new Date(date), 'MMM dd, yyyy') : 'N/A';
    },
  },
  {
    accessorKey: 'end_date',
    header: ({ column }) => <DataTableColumnHeader column={column} title="End Date" />,
    cell: ({ row }) => {
      const date = row.getValue('end_date') as string;
      return date ? format(new Date(date), 'MMM dd, yyyy') : 'N/A';
    },
  },
  {
    accessorKey: 'total_days',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Days" />,
    cell: ({ row }) => {
      const days = row.getValue('total_days');
      const isHalfDay = row.original.is_half_day;
      return <div>{days ? `${days}${isHalfDay ? ' (Half Day)' : ''}` : 'N/A'}</div>;
    },
  },
  {
    accessorKey: 'remarks',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Remarks" />,
    cell: ({ row }) => {
      const remarks = row.getValue('remarks') as string | undefined;
      return <div className="whitespace-pre-wrap">{remarks?.trim() ? remarks : '—'}</div>;
    },
  },
  {
    accessorKey: 'status',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
    cell: ({ row }) => getStatusBadge(row.getValue('status')),
  },
  {
    id: 'actions',
    header: 'Actions',
    cell: ({ row }) => {
      const request = row.original;
      return (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onViewDetails(request)}
            className="h-8 w-8 p-0"
          >
            <Eye className="w-4 h-4" />
          </Button>
          {request.status === 'Pending' && onApprove && onReject && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onApprove(request)}
                className="h-8 w-8 p-0 text-green-600 hover:text-green-700"
              >
                <CheckCircle2 className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onReject(request)}
                className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
              >
                <XCircle className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>
      );
    },
  },
];

