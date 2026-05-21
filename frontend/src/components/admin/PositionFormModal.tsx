import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';

import type { Position, CreatePositionRequest, UpdatePositionRequest } from '../../types/position';

interface PositionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CreatePositionRequest | UpdatePositionRequest) => Promise<{ error?: string; fieldErrors?: any } | void>;
  companyId: number;
  position?: Position | null;
  isLoading?: boolean;
  existingPositions?: Position[];
}

const PositionFormModal: React.FC<PositionFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  companyId,
  position,
  isLoading = false,
  existingPositions = []
}) => {
  const [formData, setFormData] = useState<CreatePositionRequest>({
    position_name: '',
    description: '',
    annual_leave: 0,
    medical_leave: 0,
    compassionate_leave: 0,
    companyFK: companyId
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset form when modal opens/closes or position changes
  useEffect(() => {
    if (isOpen) {
      setFormData({
        position_name: position?.position_name || '',
        description: position?.description || '',
        annual_leave: position?.annual_leave || 0,
        medical_leave: position?.medical_leave || 0,
        compassionate_leave: position?.compassionate_leave || 0,
        companyFK: companyId
      });
      setErrors({});
    }
  }, [isOpen, position, companyId]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.position_name.trim()) {
      newErrors.position_name = 'Position name is required';
    }
    // Note: Removed duplicate check - now allowing multiple positions with same name

    if (formData.annual_leave < 0) {
      newErrors.annual_leave = 'Annual leave must be 0 or greater';
    }

    if (formData.medical_leave < 0) {
      newErrors.medical_leave = 'Medical leave must be 0 or greater';
    }

    if (formData.compassionate_leave < 0) {
      newErrors.compassionate_leave = 'Compassionate leave must be 0 or greater';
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
        
        if (result.fieldErrors.position_name) {
          const errorMessage = Array.isArray(result.fieldErrors.position_name) 
            ? result.fieldErrors.position_name.join(', ')
            : result.fieldErrors.position_name;
          newErrors.position_name = errorMessage;
        }
        
        if (result.fieldErrors.annual_leave) {
          const errorMessage = Array.isArray(result.fieldErrors.annual_leave) 
            ? result.fieldErrors.annual_leave.join(', ')
            : result.fieldErrors.annual_leave;
          newErrors.annual_leave = errorMessage;
        }

        if (result.fieldErrors.medical_leave) {
          const errorMessage = Array.isArray(result.fieldErrors.medical_leave) 
            ? result.fieldErrors.medical_leave.join(', ')
            : result.fieldErrors.medical_leave;
          newErrors.medical_leave = errorMessage;
        }

        if (result.fieldErrors.compassionate_leave) {
          const errorMessage = Array.isArray(result.fieldErrors.compassionate_leave) 
            ? result.fieldErrors.compassionate_leave.join(', ')
            : result.fieldErrors.compassionate_leave;
          newErrors.compassionate_leave = errorMessage;
        }

        if (result.fieldErrors.description) {
          const errorMessage = Array.isArray(result.fieldErrors.description) 
            ? result.fieldErrors.description.join(', ')
            : result.fieldErrors.description;
          newErrors.description = errorMessage;
        }
        
        setErrors(newErrors);
        return; // Don't close modal if there are field errors
      }
      
      // If no errors, close the modal
      onClose();
    } catch (error) {
      // Error is handled by the parent component
      console.error('Position save error:', error);
    }
  };

  const handleInputChange = (field: keyof CreatePositionRequest, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
    
    // Note: Removed duplicate position name validation - now allowing duplicates
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {position ? 'Edit Position' : 'Create Position'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="position_name">Position Name</Label>
            <Input
              id="position_name"
              value={formData.position_name}
              onChange={(e) => handleInputChange('position_name', e.target.value)}
              placeholder="e.g., Manager, Developer"
              className={errors.position_name ? 'border-red-500' : ''}
            />
            {errors.position_name && (
              <p className="text-sm text-red-500">{errors.position_name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Textarea
              id="description"
              value={formData.description || ''}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="e.g., Sales Team Manager, Operations Manager"
              rows={3}
              className={errors.description ? 'border-red-500' : ''}
            />
            {errors.description && (
              <p className="text-sm text-red-500">{errors.description}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Optional description to distinguish positions with the same name
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="annual_leave">Annual Leave (days)</Label>
            <Input
              id="annual_leave"
              type="number"
              min="0"
              value={formData.annual_leave === 0 ? '' : formData.annual_leave}
              onChange={(e) => {
                const val = e.target.value;
                handleInputChange('annual_leave', val === '' ? 0 : Number(val));
              }}
              placeholder="0"
              className={errors.annual_leave ? 'border-red-500' : ''}
            />
            {errors.annual_leave && (
              <p className="text-sm text-red-500">{errors.annual_leave}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="medical_leave">Medical Leave (days)</Label>
            <Input
              id="medical_leave"
              type="number"
              min="0"
              value={formData.medical_leave === 0 ? '' : formData.medical_leave}
              onChange={(e) => {
                const val = e.target.value;
                handleInputChange('medical_leave', val === '' ? 0 : Number(val));
              }}
              placeholder="0"
              className={errors.medical_leave ? 'border-red-500' : ''}
            />
            {errors.medical_leave && (
              <p className="text-sm text-red-500">{errors.medical_leave}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="compassionate_leave">Compassionate Leave (days)</Label>
            <Input
              id="compassionate_leave"
              type="number"
              min="0"
              value={formData.compassionate_leave === 0 ? '' : formData.compassionate_leave}
              onChange={(e) => {
                const val = e.target.value;
                handleInputChange('compassionate_leave', val === '' ? 0 : Number(val));
              }}
              placeholder="0"
              className={errors.compassionate_leave ? 'border-red-500' : ''}
            />
            {errors.compassionate_leave && (
              <p className="text-sm text-red-500">{errors.compassionate_leave}</p>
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
                  {position ? 'Updating...' : 'Creating...'}
                </div>
              ) : (
                position ? 'Update Position' : 'Create Position'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PositionFormModal;
