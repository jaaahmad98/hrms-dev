import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

import type { Department, CreateDepartmentRequest, UpdateDepartmentRequest } from '../../types/department';
import type { Company } from '../../types/company';
import { companyService } from '../../services/company';

interface DepartmentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CreateDepartmentRequest | UpdateDepartmentRequest) => Promise<{ error?: string; fieldErrors?: any } | void>;
  companyId?: number | null;
  department?: Department | null;
  isLoading?: boolean;
  existingDepartments?: Department[];
}

const DepartmentFormModal: React.FC<DepartmentFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  companyId,
  department,
  isLoading = false,
  existingDepartments = []
}) => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companiesLoading, setCompaniesLoading] = useState(false);

  const initialCompanyId =
    companyId ?? department?.companyFK ?? department?.company?.id ?? null;

  const [formData, setFormData] = useState<CreateDepartmentRequest>({
    department_name: '',
    department_location: '',
    companyFK: (initialCompanyId ?? 0) as number
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Load companies for admin/global create/edit when companyId isn't provided.
  useEffect(() => {
    const needsCompanyPicker = isOpen && !companyId;
    if (!needsCompanyPicker) return;

    let cancelled = false;
    (async () => {
      setCompaniesLoading(true);
      const resp = await companyService.listCompanies(1, 2000);
      if (cancelled) return;

      if ('error' in resp) {
        setCompanies([]);
      } else {
        setCompanies(resp.companies);
      }
      setCompaniesLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, companyId]);

  // Reset form when modal opens/closes or department changes
  useEffect(() => {
    if (isOpen) {
      setFormData({
        department_name: department?.department_name || '',
        department_location: department?.department_location || '',
        companyFK: (companyId ?? department?.companyFK ?? department?.company?.id ?? 0) as number
      });
      setErrors({});
    }
  }, [isOpen, department, companyId]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.companyFK) {
      newErrors.companyFK = 'Company is required';
    }

    if (!formData.department_name.trim()) {
      newErrors.department_name = 'Department name is required';
    } else {
      // Check for duplicate department names within the same company
      const trimmedName = formData.department_name.trim();
      const isDuplicate = existingDepartments.some(dept => 
        dept.department_name.toLowerCase() === trimmedName.toLowerCase() && 
        dept.id !== department?.id && // Exclude current department when editing
        // When existingDepartments spans multiple companies (admin view),
        // only consider duplicates within the same company.
        (dept.companyFK ?? dept.company?.id) === formData.companyFK
      );
      
      if (isDuplicate) {
        newErrors.department_name = 'Department name already exists in this company';
      }
    }

    if (!formData.department_location.trim()) {
      newErrors.department_location = 'Department location is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      const result = await onSave(formData);
      
      // Handle field-specific errors
      if (result && result.fieldErrors) {
        const newErrors: Record<string, string> = {};
        
        if (result.fieldErrors.department_name) {
          const errorMessage = Array.isArray(result.fieldErrors.department_name) 
            ? result.fieldErrors.department_name.join(', ')
            : result.fieldErrors.department_name;
          newErrors.department_name = errorMessage;
        }
        
        if (result.fieldErrors.department_location) {
          const errorMessage = Array.isArray(result.fieldErrors.department_location) 
            ? result.fieldErrors.department_location.join(', ')
            : result.fieldErrors.department_location;
          newErrors.department_location = errorMessage;
        }
        
        setErrors(newErrors);
        return; // Don't close modal if there are field errors
      }
      
      // If no errors, close the modal
      onClose();
    } catch (error) {
      // Error is handled by the parent component
      console.error('Department save error:', error);
    }
  };

  const handleInputChange = (field: keyof CreateDepartmentRequest, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
    
    // Real-time validation for department name
    if (field === 'department_name' && typeof value === 'string') {
      const trimmedName = value.trim();
      if (trimmedName && trimmedName.length > 0) {
        const isDuplicate = existingDepartments.some(dept => 
          dept.department_name.toLowerCase() === trimmedName.toLowerCase() && 
          dept.id !== department?.id
        );
        
        if (isDuplicate) {
          setErrors(prev => ({ ...prev, department_name: 'Department name already exists in this company' }));
        }
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {department ? 'Edit Department' : 'Create Department'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!companyId && (
            <div className="space-y-2">
              <Label>Company</Label>
              <Select
                value={formData.companyFK ? String(formData.companyFK) : ''}
                onValueChange={(val) => handleInputChange('companyFK', Number(val))}
                disabled={companiesLoading || isLoading}
              >
                <SelectTrigger className={errors.companyFK ? 'border-red-500' : ''}>
                  <SelectValue placeholder={companiesLoading ? 'Loading companies…' : 'Select a company'} />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.companyFK && (
                <p className="text-sm text-red-500">{errors.companyFK}</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="department_name">Department Name</Label>
            <Input
              id="department_name"
              value={formData.department_name}
              onChange={(e) => handleInputChange('department_name', e.target.value)}
              placeholder="e.g., Human Resources"
              className={errors.department_name ? 'border-red-500' : ''}
            />
            {errors.department_name && (
              <p className="text-sm text-red-500">{errors.department_name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="department_location">Location</Label>
            <Input
              id="department_location"
              value={formData.department_location}
              onChange={(e) => handleInputChange('department_location', e.target.value)}
              placeholder="e.g., Level 1, Building A"
              className={errors.department_location ? 'border-red-500' : ''}
            />
            {errors.department_location && (
              <p className="text-sm text-red-500">{errors.department_location}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  {department ? 'Updating...' : 'Creating...'}
                </div>
              ) : (
                department ? 'Update Department' : 'Create Department'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DepartmentFormModal;
