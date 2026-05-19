import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import type { User } from '../../types/user';
// Removed department and company imports since Admin users don't need them

interface UserFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (userData: { username: string; password: string; roleFk: number }) => Promise<void>;
  user?: User | null;
  isLoading?: boolean;
}

const roles = [
  { id: 1, name: 'Admin' }
];

// Companies will be loaded dynamically from API

export const UserFormModal: React.FC<UserFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  user,
  isLoading = false
}) => {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    roleFk: 1
  });
  const [originalData, setOriginalData] = useState({
    username: '',
    password: '',
    roleFk: 1
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [backendErrors, setBackendErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Removed company and department state since Admin users don't need them

  // Reset form when modal opens/closes or user changes
  useEffect(() => {
    if (isOpen) {
      console.log('UserFormModal opened with user:', user);
      if (user) {
        // Edit mode - don't pre-fill password
        const roleId = user.role_id || user.roleFk || 1;
        const userData = {
          username: user.username,
          password: '',
          roleFk: roleId
        };
        console.log('Setting form data for edit mode:', userData);
        setFormData(userData);
        setOriginalData(userData);
      } else {
        // Create mode
        const emptyData = {
          username: '',
          password: '',
          roleFk: 1
        };
        console.log('Setting form data for create mode');
        setFormData(emptyData);
        setOriginalData(emptyData);
      }
      setErrors({});
      setShowPassword(false);
      setBackendErrors({});
      setIsSubmitting(false);
    }
  }, [isOpen, user]);

  // Removed company and department loading functions since Admin users don't need them

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
    
    // Clear backend error for this field when user starts typing
    if (backendErrors[field]) {
      setBackendErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  // Check if form has changes (for edit mode, ignore password field)
  const hasChanges = React.useMemo(() => {
    if (!user) return true; // Always allow save for create mode
    return Object.keys(formData).some(key => {
      if (key === 'password') return false; // Ignore password field for change detection
      const formValue = formData[key as keyof typeof formData];
      const originalValue = originalData[key as keyof typeof originalData];
      return formValue !== originalValue;
    });
  }, [formData, originalData, user]);

  const validatePassword = (password: string): string[] => {
    const errors: string[] = [];
    
    if (password.length < 8) {
      errors.push('at least 8 characters');
    }
    
    if (!/[A-Z]/.test(password)) {
      errors.push('one uppercase letter');
    }
    
    if (!/[a-z]/.test(password)) {
      errors.push('one lowercase letter');
    }
    
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('one special character');
    }
    
    return errors;
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.username.trim()) {
      newErrors.username = 'Username is required';
    } else if (formData.username.length < 3) {
      newErrors.username = 'Username must be at least 3 characters';
    } else if (formData.username.length > 50) {
      newErrors.username = 'Username must be less than 50 characters';
    } else if (!/^[a-zA-Z0-9_]+$/.test(formData.username)) {
      newErrors.username = 'Username can only contain letters, numbers, and underscores';
    }

    if (!formData.password.trim()) {
      newErrors.password = 'Password is required';
    } else {
      const passwordErrors = validatePassword(formData.password);
      if (passwordErrors.length > 0) {
        newErrors.password = `Password must contain ${passwordErrors.join(', ')}`;
      }
    }

    if (!formData.roleFk) {
      newErrors.roleFk = 'Role is required';
    }

    // Admin users don't need department validation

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
      toast.error('Please fix the validation errors before submitting');
      return;
    }

    setIsSubmitting(true);
    setBackendErrors({}); // Clear any previous backend errors

    try {
      await onSave(formData);
      // Success toast is handled in UserManagement component
      onClose();
    } catch (error) {
      console.error('Form submission error:', error);
      // Parse backend error and set field-specific errors
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      
      // Check for specific field errors
      if (errorMessage.toLowerCase().includes('username') && errorMessage.toLowerCase().includes('already exists')) {
        setBackendErrors({ username: 'User with this username already exists' });
      } else if (errorMessage.toLowerCase().includes('email') && errorMessage.toLowerCase().includes('already exists')) {
        setBackendErrors({ username: 'User with this email already exists' });
      } else if (errorMessage.toLowerCase().includes('password')) {
        setBackendErrors({ password: errorMessage });
      } else if (errorMessage.toLowerCase().includes('role')) {
        setBackendErrors({ roleFk: errorMessage });
      } else if (errorMessage.toLowerCase().includes('department')) {
        setBackendErrors({ departmentFK: errorMessage });
      } else if (errorMessage.toLowerCase().includes('company')) {
        setBackendErrors({ companyFK: errorMessage });
      } else {
        // For general errors, show as username error for now
        setBackendErrors({ username: errorMessage });
      }
      
      // Error toast is also handled in UserManagement component
      // The error is re-thrown to prevent modal from closing on error
    } finally {
      setIsSubmitting(false);
    }
  };



  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {user ? 'Edit User' : 'Create New User'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              type="text"
              placeholder="Enter username"
              value={formData.username}
              onChange={(e) => handleInputChange('username', e.target.value)}
              className={errors.username || backendErrors.username ? 'border-red-500' : ''}
              disabled={isSubmitting || isLoading}
            />
            {errors.username && (
              <p className="text-sm text-red-500">{errors.username}</p>
            )}
            {backendErrors.username && (
              <p className="text-sm text-red-500">{backendErrors.username}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">
              Password {user && <span className="text-muted-foreground">(leave blank to keep current)</span>}
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder={user ? "Enter new password (optional)" : "Enter password"}
                value={formData.password}
                onChange={(e) => handleInputChange('password', e.target.value)}
                className={`pr-10 ${errors.password || backendErrors.password ? 'border-red-500' : ''}`}
                disabled={isSubmitting || isLoading}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                onClick={() => setShowPassword(!showPassword)}
                disabled={isSubmitting || isLoading}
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
            {backendErrors.password && (
              <p className="text-sm text-red-500">{backendErrors.password}</p>
            )}

            {!formData.password && !backendErrors.password && (
              <p className="text-sm text-muted-foreground">
                Password must contain: 8+ characters, uppercase, lowercase, and special character
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <Select
              value={formData.roleFk.toString()}
                              onValueChange={(value: string) => handleInputChange('roleFk', parseInt(value))}
              disabled={isSubmitting || isLoading}
            >
              <SelectTrigger className={`w-full ${errors.roleFk || backendErrors.roleFk ? 'border-red-500' : ''}`}>
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.id.toString()}>
                    {role.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.roleFk && (
              <p className="text-sm text-red-500">{errors.roleFk}</p>
            )}
            {backendErrors.roleFk && (
              <p className="text-sm text-red-500">{backendErrors.roleFk}</p>
            )}
          </div>

          {/* Company and Department fields removed since Admin users don't need them */}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting || isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || isLoading || (!!user && !hasChanges)}
            >
              {isSubmitting || isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  {user ? 'Updating...' : 'Creating...'}
                </div>
              ) : (
                user ? 'Update User' : 'Create User'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default UserFormModal;
