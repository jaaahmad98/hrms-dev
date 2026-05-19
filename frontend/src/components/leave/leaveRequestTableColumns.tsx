import { format } from 'date-fns';
import { type ColumnDef } from '@tanstack/react-table';
import { Button } from '../ui/button';
import { API_BASE_URL } from '../../services/api';
import { tokenService } from '../../services/token';
import { type LeaveRequest } from '../../services/leave';
import { createLeaveRequestColumns } from '../../pages/admin/admin_leave/LeaveRequestColumns';

interface BuildLeaveRequestColumnsParams {
  onViewDetails: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
  showCompanyColumn?: boolean;
  includeDateSubmitted?: boolean;
  includeDocumentColumns?: boolean;
}
const resolveFileUrl = (value: unknown) => {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  const apiOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
  const prefix = raw.startsWith('/') ? '' : '/';
  return `${apiOrigin}${prefix}${raw}`;
};

const documentCell = (value: unknown) => {
  const url = resolveFileUrl(value);
  if (!url) {
    return <span className="text-muted-foreground">Not Uploaded</span>;
  }
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          const token = tokenService.getAccessToken();
          if (!token) {
            window.open(url, '_blank', 'noopener,noreferrer');
            return;
          }
          const response = await fetch(url, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });
          if (!response.ok) {
            window.open(url, '_blank', 'noopener,noreferrer');
            return;
          }
          const blob = await response.blob();
          const objectUrl = URL.createObjectURL(blob);
          window.open(objectUrl, '_blank', 'noopener,noreferrer');
          window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        } catch (error) {
          console.error('Failed to open document:', error);
          window.open(url, '_blank', 'noopener,noreferrer');
        }
      }}
    >
      View PDF
    </Button>
  );
};

export const buildLeaveRequestColumns = ({
  onViewDetails,
  onApprove,
  onReject,
  showCompanyColumn = true,
  includeDateSubmitted = false,
  includeDocumentColumns = false,
}: BuildLeaveRequestColumnsParams): ColumnDef<LeaveRequest>[] => {
  const getAccessorKey = (column: ColumnDef<LeaveRequest>) =>
    'accessorKey' in column ? String(column.accessorKey) : undefined;
  const baseColumns = createLeaveRequestColumns({
    onViewDetails,
    onApprove,
    onReject,
  });

  const columns = [...baseColumns];
  const statusColumnIndex = columns.findIndex((column) => getAccessorKey(column) === 'status');

  if (includeDateSubmitted) {
    const submittedColumn: ColumnDef<LeaveRequest> = {
      accessorKey: 'created_at',
      header: 'Date Submitted',
      cell: ({ row }) => {
        const createdAt = row.getValue('created_at') as string | undefined;
        if (!createdAt) {
          return 'N/A';
        }
        const date = new Date(createdAt);
        return Number.isNaN(date.getTime()) ? 'N/A' : format(date, 'MMM dd, yyyy');
      },
    };

    if (statusColumnIndex >= 0) {
      columns.splice(statusColumnIndex, 0, submittedColumn);
    } else {
      columns.push(submittedColumn);
    }
  }

  if (includeDocumentColumns) {
    const documentColumns: ColumnDef<LeaveRequest>[] = [
      {
        accessorKey: 'scanned_form',
        header: 'Approved File',
        cell: ({ row }) => documentCell(row.getValue('scanned_form')),
      },
      {
        accessorKey: 'attachment',
        header: 'Attachment',
        cell: ({ row }) => documentCell(row.getValue('attachment')),
      },
    ];

    const nextStatusIndex = columns.findIndex((column) => getAccessorKey(column) === 'status');
    if (nextStatusIndex >= 0) {
      columns.splice(nextStatusIndex, 0, ...documentColumns);
    } else {
      columns.push(...documentColumns);
    }
  }

  if (!showCompanyColumn) {
    return columns.filter((column) => getAccessorKey(column) !== 'company_name');
  }

  return columns;
};

