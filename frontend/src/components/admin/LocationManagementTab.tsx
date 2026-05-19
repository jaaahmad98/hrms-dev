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
  MapPin,
  MoreHorizontal,
  Navigation,
  Plus,
  Globe,
  Building2
} from 'lucide-react';
import { toast } from 'sonner';
import LocationFormModal from './LocationFormModal';
import { locationService } from '../../services/location';
import type { Location, CreateLocationRequest, UpdateLocationRequest } from '../../types/location';
import { DataTable } from '../ui/data-table';
import { DataTableColumnHeader } from '../ui/data-table-column-header';
import { Checkbox } from '../ui/checkbox';
import { LocationSkeletonTable } from '../ui/skeleton-table';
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

interface LocationManagementTabProps {
  companyId: number;
  companyName: string;
  commandAction?: 'create-location' | null;
}

const LocationManagementTab: React.FC<LocationManagementTabProps> = ({ 
  companyId, 
  companyName,
  commandAction
}) => {
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingLocation, setDeletingLocation] = useState<Location | null>(null);

  // Handle command action to create location - just navigate, don't open modal
  useEffect(() => {
    if (commandAction === 'create-location') {
      // Just clear the command action, don't open modal automatically
      console.log('Location command action received, but not opening modal automatically');
    }
  }, [commandAction]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Export columns configuration
  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    { header: 'Location Name', accessorKey: 'location_name' },
    { header: 'Location Type', accessorKey: 'location_type' },
    { header: 'Address Line 1', accessorKey: 'address1' },
    { header: 'Address Line 2', accessorKey: 'address2' },
    { header: 'Address Line 3', accessorKey: 'address3' },
    { header: 'Latitude', accessorKey: 'latitude' },
    { header: 'Longitude', accessorKey: 'longitude' },
    { header: 'Radius (m)', accessorKey: 'radius' },
  ];

  // Column definitions for the data table
  const columns: ColumnDef<Location>[] = [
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
      accessorKey: "location_name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Location Name" />
      ),
      cell: ({ row }) => {
        const location = row.original;
        return (
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
              <MapPin className="w-4 h-4 text-green-600" />
            </div>
            <div>
              <div className="font-medium">{location.location_name}</div>
              <div className="text-sm text-muted-foreground">ID: {location.id}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "location_type",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Type" />
      ),
      cell: ({ row }) => {
        const type = row.getValue("location_type") as string;
        return (
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-blue-100 dark:bg-blue-900/20">
              <Building2 className="w-3 h-3 text-blue-600 dark:text-blue-400" />
            </div>
            <span className="text-sm">{type}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "coordinates",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Coordinates" />
      ),
      cell: ({ row }) => {
        const location = row.original;
        return (
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-green-100 dark:bg-green-900/20">
              <Navigation className="w-3 h-3 text-green-600 dark:text-green-400" />
            </div>
            <span className="text-sm">
              {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "radius",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Radius" />
      ),
      cell: ({ row }) => {
        const radius = row.getValue("radius") as number;
        return (
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-purple-100 dark:bg-purple-900/20">
              <Globe className="w-3 h-3 text-purple-600 dark:text-purple-400" />
            </div>
            <span className="text-sm">{radius}m</span>
          </div>
        );
      },
    },
    {
      accessorKey: "address",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Address" />
      ),
      cell: ({ row }) => {
        const location = row.original;
        const fullAddress = [
          location.address1,
          location.address2,
          location.address3
        ].filter(Boolean).join(', ');
        
        const truncatedAddress = fullAddress.length > 50 
          ? `${fullAddress.substring(0, 50)}...` 
          : fullAddress || "Not set";
        
        return (
          <div className="text-sm" title={fullAddress || "Not set"}>
            {truncatedAddress}
          </div>
        );
      },
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => {
        const location = row.original;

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
                onClick={() => navigator.clipboard.writeText(location.location_name)}
              >
                Copy location name
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigator.clipboard.writeText(`${location.latitude}, ${location.longitude}`)}
              >
                Copy coordinates
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleEditLocation(location)}>
                <div className="mr-2 p-1 rounded bg-yellow-100 dark:bg-yellow-900/20">
                  <Edit className="h-3 w-3 text-yellow-600 dark:text-yellow-400" />
                </div>
                Edit location
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => setDeletingLocation(location)}
                className="text-red-600"
              >
                <div className="mr-2 p-1 rounded bg-red-100 dark:bg-red-900/20">
                  <Trash2 className="h-3 w-3 text-red-600 dark:text-red-400" />
                </div>
                Delete location
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  // Load locations on component mount
  useEffect(() => {
    loadLocations();
  }, [companyId]);

  const loadLocations = async () => {
    if (isLoading) {
      setIsLoading(true);
      setShowSkeleton(true);
    } else {
      setIsRefreshing(true);
    }
    try {
      const result = await locationService.listLocationsByCompany(companyId);
      if (result.error) {
        toast.error(result.error);
      } else if (result.locations) {
        setLocations(result.locations);
      }
    } catch (error) {
      toast.error('Failed to load locations');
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

  const handleCreateLocation = () => {
    setEditingLocation(null);
    setIsCreateModalOpen(true);
  };

  const handleEditLocation = (location: Location) => {
    setEditingLocation(location);
    setIsCreateModalOpen(true);
  };

  const handleDeleteLocation = async () => {
    if (!deletingLocation) return;

    try {
      const result = await locationService.deleteLocationWithAssignments(deletingLocation.id);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success('Location and associated assignments deleted successfully');
      setLocations(prev => prev.filter(l => l.id !== deletingLocation.id));
      setDeletingLocation(null);
    } catch (error) {
      console.error('Delete location error:', error);
      toast.error('Failed to delete location');
    }
  };

  const handleSaveLocation = async (locationData: CreateLocationRequest | UpdateLocationRequest) => {
    setIsSubmitting(true);
    try {
      if (editingLocation) {
        // Update existing location
        const result = await locationService.updateLocation(editingLocation.id, locationData);
        if ('error' in result && result.error) {
          toast.error(`Failed to update location: ${result.error}`);
          throw new Error(result.error);
        } else if ('fieldErrors' in result && result.fieldErrors) {
          // Return field errors to the form modal - don't close modal
          return { fieldErrors: result.fieldErrors };
        } else if ('location' in result && result.location) {
          toast.success('Location updated successfully');
          // Small delay to ensure the backend has processed the update
          setTimeout(async () => {
            await loadLocations(); // Wait for the list to reload
            setIsCreateModalOpen(false); // Close the modal after successful update
          }, 500);
        }
      } else {
        // Create new location
        const result = await locationService.createLocation(locationData as CreateLocationRequest);
        if ('error' in result && result.error) {
          toast.error(`Failed to create location: ${result.error}`);
          throw new Error(result.error);
        } else if ('fieldErrors' in result && result.fieldErrors) {
          // Return field errors to the form modal - don't close modal
          return { fieldErrors: result.fieldErrors };
        } else if ('location' in result && result.location) {
          toast.success('Location created successfully');
          // Small delay to ensure the backend has processed the creation
          setTimeout(async () => {
            await loadLocations(); // Wait for the list to reload
            setIsCreateModalOpen(false); // Close the modal after successful creation
          }, 500);
        }
      }
    } catch (error) {
      // Error is already handled by toast above
      console.error('Location save error:', error);
      throw error; // Re-throw to let LocationFormModal know there was an error
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Locations</h3>
          <p className="text-sm text-muted-foreground">
            Manage locations for {companyName}
          </p>
        </div>
        <Button onClick={handleCreateLocation}>
          <Plus className="w-4 h-4 mr-2" />
          Add Location
        </Button>
      </div>

      {/* Locations Data Table */}
      <Card>
        <CardContent className="p-6">
          {isLoading || showSkeleton ? (
            <LocationSkeletonTable />
          ) : (
            <div className="relative">
              {isRefreshing && (
                <div className="absolute top-2 right-2 z-10 bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm flex items-center gap-2">
                  <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  <span>Refreshing...</span>
                </div>
              )}
              <DataTable 
                columns={columns} 
                data={locations} 
                searchKey="location_name"
                searchPlaceholder="Search locations..."
                exportColumns={exportColumns}
                exportTitle="Locations"
                exportFilename="locations"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Location Form Modal */}
      <LocationFormModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSave={handleSaveLocation}
        companyId={companyId}
        location={editingLocation}
        isLoading={isSubmitting}
        existingLocations={locations}
      />

      <AlertDialog open={!!deletingLocation} onOpenChange={() => setDeletingLocation(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Location</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingLocation?.location_name}"? This action cannot be undone and will affect all associated staff and attendance records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteLocation} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default LocationManagementTab;
