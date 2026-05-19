import React from 'react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Plus, Edit, Trash2, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { shiftService } from '../../services/shift';
import type { Shift, CreateShiftRequest, UpdateShiftRequest } from '../../types/shift';
import ShiftFormModal from './ShiftFormModal';
import { DataTable } from '../ui/data-table';
import type { ColumnDef } from '@tanstack/react-table';
import { Badge } from '../ui/badge';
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
import { ShiftSkeletonTable } from '../ui/skeleton-table';

interface ShiftManagementTabProps {
  companyId: number;
  companyName?: string;
  commandAction?: 'create-shift' | null;
}

export const ShiftManagementTab: React.FC<ShiftManagementTabProps> = ({ companyId, companyName, commandAction }) => {
  const [shifts, setShifts] = React.useState<Shift[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [showSkeleton, setShowSkeleton] = React.useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false);
  const [editingShift, setEditingShift] = React.useState<Shift | null>(null);
  const [deletingShift, setDeletingShift] = React.useState<Shift | null>(null);

  // Handle command action to create shift - just navigate, don't open modal
  React.useEffect(() => {
    if (commandAction === 'create-shift') {
      // Just clear the command action, don't open modal automatically
      console.log('Shift command action received, but not opening modal automatically');
    }
  }, [commandAction]);

  const loadShifts = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await shiftService.listShiftsByCompany(companyId);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      setShifts(result.shifts || []);
    } catch (error) {
      console.error('Load shifts error:', error);
      toast.error('Failed to load shifts');
    } finally {
      setIsLoading(false);
      // Show skeleton for 0.5 seconds
      setTimeout(() => setShowSkeleton(false), 500);
    }
  }, [companyId]);

  React.useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  const handleSaveShift = async (shiftData: CreateShiftRequest | UpdateShiftRequest) => {
    if (editingShift) {
      const result = await shiftService.updateShift(editingShift.id, shiftData as UpdateShiftRequest);
      if (result.shift) {
        setShifts(prev => prev.map(s => s.id === editingShift.id ? result.shift : s));
        await loadShifts();
        setIsCreateModalOpen(false);
      }
      return result;
    } else {
      const result = await shiftService.createShift(shiftData as CreateShiftRequest);
      if (result.shift) {
        await loadShifts();
        setIsCreateModalOpen(false);
      }
      return result;
    }
  };

  const handleDeleteShift = async () => {
    if (!deletingShift) return;

    try {
      const result = await shiftService.deleteShift(deletingShift.id);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success('Shift deleted successfully');
      setShifts(prev => prev.filter(s => s.id !== deletingShift.id));
      setDeletingShift(null);
    } catch (error) {
      console.error('Delete shift error:', error);
      toast.error('Failed to delete shift');
    }
  };

  const getShiftTypeColor = (shiftType: string) => {
    switch (shiftType) {
      case 'morning':
        return 'bg-blue-100 text-blue-800';
      case 'afternoon':
        return 'bg-orange-100 text-orange-800';
      case 'night':
        return 'bg-purple-100 text-purple-800';
      case 'custom':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const columns: ColumnDef<Shift>[] = [
    {
      accessorKey: 'id',
      header: 'ID',
      cell: ({ row }) => <span className="text-sm text-muted-foreground">#{row.getValue('id')}</span>,
    },
    {
      accessorKey: 'shift_name',
      header: 'Shift Name',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-muted-foreground" />
          <span className="font-medium">{row.getValue('shift_name')}</span>
        </div>
      ),
    },
    {
      accessorKey: 'shift_type',
      header: 'Type',
      cell: ({ row }) => {
        const shiftType = row.getValue('shift_type') as string;
        return (
          <Badge className={getShiftTypeColor(shiftType)}>
            {shiftType.charAt(0).toUpperCase() + shiftType.slice(1)}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'start_hour',
      header: 'Start Time',
      cell: ({ row }) => {
        const startHour = row.getValue('start_hour') as string;
        return (
          <span className="text-sm font-mono">
            {startHour ? startHour.substring(0, 5) : '--:--'}
          </span>
        );
      },
    },
    {
      accessorKey: 'end_hour',
      header: 'End Time',
      cell: ({ row }) => {
        const endHour = row.getValue('end_hour') as string;
        return (
          <span className="text-sm font-mono">
            {endHour ? endHour.substring(0, 5) : '--:--'}
          </span>
        );
      },
    },
    {
      accessorKey: 'description',
      header: 'Description',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground max-w-[200px] truncate">
          {row.getValue('description')}
        </span>
      ),
    },
    {
      accessorKey: 'is_active',
      header: 'Status',
      cell: ({ row }) => {
        const isActive = row.getValue('is_active') as boolean;
        return (
          <Badge variant={isActive ? 'default' : 'secondary'}>
            {isActive ? 'Active' : 'Inactive'}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const shift = row.original;
        return (
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditingShift(shift);
                setIsCreateModalOpen(true);
              }}
            >
              <Edit className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeletingShift(shift)}
              className="text-red-600 hover:text-red-700"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        );
      },
    },
  ];

  if (isLoading || showSkeleton) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-semibold">Shifts</h3>
            <p className="text-sm text-muted-foreground">
              Manage shifts for {companyName || 'this company'}
            </p>
          </div>
          <Button onClick={() => {
            setEditingShift(null);
            setIsCreateModalOpen(true);
          }}>
            <Plus className="w-4 h-4 mr-2" />
            Add Shift
          </Button>
        </div>

        {/* Shifts Data Table */}
        <Card>
          <CardContent className="p-6">
            <ShiftSkeletonTable />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Shifts</h3>
          <p className="text-sm text-muted-foreground">
            Manage shifts for {companyName || 'this company'}
          </p>
        </div>
        <Button onClick={() => {
          setEditingShift(null);
          setIsCreateModalOpen(true);
        }}>
          <Plus className="w-4 h-4 mr-2" />
          Add Shift
        </Button>
      </div>

      {/* Shifts Data Table */}
      <Card>
        <CardContent className="p-6">
          <DataTable
            columns={columns}
            data={shifts}
            searchKey="shift_name"
            searchPlaceholder="Search shifts..."
            exportColumns={[
              { header: 'ID', accessorKey: 'id' },
              { header: 'Shift Name', accessorKey: 'shift_name' },
              { header: 'Type', accessorKey: 'shift_type' },
              { header: 'Start Time', accessorKey: 'start_hour', cell: (value: any) => value ? value.substring(0, 5) : '--:--' },
              { header: 'End Time', accessorKey: 'end_hour', cell: (value: any) => value ? value.substring(0, 5) : '--:--' },
              { header: 'Description', accessorKey: 'description' },
              { header: 'Status', accessorKey: 'is_active', cell: (value: any) => value ? 'Active' : 'Inactive' },
            ]}
            exportTitle="Shifts"
            exportFilename="shifts"
          />
        </CardContent>
      </Card>

      <ShiftFormModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingShift(null);
        }}
        onSubmit={handleSaveShift}
        shift={editingShift}
        companyId={companyId}
      />

      <AlertDialog open={!!deletingShift} onOpenChange={() => setDeletingShift(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Shift</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingShift?.shift_name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteShift} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ShiftManagementTab;
