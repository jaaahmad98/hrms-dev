import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { positionService } from '../../services/position';
import type { StaffLeaveEntitlementsResponse, StaffLeaveEntitlement } from '../../types/position';
import { toast } from 'sonner';
import { Loader2, Info } from 'lucide-react';

interface StaffLeaveEntitlementEditorProps {
  isOpen: boolean;
  onClose: () => void;
  staffId: number;
  staffName?: string;
  onUpdate?: () => void;
}

const StaffLeaveEntitlementEditor: React.FC<StaffLeaveEntitlementEditorProps> = ({
  isOpen,
  onClose,
  staffId,
  staffName,
  onUpdate
}) => {
  const [entitlementsData, setEntitlementsData] = useState<StaffLeaveEntitlementsResponse | null>(null);
  const [editedEntitlements, setEditedEntitlements] = useState<Record<number, number>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && staffId) {
      loadEntitlements();
    } else {
      // Reset state when modal closes
      setEntitlementsData(null);
      setEditedEntitlements({});
    }
  }, [isOpen, staffId]);

  const loadEntitlements = async () => {
    setIsLoading(true);
    try {
      const result = await positionService.getStaffLeaveEntitlements(staffId);
      if (result.error) {
        toast.error(result.error);
        onClose();
      } else if (result.data) {
        setEntitlementsData(result.data);
        // Initialize edited entitlements with current staff values
        const initial: Record<number, number> = {};
        result.data.entitlements.forEach(ent => {
          initial[ent.leave_type_id] = ent.staff_entitled_days;
        });
        setEditedEntitlements(initial);
      }
    } catch (error) {
      console.error('Load entitlements error:', error);
      toast.error('Failed to load leave entitlements');
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  const handleEntitlementChange = (leaveTypeId: number, value: string) => {
    const numValue = parseFloat(value);
    if (isNaN(numValue) || numValue < 0) {
      return;
    }
    setEditedEntitlements(prev => ({
      ...prev,
      [leaveTypeId]: numValue
    }));
  };

  const handleSave = async () => {
    if (!entitlementsData) return;

    setIsSaving(true);
    try {
      // Build entitlements array with only changed values
      const entitlementsToUpdate = Object.entries(editedEntitlements)
        .filter(([leaveTypeId, value]) => {
          const original = entitlementsData.entitlements.find(
            e => e.leave_type_id === parseInt(leaveTypeId)
          );
          return original && original.staff_entitled_days !== value;
        })
        .map(([leaveTypeId, value]) => ({
          leave_type_id: parseInt(leaveTypeId),
          entitled_days: value
        }));

      if (entitlementsToUpdate.length === 0) {
        toast.info('No changes to save');
        return;
      }

      const result = await positionService.updateStaffLeaveEntitlements(
        staffId,
        entitlementsToUpdate
      );

      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Leave entitlements updated successfully');
        if (onUpdate) {
          onUpdate();
        }
        onClose();
      }
    } catch (error) {
      console.error('Update entitlements error:', error);
      toast.error('Failed to update leave entitlements');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    if (!isSaving) {
      onClose();
    }
  };

  const hasChanges = () => {
    if (!entitlementsData) return false;
    return Object.entries(editedEntitlements).some(([leaveTypeId, value]) => {
      const original = entitlementsData.entitlements.find(
        e => e.leave_type_id === parseInt(leaveTypeId)
      );
      return original && original.staff_entitled_days !== value;
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Leave Entitlements</DialogTitle>
          <DialogDescription>
            {staffName ? `Customize leave entitlements for ${staffName}` : 'Customize leave entitlements for this staff member'}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : entitlementsData ? (
          <div className="space-y-4 py-4">
            {entitlementsData.position && (
              <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-blue-800 dark:text-blue-200">
                  Position: <strong>{entitlementsData.position.position_name}</strong>
                  {entitlementsData.position.description && (
                    <span> - {entitlementsData.position.description}</span>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-4">
              {entitlementsData.entitlements.map((entitlement) => {
                const editedValue = editedEntitlements[entitlement.leave_type_id] ?? entitlement.staff_entitled_days;
                const isOverridden = editedValue !== entitlement.position_default;
                const hasChanged = editedValue !== entitlement.staff_entitled_days;

                return (
                  <div key={entitlement.leave_type_id} className="space-y-2 p-4 border rounded-lg">
                    <div className="flex items-center justify-between">
                      <Label htmlFor={`leave_${entitlement.leave_type_id}`} className="font-semibold">
                        {entitlement.leave_name}
                      </Label>
                      {isOverridden && (
                        <span className="text-xs bg-yellow-100 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 px-2 py-1 rounded">
                          Overridden
                        </span>
                      )}
                      {!isOverridden && (
                        <span className="text-xs bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 px-2 py-1 rounded">
                          Using Default
                        </span>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Position Default</Label>
                        <Input
                          value={entitlement.position_default}
                          disabled
                          className="bg-muted"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`leave_${entitlement.leave_type_id}`} className="text-xs text-muted-foreground">
                          Staff Entitlement {hasChanged && <span className="text-primary">*</span>}
                        </Label>
                        <Input
                          id={`leave_${entitlement.leave_type_id}`}
                          type="number"
                          min="0"
                          step="0.5"
                          value={editedValue}
                          onChange={(e) => handleEntitlementChange(entitlement.leave_type_id, e.target.value)}
                          className={hasChanged ? 'border-primary' : ''}
                        />
                      </div>
                    </div>

                    {isOverridden && (
                      <p className="text-xs text-muted-foreground">
                        This entitlement is overridden from the position default of {entitlement.position_default} days.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            No entitlements data available.
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || isLoading || !hasChanges()}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default StaffLeaveEntitlementEditor;

