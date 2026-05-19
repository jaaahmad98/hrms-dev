import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { DatePicker } from '../ui/date-picker';
import { toast } from 'sonner';
import { workExperienceService } from '../../services/profileExtended';
import type { WorkExperience, CreateWorkExperienceRequest, UpdateWorkExperienceRequest } from '../../types/profileExtended';

interface WorkExperienceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  workExperience?: WorkExperience | null;
  profileId: number;
}

const WorkExperienceFormModal: React.FC<WorkExperienceFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  workExperience,
  profileId
}) => {
  const [formData, setFormData] = useState({
    company_name: '',
    position: '',
    start_date: '',
    end_date: '',
    resign_reason: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (workExperience) {
        // Edit mode
        setFormData({
          company_name: workExperience.company_name,
          position: workExperience.position,
          start_date: workExperience.start_date,
          end_date: workExperience.end_date,
          resign_reason: workExperience.resign_reason
        });
      } else {
        // Create mode
        setFormData({
          company_name: '',
          position: '',
          start_date: '',
          end_date: '',
          resign_reason: ''
        });
      }
      setErrors({});
    }
  }, [isOpen, workExperience]);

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

    if (!formData.company_name.trim()) {
      newErrors.company_name = 'Company name is required';
    }

    if (!formData.position.trim()) {
      newErrors.position = 'Position is required';
    }

    if (!formData.start_date.trim()) {
      newErrors.start_date = 'Start date is required';
    }

    if (!formData.end_date.trim()) {
      newErrors.end_date = 'End date is required';
    }

    if (!formData.resign_reason.trim()) {
      newErrors.resign_reason = 'Resign reason is required';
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
      if (workExperience) {
        // Update existing work experience
        const updateData: UpdateWorkExperienceRequest = {
          company_name: formData.company_name,
          position: formData.position,
          start_date: formData.start_date,
          end_date: formData.end_date,
          resign_reason: formData.resign_reason
        };

        const result = await workExperienceService.updateWorkExperience(workExperience.id, updateData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Work experience updated successfully');
          onSave();
          onClose();
        }
      } else {
        // Create new work experience
        const createData: CreateWorkExperienceRequest = {
          profileFK: profileId,
          company_name: formData.company_name,
          position: formData.position,
          start_date: formData.start_date,
          end_date: formData.end_date,
          resign_reason: formData.resign_reason
        };

        const result = await workExperienceService.createWorkExperience(createData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Work experience created successfully');
          onSave();
          onClose();
        }
      }
    } catch (error) {
      console.error('Work experience form error:', error);
      toast.error('Failed to save work experience');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {workExperience ? 'Edit Work Experience' : 'Add Work Experience'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="company_name">Company Name</Label>
            <Input
              id="company_name"
              value={formData.company_name}
              onChange={(e) => handleInputChange('company_name', e.target.value)}
              placeholder="Enter company name"
              className={errors.company_name ? 'border-red-500' : ''}
            />
            {errors.company_name && (
              <p className="text-sm text-red-500">{errors.company_name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="position">Position</Label>
            <Input
              id="position"
              value={formData.position}
              onChange={(e) => handleInputChange('position', e.target.value)}
              placeholder="Enter position/role"
              className={errors.position ? 'border-red-500' : ''}
            />
            {errors.position && (
              <p className="text-sm text-red-500">{errors.position}</p>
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

          <div className="space-y-2">
            <Label htmlFor="resign_reason">Resign Reason</Label>
            <Textarea
              id="resign_reason"
              value={formData.resign_reason}
              onChange={(e) => handleInputChange('resign_reason', e.target.value)}
              placeholder="Enter reason for leaving (optional)"
              className={errors.resign_reason ? 'border-red-500' : ''}
              rows={3}
            />
            {errors.resign_reason && (
              <p className="text-sm text-red-500">{errors.resign_reason}</p>
            )}
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : (workExperience ? 'Update' : 'Create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default WorkExperienceFormModal;









