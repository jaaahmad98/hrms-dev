import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { DatePicker } from '../ui/date-picker';
import { toast } from 'sonner';
import { childService } from '../../services/profileExtended';
import type { Child, CreateChildRequest, UpdateChildRequest } from '../../types/profileExtended';

interface ChildFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  child?: Child | null;
  profileId: number;
}

const ChildFormModal: React.FC<ChildFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  child,
  profileId
}) => {
  const [formData, setFormData] = useState({
    child_name: '',
    child_ic_number: '',
    child_birth_date: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (child) {
        // Edit mode
        setFormData({
          child_name: child.child_name,
          child_ic_number: child.child_ic_number || '',
          child_birth_date: child.child_birth_date
        });
      } else {
        // Create mode
        setFormData({
          child_name: '',
          child_ic_number: '',
          child_birth_date: ''
        });
      }
      setErrors({});
    }
  }, [isOpen, child]);

  const handleInputChange = (field: string, value: string) => {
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
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.child_name.trim()) {
      newErrors.child_name = 'Child name is required';
    }

    // IC number is optional as it's not always provided by the API
    // if (!formData.child_ic_number.trim()) {
    //   newErrors.child_ic_number = 'IC number is required';
    // }

    if (!formData.child_birth_date.trim()) {
      newErrors.child_birth_date = 'Birth date is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (child) {
        // Update existing child
        const updateData: UpdateChildRequest = {
          child_name: formData.child_name,
          child_ic_number: formData.child_ic_number,
          child_birth_date: formData.child_birth_date
        };

        const result = await childService.updateChild(child.id, updateData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Child information updated successfully');
          onSave();
          onClose();
        }
      } else {
        // Create new child
        const createData: CreateChildRequest = {
          profileFK: profileId,
          child_name: formData.child_name,
          child_ic_number: formData.child_ic_number,
          child_birth_date: formData.child_birth_date
        };

        const result = await childService.createChild(createData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Child information created successfully');
          onSave();
          onClose();
        }
      }
    } catch (error) {
      console.error('Child form error:', error);
      toast.error('Failed to save child information');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {child ? 'Edit Child Information' : 'Add Child Information'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="child_name">Child Name</Label>
            <Input
              id="child_name"
              value={formData.child_name}
              onChange={(e) => handleInputChange('child_name', e.target.value)}
              placeholder="Enter child name"
              className={errors.child_name ? 'border-red-500' : ''}
            />
            {errors.child_name && (
              <p className="text-sm text-red-500">{errors.child_name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="child_ic_number">IC Number (Optional)</Label>
            <Input
              id="child_ic_number"
              value={formData.child_ic_number}
              onChange={(e) => handleInputChange('child_ic_number', e.target.value)}
              placeholder="Enter IC number (optional)"
              className={errors.child_ic_number ? 'border-red-500' : ''}
            />
            {errors.child_ic_number && (
              <p className="text-sm text-red-500">{errors.child_ic_number}</p>
            )}
          </div>

          <div className="space-y-2">
            <DatePicker
              id="child_birth_date"
              label="Birth Date"
              value={formData.child_birth_date}
              onChange={(value) => handleInputChange('child_birth_date', value)}
              placeholder="Select birth date"
              error={!!errors.child_birth_date}
            />
            {errors.child_birth_date && (
              <p className="text-sm text-red-500">{errors.child_birth_date}</p>
            )}
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : (child ? 'Update' : 'Create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ChildFormModal;
