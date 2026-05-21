import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { DatePicker } from './ui/date-picker';
import { toast } from 'sonner';
import { Trash2, Calendar, MapPin, Clock, Plus, Eye, EyeOff } from 'lucide-react';
import type { User } from '../types/user';
import { departmentService } from '../services/department';
import { locationService } from '../services/location';
import { shiftService } from '../services/shift';
import { profileService } from '../services/profile';
import { userService } from '../services/user';
import type { DetailedUser } from '../types/user';
import type { Department } from '../types/department';
import type { Location } from '../types/location';
import type { Shift } from '../types/shift';
import type { StaffRole } from '../services/user';

const formatRoleLabel = (roleName: string) => {
  switch (roleName.toLowerCase()) {
    case 'hr':
      return 'HR';
    case 'employee':
      return 'Employee';
    default:
      return roleName;
  }
};

interface Assignment {
  shiftFK: number | null;
  locationFK: number | null;
  startDate: string;
  endDate: string;
  notes: string;
}

interface CompanyUserFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (userData: { 
    username: string; 
    password: string; 
    full_name?: string;
    roleFk: number; 
    departmentFK: number; 
    companyFK?: number;
    assignments?: Assignment[];
  }) => Promise<void>;
  user?: User | null;
  detailedUser?: DetailedUser | null;
  companyId: number;
  isLoading?: boolean;
  onDataRefresh?: () => void; // Callback to refresh data after changes
}

// Interface to track what has changed
interface ChangeTracker {
  userChanged: boolean;
  profileChanged: boolean;
  assignmentsChanged: boolean;
  assignmentsToDelete: number[]; // Track assignments to be deleted
  originalData: {
    username?: string;
    full_name?: string;
    roleFk?: number;
    password?: string;
    departmentFK?: number;
    assignments?: Assignment[];
  };
}

