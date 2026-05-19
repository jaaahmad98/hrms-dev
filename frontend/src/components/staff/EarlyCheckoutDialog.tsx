import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { AlertTriangle, Clock, X } from 'lucide-react';

interface EarlyCheckoutDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  shiftEndTime: string;
  currentTime: string;
  isSubmitting?: boolean;
}

const EarlyCheckoutDialog: React.FC<EarlyCheckoutDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  shiftEndTime,
  currentTime,
  isSubmitting = false
}) => {
  const handleConfirm = () => {
    onConfirm();
  };

  const handleCancel = () => {
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:w-[90vw] md:w-[80vw] lg:max-w-md max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0 pb-4">
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
            <AlertTriangle className="w-5 h-5 text-orange-500" />
            Early Check Out
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-muted-foreground mt-2">
            You are checking out before your scheduled shift end time.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 overflow-y-auto flex-1 min-h-0 pr-2 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600 scrollbar-track-transparent">
          {/* Time Information */}
          <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg border border-orange-200 dark:border-orange-800">
            <div className="flex items-center gap-3 text-sm">
              <Clock className="w-4 h-4 text-orange-600 flex-shrink-0" />
              <span className="font-medium text-orange-800 dark:text-orange-200">Shift End Time:</span>
              <span className="text-orange-900 dark:text-orange-100 font-mono font-semibold">{shiftEndTime}</span>
            </div>
            <div className="flex items-center gap-3 text-sm mt-2">
              <Clock className="w-4 h-4 text-orange-600 flex-shrink-0" />
              <span className="font-medium text-orange-800 dark:text-orange-200">Current Time:</span>
              <span className="text-orange-900 dark:text-orange-100 font-mono font-semibold">{currentTime}</span>
            </div>
          </div>

          {/* Warning Message */}
          <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
              <div className="space-y-2">
                <h4 className="font-medium text-yellow-800 dark:text-yellow-200">Important Notice</h4>
                <p className="text-sm text-yellow-700 dark:text-yellow-300">
                  Checking out early may affect your attendance record and work hours calculation. 
                  Please ensure you have completed your required work for today.
                </p>
              </div>
            </div>
          </div>

          {/* Confirmation Question */}
          <div className="bg-gray-50 dark:bg-gray-900/20 p-4 rounded-lg border border-gray-200 dark:border-gray-800">
            <p className="text-sm font-medium text-gray-800 dark:text-gray-200 mb-2">
              Are you sure you want to check out now?
            </p>
            <p className="text-xs text-gray-600 dark:text-gray-400">
              This action cannot be undone. You will need to contact HR if you need to make any changes to your attendance record.
            </p>
          </div>
        </div>

        {/* Action Buttons - Fixed at bottom */}
        <div className="flex-shrink-0 pt-6 border-t border-border">
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={handleCancel}
              disabled={isSubmitting}
              className="flex-1 h-11 font-medium"
            >
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={isSubmitting}
              className="flex-1 h-11 bg-orange-600 hover:bg-orange-700 text-white font-medium"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                  Checking Out...
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 mr-2" />
                  Confirm Check Out
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EarlyCheckoutDialog;






