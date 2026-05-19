import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Edit, Trash2, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { shiftService } from '../../services/shift';
import type { Shift, CreateShiftRequest, UpdateShiftRequest } from '../../types/shift';
import ShiftFormModal from '../../components/admin/ShiftFormModal';
import { DataTable } from '../../components/ui/data-table';
import type { ColumnDef } from '@tanstack/react-table';
import { Badge } from '../../components/ui/badge';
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
import { ShiftSkeletonTable } from '../../components/ui/skeleton-table';
import type { ExportColumn } from '../../utils/exportUtils';
import type { User } from '../../types/auth';
import { PageHeader } from '../../components/ui/page-header';

interface HRShiftManagementProps {
  user: User;
}

const HRShiftManagement: React.FC<HRShiftManagementProps> = ({ user }) => {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [deletingShift, setDeletingShift] = useState<Shift | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);

  // Export columns configuration
  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    { header: 'Shift Name', accessorKey: 'shift_name' },
    { header: 'Type', accessorKey: 'shift_type' },
    { header: 'Start Time', accessorKey: 'start_hour', cell: (value: any) => value ? value.substring(0, 5) : '--:--' },
    { header: 'End Time', accessorKey: 'end_hour', cell: (value: any) => value ? value.substring(0, 5) : '--:--' },
    { header: 'Grace Period (min)', accessorKey: 'grace_period_minutes' },
    { header: 'Description', accessorKey: 'description' },
    { header: 'Status', accessorKey: 'is_active', cell: (value: any) => value ? 'Active' : 'Inactive' },
  ];

  // Load shifts on component mount
  useEffect(() => {
    loadShifts();
  }, []);

  const loadShifts = async () => {
    if (isLoading) {
      setIsLoading(true);
      setShowSkeleton(true);
    } else {
      setIsRefreshing(true);
    }
    try {
      const companyId = user.profile.companyFK;
      if (!companyId) {
        toast.error('Unable to determine your company. Please contact administrator.');
        return;
      }

      const result = await shiftService.listShiftsByCompany(companyId);
      if (result.error) {
        toast.error(result.error);
      } else if (result.shifts) {
        setShifts(result.shifts);
        // Calculate total pages based on data length and page size
        const totalItems = result.shifts.length;
        const calculatedTotalPages = Math.ceil(totalItems / pageSize);
        setTotalPages(calculatedTotalPages);
      }
    } catch (error) {
      console.error('Error loading shifts:', error);
      toast.error('Failed to load shifts');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      // Add 0.5 second delay for skeleton
      if (isLoading) {
        setTimeout(() => {
          setShowSkeleton(false);
        }, 500);
      }
    }
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    loadShifts();
  };

  // Handle page size change
  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1); // Reset to first page when changing page size
    loadShifts();
  };

  const handleCreateShift = () => {
    setEditingShift(null);
    setIsModalOpen(true);
  };

  const handleEditShift = (shift: Shift) => {
    setEditingShift(shift);
    setIsModalOpen(true);
  };

  const handleSaveShift = async (shiftData: CreateShiftRequest | UpdateShiftRequest) => {
    try {
      let result;
      if (editingShift) {
        result = await shiftService.updateShift(editingShift.id, shiftData as UpdateShiftRequest);
        if (result.shift) {
          toast.success('Shift updated successfully');
          await loadShifts();
          setIsModalOpen(false);
        }
      } else {
        result = await shiftService.createShift(shiftData as CreateShiftRequest);
        if (result.shift) {
          toast.success('Shift created successfully');
          await loadShifts();
          setIsModalOpen(false);
        }
      }
      
      if (result.error) {
        // Re-throw the error so the modal can handle it
        throw new Error(result.error);
      }
      
      return result;
    } catch (error) {
      console.error('Error saving shift:', error);
      throw error; // Re-throw so the modal can handle field-level errors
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
      await loadShifts();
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

  // Column definitions for the data table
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
      accessorKey: 'grace_period_minutes',
      header: 'Grace Period',
      cell: ({ row }) => {
        const gracePeriod = row.getValue('grace_period_minutes') as number;
        return (
          <div className="flex items-center gap-1">
            <span className="text-sm font-mono">{gracePeriod}</span>
            <span className="text-xs text-muted-foreground">min</span>
          </div>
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
              onClick={() => handleEditShift(shift)}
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shift Management"
        description="Manage work shifts for your company"
      />
      
      <Card>
        <CardContent className="p-6">
          {showSkeleton ? (
            <ShiftSkeletonTable />
          ) : (
            <div className="relative">
              {/* Refresh indicator */}
              {isRefreshing && (
                <div className="absolute top-2 right-2 z-10 bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm flex items-center gap-2">
                  <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  <span>Refreshing...</span>
                </div>
              )}
              <DataTable 
                columns={columns} 
                data={shifts} 
                searchKey="shift_name"
                searchPlaceholder="Search shifts..."
                onCreateUser={handleCreateShift}
                createButtonText="Add Shift"
                exportColumns={exportColumns}
                exportTitle="Shifts"
                exportFilename="shifts"
                serverSidePagination={true}
                currentPage={currentPage}
                pageSize={pageSize}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Shift Form Modal */}
      <ShiftFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingShift(null);
        }}
        onSubmit={handleSaveShift}
        shift={editingShift}
        companyId={user.profile.companyFK}
      />

      {/* Delete Confirmation Dialog */}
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

export default HRShiftManagement;