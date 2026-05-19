import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { PageHeader } from '../../components/ui/page-header';
import { Button } from '../../components/ui/button';
import PositionFormModal from '../../components/admin/PositionFormModal';
import { Briefcase, Edit, Trash2, MoreHorizontal, Plus, Calendar, Heart } from 'lucide-react';
import { positionService } from '../../services/position';
import type { Position, CreatePositionRequest, UpdatePositionRequest } from '../../types/position';
import { DataTable } from '../../components/ui/data-table';
import { DataTableColumnHeader } from '../../components/ui/data-table-column-header';
import { Checkbox } from '../../components/ui/checkbox';
import { SkeletonTable } from '../../components/ui/skeleton-table';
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

interface HRPositionManagementProps {
  user: {
    id: number;
    username: string;
    profile: {
      companyFK: number;
      staff_id: number;
    };
  };
}

const HRPositionManagement: React.FC<HRPositionManagementProps> = ({ user }) => {
  const navigate = useNavigate();
  const [positions, setPositions] = useState<Position[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState<Position | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingPosition, setDeletingPosition] = useState<Position | null>(null);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);

  // Export columns configuration
  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    { header: 'Position Name', accessorKey: 'position_name' },
    { header: 'Annual Leave', accessorKey: 'annual_leave' },
    { header: 'Medical Leave', accessorKey: 'medical_leave' },
    { header: 'Compassionate Leave', accessorKey: 'compassionate_leave' },
  ];

  // Column definitions for the data table
  const columns: ColumnDef<Position>[] = [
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
      accessorKey: "position_name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Position Name" />
      ),
      cell: ({ row }) => {
        const position = row.original;
        return (
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
              <Briefcase className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <div className="font-medium">{position.position_name}</div>
              <div className="text-sm text-muted-foreground">ID: {position.id}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "annual_leave",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Annual Leave" />
      ),
      cell: ({ row }) => {
        const annualLeave = row.getValue("annual_leave") as number;
        return (
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-green-100 dark:bg-green-900/20">
              <Calendar className="w-3 h-3 text-green-600 dark:text-green-400" />
            </div>
            <span className="text-sm">{annualLeave} days</span>
          </div>
        );
      },
    },
    {
      accessorKey: "medical_leave",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Medical Leave" />
      ),
      cell: ({ row }) => {
        const medicalLeave = row.getValue("medical_leave") as number;
        return (
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-red-100 dark:bg-red-900/20">
              <Heart className="w-3 h-3 text-red-600 dark:text-red-400" />
            </div>
            <span className="text-sm">{medicalLeave} days</span>
          </div>
        );
      },
    },
    {
      accessorKey: "compassionate_leave",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Compassionate Leave" />
      ),
      cell: ({ row }) => {
        const compassionateLeave = row.getValue("compassionate_leave") as number;
        return (
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-purple-100 dark:bg-purple-900/20">
              <Heart className="w-3 h-3 text-purple-600 dark:text-purple-400" />
            </div>
            <span className="text-sm">{compassionateLeave} days</span>
          </div>
        );
      },
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => {
        const position = row.original;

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
                onClick={() => navigator.clipboard.writeText(position.position_name)}
              >
                Copy position name
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleEditPosition(position)}>
                <div className="mr-2 p-1 rounded bg-yellow-100 dark:bg-yellow-900/20">
                  <Edit className="h-3 w-3 text-yellow-600 dark:text-yellow-400" />
                </div>
                Edit position
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setDeletingPosition(position)}
                className="text-red-600"
              >
                <div className="mr-2 p-1 rounded bg-red-100 dark:bg-red-900/20">
                  <Trash2 className="h-3 w-3 text-red-600 dark:text-red-400" />
                </div>
                Delete position
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  // Load positions on component mount
  useEffect(() => {
    loadPositions();
  }, []);

  const loadPositions = async (page: number = currentPage, size: number = pageSize) => {
    setIsLoading(true);
    setShowSkeleton(true);
    try {
      const companyId = user.profile.companyFK;
      if (!companyId) {
        toast.error('Unable to determine your company. Please contact administrator.');
        return;
      }

      const result = await positionService.listPositionsByCompany(companyId);
      if (result.error) {
        toast.error(result.error);
      } else if (result.positions) {
        setPositions(result.positions);
        // Calculate total pages based on data length and page size
        const totalItems = result.positions.length;
        const calculatedTotalPages = Math.ceil(totalItems / size);
        setTotalPages(calculatedTotalPages);
      }
    } catch (error) {
      console.error('Error loading positions:', error);
      toast.error('Failed to load positions');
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
    loadPositions(page, pageSize);
  };

  // Handle page size change
  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1); // Reset to first page when changing page size
    loadPositions(1, size);
  };

  const handleCreatePosition = () => {
    setEditingPosition(null);
    setIsModalOpen(true);
  };

  const handleEditPosition = (position: Position) => {
    setEditingPosition(position);
    setIsModalOpen(true);
  };

  const handleDeletePosition = async () => {
    if (!deletingPosition) return;

    try {
      const result = await positionService.deletePosition(deletingPosition.id);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success('Position deleted successfully');
      setPositions(prev => prev.filter(p => p.id !== deletingPosition.id));
      setDeletingPosition(null);
    } catch (error) {
      console.error('Delete position error:', error);
      toast.error('Failed to delete position');
    }
  };

  const handleSavePosition = async (positionData: CreatePositionRequest | UpdatePositionRequest) => {
    setIsSubmitting(true);
    try {
      if (editingPosition) {
        // Update existing position
        const result = await positionService.updatePosition(editingPosition.id, positionData);
        if ('error' in result && result.error) {
          toast.error(`Failed to update position: ${result.error}`);
          throw new Error(result.error);
        } else if ('fieldErrors' in result && result.fieldErrors) {
          // Return field errors to the form modal
          return { fieldErrors: result.fieldErrors };
        } else if ('position' in result && result.position) {
          toast.success('Position updated successfully');
          loadPositions(); // Reload the list
        }
      } else {
        // Create new position
        const result = await positionService.createPosition(positionData as CreatePositionRequest);
        if ('error' in result && result.error) {
          toast.error(`Failed to create position: ${result.error}`);
          throw new Error(result.error);
        } else if ('fieldErrors' in result && result.fieldErrors) {
          // Return field errors to the form modal
          return { fieldErrors: result.fieldErrors };
        } else if ('position' in result && result.position) {
          toast.success('Position created successfully');
          loadPositions(); // Reload the list
        }
      }
    } catch (error) {
      // Error is already handled by toast above
      console.error('Position save error:', error);
      throw error; // Re-throw to let PositionFormModal know there was an error
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Position Management"
          description="Manage positions in your company"
        />
        <Card>
          <CardContent className="p-6">
            <SkeletonTable rows={5} columns={5} />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Position Management"
        description="Manage positions in your company"
      />

      {/* Positions Data Table */}
      <Card>
        <CardContent className="p-6">
          {showSkeleton ? (
            <SkeletonTable rows={5} columns={5} />
          ) : (
            <DataTable 
              columns={columns} 
              data={positions} 
              searchKey="position_name"
              searchPlaceholder="Search positions..."
              onCreateUser={handleCreatePosition}
              createButtonText="Add Position"
              exportColumns={exportColumns}
              exportTitle="Positions"
              exportFilename="positions"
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

      {/* Position Form Modal */}
      <PositionFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingPosition(null);
        }}
        onSave={handleSavePosition}
        companyId={user.profile.companyFK}
        position={editingPosition}
        isLoading={isSubmitting}
        existingPositions={positions}
      />

      <AlertDialog open={!!deletingPosition} onOpenChange={() => setDeletingPosition(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Position</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingPosition?.position_name}"? This action cannot be undone and will affect all associated staff.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletePosition} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default HRPositionManagement;

