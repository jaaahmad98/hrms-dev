import React from 'react';
import { Button } from '../../ui/button';
import { Checkbox } from '../../ui/checkbox';
import { DataTableColumnHeader } from '../../ui/data-table-column-header';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../ui/dropdown-menu';
import { 
  Edit, 
  Trash2, 
  Building2,
  MoreHorizontal,
  Users,
  MapPin,
  Clock,
  Building
} from 'lucide-react';
import type { Company } from '../../../types/company';
import type { ColumnDef } from '@tanstack/react-table';

interface CompanyTableColumnsProps {
  onViewDetails: (company: Company) => void;
  onEditCompany: (company: Company) => void;
  onDeleteCompany: (company: Company) => void;
}

const useCompanyTableColumns = ({
  onViewDetails,
  onEditCompany,
  onDeleteCompany
}: CompanyTableColumnsProps) => {
  const columns: ColumnDef<Company>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "company_name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Company Name" />
      ),
      cell: ({ row }) => {
        const company = row.original;
        return (
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
              <Building2 className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <div className="font-medium">{company.company_name}</div>
              <div className="text-sm text-muted-foreground">ID: {company.id}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "full_address",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Address" />
      ),
      cell: ({ row }) => {
        const address = row.getValue("full_address") as string;
        const truncatedAddress = address && address.length > 50 
          ? `${address.substring(0, 50)}...` 
          : address || "Not set";
        return (
          <div className="text-sm" title={address || "Not set"}>
            {truncatedAddress}
          </div>
        );
      },
    },
    {
      accessorKey: "company_phone",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Phone" />
      ),
      cell: ({ row }) => {
        const phone = row.getValue("company_phone") as string;
        return (
          <div className="text-sm">
            {phone || "Not set"}
          </div>
        );
      },
    },
    {
      accessorKey: "company_email",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Email" />
      ),
      cell: ({ row }) => {
        const email = row.getValue("company_email") as string;
        return (
          <div className="text-sm">
            {email || "Not set"}
          </div>
        );
      },
    },
    {
      accessorKey: "statistics",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Statistics" />
      ),
      cell: ({ row }) => {
        const stats = row.getValue("statistics") as Company['statistics'];
        return (
          <div className="flex items-center gap-2 text-xs">
            <div className="flex items-center gap-1">
              <Building className="w-3 h-3 text-blue-500" />
              <span>{stats?.total_departments || 0}</span>
            </div>
            <div className="flex items-center gap-1">
              <MapPin className="w-3 h-3 text-green-500" />
              <span>{stats?.total_locations || 0}</span>
            </div>
            <div className="flex items-center gap-1">
              <Users className="w-3 h-3 text-purple-500" />
              <span>{stats?.total_staff || 0}</span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-orange-500" />
              <span>{stats?.total_shifts || 0}</span>
            </div>
          </div>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const company = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => onViewDetails(company)}>
                <div className="mr-2 p-1 rounded bg-blue-100 dark:bg-blue-900/20">
                  <Building2 className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                </div>
                View Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onEditCompany(company)}>
                <div className="mr-2 p-1 rounded bg-yellow-100 dark:bg-yellow-900/20">
                  <Edit className="h-3 w-3 text-yellow-600 dark:text-yellow-400" />
                </div>
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={() => onDeleteCompany(company)}
                className="text-red-600"
              >
                <div className="mr-2 p-1 rounded bg-red-100 dark:bg-red-900/20">
                  <Trash2 className="h-3 w-3 text-red-600 dark:text-red-400" />
                </div>
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return columns;
};

export default useCompanyTableColumns;
