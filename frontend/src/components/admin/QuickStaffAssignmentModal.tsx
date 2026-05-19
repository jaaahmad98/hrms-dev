import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { Checkbox } from '../ui/checkbox';
import { toast } from 'sonner';
import { shiftService } from '../../services/shift';
import { userService } from '../../services/user';
import { locationService } from '../../services/location';
import type { CreateStaffShiftRequest } from '../../types/shift';
import type { DetailedUser } from '../../types/user';
import type { Location } from '../../types/location';
import type { Shift } from '../../types/shift';

interface QuickStaffAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  companyId: number;
  preSelectedStaff?: number;
}

export const QuickStaffAssignmentModal: React.FC<QuickStaffAssignmentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  companyId,
  preSelectedStaff,
}) => {
  const [selectedStaff, setSelectedStaff] = React.useState<string>('');
  const [selectedLocation, setSelectedLocation] = React.useState<string>('');
  const [selectedShift, setSelectedShift] = React.useState<string>('');
  const [selectedDays, setSelectedDays] = React.useState<number[]>([1, 2, 3, 4, 5]); // Default to weekdays
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [users, setUsers] = React.useState<DetailedUser[]>([]);
  const [locations, setLocations] = React.useState<Location[]>([]);
  const [shifts, setShifts] = React.useState<Shift[]>([]);

  // Load data when modal opens
  React.useEffect(() => {
    if (isOpen) {
      loadData();
      // Pre-select staff if provided
      if (preSelectedStaff) {
        setSelectedStaff(preSelectedStaff.toString());
      }
    }
  }, [isOpen, companyId, preSelectedStaff]);

  const loadData = async () => {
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
    }
  };

  const handleDayToggle = (day: number) => {
    setSelectedDays(prev => 
      prev.includes(day) 
        ? prev.filter(d => d !== day)
        : [...prev, day].sort()
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedStaff || !selectedLocation || !selectedShift || selectedDays.length === 0) {
      toast.error('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const assignmentData: CreateStaffShiftRequest = {
        staffFK: parseInt(selectedStaff),
        locationFK: parseInt(selectedLocation),
        shiftFK: parseInt(selectedShift),
        start_date: new Date().toISOString().split('T')[0], // Today
        end_date: '2025-12-31', // Far future
        days_of_week: JSON.stringify(selectedDays),
        is_active: true,
        notes: '',
      };

      const result = await shiftService.createStaffShift(assignmentData);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success('Staff assigned to shift successfully!');
      onSuccess();
      onClose();
      
      // Reset form
      setSelectedStaff('');
      setSelectedLocation('');
      setSelectedShift('');
      setSelectedDays([1, 2, 3, 4, 5]);
    } catch (error) {
      console.error('Submit error:', error);
      toast.error('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  const dayLabels = [
    { value: 1, label: 'Mon' },
    { value: 2, label: 'Tue' },
    { value: 3, label: 'Wed' },
    { value: 4, label: 'Thu' },
    { value: 5, label: 'Fri' },
    { value: 6, label: 'Sat' },
    { value: 0, label: 'Sun' },
  ];

  const getSelectedShiftTime = () => {
    const shift = shifts.find(s => s.id.toString() === selectedShift);
    if (shift) {
      return `${shift.start_hour.substring(0, 5)} - ${shift.end_hour.substring(0, 5)}`;
    }
    return '';
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/20">
              <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </div>
            Quick Staff Assignment
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Staff Member</Label>
            <Select value={selectedStaff} onValueChange={setSelectedStaff}>
              <SelectTrigger>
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
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Location</Label>
            <Select value={selectedLocation} onValueChange={setSelectedLocation}>
              <SelectTrigger>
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
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Shift</Label>
            <Select value={selectedShift} onValueChange={setSelectedShift}>
              <SelectTrigger>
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
            {selectedShift && (
              <p className="text-sm text-muted-foreground">
                Shift time: {getSelectedShiftTime()}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Working Days</Label>
            <div className="grid grid-cols-7 gap-2">
              {dayLabels.map((day) => (
                <div key={day.value} className="flex flex-col items-center gap-1">
                  <Checkbox
                    id={`day-${day.value}`}
                    checked={selectedDays.includes(day.value)}
                    onCheckedChange={() => handleDayToggle(day.value)}
                  />
                  <Label htmlFor={`day-${day.value}`} className="text-xs">
                    {day.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-lg">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              <strong>Quick Assignment:</strong> This will assign the staff member to the selected shift starting today and running until the end of 2025.
            </p>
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
                  Assigning...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Assign Staff
                </div>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default QuickStaffAssignmentModal;
