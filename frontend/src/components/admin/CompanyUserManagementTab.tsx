import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  User as UserIcon,
  MoreHorizontal,
  UserPlus,
  Clock,
  MapPin,
  Building,
  Eye,
  Smartphone,
  Briefcase
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { toast } from 'sonner';
import { userService } from '../../services/user';
import type { User, DetailedUser } from '../../types/user';
import { DataTable } from '../ui/data-table';
import { DataTableColumnHeader } from '../ui/data-table-column-header';
import { Checkbox } from '../ui/checkbox';
import { UserSkeletonTable } from '../ui/skeleton-table';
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
import CompanyUserFormModal from './CompanyUserFormModal';
import UserDetailsModal from './UserDetailsModal';
import { profileService } from '../../services/profile';
import { staffLocationService } from '../../services/staffLocation';
import { shiftService } from '../../services/shift';
import type { CreateProfileRequest } from '../../types/profile';


interface CompanyUserManagementTabProps {
  companyId: number;
  companyName: string;
}

const CompanyUserManagementTab: React.FC<CompanyUserManagementTabProps> = ({
  companyId,
  companyName
}) => {
  const navigate = useNavigate();
  const [users, setUsers] = useState<DetailedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editingDetailedUser, setEditingDetailedUser] = useState<DetailedUser | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingUser, setDeletingUser] = useState<DetailedUser | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<DetailedUser | null>(null);
  const [resettingDeviceUser, setResettingDeviceUser] = useState<DetailedUser | null>(null);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);

  // Export columns configuration
  const exportColumns: ExportColumn[] = [
    { 
      header: 'Employee ID', 
      accessorKey: 'staff',
      cell: (value: any) => value?.username || ''
    },
    { 
      header: 'Full Name', 
      accessorKey: 'profile',
      cell: (value: any, row?: any) => row?.profile?.full_name || row?.staff?.username || value?.full_name || ''
    },
    { 
      header: 'Role', 
      accessorKey: 'staff',
      cell: (value: any) => value?.role_name || ''
    },
    { 
      header: 'Position', 
      accessorKey: 'profile',
      cell: (value: any) => value?.position || 'Not Assigned'
    },
    { 
      header: 'Department', 
      accessorKey: 'department',
      cell: (value: any) => value?.name || 'Not Assigned'
    },
    { 
      header: 'Location', 
      accessorKey: 'location_assignments',
      cell: (value: any) => {
        if (!value || value.length === 0) return 'Not Assigned';
        if (value.length === 1) return value[0].location_name;
        return `${value[0].location_name} (+${value.length - 1} more)`;
      }
    },
    { 
      header: 'Shift', 
      accessorKey: 'shift_assignments',
      cell: (value: any) => {
        if (!value || value.length === 0) return 'Not Assigned';
        // Show the first shift assignment (since API doesn't include is_active field)
        const firstShift = value[0];
        return firstShift ? firstShift.shift_name : 'No Shift';
      }
    },
  ];

  // Column definitions for the data table
  const columns: ColumnDef<DetailedUser>[] = [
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
        accessorFn: (row) => (row.profile as any)?.full_name || row.staff.username,
        id: "name",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Staff Name" />
        ),
        cell: ({ row }) => {
          const user = row.original;
          const fullName = (user.profile as any)?.full_name || user.staff.username;
          return (
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center">
                <UserIcon className="w-4 h-4 text-purple-600" />
              </div>
              <div>
                <div className="font-medium text-gray-900 dark:text-gray-100">{fullName}</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Employee ID: {user.staff.username}</div>
              </div>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.staff.role_name,
        id: "role",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Role" />
        ),
        cell: ({ row }) => {
          const user = row.original;
          const roleName = user.staff.role_name;
          
          return (
            <div className="flex items-center">
              <Badge variant={roleName?.toLowerCase() === 'hr' ? 'destructive' : 'secondary'}>
                {roleName || 'Unknown'}
              </Badge>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.profile?.position || "Not assigned",
        id: "position",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Position" />
        ),
        cell: ({ row }) => {
          const user = row.original;
          const position = user.profile?.position;
          
          if (!position) {
            return (
              <div className="flex items-center space-x-2">
                <div className="p-1 rounded bg-gray-100 dark:bg-gray-900/20">
                  <Briefcase className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                </div>
                <span className="text-sm text-gray-700">Not assigned</span>
              </div>
            );
          }

          return (
            <div className="flex items-center space-x-2">
              <div className="p-1 rounded bg-blue-100 dark:bg-blue-900/20">
                <Briefcase className="w-3 h-3 text-blue-600 dark:text-blue-400" />
              </div>
              <span className="text-sm">{position}</span>
            </div>
          );
        },
      },
          {
        accessorFn: (row) => row.department?.name || "Not assigned",
        id: "department",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Department" />
        ),
        cell: ({ row }) => {
          const user = row.original;
          const department = user.department;
          
          if (!department) {
            return (
              <div className="flex items-center space-x-2">
                <div className="p-1 rounded bg-gray-100 dark:bg-gray-900/20">
                  <Building className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                </div>
                <span className="text-sm text-gray-700">Not assigned</span>
              </div>
            );
          }

          return (
            <div className="flex items-center space-x-2">
              <div className="p-1 rounded bg-green-100 dark:bg-green-900/20">
                <Building className="w-3 h-3 text-green-600 dark:text-green-400" />
              </div>
              <span className="text-sm">{department.name}</span>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.location_assignments?.[0]?.location_name || "Not assigned",
        id: "location",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Location" />
        ),
        cell: ({ row }) => {
          const user = row.original;
          const locations = user.location_assignments;
          
          if (!locations || locations.length === 0) {
            return (
              <div className="flex items-center space-x-2">
                <div className="p-1 rounded bg-gray-100 dark:bg-gray-900/20">
                  <MapPin className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                </div>
                <span className="text-sm text-gray-700">Not assigned</span>
              </div>
            );
          }

          // Show the first location assignment with count if multiple
          const primaryLocation = locations[0];
          const locationCount = locations.length;
          
          return (
            <div className="flex items-center space-x-2">
              <div className="p-1 rounded bg-orange-100 dark:bg-orange-900/20">
                <MapPin className="w-3 h-3 text-orange-600 dark:text-orange-400" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm">{primaryLocation.location_name}</span>
                {locationCount > 1 && (
                  <span className="text-xs text-muted-foreground">
                    +{locationCount - 1} more
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => {
          const firstShift = row.shift_assignments?.[0];
          return firstShift?.shift_name || "Not assigned";
        },
        id: "shift",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Current Shift" />
        ),
        cell: ({ row }) => {
          const user = row.original;
          const userShifts = user.shift_assignments;
          
          if (!userShifts || userShifts.length === 0) {
            return (
              <div className="flex items-center space-x-2">
                <div className="p-1 rounded bg-gray-100 dark:bg-gray-900/20">
                  <Clock className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                </div>
                <span className="text-sm text-gray-700">Not assigned</span>
              </div>
            );
          }

          // Show the first shift assignment with count if multiple
          const firstShift = userShifts[0];
          const shiftCount = userShifts.length;

          return (
            <div className="flex items-center space-x-2">
              <div className="p-1 rounded bg-purple-100 dark:bg-purple-900/20">
                <Clock className="w-3 h-3 text-purple-600 dark:text-purple-400" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm">{firstShift.shift_name}</span>
                {shiftCount > 1 && (
                  <span className="text-xs text-muted-foreground">
                    +{shiftCount - 1} more
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const user = row.original;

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
                onClick={() => handleEditUser(user)}
                className="flex items-center gap-2"
              >
                <div className="p-1 rounded bg-yellow-100 dark:bg-yellow-900/20">
                  <Edit className="w-3 h-3 text-yellow-600 dark:text-yellow-400" />
                </div>
                Edit User
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigate(`/user-profile/${user.staff.id}`)}
                className="flex items-center gap-2"
              >
                <div className="p-1 rounded bg-blue-100 dark:bg-blue-900/20">
                  <UserIcon className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                </div>
                View Profile
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleViewDetails(user)}
                className="flex items-center gap-2"
              >
                <div className="p-1 rounded bg-green-100 dark:bg-green-900/20">
                  <Eye className="w-3 h-3 text-green-600 dark:text-green-400" />
                </div>
                View Details
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleResetDeviceInfo(user)}
                className="flex items-center gap-2"
              >
                <div className="p-1 rounded bg-orange-100 dark:bg-orange-900/20">
                  <Smartphone className="w-3 h-3 text-orange-600 dark:text-orange-400" />
                </div>
                Reset Device Info
              </DropdownMenuItem>
              <DropdownMenuSeparator />
                              <DropdownMenuItem
                  onClick={() => {
                    setDeletingUser(user);
                  }}
                  className="flex items-center gap-2 text-destructive focus:text-destructive"
                >
                <div className="p-1 rounded bg-red-100 dark:bg-red-900/20">
                  <Trash2 className="w-3 h-3 text-red-600 dark:text-red-400" />
                </div>
                Delete User
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  // Load users on component mount
  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async (page: number = currentPage, size: number = pageSize) => {
    setIsLoading(true);
    setShowSkeleton(true);
    try {
      // Use the specific API endpoint for company users
      const result = await userService.listUsersByCompany(companyId, page, size);
      if (result.error) {
        toast.error(result.error);
      } else if (result.users) {
        setUsers(result.users);
        if (result.pagination) {
          setTotalPages(result.pagination.total_pages || 0);
        }
      }
    } catch (error) {
      toast.error('Failed to load users');
    } finally {
      setIsLoading(false);
      // Add 0.5 second delay for skeleton
      setTimeout(() => {
        setShowSkeleton(false);
      }, 500);
    }
  };

  const handleCreateUser = () => {
    setEditingUser(null);
    setIsModalOpen(true);
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    loadUsers(page, pageSize);
  };

  // Handle page size change
  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1); // Reset to first page when changing page size
    loadUsers(1, size);
  };

  const handleEditUser = (user: DetailedUser) => {
    console.log('Edit user clicked:', user);
    console.log('Current modal state - isModalOpen:', isModalOpen, 'editingUser:', editingUser);
    // Convert DetailedUser to User format for the form modal
    const userForForm: User = {
      id: user.staff.id,
      username: user.staff.username,
      roleFk: user.staff.role_id,
      role_name: user.staff.role_name,
      role_id: user.staff.role_id,
      device_info: user.staff.device_info
    };
    console.log('Setting editingUser:', userForForm);
    console.log('Setting editingDetailedUser:', user);
    setEditingUser(userForForm);
    setEditingDetailedUser(user); // Store the detailed user data
    setIsModalOpen(true);
    console.log('Modal should now be open');
  };

  const handleViewDetails = (user: DetailedUser) => {
    setSelectedUser(user);
    setIsDetailsModalOpen(true);
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;

    try {
      const result = await userService.deleteUser(deletingUser.staff.id);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success('User deleted successfully');
      setUsers(prev => prev.filter(u => u.staff.id !== deletingUser.staff.id));
      setDeletingUser(null);
    } catch (error) {
      console.error('Delete user error:', error);
      toast.error('Failed to delete user');
    }
  };

  const handleResetDeviceInfo = (user: DetailedUser) => {
    setResettingDeviceUser(user);
  };

  const confirmResetDeviceInfo = async () => {
    if (!resettingDeviceUser) return;

    try {
      const result = await userService.resetDeviceInfo(resettingDeviceUser.staff.id);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(`Device info reset successfully for ${resettingDeviceUser.staff.username}`);
      
      // Reload the list to refresh data
      loadUsers();
      setResettingDeviceUser(null);
    } catch (error) {
      console.error('Reset device info error:', error);
      toast.error('Failed to reset device info');
    }
  };

  const handleSaveUser = async (userData: any) => {
    setIsSubmitting(true);
    try {
      if (editingUser) {
        // Update existing user - only call APIs for changed data
        await handleUpdateUser(editingUser.id, userData);
      } else {
        // Create new user with all related data
        await handleCreateUserWithData(userData);
      }

      // Reload the list
      loadUsers();
    } catch (error) {
      console.error('Save user error:', error);
      // Re-throw the error so the form can handle it
      throw error;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateUserWithData = async (userData: any) => {
    console.log('Creating user with data:', userData);
    console.log('Assignments:', userData.assignments);
    
    // Step 1: Create user
    const createdUser = await userService.createUser(userData);
    if (createdUser.error) {
      // Let the form handle the error display
      throw new Error(createdUser.error);
    }

    if (!createdUser.user) {
      throw new Error('User creation failed: No user data returned');
    }

    const userId = createdUser.user.id;
    const createdResources = [];
    let hasErrors = false;

    try {
      // Step 2: Create profile if department is provided
      if (userData.departmentFK && userData.departmentFK > 0) {
        const profileData: CreateProfileRequest = {
          staffFK: userId,
          departmentFK: userData.departmentFK,
          full_name: userData.full_name || userData.username
        };
        
        const profileResult = await profileService.createProfile(profileData);
        console.log('Profile result:', profileResult);
        if (profileResult.error) {
          console.error('Profile creation error:', profileResult.error);
          hasErrors = true;
        } else {
          console.log('Profile creation successful');
          createdResources.push({ type: 'profile', id: profileResult.profile?.id });
        }
      }

      // Step 3: Create staff shift assignments from the new assignment format
      if (userData.assignments && userData.assignments.length > 0) {
        console.log('Creating shift assignments from assignments:', userData.assignments);
        
        // Filter valid assignments
        const validAssignments = userData.assignments.filter((assignment: any) => 
          assignment.shiftFK && assignment.locationFK && assignment.startDate && assignment.endDate
        );

        if (validAssignments.length > 0) {
          const shiftPromises = validAssignments.map((assignment: any) =>
            shiftService.createStaffShift({
              staffFK: userId,
              locationFK: assignment.locationFK,
              shiftFK: assignment.shiftFK,
              start_date: assignment.startDate,
              end_date: assignment.endDate,
              is_active: true,
              notes: assignment.notes || ''
            })
          );
          
          const shiftResults = await Promise.allSettled(shiftPromises);
          const successfulShifts = shiftResults.filter(result => result.status === 'fulfilled' && !result.value.error);
          const failedShifts = shiftResults.filter(result => result.status === 'rejected' || (result.status === 'fulfilled' && result.value.error));
          
          if (successfulShifts.length > 0) {
            console.log('Shift assignment successful');
            toast.success(`${successfulShifts.length} shift assignment(s) created successfully`);
            createdResources.push({ type: 'shifts', count: successfulShifts.length });
          }
          
          if (failedShifts.length > 0) {
            console.error('Some shift assignments failed:', failedShifts);
            toast.error(`${failedShifts.length} shift assignment(s) failed`);
            hasErrors = true;
          }
        } else {
          console.log('No valid assignments to create');
        }
      }


      // Show appropriate success message
      console.log('Final status - hasErrors:', hasErrors, 'createdResources:', createdResources.length);
      if (hasErrors) {
        toast.warning('User created successfully, but some assignments failed');
      } else if (createdResources.length > 0) {
        toast.success('User and all assignments created successfully');
      } else {
        toast.success('User created successfully');
      }

    } catch (error) {
      console.error('Related data creation error:', error);
      toast.error('User created but some assignments failed');
    }
  };

  const handleUpdateUser = async (userId: number, userData: any) => {
    // Update user basic info
    const result = await userService.updateUser(userId, userData);
    if (result.error) {
      // Let the form handle the error display
      throw new Error(result.error);
    }

    // For updates, we would need to check what changed and update accordingly
    // This is a simplified version - in a real app you'd track changes more precisely
    toast.success('Staff updated successfully');
  };

  return (
    <div className="space-y-4">
      {/* Header with Create User button */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Staff</h3>
            <p className="text-sm text-muted-foreground">
              Manage HR and Employee staff for {companyName}
            </p>
          </div>
          <Button onClick={handleCreateUser} className="flex items-center gap-2 w-fit">
            <UserPlus className="w-4 h-4" />
            Create Staff
          </Button>
        </div>
      
      <Card>
        <CardContent className="p-3 sm:p-6">
          {isLoading || showSkeleton ? (
            <UserSkeletonTable />
          ) : (
            <DataTable 
              columns={columns} 
              data={users} 
              searchKey="name"
              searchPlaceholder="Search users..."
              exportColumns={exportColumns}
              exportTitle="Company Users"
              exportFilename="company-users"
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

      {/* User Form Modal */}
              <CompanyUserFormModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingUser(null);
            setEditingDetailedUser(null);
          }}
          onSave={handleSaveUser}
          user={editingUser}
          detailedUser={editingDetailedUser}
          companyId={companyId}
          isLoading={isSubmitting}
          onDataRefresh={loadUsers}
        />

      <AlertDialog open={!!deletingUser} onOpenChange={() => setDeletingUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Staff</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingUser?.staff.username}"? This action cannot be undone and will also delete the associated profile.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <UserDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedUser(null);
        }}
        user={selectedUser}
      />

      {/* Reset Device Info Confirmation Dialog */}
      <AlertDialog open={!!resettingDeviceUser} onOpenChange={() => setResettingDeviceUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Device Info</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to reset the device information for <strong>{resettingDeviceUser?.staff.username}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          
          {resettingDeviceUser && (
            <div className="my-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <h4 className="font-medium text-sm text-gray-700 dark:text-gray-300 mb-2">Current Device Info:</h4>
              <div className="text-sm text-gray-600 dark:text-gray-400 break-all">
                {resettingDeviceUser.staff.device_info || 'No device info available'}
              </div>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmResetDeviceInfo} className="bg-orange-600 hover:bg-orange-700">
              Reset Device Info
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default CompanyUserManagementTab;
