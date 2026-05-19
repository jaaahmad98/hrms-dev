import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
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
import { Checkbox } from '../ui/checkbox';
import { toast } from 'sonner';
import { shiftService } from '../../services/shift';
import { userService } from '../../services/user';
import { locationService } from '../../services/location';
import type { 
  StaffShift, 
  CreateStaffShiftRequest, 
  UpdateStaffShiftRequest, 
  StaffShiftApiError,
  Shift
} from '../../types/shift';
import type { DetailedUser } from '../../types/user';
import type { Location } from '../../types/location';

interface StaffShiftAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (staffShiftData: CreateStaffShiftRequest | UpdateStaffShiftRequest) => Promise<{ staffShift: StaffShift; error?: never } | { staffShift?: never; error: string; fieldErrors?: StaffShiftApiError }>;
  assignment?: StaffShift | null;
  companyId: number;
}

export const StaffShiftAssignmentModal: React.FC<StaffShiftAssignmentModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  assignment,
  companyId,
}) => {
  const [formData, setFormData] = React.useState<CreateStaffShiftRequest>({
    staffFK: 0,
    locationFK: 0,
    shiftFK: 0,
    start_date: '',
    end_date: '',
    days_of_week: '[]',
    is_active: true,
    notes: '',
  });
  const [errors, setErrors] = React.useState<StaffShiftApiError>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [users, setUsers] = React.useState<DetailedUser[]>([]);
  const [locations, setLocations] = React.useState<Location[]>([]);
  const [shifts, setShifts] = React.useState<Shift[]>([]);
  const [isLoadingData, setIsLoadingData] = React.useState(false);
  const [selectedDays, setSelectedDays] = React.useState<number[]>([]);

  // Load users, locations, and shifts
  React.useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, companyId]);

  const loadData = async () => {
    setIsLoadingData(true);
    try {
      // Load users
      const usersResult = await userService.listUsersByCompany(companyId);
      if (usersResult.users) {
        setUsers(usersResult.users);
      }

      // Load locations
      const locationsResult = await locationService.listLocationsByCompany(companyId);
      if (locationsResult.locations) {
        setLocations(locationsResult.locations);
      }

      // Load shifts
      const shiftsResult = await shiftService.listShiftsByCompany(companyId);
      if (shiftsResult.shifts) {
        setShifts(shiftsResult.shifts);
      }
    } catch (error) {
      console.error('Load data error:', error);
      toast.error('Failed to load data');
    } finally {
      setIsLoadingData(false);
    }
  };

  // Initialize form data when assignment prop changes
  React.useEffect(() => {
    if (assignment) {
      setFormData({
        staffFK: (assignment as any).staffFK || 0,
        locationFK: (assignment as any).locationFK || 0,
        shiftFK: (assignment as any).shiftFK || 0,
        start_date: assignment.start_date,
        end_date: assignment.end_date,
        days_of_week: assignment.days_of_week,
        is_active: assignment.is_active,
        notes: assignment.notes,
      });
      // Parse days of week
      try {
        const days = JSON.parse(assignment.days_of_week ?? '[]');
        setSelectedDays(Array.isArray(days) ? days : []);
      } catch {
        setSelectedDays([]);
      }
    } else {
      setFormData({
        staffFK: 0,
        locationFK: 0,
        shiftFK: 0,
        start_date: '',
        end_date: '',
        days_of_week: '[]',
        is_active: true,
        notes: '',
      });
      setSelectedDays([]);
    }
    setErrors({});
  }, [assignment]);

  const handleInputChange = React.useCallback((field: keyof CreateStaffShiftRequest, value: string | boolean | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear field error when user starts typing
    if (errors[field as keyof StaffShiftApiError]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  }, [errors]);

  const handleDayToggle = (day: number) => {
    const newSelectedDays = selectedDays.includes(day)
      ? selectedDays.filter(d => d !== day)
      : [...selectedDays, day].sort();
    
    setSelectedDays(newSelectedDays);
    setFormData(prev => ({ 
      ...prev, 
      days_of_week: JSON.stringify(newSelectedDays)
    }));
  };

  const validateForm = (): boolean => {
    const newErrors: StaffShiftApiError = {};

    if (!formData.staffFK) {
      newErrors.staffFK = ['Staff member is required'];
    }

    if (!formData.locationFK) {
      newErrors.locationFK = ['Location is required'];
    }

    if (!formData.shiftFK) {
      newErrors.shiftFK = ['Shift is required'];
    }

    if (!formData.start_date) {
      newErrors.start_date = ['Start date is required'];
    }

    if (!formData.end_date) {
      newErrors.end_date = ['End date is required'];
    }

    if (selectedDays.length === 0) {
      newErrors.days_of_week = ['At least one day of the week must be selected'];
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
          toast.error(result.error);
        }
        return;
      }

      toast.success(assignment ? 'Shift assignment updated successfully' : 'Shift assigned successfully');
      onClose();
    } catch (error) {
      console.error('Submit error:', error);
      toast.error('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  const dayLabels = [
    { value: 1, label: 'Monday' },
    { value: 2, label: 'Tuesday' },
    { value: 3, label: 'Wednesday' },
    { value: 4, label: 'Thursday' },
    { value: 5, label: 'Friday' },
    { value: 6, label: 'Saturday' },
    { value: 0, label: 'Sunday' },
  ];

  if (isLoadingData) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Loading...</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/20">
              <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            {assignment ? 'Edit Shift Assignment' : 'Assign Staff to Shift'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Staff Member</Label>
              <Select
                value={formData.staffFK.toString()}
                onValueChange={(value) => handleInputChange('staffFK', parseInt(value))}
              >
                <SelectTrigger className={errors.staffFK ? 'border-red-500 focus:ring-red-500' : ''}>
                  <SelectValue placeholder="Select staff member" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((user) => (
                    <SelectItem key={user.staff.id} value={user.staff.id.toString()}>
                      {user.staff.username} - {user.staff.role_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.staffFK && (
                <p className="text-sm text-red-500 flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {errors.staffFK[0]}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Location</Label>
              <Select
                value={formData.locationFK.toString()}
                onValueChange={(value) => handleInputChange('locationFK', parseInt(value))}
              >
                <SelectTrigger className={errors.locationFK ? 'border-red-500 focus:ring-red-500' : ''}>
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((location) => (
                    <SelectItem key={location.id} value={location.id.toString()}>
                      {location.location_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.locationFK && (
                <p className="text-sm text-red-500 flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {errors.locationFK[0]}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Shift</Label>
            <Select
              value={formData.shiftFK.toString()}
              onValueChange={(value) => handleInputChange('shiftFK', parseInt(value))}
            >
              <SelectTrigger className={errors.shiftFK ? 'border-red-500 focus:ring-red-500' : ''}>
                <SelectValue placeholder="Select shift" />
              </SelectTrigger>
              <SelectContent>
                {shifts.map((shift) => (
                  <SelectItem key={shift.id} value={shift.id.toString()}>
                    {shift.shift_name} ({shift.start_hour.substring(0, 5)} - {shift.end_hour.substring(0, 5)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.shiftFK && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {errors.shiftFK[0]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Start Date</Label>
              <input
                type="date"
                value={formData.start_date}
                onChange={(e) => handleInputChange('start_date', e.target.value)}
                className={`w-full px-3 py-2 border rounded-md ${errors.start_date ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
              />
              {errors.start_date && (
                <p className="text-sm text-red-500 flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {errors.start_date[0]}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">End Date</Label>
              <input
                type="date"
                value={formData.end_date}
                onChange={(e) => handleInputChange('end_date', e.target.value)}
                className={`w-full px-3 py-2 border rounded-md ${errors.end_date ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
              />
              {errors.end_date && (
                <p className="text-sm text-red-500 flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {errors.end_date[0]}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Days of Week</Label>
            <div className="grid grid-cols-4 gap-2">
              {dayLabels.map((day) => (
                <div key={day.value} className="flex items-center space-x-2">
                  <Checkbox
                    id={`day-${day.value}`}
                    checked={selectedDays.includes(day.value)}
                    onCheckedChange={() => handleDayToggle(day.value)}
                  />
                  <Label htmlFor={`day-${day.value}`} className="text-sm">
                    {day.label}
                  </Label>
                </div>
              ))}
            </div>
            {errors.days_of_week && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {errors.days_of_week[0]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Notes</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => handleInputChange('notes', e.target.value)}
              placeholder="Enter any additional notes about this assignment"
              rows={3}
            />
          </div>

          <div className="flex items-center space-x-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50">
            <Switch
              id="is_active"
              checked={formData.is_active}
              onCheckedChange={(checked) => handleInputChange('is_active', checked)}
            />
            <Label htmlFor="is_active" className="text-sm font-medium">Active Assignment</Label>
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
            <Button type="submit" disabled={isSubmitting} className="min-w-[120px]">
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
                  {assignment ? 'Update Assignment' : 'Assign Shift'}
                </div>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default StaffShiftAssignmentModal;
