import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog';
import { 
  Edit, 
  Trash2, 
  Briefcase,
  MoreHorizontal,
  Calendar,
  Heart,
  Plus
} from 'lucide-react';
import { toast } from 'sonner';
import PositionFormModal from './PositionFormModal';
import { positionService } from '../../services/position';
import type { Position, CreatePositionRequest, UpdatePositionRequest } from '../../types/position';
import { DataTable } from '../ui/data-table';
import { DataTableColumnHeader } from '../ui/data-table-column-header';
import { Checkbox } from '../ui/checkbox';
import { SkeletonTable } from '../ui/skeleton-table';

import type { ExportColumn } from '../../utils/exportUtils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { type ColumnDef } from '@tanstack/react-table';

interface PositionManagementTabProps {
  companyId: number;
  companyName: string;
  commandAction?: 'create-position' | null;
}

const PositionManagementTab: React.FC<PositionManagementTabProps> = ({ 
  companyId, 
  companyName,
  commandAction
}) => {
  const [positions, setPositions] = useState<Position[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState<Position | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingPosition, setDeletingPosition] = useState<Position | null>(null);

  // Handle command action to create position
  useEffect(() => {
    if (commandAction === 'create-position') {
      console.log('Position command action received, but not opening modal automatically');
    }
  }, [commandAction]);

  // Export columns configuration
  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    { header: 'Position Name', accessorKey: 'position_name' },
    { header: 'Description', accessorKey: 'description' },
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
        const positionId = position.position_id || position.id;
        return (
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
              <Briefcase className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <div className="font-medium">{position.position_name}</div>
              <div className="text-sm text-muted-foreground">ID: {positionId}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "description",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Description" />
      ),
      cell: ({ row }) => {
        const description = row.getValue("description") as string | undefined;
        return (
          <div className="max-w-[300px]">
            {description ? (
              <span className="text-sm">{description}</span>
            ) : (
              <span className="text-sm text-muted-foreground italic">No description</span>
            )}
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
  }, [companyId]);

  const loadPositions = async () => {
    setIsLoading(true);
    setShowSkeleton(true);
    try {
      const result = await positionService.listPositionsByCompany(companyId);
      if (result.error) {
        toast.error(result.error);
      } else if (result.positions) {
        setPositions(result.positions);
      }
    } catch (error) {
      toast.error('Failed to load positions');
    } finally {
      setIsLoading(false);
      // Add 0.5 second delay for skeleton
      setTimeout(() => {
        setShowSkeleton(false);
      }, 500);
    }
  };

  const handleCreatePosition = () => {
    setEditingPosition(null);
    setIsCreateModalOpen(true);
  };

  const handleEditPosition = (position: Position) => {
    setEditingPosition(position);
    setIsCreateModalOpen(true);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Positions</h3>
          <p className="text-sm text-muted-foreground">
            Manage positions for {companyName}
          </p>
        </div>
        <Button onClick={handleCreatePosition}>
          <Plus className="w-4 h-4 mr-2" />
          Add Position
        </Button>
      </div>

      {/* Positions Data Table */}
      <Card>
        <CardContent className="p-6">
          {isLoading || showSkeleton ? (
            <SkeletonTable rows={5} columns={5} />
          ) : (
            <DataTable 
              columns={columns} 
              data={positions} 
              searchKey="position_name"
              searchPlaceholder="Search positions..."
              exportColumns={exportColumns}
              exportTitle="Positions"
              exportFilename="positions"
            />
          )}
        </CardContent>
      </Card>

      {/* Position Form Modal */}
      <PositionFormModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSave={handleSavePosition}
        companyId={companyId}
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

export default PositionManagementTab;

