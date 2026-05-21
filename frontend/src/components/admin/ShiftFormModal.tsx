import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { Switch } from '../ui/switch';
import { toast } from 'sonner';
import type { Shift, CreateShiftRequest, UpdateShiftRequest, ShiftApiError } from '../../types/shift';

interface ShiftFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (shiftData: CreateShiftRequest | UpdateShiftRequest) => Promise<{ shift: Shift; error?: never } | { shift?: never; error: string; fieldErrors?: ShiftApiError }>;
  shift?: Shift | null;
  companyId: number;
}

export const ShiftFormModal: React.FC<ShiftFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  shift,
  companyId,
}) => {
  const [formData, setFormData] = React.useState<CreateShiftRequest>({
    shift_name: '',
    shift_type: 'morning',
    start_hour: '08:00:00',
    end_hour: '17:00:00',
    grace_period_minutes: 5,
    companyFK: companyId,
    is_active: true,
    description: '',
  });
  const [originalData, setOriginalData] = React.useState<CreateShiftRequest>({
    shift_name: '',
    shift_type: 'morning',
    start_hour: '08:00:00',
    end_hour: '17:00:00',
    grace_period_minutes: 5,
    companyFK: companyId,
    is_active: true,
    description: '',
  });
  const [errors, setErrors] = React.useState<ShiftApiError>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Initialize form data when shift prop changes
  React.useEffect(() => {
    if (shift) {
      const shiftData: CreateShiftRequest = {
        shift_name: shift.shift_name,
        shift_type: shift.shift_type,
        start_hour: shift.start_hour,
        end_hour: shift.end_hour,
        grace_period_minutes: shift.grace_period_minutes ?? 5,
        companyFK: shift.companyFK,
        is_active: shift.is_active,
        description: shift.description,
      };
      setFormData(shiftData);
      setOriginalData(shiftData);
    } else {
      const defaultData: CreateShiftRequest = {
        shift_name: '',
        shift_type: 'morning',
        start_hour: '08:00:00',
        end_hour: '17:00:00',
        grace_period_minutes: 5,
        companyFK: companyId,
        is_active: true,
        description: '',
      };
      setFormData(defaultData);
      setOriginalData(defaultData);
    }
    setErrors({});
  }, [shift, companyId]);

  const handleInputChange = React.useCallback((field: keyof CreateShiftRequest, value: string | boolean | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear field error when user starts typing
    if (errors[field as keyof ShiftApiError]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  }, [errors]);

  // Check if form has changes
  const hasChanges = React.useMemo(() => {
    if (!shift) return true; // Always allow save for create mode
    return Object.keys(formData).some(key => {
      const formValue = formData[key as keyof CreateShiftRequest];
      const originalValue = originalData[key as keyof CreateShiftRequest];
      return formValue !== originalValue;
    });
  }, [formData, originalData, shift]);

  const validateForm = (): boolean => {
    const newErrors: ShiftApiError = {};

    if (!formData.shift_name.trim()) {
      newErrors.shift_name = ['Shift name is required'];
    }

    if (!formData.shift_type) {
      newErrors.shift_type = ['Shift type is required'];
    }

    if (!formData.start_hour) {
      newErrors.start_hour = ['Start hour is required'];
    }

    if (!formData.end_hour) {
      newErrors.end_hour = ['End hour is required'];
    }

    if (!formData.description.trim()) {
      newErrors.description = ['Description is required'];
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
      const result = await onSubmit(formData);
      
      if (result.error) {
        if (result.fieldErrors) {
          setErrors(result.fieldErrors);
          toast.error('Please fix the errors in the form');
        } else {
          // Handle specific error messages
          if (result.error.toLowerCase().includes('shift name') && result.error.toLowerCase().includes('already exists')) {
            setErrors({ shift_name: [result.error] });
          } else {
            toast.error(result.error);
          }
        }
        return;
      }

      toast.success(shift ? 'Shift updated successfully' : 'Shift created successfully');
      onClose();
    } catch (error) {
      console.error('Submit error:', error);
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      
      // Handle specific error messages
      if (errorMessage.toLowerCase().includes('shift name') && errorMessage.toLowerCase().includes('already exists')) {
        setErrors({ shift_name: [errorMessage] });
      } else {
        toast.error(errorMessage);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const shiftTypeOptions = [
    { value: 'morning', label: 'Morning' },
    { value: 'afternoon', label: 'Afternoon' },
    { value: 'night', label: 'Night' },
    { value: 'custom', label: 'Custom' },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/20">
              <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            {shift ? 'Edit Shift' : 'Create New Shift'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="shift_name" className="text-sm font-medium">Shift Name</Label>
            <Input
              id="shift_name"
              value={formData.shift_name}
              onChange={(e) => handleInputChange('shift_name', e.target.value)}
              placeholder="Enter shift name (e.g., Morning Shift)"
              className={errors.shift_name ? 'border-red-500 focus:ring-red-500' : ''}
            />
            {errors.shift_name && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {errors.shift_name[0]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="shift_type" className="text-sm font-medium">Shift Type</Label>
            <Select
              value={formData.shift_type}
              onValueChange={(value) => handleInputChange('shift_type', value as any)}
            >
              <SelectTrigger className={errors.shift_type ? 'border-red-500 focus:ring-red-500' : ''}>
                <SelectValue placeholder="Select shift type" />
              </SelectTrigger>
              <SelectContent>
                {shiftTypeOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${
                        option.value === 'morning' ? 'bg-blue-500' :
                        option.value === 'afternoon' ? 'bg-orange-500' :
                        option.value === 'night' ? 'bg-purple-500' : 'bg-gray-500'
                      }`} />
                      {option.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.shift_type && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {errors.shift_type[0]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Start Time</Label>
              <Input
                type="time"
                value={formData.start_hour ? formData.start_hour.substring(0, 5) : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  handleInputChange('start_hour', val ? (val.length === 5 ? val + ':00' : val) : '');
                }}
                className={errors.start_hour ? 'border-red-500 focus:ring-red-500' : ''}
              />
              {errors.start_hour && (
                <p className="text-sm text-red-500 flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {errors.start_hour[0]}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">End Time</Label>
              <Input
                type="time"
                value={formData.end_hour ? formData.end_hour.substring(0, 5) : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  handleInputChange('end_hour', val ? (val.length === 5 ? val + ':00' : val) : '');
                }}
                className={errors.end_hour ? 'border-red-500 focus:ring-red-500' : ''}
              />
              {errors.end_hour && (
                <p className="text-sm text-red-500 flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {errors.end_hour[0]}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="grace_period_minutes" className="text-sm font-medium">Grace Period (Minutes)</Label>
            <Input
              id="grace_period_minutes"
              type="number"
              min="0"
              max="60"
              value={formData.grace_period_minutes}
              onChange={(e) => handleInputChange('grace_period_minutes', parseInt(e.target.value) || 0)}
              placeholder="Enter grace period in minutes (e.g., 5)"
              className={errors.grace_period_minutes ? 'border-red-500 focus:ring-red-500' : ''}
            />
            <p className="text-xs text-muted-foreground">
              Number of minutes after shift start time before considering clock-in as late
            </p>
            {errors.grace_period_minutes && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {errors.grace_period_minutes[0]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description" className="text-sm font-medium">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="Enter shift description (e.g., Standard morning shift from 8 AM to 5 PM)"
              className={errors.description ? 'border-red-500 focus:ring-red-500' : ''}
              rows={3}
            />
            {errors.description && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {errors.description[0]}
              </p>
            )}
          </div>

          <div className="flex items-center space-x-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50">
            <Switch
              id="is_active"
              checked={formData.is_active}
              onCheckedChange={(checked) => handleInputChange('is_active', checked)}
            />
            <Label htmlFor="is_active" className="text-sm font-medium">Active Shift</Label>
            <div className="ml-auto">
              <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                formData.is_active 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400' 
                  : 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400'
              }`}>
                {formData.is_active ? 'Active' : 'Inactive'}
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || (!!shift && !hasChanges)} className="min-w-[120px]">
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Saving...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {shift ? 'Update Shift' : 'Create Shift'}
                </div>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ShiftFormModal;
