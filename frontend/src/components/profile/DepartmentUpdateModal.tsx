import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

interface Department {
  id: number;
  department_name: string;
  department_location: string;
  total_staff?: number;
}

interface DepartmentUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (departmentId: number) => void;
  departments: Department[];
  currentDepartmentId?: number;
}

const DepartmentUpdateModal: React.FC<DepartmentUpdateModalProps> = ({
  isOpen,
  onClose,
  onUpdate,
  departments,
  currentDepartmentId
}) => {
  const [selectedDepartmentId, setSelectedDepartmentId] = React.useState<string>('');

  React.useEffect(() => {
    if (isOpen) {
      setSelectedDepartmentId(currentDepartmentId?.toString() || '');
    }
  }, [isOpen, currentDepartmentId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedDepartmentId) {
      return;
    }

    onUpdate(parseInt(selectedDepartmentId));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Update Department</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-3">
            <Label htmlFor="department" className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Select Department
            </Label>
            <Select value={selectedDepartmentId} onValueChange={setSelectedDepartmentId}>
              <SelectTrigger className="w-full h-auto min-h-12 p-3">
                <SelectValue placeholder="Choose a department" />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {departments.length === 0 ? (
                  <div className="p-4 text-center text-gray-500">
                    No departments available
                  </div>
                ) : (
                  departments.map((department) => (
                    <SelectItem key={department.id} value={department.id.toString()} className="py-2">
                      <span className="font-medium">{department.department_name}</span>
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            
            {/* Selected Department Display */}
            {selectedDepartmentId && departments.find(d => d.id.toString() === selectedDepartmentId) && (
              <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border">
                <div className="flex flex-col space-y-1">
                  <span className="font-medium text-gray-900 dark:text-gray-100">
                    {departments.find(d => d.id.toString() === selectedDepartmentId)?.department_name}
                  </span>
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    {departments.find(d => d.id.toString() === selectedDepartmentId)?.department_location}
                  </span>
                  {departments.find(d => d.id.toString() === selectedDepartmentId)?.total_staff !== undefined && (
                    <span className="text-xs text-blue-600 dark:text-blue-400">
                      {departments.find(d => d.id.toString() === selectedDepartmentId)?.total_staff} staff member{departments.find(d => d.id.toString() === selectedDepartmentId)?.total_staff !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button 
              type="button" 
              variant="outline" 
              onClick={onClose}
              className="w-full sm:w-auto order-2 sm:order-1"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={!selectedDepartmentId}
              className="w-full sm:w-auto order-1 sm:order-2"
            >
              Update Department
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DepartmentUpdateModal;
