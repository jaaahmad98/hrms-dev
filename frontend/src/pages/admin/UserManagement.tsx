import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';

// import { Badge } from '../../components/ui/badge';
import { 
  Edit, 
  Trash2, 
  User as UserIcon,
  MoreHorizontal,
  AlertTriangle
} from 'lucide-react';
import { toast } from 'sonner';
import UserFormModal from '../../components/admin/UserFormModal';
import { userService } from '../../services/user';
import type { User } from '../../types/user';
import { DataTable } from '../../components/ui/data-table';
import { DataTableColumnHeader } from '../../components/ui/data-table-column-header';
import { Checkbox } from '../../components/ui/checkbox';
import { PageHeader } from '../../components/ui/page-header';
import { UserSkeletonTable } from '../../components/ui/skeleton-table';
import type { ExportColumn } from '../../utils/exportUtils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { type ColumnDef } from '@tanstack/react-table';

const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);

  // Export columns configuration
  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    { header: 'Username', accessorKey: 'username' },
    { header: 'Role', accessorKey: 'role_name' },
    { 
      header: 'Device Info', 
      accessorKey: 'device_info',
      cell: (value: any) => value ? value : 'Not Set'
    },
  ];

  // Column definitions for the data table
  const columns: ColumnDef<User>[] = [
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
      accessorKey: "username",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Username" />
      ),
      cell: ({ row }) => {
        const user = row.original;
        return (
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-purple-100 flex items-center justify-center">
              <UserIcon className="w-3 h-3 sm:w-4 sm:h-4 text-purple-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium truncate">{user.username}</div>
              <div className="text-xs sm:text-sm text-muted-foreground">ID: {user.id}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "role_name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Role" />
      ),
      cell: ({ row }) => {
        const roleName = row.getValue("role_name") as string;
        const getRoleVariant = (roleName: string) => {
          switch (roleName?.toLowerCase()) {
            case 'hr':
              return "destructive" as const;
            case 'admin':
              return "default" as const;
            case 'employee':
              return "secondary" as const;
            default:
              return "outline" as const;
          }
        };
        return (
          <div className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${
            getRoleVariant(roleName) === 'destructive' ? 'bg-red-100 text-red-800 border-red-200' :
            getRoleVariant(roleName) === 'default' ? 'bg-blue-100 text-blue-800 border-blue-200' :
            getRoleVariant(roleName) === 'secondary' ? 'bg-gray-100 text-gray-800 border-gray-200' :
            'bg-gray-100 text-gray-800 border-gray-200'
          }`}>
            {roleName || "Unknown"}
          </div>
        );
      },
    },
    {
      accessorKey: "device_info",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Device Info" />
      ),
      cell: ({ row }) => {
        const deviceInfo = row.getValue("device_info") as string;
        const truncatedInfo = deviceInfo && deviceInfo.length > 30 
          ? `${deviceInfo.substring(0, 30)}...` 
          : deviceInfo || "Not set";
        return (
          <div className="text-xs sm:text-sm truncate" title={deviceInfo || "Not set"}>
            {truncatedInfo}
          </div>
        );
      },
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => {
        const user = row.original;

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-6 w-6 sm:h-8 sm:w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => navigator.clipboard.writeText(user.username)}
              >
                Copy username
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={(e) => {
                  e.preventDefault();
                  handleEditUser(user);
                }}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit user
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => handleDeleteUser(user)}
                className="text-red-600"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete user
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
      // Use the specific API endpoint for admin users
      const result = await userService.listAdminUsers(page, size);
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

  const handleEditUser = (user: User) => {
    console.log('Edit user clicked:', user);
    console.log('Current modal state - isModalOpen:', isModalOpen, 'editingUser:', editingUser);
    setEditingUser(user);
    setIsModalOpen(true);
    console.log('Modal should now be open');
  };

  const handleDeleteUser = (user: User) => {
    setUserToDelete(user);
    setDeleteDialogOpen(true);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;

    setIsDeleting(true);
    try {
      const result = await userService.deleteUser(userToDelete.id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('User deleted successfully');
        loadUsers(); // Reload the list
        setDeleteDialogOpen(false);
        setUserToDelete(null);
      }
    } catch (error) {
      toast.error('Failed to delete user');
    } finally {
      setIsDeleting(false);
    }
  };

  const cancelDeleteUser = () => {
    setDeleteDialogOpen(false);
    setUserToDelete(null);
  };

  const handleSaveUser = async (userData: { username: string; password: string; roleFk: number }) => {
    setIsSubmitting(true);
    try {
      if (editingUser) {
        // Update existing user
        const result = await userService.updateUser(editingUser.id, userData);
        if (result.error) {
          // Don't show toast for username/email errors - they're displayed in the form
          if (!(result.error.toLowerCase().includes('username') || result.error.toLowerCase().includes('email')) || 
              !result.error.toLowerCase().includes('already exists')) {
            toast.error(`Failed to update user: ${result.error}`);
          }
          throw new Error(result.error);
        } else {
          toast.success('User updated successfully');
          loadUsers(); // Reload the list
        }
      } else {
        // Create new user
        const result = await userService.createUser(userData);
        if (result.error) {
          // Don't show toast for username/email errors - they're displayed in the form
          if (!(result.error.toLowerCase().includes('username') || result.error.toLowerCase().includes('email')) || 
              !result.error.toLowerCase().includes('already exists')) {
            toast.error(`Failed to create user: ${result.error}`);
          }
          throw new Error(result.error);
        } else {
          toast.success('User created successfully');
          loadUsers(); // Reload the list
        }
      }
    } catch (error) {
      // Error is already handled by toast above
      console.error('User save error:', error);
      throw error; // Re-throw to let UserFormModal know there was an error
    } finally {
      setIsSubmitting(false);
    }
  };



  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader 
        title="Admin User Management" 
        description="Manage system administrators and their roles"
      >
        <Button onClick={handleCreateUser} className="flex items-center gap-2">
          <UserIcon className="w-4 h-4" />
          Create User
        </Button>
      </PageHeader>

      {/* Search and Actions */}
      <Card>
        <CardContent className="p-3 sm:p-6">
          {isLoading || showSkeleton ? (
            <UserSkeletonTable />
          ) : (
            <DataTable 
              columns={columns} 
              data={users} 
              searchKey="username"
              searchPlaceholder="Search users..."
              exportColumns={exportColumns}
              exportTitle="Users"
              exportFilename="users"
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
      <UserFormModal
        isOpen={isModalOpen}
        onClose={() => {
          console.log('Closing modal');
          setIsModalOpen(false);
        }}
        onSave={handleSaveUser}
        user={editingUser}
        isLoading={isSubmitting}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="w-[95vw] max-w-[425px] sm:w-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              Delete User
            </DialogTitle>
          </DialogHeader>
          
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              Are you sure you want to delete this user? This action cannot be undone.
            </p>
            
            {userToDelete && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                    <UserIcon className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="font-medium text-red-900">{userToDelete.username}</p>
                    <p className="text-sm text-red-700">ID: {userToDelete.id}</p>
                    <p className="text-sm text-red-700">Role: {userToDelete.role_name || 'Unknown'}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={cancelDeleteUser}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDeleteUser}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Deleting...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Trash2 className="w-4 h-4" />
                  Delete User
                </div>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserManagement;