const CompanyUserFormModal: React.FC<CompanyUserFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  user,
  detailedUser,
  companyId,
  isLoading = false,
  onDataRefresh
}) => {
  const [formData, setFormData] = useState({
    username: '',
    full_name: '',
    password: '',
    roleFk: 0,
    departmentFK: 0,
    assignments: [
      {
        shiftFK: null,
        locationFK: null,
        startDate: '',
        endDate: '',
        notes: '',
      }
    ] as Assignment[]
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [departments, setDepartments] = useState<Department[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [roles, setRoles] = useState<StaffRole[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showShiftLocationForm, setShowShiftLocationForm] = useState(false);
  
  // Change tracker to optimize API calls
  const [changeTracker, setChangeTracker] = useState<ChangeTracker>({
    userChanged: false,
    profileChanged: false,
    assignmentsChanged: false,
    assignmentsToDelete: [],
    originalData: {}
  });

  // Assignment management functions
  const handleAssignmentChange = (index: number, field: keyof Assignment, value: string | number | null) => {
    setFormData(prev => ({
      ...prev,
      assignments: prev.assignments.map((assignment, i) => 
        i === index ? { ...assignment, [field]: value } : assignment
      )
    }));
    setChangeTracker(prev => ({ ...prev, assignmentsChanged: true }));
    // Clear assignment error when user starts typing
    if (errors.assignments) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.assignments;
        return newErrors;
      });
    }
  };

  const addAssignment = () => {
    setFormData(prev => ({
      ...prev,
      assignments: [
        ...prev.assignments,
        {
          shiftFK: null,
          locationFK: null,
          startDate: '',
          endDate: '',
          notes: '',
        }
      ]
    }));
    setChangeTracker(prev => ({ ...prev, assignmentsChanged: true }));
  };

  const removeAssignment = (index: number) => {
    if (formData.assignments.length > 1) {
      setFormData(prev => ({
        ...prev,
        assignments: prev.assignments.filter((_, i) => i !== index)
      }));
      setChangeTracker(prev => ({ ...prev, assignmentsChanged: true }));
    }
  };

  // Initialize form data and change tracker when modal opens
  useEffect(() => {
    if (isOpen) {
              const originalData = {
        username: user?.username || '',
        full_name: (detailedUser?.profile as any)?.full_name || '',
        roleFk: user?.roleFk || 0,
        password: '',
        departmentFK: 0,
        assignments: [
          {
            shiftFK: null,
            locationFK: null,
            startDate: '',
            endDate: '',
            notes: '',
          }
        ] as Assignment[]
      };

              // Pre-populate with existing data if editing
        if (user && detailedUser) {
        originalData.departmentFK = detailedUser.department?.id || 0;
        
        // Convert existing assignments to new format
        const existingAssignments: Assignment[] = [];
        
        // Process shift assignments
        if (detailedUser.shift_assignments && detailedUser.shift_assignments.length > 0) {
          detailedUser.shift_assignments.forEach(shiftAssignment => {
            if (shiftAssignment.is_active) {
              // Find matching location and shift
              const matchingLocation = detailedUser.location_assignments?.find(loc => 
                loc.location_name === shiftAssignment.location_name
              );
              const matchingShift = shifts.find(shift => shift.shift_name === shiftAssignment.shift_name);
              
              if (matchingLocation && matchingShift) {
                existingAssignments.push({
                  shiftFK: matchingShift.id,
                  locationFK: matchingLocation.id,
                  startDate: shiftAssignment.start_date,
                  endDate: shiftAssignment.end_date,
                  notes: '',
                });
              }
            }
          });
        }
        
        // If no existing assignments, keep the default empty one
        originalData.assignments = existingAssignments.length > 0 ? existingAssignments : originalData.assignments;
        }

      setFormData({
        username: originalData.username,
        full_name: originalData.full_name,
        password: originalData.password,
        roleFk: originalData.roleFk,
        departmentFK: originalData.departmentFK,
        assignments: originalData.assignments
      });

      // Initialize change tracker with original data
      setChangeTracker({
        userChanged: false,
        profileChanged: false,
        assignmentsChanged: false,
        assignmentsToDelete: [],
        originalData
      });

      // Set initial visibility of shift & location form
      // Show form by default for new users, hide for existing users with assignments
      const hasExistingAssignments = user && detailedUser?.shift_assignments && detailedUser.shift_assignments.length > 0;
      setShowShiftLocationForm(!hasExistingAssignments);
    }
  }, [isOpen, user, detailedUser, locations, shifts]);

  // Load departments, locations, and shifts
  useEffect(() => {
    if (isOpen) {
      const loadData = async () => {
        try {
          const [deptResult, locResult, shiftResult, rolesResult] = await Promise.all([
            departmentService.listDepartmentsByCompany(companyId),
            locationService.listLocationsByCompany(companyId),
            shiftService.listShiftsByCompany(companyId),
            userService.listStaffRoles(),
          ]);

          if (deptResult.departments) setDepartments(deptResult.departments);
          if (locResult.locations) setLocations(locResult.locations);
          if (shiftResult.shifts) setShifts(shiftResult.shifts);
          if (rolesResult.roles) setRoles(rolesResult.roles);
    } catch (error) {
          console.error('Error loading data:', error);
        }
      };

      loadData();
    }
  }, [isOpen, companyId]);


  // Track changes when form data changes
  useEffect(() => {
    if (isOpen && changeTracker.originalData) {
      const usernameChanged = formData.username !== changeTracker.originalData.username;
      const fullNameChanged = formData.full_name !== changeTracker.originalData.full_name;
      const roleChanged = formData.roleFk !== changeTracker.originalData.roleFk;
      const passwordChanged = formData.password && formData.password.trim() !== '' && formData.password !== changeTracker.originalData.password;
      
      const userChanged = Boolean(usernameChanged || roleChanged || passwordChanged);

      const profileChanged = 
        formData.departmentFK !== changeTracker.originalData.departmentFK || fullNameChanged;

      const assignmentsChanged = 
        JSON.stringify(formData.assignments) !== JSON.stringify(changeTracker.originalData.assignments);

      setChangeTracker(prev => ({
        ...prev,
        userChanged,
        profileChanged,
        assignmentsChanged: assignmentsChanged || prev.assignmentsToDelete.length > 0
      }));
    }
  }, [formData, isOpen, changeTracker.originalData]);

  const handleInputChange = (field: string, value: string | number | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };



  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.username.trim()) {
      newErrors.username = 'Employee ID / Username is required';
    }

    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    }

    if (!user && !formData.password.trim()) {
      newErrors.password = 'Password is required for new users';
    }

    if (!formData.roleFk || formData.roleFk === 0) {
      newErrors.roleFk = 'Role is required';
    }

    if (!user && (!formData.departmentFK || formData.departmentFK === 0)) {
      if (departments.length === 0) {
        newErrors.departmentFK = 'No departments available. Please create a department first.';
      } else {
        newErrors.departmentFK = 'Department is required for new users';
      }
    }

    // Validate assignments
    // Check if user has existing assignments
    const hasExistingAssignments = user && detailedUser?.shift_assignments && detailedUser.shift_assignments.length > 0;
    
    // Only require complete assignment if user has no existing assignments
    if (!hasExistingAssignments) {
      const hasValidAssignment = formData.assignments.some(assignment => 
        assignment.shiftFK && assignment.locationFK && assignment.startDate && assignment.endDate
      );
      
      if (!hasValidAssignment) {
        newErrors.assignments = 'At least one complete assignment is required';
      }
    }

    // Validate individual assignments
    formData.assignments.forEach((assignment, index) => {
      if (assignment.shiftFK || assignment.locationFK || assignment.startDate || assignment.endDate) {
        if (!assignment.shiftFK) {
          newErrors[`assignment_${index}_shift`] = 'Shift is required';
        }
        if (!assignment.locationFK) {
          newErrors[`assignment_${index}_location`] = 'Location is required';
        }
        if (!assignment.startDate) {
          newErrors[`assignment_${index}_startDate`] = 'Start date is required';
        }
        if (!assignment.endDate) {
          newErrors[`assignment_${index}_endDate`] = 'End date is required';
        }
        if (assignment.startDate && assignment.endDate) {
          const startDate = new Date(assignment.startDate);
          const endDate = new Date(assignment.endDate);
        if (startDate > endDate) {
            newErrors[`assignment_${index}_endDate`] = 'End date must be after start date';
        }
      }
    }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isSubmitting) {
      console.log('Form is already submitting, preventing duplicate submission');
      return;
    }
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      // Only send user data if it has changed
      if (changeTracker.userChanged || !user) {
        const userDataForAPI = {
          username: formData.username,
          full_name: formData.full_name,
          password: formData.password || '', // Provide default empty string
          roleFk: formData.roleFk,
          departmentFK: formData.departmentFK || 0, // Provide default value
          companyFK: companyId,
          assignments: formData.assignments
        };

        await onSave(userDataForAPI);
      }

      // Handle profile changes (for new users, create profile)
      if (changeTracker.profileChanged && user) {
        // For existing users, handle profile updates here
          await handleProfileChanges();
      }

      // Handle assignment changes
      if (changeTracker.assignmentsChanged) {
        await handleAssignmentChanges();
      }

      // If no changes were made, just close the modal
      if (!changeTracker.userChanged && !changeTracker.profileChanged && !changeTracker.assignmentsChanged) {
        toast.info('No changes were made');
      } else {
        // Refresh the data after any successful changes
        onDataRefresh?.();
      }

      onClose();
    } catch (error) {
      console.error('Form submission error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProfileChanges = async () => {
    if (!user || !detailedUser) return;

    try {
      // Check if this is a new user (no existing department/profile) or existing user
      if (!detailedUser.department && !detailedUser.profile) {
        // New user - create profile
        const createResult = await profileService.createProfile({
          staffFK: user.id,
          departmentFK: formData.departmentFK || 0,
          full_name: formData.full_name || formData.username,
          companyFK: companyId
        });

        if (createResult.error) {
          toast.error(createResult.error);
        } else {
          toast.success('Profile created successfully');
        }
      } else {
        // Existing user - try to get profile ID first, then update
        console.log('Getting profile for user ID:', user.id);
        const profileResult = await profileService.getProfileByStaff(user.id);
        
        if (profileResult.error || !profileResult.profile) {
          console.log('Profile not found, trying to create:', profileResult.error);
          // If we can't get profile, try to create one
          const createResult = await profileService.createProfile({
            staffFK: user.id,
            departmentFK: formData.departmentFK || 0,
            full_name: formData.full_name || formData.username,
            companyFK: companyId
          });

          if (createResult.error) {
            toast.error(createResult.error);
          } else {
            toast.success('Profile created successfully');
          }
        } else {
          console.log('Profile found, updating with ID:', profileResult.profile.id);
          // Profile exists, update it using the updateProfile API
          const updateResult = await profileService.updateProfile(profileResult.profile.id, {
            departmentFK: formData.departmentFK || profileResult.profile.departmentFK,
            full_name: formData.full_name
          });

          if (updateResult.error) {
            toast.error(updateResult.error);
          } else {
            toast.success('Profile updated successfully');
          }
        }
      }
    } catch (error) {
      console.error('Profile update error:', error);
      toast.error('Failed to update profile');
    }
  };

  const handleAssignmentChanges = async () => {
    if (!user) return;

    try {
      // Delete assignments marked for deletion
      let deletedCount = 0;
      if (changeTracker.assignmentsToDelete.length > 0) {
        const deletePromises = changeTracker.assignmentsToDelete.map(assignmentId => 
          shiftService.deleteStaffShift(assignmentId)
        );
        await Promise.all(deletePromises);
        deletedCount = changeTracker.assignmentsToDelete.length;
      }

      // Get existing shift assignments (excluding those marked for deletion)
      const existingShifts = detailedUser?.shift_assignments?.filter(shift => 
        shift.is_active && !changeTracker.assignmentsToDelete.includes(shift.id)
      ) || [];
      
      // Delete remaining existing shift assignments
        if (existingShifts.length > 0) {
          const deletePromises = existingShifts.map(shift => 
            shiftService.deleteStaffShift(shift.id)
          );
          await Promise.all(deletePromises);
        }
        
      // Create new assignments
      const validAssignments = formData.assignments.filter(assignment => 
        assignment.shiftFK && assignment.locationFK && assignment.startDate && assignment.endDate
      );

      let createdCount = 0;
      if (validAssignments.length > 0) {
        const assignmentPromises = validAssignments.map(assignment =>
          shiftService.createStaffShift({
              staffFK: user.id,
            locationFK: assignment.locationFK!,
            shiftFK: assignment.shiftFK!,
            start_date: assignment.startDate,
            end_date: assignment.endDate,
              is_active: true,
            notes: assignment.notes,
          })
        );

        const assignmentResults = await Promise.allSettled(assignmentPromises);
        
        // Check if any assignments failed
        const failedAssignments = assignmentResults.filter(result => 
          result.status === 'rejected' || (result.status === 'fulfilled' && result.value.error)
        );

        createdCount = validAssignments.length - failedAssignments.length;

        if (failedAssignments.length > 0) {
          toast.warning(`${createdCount} assignment(s) created, ${failedAssignments.length} failed`);
        }
      }

      // Show comprehensive success message
      if (deletedCount > 0 || createdCount > 0) {
        let message = 'Assignments updated successfully';
        if (deletedCount > 0 && createdCount > 0) {
          message = `${deletedCount} assignment(s) deleted, ${createdCount} assignment(s) created`;
        } else if (deletedCount > 0) {
          message = `${deletedCount} assignment(s) deleted successfully`;
        } else if (createdCount > 0) {
          message = `${createdCount} assignment(s) created successfully`;
        }
        toast.success(message);
            }
          } catch (error) {
      console.error('Assignment changes error:', error);
      toast.error('Failed to update assignments');
    }
  };


  // Mark assignment for deletion or undo deletion (will be deleted when Update Staff is clicked)
  const handleDeleteSingleAssignment = (assignmentId: number) => {
    setChangeTracker(prev => {
      const isCurrentlyMarked = prev.assignmentsToDelete.includes(assignmentId);
      
      if (isCurrentlyMarked) {
        // Undo deletion
        return {
          ...prev,
          assignmentsToDelete: prev.assignmentsToDelete.filter(id => id !== assignmentId),
          assignmentsChanged: prev.assignmentsToDelete.length > 1 || JSON.stringify(formData.assignments) !== JSON.stringify(prev.originalData.assignments)
        };
      } else {
        // Mark for deletion
        return {
          ...prev,
          assignmentsToDelete: [...prev.assignmentsToDelete, assignmentId],
          assignmentsChanged: true
        };
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:w-[90vw] md:w-[1000px] lg:w-[1200px] xl:w-[1400px] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>
            {user ? 'Edit Staff' : 'Create New Staff'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          {/* Basic Information Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
          <div className="space-y-2">
            <Label htmlFor="username">Employee ID / Username *</Label>
            <Input
              id="username"
              type="text"
              placeholder="Enter employee ID or username"
              value={formData.username}
              onChange={(e) => handleInputChange('username', e.target.value)}
              disabled={isLoading}
                className={`w-full ${errors.username ? 'border-red-500' : ''}`}
            />
            {errors.username && (
              <p className="text-sm text-red-500">{errors.username}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="full_name">Full Name *</Label>
            <Input
              id="full_name"
              type="text"
              placeholder="Enter full name"
              value={formData.full_name}
              onChange={(e) => handleInputChange('full_name', e.target.value)}
              disabled={isLoading}
              className={`w-full ${errors.full_name ? 'border-red-500' : ''}`}
            />
            {errors.full_name && (
              <p className="text-sm text-red-500">{errors.full_name}</p>
            )}
          </div>

          <div className="space-y-2">
              <Label htmlFor="password">{user ? 'Password (leave blank to keep current)' : 'Password *'}</Label>
            <div className="relative">
            <Input
              id="password"
                type={showPassword ? "text" : "password"}
                placeholder={user ? 'Leave blank to keep current password' : 'Enter password'}
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              disabled={isLoading}
                className={`w-full pr-10 ${errors.password ? 'border-red-500' : ''}`}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                onClick={() => setShowPassword(!showPassword)}
                disabled={isLoading}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Eye className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            </div>
            {errors.password && (
              <p className="text-sm text-red-500">{errors.password}</p>
            )}
          </div>

          <div className="space-y-2">
              <Label htmlFor="role">Role *</Label>
            <Select
                value={formData.roleFk && formData.roleFk > 0 ? formData.roleFk.toString() : undefined}
              onValueChange={(value) => handleInputChange('roleFk', parseInt(value))}
              disabled={isLoading}
            >
                <SelectTrigger className={`w-full ${errors.roleFk ? 'border-red-500' : ''}`}>
                  <SelectValue placeholder="Choose a role..." />
              </SelectTrigger>
              <SelectContent>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.id.toString()}>
                    {formatRoleLabel(role.role_name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.roleFk && (
              <p className="text-sm text-red-500">{errors.roleFk}</p>
            )}
          </div>



          <div className="space-y-2">
              <Label htmlFor="department">Department {!user ? '*' : '(optional)'}</Label>
            {departments.length === 0 ? (
              <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-md">
                <p className="text-sm text-yellow-800 dark:text-yellow-200">
                  <strong>No departments found!</strong> Please create at least one department for this company before adding users.
                </p>
              </div>
            ) : (
              <Select
                  value={formData.departmentFK && formData.departmentFK > 0 ? formData.departmentFK.toString() : undefined}
                onValueChange={(value) => handleInputChange('departmentFK', parseInt(value))}
                  disabled={isLoading}
              >
                  <SelectTrigger className={`w-full ${errors.departmentFK ? 'border-red-500' : ''}`}>
                    <SelectValue placeholder="Choose a department..." />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((department) => (
                    <SelectItem key={department.id} value={department.id.toString()}>
                      {department.department_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {errors.departmentFK && (
              <p className="text-sm text-red-500">{errors.departmentFK}</p>
            )}
            </div>
          </div>

          {/* Shift & Location Section */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <Label className="text-base font-medium">Shift & Location</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!showShiftLocationForm) {
                    setShowShiftLocationForm(true);
                  } else {
                    addAssignment();
                  }
                }}
                className="flex items-center gap-2 border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800/50 transition-colors w-full sm:w-auto"
                disabled={isLoading}
              >
                <Plus className="h-4 w-4" />
                {showShiftLocationForm ? 'Add more shift & location' : 'Add shift & location'}
              </Button>
            </div>

            {errors.assignments && !(user && detailedUser?.shift_assignments && detailedUser.shift_assignments.length > 0) && (
              <p className="text-sm text-red-500">{errors.assignments}</p>
            )}

            {showShiftLocationForm && formData.assignments.map((assignment, index) => (
              <div key={index} className="border border-gray-200 rounded-lg p-4 space-y-4 bg-gray-50/50 dark:bg-gray-800/50 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                    <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
                    Shift & Location {index + 1}
                  </h4>
                  {formData.assignments.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeAssignment(index)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 w-full sm:w-auto"
                      disabled={isLoading}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                <div className="space-y-4">
                  {/* Shift Selection */}
              <div className="space-y-2">
                    <Label htmlFor={`shift-${index}`}>Shift</Label>
                    {shifts.length === 0 ? (
                  <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-md">
                    <p className="text-sm text-yellow-800 dark:text-yellow-200">
                          <strong>No shifts found!</strong> Please create at least one shift for this company before assigning shifts to users.
                    </p>
                  </div>
                ) : (
                      <Select
                        value={assignment.shiftFK ? assignment.shiftFK.toString() : undefined}
                        onValueChange={(value) => handleAssignmentChange(index, 'shiftFK', parseInt(value))}
                    disabled={isLoading}
                  >
                        <SelectTrigger className={`w-full ${errors[`assignment_${index}_shift`] ? 'border-red-500' : ''}`}>
                          <SelectValue placeholder="Select shift" />
                        </SelectTrigger>
                        <SelectContent>
                          {shifts.map((shift) => (
                            <SelectItem key={shift.id} value={shift.id.toString()}>
                              {shift.shift_name} ({shift.start_hour} - {shift.end_hour})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {errors[`assignment_${index}_shift`] && (
                      <p className="text-sm text-red-500">{errors[`assignment_${index}_shift`]}</p>
            )}
          </div>

                  {/* Location Selection */}
                <div className="space-y-2">
                    <Label htmlFor={`location-${index}`}>Location</Label>
                    {locations.length === 0 ? (
                    <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-md">
                      <p className="text-sm text-yellow-800 dark:text-yellow-200">
                          <strong>No locations found!</strong> Please create at least one location for this company before assigning locations to users.
                      </p>
                    </div>
                  ) : (
                    <Select
                        value={assignment.locationFK ? assignment.locationFK.toString() : undefined}
                        onValueChange={(value) => handleAssignmentChange(index, 'locationFK', parseInt(value))}
                disabled={isLoading}
              >
                        <SelectTrigger className={`w-full ${errors[`assignment_${index}_location`] ? 'border-red-500' : ''}`}>
                          <SelectValue placeholder="Select location" />
                      </SelectTrigger>
                      <SelectContent>
                          {locations.map((location) => (
                            <SelectItem key={location.id} value={location.id.toString()}>
                              {location.location_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                    {errors[`assignment_${index}_location`] && (
                      <p className="text-sm text-red-500">{errors[`assignment_${index}_location`]}</p>
                  )}
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Start Date */}
                  <div className="space-y-2">
                  <DatePicker
                      id={`startDate-${index}`}
                    label="Start Date"
                      value={assignment.startDate}
                      onChange={(value) => handleAssignmentChange(index, 'startDate', value)}
                    placeholder="Select start date"
                    disabled={isLoading}
                      error={!!errors[`assignment_${index}_startDate`]}
                  />
                    {errors[`assignment_${index}_startDate`] && (
                      <p className="text-sm text-red-500">{errors[`assignment_${index}_startDate`]}</p>
                  )}
                  </div>
                  
                  {/* End Date */}
                  <div className="space-y-2">
                  <DatePicker
                      id={`endDate-${index}`}
                    label="End Date"
                      value={assignment.endDate}
                      onChange={(value) => handleAssignmentChange(index, 'endDate', value)}
                    placeholder="Select end date"
                    disabled={isLoading}
                      error={!!errors[`assignment_${index}_endDate`]}
                      minDate={assignment.startDate ? new Date(assignment.startDate) : undefined}
                  />
                    {errors[`assignment_${index}_endDate`] && (
                      <p className="text-sm text-red-500">{errors[`assignment_${index}_endDate`]}</p>
                  )}
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-2">
                  <Label htmlFor={`notes-${index}`}>Notes</Label>
                  <Textarea
                    id={`notes-${index}`}
                    value={assignment.notes}
                    onChange={(e) => handleAssignmentChange(index, 'notes', e.target.value)}
                    placeholder="Optional notes"
                    rows={2}
                    disabled={isLoading}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Current Shift & Location Section - Only show when editing existing user */}
          {user && detailedUser?.shift_assignments && detailedUser.shift_assignments.length > 0 && (
            <div className="border border-gray-200 rounded-lg p-4 space-y-4 bg-gray-50/50 dark:bg-gray-800/50">
              <div className="flex items-center space-x-2">
                <Clock className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                <h3 className="font-medium text-lg text-gray-700 dark:text-gray-300">Current Shift & Location</h3>
              </div>
              
              <div className="space-y-3">
                {detailedUser.shift_assignments.map((assignment) => {
                  const isMarkedForDeletion = changeTracker.assignmentsToDelete.includes(assignment.id);
                  return (
                    <div key={assignment.id} className={`flex flex-col p-3 border rounded-lg shadow-sm gap-3 ${
                      isMarkedForDeletion 
                        ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 opacity-75' 
                        : 'bg-white dark:bg-gray-800 border-gray-200'
                    }`}>
                    <div className="flex-1">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-1 gap-1">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-2">
                            <span className={`font-medium ${
                              isMarkedForDeletion ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'
                            }`}>
                            {assignment.shift_name}
                              {isMarkedForDeletion && ' (Will be deleted)'}
                            </span>
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                              ({assignment.shift_type})
                            </span>
                          </div>
                          
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handleDeleteSingleAssignment(assignment.id)}
                            className={`${
                              isMarkedForDeletion 
                                ? 'text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/20' 
                                : 'text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20'
                            }`}
                            disabled={isSubmitting}
                          >
                            {isMarkedForDeletion ? (
                              <span className="text-xs">Undo</span>
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      
                        <div className="flex flex-col gap-3 text-sm text-gray-600 dark:text-gray-300">
                        <div className="flex items-center space-x-1">
                            <MapPin className="w-4 h-4 flex-shrink-0" />
                            <span className="break-words">{assignment.location_name}</span>
                        </div>
                        
                        <div className="flex items-center space-x-1">
                            <Calendar className="w-4 h-4 flex-shrink-0" />
                            <span className="break-words">{assignment.start_date} to {assignment.end_date}</span>
                        </div>
                        
                        <div className="flex items-center space-x-1">
                            <Clock className="w-4 h-4 flex-shrink-0" />
                            <span className="break-words">{assignment.start_hour} - {assignment.end_hour}</span>
                        </div>
                      </div>
                    </div>
                    
                    </div>
                  );
                })}
              </div>
              
              <div className="text-xs text-gray-500 dark:text-gray-400 bg-blue-50 dark:bg-blue-900/20 p-2 rounded">
                💡 <strong>Tip:</strong> You can delete individual assignments above, or modify assignments using the form above.
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:justify-end gap-2 sm:space-x-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={Boolean(
                isSubmitting || 
                isLoading || 
                (!user && departments.length === 0) ||
                (user && !changeTracker.userChanged && !changeTracker.profileChanged && !changeTracker.assignmentsChanged && changeTracker.assignmentsToDelete.length === 0)
              )}
              className="w-full sm:w-auto"
            >
              {isSubmitting ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                user ? 'Update Staff' : 'Create Staff'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CompanyUserFormModal;
