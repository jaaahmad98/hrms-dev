import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { toast } from 'sonner';
import type { Company, CreateCompanyRequest, UpdateCompanyRequest } from '../../types/company';

interface CompanyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (companyData: CreateCompanyRequest | UpdateCompanyRequest) => Promise<void>;
  company?: Company | null;
  isLoading?: boolean;
}

export const CompanyFormModal: React.FC<CompanyFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  company,
  isLoading = false
}) => {
  const [formData, setFormData] = useState({
    company_name: '',
    company_address1: '',
    company_address2: '',
    company_address3: '',
    company_phone: '',
    company_email: ''
  });
  const [originalData, setOriginalData] = useState({
    company_name: '',
    company_address1: '',
    company_address2: '',
    company_address3: '',
    company_phone: '',
    company_email: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [backendErrors, setBackendErrors] = useState<Record<string, string>>({});

  // Reset form when modal opens/closes or company changes
  useEffect(() => {
    if (isOpen) {
      console.log('CompanyFormModal opened with company:', company);
      if (company) {
        // Edit mode
        const companyData = {
          company_name: company.company_name || '',
          company_address1: company.company_address1 || '',
          company_address2: company.company_address2 || '',
          company_address3: company.company_address3 || '',
          company_phone: company.company_phone || '',
          company_email: company.company_email || ''
        };
        setFormData(companyData);
        setOriginalData(companyData);
      } else {
        // Create mode
        const emptyData = {
          company_name: '',
          company_address1: '',
          company_address2: '',
          company_address3: '',
          company_phone: '',
          company_email: ''
        };
        setFormData(emptyData);
        setOriginalData(emptyData);
      }
      setErrors({});
      setBackendErrors({});
    }
  }, [isOpen, company]);

  const handleInputChange = React.useCallback((field: string, value: string) => {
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
  }, [errors, backendErrors]);

  // Check if form has changes
  const hasChanges = React.useMemo(() => {
    return Object.keys(formData).some(key => {
      const formValue = formData[key as keyof typeof formData];
      const originalValue = originalData[key as keyof typeof originalData];
      return formValue !== originalValue;
    });
  }, [formData, originalData]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.company_name.trim()) {
      newErrors.company_name = 'Company name is required';
    } else if (formData.company_name.length < 2) {
      newErrors.company_name = 'Company name must be at least 2 characters';
    } else if (formData.company_name.length > 100) {
      newErrors.company_name = 'Company name must be less than 100 characters';
    }

    if (!formData.company_address1.trim()) {
      newErrors.company_address1 = 'Address line 1 is required';
    } else if (formData.company_address1.length > 200) {
      newErrors.company_address1 = 'Address line 1 must be less than 200 characters';
    }

    if (formData.company_address2 && formData.company_address2.length > 200) {
      newErrors.company_address2 = 'Address line 2 must be less than 200 characters';
    }

    if (formData.company_address3 && formData.company_address3.length > 200) {
      newErrors.company_address3 = 'Address line 3 must be less than 200 characters';
    }

    if (!formData.company_phone.trim()) {
      newErrors.company_phone = 'Phone number is required';
    } else if (!/^[\+]?[0-9\s\-\(\)]{10,20}$/.test(formData.company_phone)) {
      newErrors.company_phone = 'Please enter a valid phone number';
    }

    if (!formData.company_email.trim()) {
      newErrors.company_email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.company_email)) {
      newErrors.company_email = 'Please enter a valid email address';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      toast.error('Please fix the validation errors before submitting');
      return;
    }

    setBackendErrors({}); // Clear any previous backend errors

    try {
      const submitData = { ...formData };
      
      // Remove empty optional fields to prevent backend validation errors 
      // ("This field may not be blank" in Django)
      if (!submitData.company_address2?.trim()) {
        delete (submitData as any).company_address2;
      }
      if (!submitData.company_address3?.trim()) {
        delete (submitData as any).company_address3;
      }

      await onSave(submitData);
      // Success toast is handled in CompanyManagement component
      onClose();
    } catch (error) {
      console.error('Form submission error:', error);
      // Parse backend error and set field-specific errors
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      
      // Check for specific field errors
      if (errorMessage.toLowerCase().includes('company name')) {
        setBackendErrors({ company_name: errorMessage });
      } else if (errorMessage.toLowerCase().includes('address')) {
        setBackendErrors({ company_address1: errorMessage });
      } else if (errorMessage.toLowerCase().includes('phone')) {
        setBackendErrors({ company_phone: errorMessage });
      } else if (errorMessage.toLowerCase().includes('email')) {
        setBackendErrors({ company_email: errorMessage });
      } else {
        // For general errors, show as company name error for now
        setBackendErrors({ company_name: errorMessage });
      }
      
      // Error toast is also handled in CompanyManagement component
      // The error is re-thrown to prevent modal from closing on error
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {company ? 'Edit Company' : 'Create New Company'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Company Name */}
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="company_name">Company Name *</Label>
              <Input
                id="company_name"
                type="text"
                placeholder="Enter company name"
                value={formData.company_name}
                onChange={(e) => handleInputChange('company_name', e.target.value)}
                className={errors.company_name || backendErrors.company_name ? 'border-red-500' : ''}
                disabled={isLoading}
              />
              {errors.company_name && (
                <p className="text-sm text-red-500">{errors.company_name}</p>
              )}
              {backendErrors.company_name && (
                <p className="text-sm text-red-500">{backendErrors.company_name}</p>
              )}
            </div>

            {/* Address Line 1 */}
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="company_address1">Address Line 1 *</Label>
              <Input
                id="company_address1"
                type="text"
                placeholder="Enter address line 1"
                value={formData.company_address1}
                onChange={(e) => handleInputChange('company_address1', e.target.value)}
                className={errors.company_address1 || backendErrors.company_address1 ? 'border-red-500' : ''}
                disabled={isLoading}
              />
              {errors.company_address1 && (
                <p className="text-sm text-red-500">{errors.company_address1}</p>
              )}
              {backendErrors.company_address1 && (
                <p className="text-sm text-red-500">{backendErrors.company_address1}</p>
              )}
            </div>

            {/* Address Line 2 */}
            <div className="space-y-2">
              <Label htmlFor="company_address2">Address Line 2</Label>
              <Input
                id="company_address2"
                type="text"
                placeholder="Enter address line 2 (optional)"
                value={formData.company_address2}
                onChange={(e) => handleInputChange('company_address2', e.target.value)}
                className={errors.company_address2 || backendErrors.company_address2 ? 'border-red-500' : ''}
                disabled={isLoading}
              />
              {errors.company_address2 && (
                <p className="text-sm text-red-500">{errors.company_address2}</p>
              )}
              {backendErrors.company_address2 && (
                <p className="text-sm text-red-500">{backendErrors.company_address2}</p>
              )}
            </div>

            {/* Address Line 3 */}
            <div className="space-y-2">
              <Label htmlFor="company_address3">Address Line 3</Label>
              <Input
                id="company_address3"
                type="text"
                placeholder="Enter address line 3 (optional)"
                value={formData.company_address3}
                onChange={(e) => handleInputChange('company_address3', e.target.value)}
                className={errors.company_address3 || backendErrors.company_address3 ? 'border-red-500' : ''}
                disabled={isLoading}
              />
              {errors.company_address3 && (
                <p className="text-sm text-red-500">{errors.company_address3}</p>
              )}
              {backendErrors.company_address3 && (
                <p className="text-sm text-red-500">{backendErrors.company_address3}</p>
              )}
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <Label htmlFor="company_phone">Phone Number *</Label>
              <Input
                id="company_phone"
                type="tel"
                placeholder="Enter phone number"
                value={formData.company_phone}
                onChange={(e) => handleInputChange('company_phone', e.target.value)}
                className={errors.company_phone || backendErrors.company_phone ? 'border-red-500' : ''}
                disabled={isLoading}
              />
              {errors.company_phone && (
                <p className="text-sm text-red-500">{errors.company_phone}</p>
              )}
              {backendErrors.company_phone && (
                <p className="text-sm text-red-500">{backendErrors.company_phone}</p>
              )}
            </div>

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="company_email">Email Address *</Label>
              <Input
                id="company_email"
                type="email"
                placeholder="Enter email address"
                value={formData.company_email}
                onChange={(e) => handleInputChange('company_email', e.target.value)}
                className={errors.company_email || backendErrors.company_email ? 'border-red-500' : ''}
                disabled={isLoading}
              />
              {errors.company_email && (
                <p className="text-sm text-red-500">{errors.company_email}</p>
              )}
              {backendErrors.company_email && (
                <p className="text-sm text-red-500">{backendErrors.company_email}</p>
              )}
            </div>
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
              disabled={isLoading || (company && !hasChanges) || false}
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  {company ? 'Updating...' : 'Creating...'}
                </div>
              ) : (
                company ? 'Update Company' : 'Create Company'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CompanyFormModal;
