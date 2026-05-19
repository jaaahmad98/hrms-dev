import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { DatePicker } from '../ui/date-picker';
import { toast } from 'sonner';
import { cocurricularActivityService } from '../../services/profileExtended';
import type { CocurricularActivity, CreateCocurricularActivityRequest, UpdateCocurricularActivityRequest } from '../../types/profileExtended';

interface CocurricularActivityFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  activity?: CocurricularActivity | null;
  profileId: number;
}

const CocurricularActivityFormModal: React.FC<CocurricularActivityFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  activity,
  profileId
}) => {
  const [formData, setFormData] = useState({
    institution_name: '',
    qualification: '',
    start_date: '',
    end_date: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);


  useEffect(() => {
    if (isOpen) {
      if (activity) {
        // Edit mode
        setFormData({
          institution_name: activity.institution_name,
          qualification: activity.qualification,
          start_date: activity.start_date,
          end_date: activity.end_date
        });
      } else {
        // Create mode
        setFormData({
          institution_name: '',
          qualification: '',
          start_date: '',
          end_date: ''
        });
      }
      setErrors({});
    }
  }, [isOpen, activity]);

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

    if (!formData.institution_name.trim()) {
      newErrors.institution_name = 'Institution name is required';
    }

    if (!formData.qualification.trim()) {
      newErrors.qualification = 'Qualification is required';
    }

    if (!formData.start_date.trim()) {
      newErrors.start_date = 'Start date is required';
    }

    if (!formData.end_date.trim()) {
      newErrors.end_date = 'End date is required';
    }

    // Validate date range
    if (formData.start_date && formData.end_date) {
      const startDate = new Date(formData.start_date);
      const endDate = new Date(formData.end_date);
      
      if (startDate >= endDate) {
        newErrors.end_date = 'End date must be after start date';
      }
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
      if (activity) {
        // Update existing activity
        const updateData: UpdateCocurricularActivityRequest = {
          institution_name: formData.institution_name,
          qualification: formData.qualification,
          start_date: formData.start_date,
          end_date: formData.end_date
        };

        const result = await cocurricularActivityService.updateCocurricularActivity(activity.id, updateData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Cocurricular activity updated successfully');
          onSave();
          onClose();
        }
      } else {
        // Create new activity
        const createData: CreateCocurricularActivityRequest = {
          profileFK: profileId,
          institution_name: formData.institution_name,
          qualification: formData.qualification,
          start_date: formData.start_date,
          end_date: formData.end_date
        };

        const result = await cocurricularActivityService.createCocurricularActivity(createData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Cocurricular activity created successfully');
          onSave();
          onClose();
        }
      }
    } catch (error) {
      console.error('Cocurricular activity form error:', error);
      toast.error('Failed to save cocurricular activity');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {activity ? 'Edit Cocurricular Activity' : 'Add Cocurricular Activity'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="institution_name">Institution Name</Label>
            <Input
              id="institution_name"
              value={formData.institution_name}
              onChange={(e) => handleInputChange('institution_name', e.target.value)}
              placeholder="Enter institution name (e.g., Sports Academy, Music School)"
              className={errors.institution_name ? 'border-red-500' : ''}
            />
            {errors.institution_name && (
              <p className="text-sm text-red-500">{errors.institution_name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="qualification">Qualification</Label>
            <Input
              id="qualification"
              value={formData.qualification}
              onChange={(e) => handleInputChange('qualification', e.target.value)}
              placeholder="Enter qualification (e.g., Swimming Certificate, Music Diploma)"
              className={errors.qualification ? 'border-red-500' : ''}
            />
            {errors.qualification && (
              <p className="text-sm text-red-500">{errors.qualification}</p>
            )}
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <DatePicker
                id="start_date"
                label="Start Date"
                value={formData.start_date}
                onChange={(value) => handleInputChange('start_date', value)}
                placeholder="Select start date"
                error={!!errors.start_date}
              />
              {errors.start_date && (
                <p className="text-sm text-red-500">{errors.start_date}</p>
              )}
            </div>

            <div className="space-y-2">
              <DatePicker
                id="end_date"
                label="End Date"
                value={formData.end_date}
                onChange={(value) => handleInputChange('end_date', value)}
                placeholder="Select end date"
                error={!!errors.end_date}
              />
              {errors.end_date && (
                <p className="text-sm text-red-500">{errors.end_date}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : (activity ? 'Update' : 'Create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CocurricularActivityFormModal;
