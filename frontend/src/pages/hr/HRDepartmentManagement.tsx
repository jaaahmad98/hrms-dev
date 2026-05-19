import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { PageHeader } from '../../components/ui/page-header';
import { Button } from '../../components/ui/button';
import DepartmentFormModal from '../../components/admin/DepartmentFormModal';
import { Building, Edit, Trash2, MoreHorizontal, Plus, Users, MapPin } from 'lucide-react';
import { departmentService } from '../../services/department';
import type { Department, CreateDepartmentRequest, UpdateDepartmentRequest } from '../../types/department';
import { DataTable } from '../../components/ui/data-table';
import { DataTableColumnHeader } from '../../components/ui/data-table-column-header';
import { Checkbox } from '../../components/ui/checkbox';
import { DepartmentSkeletonTable } from '../../components/ui/skeleton-table';
import type { ExportColumn } from '../../utils/exportUtils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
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
import { type ColumnDef } from '@tanstack/react-table';

interface HRDepartmentManagementProps {
  user: {
    id: number;
    username: string;
    profile: {
      // Optional: admin users have no companyFK; in that case the page
      // fetches departments across all companies.
      companyFK?: number | null;
      staff_id: number;
    };
  };
}

const HRDepartmentManagement: React.FC<HRDepartmentManagementProps> = ({ user }) => {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingDepartment, setDeletingDepartment] = useState<Department | null>(null);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);

  const isAdminView = !user.profile.companyFK;

  // Export columns configuration
  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    { header: 'Department Name', accessorKey: 'department_name' },
    { header: 'Location', accessorKey: 'department_location' },
    ...(isAdminView ? [{ header: 'Company', accessorKey: 'company.company_name' as const }] : []),
    { header: 'Total Staff', accessorKey: 'total_staff' },
  ];

  // Column definitions for the data table
  const columns: ColumnDef<Department>[] = [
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
      accessorKey: "department_name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Department Name" />
      ),
      cell: ({ row }) => {
        const department = row.original;
        return (
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
              <Building className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <div className="font-medium">{department.department_name}</div>
              <div className="text-sm text-muted-foreground">ID: {department.id}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "department_location",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Location" />
      ),
      cell: ({ row }) => {
        const location = row.getValue("department_location") as string;
        return (
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-orange-100 dark:bg-orange-900/20">
              <MapPin className="w-3 h-3 text-orange-600 dark:text-orange-400" />
            </div>
            <span className="text-sm">{location || "Not set"}</span>
          </div>
        );
      },
    },
    ...(isAdminView ? [{
      id: "company",
      accessorFn: (row: Department) => row.company?.company_name ?? "—",
      header: ({ column }: any) => (
        <DataTableColumnHeader column={column} title="Company" />
      ),
      cell: ({ row }: any) => {
        const company = row.original.company;
        return (
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-emerald-100 dark:bg-emerald-900/20">
              <Building className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            </div>
            <span className="text-sm">{company?.company_name ?? "—"}</span>
          </div>
        );
      },
    } as ColumnDef<Department>] : []),
    {
      accessorKey: "total_staff",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Staff Count" />
      ),
      cell: ({ row }) => {
        const staffCount = row.getValue("total_staff") as number;
        return (
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-purple-100 dark:bg-purple-900/20">
              <Users className="w-3 h-3 text-purple-600 dark:text-purple-400" />
            </div>
            <span className="text-sm">{staffCount || 0}</span>
          </div>
        );
      },
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => {
        const department = row.original;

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
              <DropdownMenuItem
                onClick={() => navigator.clipboard.writeText(department.department_name)}
              >
                Copy department name
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleEditDepartment(department)}>
                <div className="mr-2 p-1 rounded bg-yellow-100 dark:bg-yellow-900/20">
                  <Edit className="h-3 w-3 text-yellow-600 dark:text-yellow-400" />
                </div>
                Edit department
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setDeletingDepartment(department)}
                className="text-red-600"
              >
                <div className="mr-2 p-1 rounded bg-red-100 dark:bg-red-900/20">
                  <Trash2 className="h-3 w-3 text-red-600 dark:text-red-400" />
                </div>
                Delete department
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  // Load departments on component mount
  useEffect(() => {
    loadDepartments();
  }, []);

  const loadDepartments = async (page: number = currentPage, size: number = pageSize) => {
    setIsLoading(true);
    setShowSkeleton(true);
    try {
      const companyId = user.profile.companyFK;

      // Admin (no company) -> list every department across companies.
      const result = companyId
        ? await departmentService.listDepartmentsByCompany(companyId)
        : await departmentService.listAllDepartments();

      if (result.error) {
        toast.error(result.error);
      } else if (result.departments) {
        setDepartments(result.departments);
        const totalItems = result.departments.length;
        const calculatedTotalPages = Math.ceil(totalItems / size);
        setTotalPages(calculatedTotalPages);
      }
    } catch (error) {
      console.error('Error loading departments:', error);
      toast.error('Failed to load departments');
    } finally {
      setIsLoading(false);
      // Add 0.5 second delay for skeleton
      setTimeout(() => {
        setShowSkeleton(false);
      }, 500);
    }
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    loadDepartments(page, pageSize);
  };

  // Handle page size change
  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1); // Reset to first page when changing page size
    loadDepartments(1, size);
  };

  const handleCreateDepartment = () => {
    setEditingDepartment(null);
    setIsModalOpen(true);
  };

  const handleEditDepartment = (department: Department) => {
    setEditingDepartment(department);
    setIsModalOpen(true);
  };

  const handleDeleteDepartment = async () => {
    if (!deletingDepartment) return;

    try {
      const result = await departmentService.deleteDepartment(deletingDepartment.id);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success('Department deleted successfully');
      setDepartments(prev => prev.filter(d => d.id !== deletingDepartment.id));
      setDeletingDepartment(null);
    } catch (error) {
      console.error('Delete department error:', error);
      toast.error('Failed to delete department');
    }
  };

  const handleSaveDepartment = async (departmentData: CreateDepartmentRequest | UpdateDepartmentRequest) => {
    setIsSubmitting(true);
    try {
      if (editingDepartment) {
        // Update existing department
        const result = await departmentService.updateDepartment(editingDepartment.id, departmentData);
        if ('error' in result && result.error) {
          toast.error(`Failed to update department: ${result.error}`);
          throw new Error(result.error);
        } else if ('fieldErrors' in result && result.fieldErrors) {
          // Return field errors to the form modal
          return { fieldErrors: result.fieldErrors };
        } else if ('department' in result && result.department) {
          toast.success('Department updated successfully');
          loadDepartments(); // Reload the list
        }
      } else {
        // Create new department
        const result = await departmentService.createDepartment(departmentData as CreateDepartmentRequest);
        if ('error' in result && result.error) {
          toast.error(`Failed to create department: ${result.error}`);
          throw new Error(result.error);
        } else if ('fieldErrors' in result && result.fieldErrors) {
          // Return field errors to the form modal
          return { fieldErrors: result.fieldErrors };
        } else if ('department' in result && result.department) {
          toast.success('Department created successfully');
          loadDepartments(); // Reload the list
        }
      }
    } catch (error) {
      // Error is already handled by toast above
      console.error('Department save error:', error);
      throw error; // Re-throw to let DepartmentFormModal know there was an error
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Department Management"
          description="Manage departments in your company"
        />
        <Card>
          <CardContent className="p-6">
            <DepartmentSkeletonTable />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Management"
        description={
          isAdminView
            ? "Browse and manage departments across every company"
            : "Manage departments in your company"
        }
      />

      {/* Departments Data Table */}
      <Card>
        <CardContent className="p-6">
          {showSkeleton ? (
            <DepartmentSkeletonTable />
          ) : (
            <DataTable 
              columns={columns} 
              data={departments} 
              searchKey="department_name"
              searchPlaceholder="Search departments..."
              onCreateUser={handleCreateDepartment}
              createButtonText="Add Department"
              exportColumns={exportColumns}
              exportTitle="Departments"
              exportFilename="departments"
              serverSidePagination={true}
              currentPage={currentPage}
              pageSize={pageSize}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </CardContent>
      </Card>

      {/* Department Form Modal — admin (no companyFK) gets a company picker
          rendered inside the modal; HR keeps the locked-company behaviour. */}
      <DepartmentFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingDepartment(null);
        }}
        onSave={handleSaveDepartment}
        companyId={user.profile.companyFK ?? null}
        department={editingDepartment}
        isLoading={isSubmitting}
        existingDepartments={departments}
      />

      <AlertDialog open={!!deletingDepartment} onOpenChange={() => setDeletingDepartment(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Department</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingDepartment?.department_name}"? This action cannot be undone and will affect all associated staff.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteDepartment} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default HRDepartmentManagement;