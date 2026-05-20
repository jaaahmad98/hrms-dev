import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { createHRUserService } from '../../services/hrUserService';
import { departmentService } from '../../services/department';
import { userService } from '../../services/user';
import type { Department } from '../../types/department';
import type { StaffRole } from '../../services/user';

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

interface HRCreateStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  hrUser: { profile: { companyFK: number; full_name: string } };
}

interface FormData {
  username: string;
  password: string;
  confirmPassword: string;
  roleFk: number;
  departmentFK: number | null;
}

interface FormErrors {
  username?: string;
  password?: string;
  confirmPassword?: string;
  roleFk?: string;
  departmentFK?: string;
}

const HRCreateStaffModal: React.FC<HRCreateStaffModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  hrUser,
}) => {
  const [formData, setFormData] = useState<FormData>({
    username: '',
    password: '',
    confirmPassword: '',
    roleFk: 0,
    departmentFK: null,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<StaffRole[]>([]);
  
  // Create HR user service instance
  const hrUserService = createHRUserService(hrUser);

  useEffect(() => {
    if (isOpen) {
      loadDepartments();
      loadRoles();
    }
  }, [isOpen]);

  const loadRoles = async () => {
    try {
      const response = await userService.listStaffRoles();
      if (response.roles) {
        setRoles(response.roles);
      }
    } catch (error) {
      console.error('Failed to load roles:', error);
    }
  };

  const loadDepartments = async () => {
    try {
      const response = await departmentService.listAllDepartments();
      if (response.departments) {
        setDepartments(response.departments);
      }
    } catch (error) {
      console.error('Error loading departments:', error);
    }
  };


  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.username.trim()) {
      newErrors.username = 'Username is required';
    } else if (formData.username.length < 3) {
      newErrors.username = 'Username must be at least 3 characters';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (!formData.roleFk || formData.roleFk === 0) {
      newErrors.roleFk = 'Please select a role';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field: keyof FormData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await hrUserService.createStaffMember({
        username: formData.username,
        password: formData.password,
        roleFk: formData.roleFk,
        departmentFK: formData.departmentFK || undefined,
      });

      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Staff member created successfully!');
        onSuccess();
        handleClose();
      }
    } catch (error) {
      console.error('Create staff error:', error);
      toast.error('Failed to create staff member');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setFormData({
      username: '',
      password: '',
      confirmPassword: '',
      roleFk: 0,
      departmentFK: null,
    });
    setErrors({});
    onClose();
  };

  const getRoleOptions = () =>
    roles.map((role) => ({
      value: role.id,
      label: formatRoleLabel(role.role_name),
    }));

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create New Staff Member</DialogTitle>
          <DialogDescription>
            Add a new staff member to your company.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Username *</Label>
            <Input
              id="username"
              value={formData.username}
              onChange={(e) => handleInputChange('username', e.target.value)}
              placeholder="Enter username"
              className={errors.username ? 'border-red-500' : ''}
            />
            {errors.username && (
              <p className="text-sm text-red-500">{errors.username}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password *</Label>
            <Input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              placeholder="Enter password"
              className={errors.password ? 'border-red-500' : ''}
            />
            {errors.password && (
              <p className="text-sm text-red-500">{errors.password}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm Password *</Label>
            <Input
              id="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
              placeholder="Confirm password"
              className={errors.confirmPassword ? 'border-red-500' : ''}
            />
            {errors.confirmPassword && (
              <p className="text-sm text-red-500">{errors.confirmPassword}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Role *</Label>
            <Select
              value={formData.roleFk > 0 ? formData.roleFk.toString() : undefined}
              onValueChange={(value) => handleInputChange('roleFk', parseInt(value))}
            >
              <SelectTrigger className={errors.roleFk ? 'border-red-500' : ''}>
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                {getRoleOptions().map((role) => (
                  <SelectItem key={role.value} value={role.value.toString()}>
                    {role.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.roleFk && (
              <p className="text-sm text-red-500">{errors.roleFk}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="department">Department (Optional)</Label>
            <Select
              value={formData.departmentFK ? formData.departmentFK.toString() : undefined}
              onValueChange={(value) => handleInputChange('departmentFK', parseInt(value))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a department" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id.toString()}>
                    {dept.department_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Creating...' : 'Create Staff Member'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default HRCreateStaffModal;
