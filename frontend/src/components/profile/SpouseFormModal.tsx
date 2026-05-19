import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { toast } from 'sonner';
import { spouseService } from '../../services/profileExtended';
import type { Spouse, CreateSpouseRequest, UpdateSpouseRequest } from '../../types/profileExtended';

interface SpouseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  spouse?: Spouse | null;
  profileId: number;
}

const SpouseFormModal: React.FC<SpouseFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  spouse,
  profileId
}) => {
  const [formData, setFormData] = useState({
    spouse_name: '',
    spouse_ic_number: '',
    spouse_income: 0
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (spouse) {
        // Edit mode
        setFormData({
          spouse_name: spouse.spouse_name,
          spouse_ic_number: spouse.spouse_ic_number,
          spouse_income: typeof spouse.spouse_income === 'string' ? parseFloat(spouse.spouse_income) : spouse.spouse_income
        });
      } else {
        // Create mode
        setFormData({
          spouse_name: '',
          spouse_ic_number: '',
          spouse_income: 0
        });
      }
      setErrors({});
    }
  }, [isOpen, spouse]);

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
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.spouse_name.trim()) {
      newErrors.spouse_name = 'Spouse name is required';
    }

    if (!formData.spouse_ic_number.trim()) {
      newErrors.spouse_ic_number = 'IC number is required';
    }

    if (formData.spouse_income < 0) {
      newErrors.spouse_income = 'Income cannot be negative';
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
      if (spouse) {
        // Update existing spouse
        const updateData: UpdateSpouseRequest = {
          spouse_name: formData.spouse_name,
          spouse_ic_number: formData.spouse_ic_number,
          spouse_income: formData.spouse_income
        };

        const result = await spouseService.updateSpouse(spouse.id, updateData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Spouse information updated successfully');
          onSave();
          onClose();
        }
      } else {
        // Create new spouse
        const createData: CreateSpouseRequest = {
          profileFK: profileId,
          spouse_name: formData.spouse_name,
          spouse_ic_number: formData.spouse_ic_number,
          spouse_income: formData.spouse_income
        };

        const result = await spouseService.createSpouse(createData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Spouse information created successfully');
          onSave();
          onClose();
        }
      }
    } catch (error) {
      console.error('Spouse form error:', error);
      toast.error('Failed to save spouse information');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {spouse ? 'Edit Spouse Information' : 'Add Spouse Information'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="spouse_name">Spouse Name</Label>
            <Input
              id="spouse_name"
              value={formData.spouse_name}
              onChange={(e) => handleInputChange('spouse_name', e.target.value)}
              placeholder="Enter spouse name"
              className={errors.spouse_name ? 'border-red-500' : ''}
            />
            {errors.spouse_name && (
              <p className="text-sm text-red-500">{errors.spouse_name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="spouse_ic_number">IC Number</Label>
            <Input
              id="spouse_ic_number"
              value={formData.spouse_ic_number}
              onChange={(e) => handleInputChange('spouse_ic_number', e.target.value)}
              placeholder="Enter IC number"
              className={errors.spouse_ic_number ? 'border-red-500' : ''}
            />
            {errors.spouse_ic_number && (
              <p className="text-sm text-red-500">{errors.spouse_ic_number}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="spouse_income">Income (RM)</Label>
            <Input
              id="spouse_income"
              type="number"
              step="0.01"
              min="0"
              value={formData.spouse_income}
              onChange={(e) => handleInputChange('spouse_income', parseFloat(e.target.value) || 0)}
              placeholder="Enter income"
              className={errors.spouse_income ? 'border-red-500' : ''}
            />
            {errors.spouse_income && (
              <p className="text-sm text-red-500">{errors.spouse_income}</p>
            )}
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : (spouse ? 'Update' : 'Create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default SpouseFormModal;
