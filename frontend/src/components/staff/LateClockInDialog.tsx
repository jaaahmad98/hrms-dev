import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Clock, AlertCircle } from 'lucide-react';

interface LateClockInDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  shiftStartTime: string;
  currentTime: string;
  isSubmitting?: boolean;
}

const LATE_REASONS = [
  { id: 'traffic', label: 'Traffic Jam' },
  { id: 'transport', label: 'Transport Delay' },
  { id: 'personal', label: 'Personal Emergency' },
  { id: 'weather', label: 'Weather Conditions' },
  { id: 'technical', label: 'Technical Issue' },
  { id: 'other', label: 'Other Reason' }
];

const LateClockInDialog: React.FC<LateClockInDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  shiftStartTime,
  currentTime,
  isSubmitting = false
}) => {
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customReason, setCustomReason] = useState<string>('');

  const handleConfirm = () => {
    if (!selectedReason) return;
    
    let reasonText = '';
    if (selectedReason === 'other') {
      reasonText = customReason.trim();
      if (!reasonText) return;
    } else {
      const reason = LATE_REASONS.find(r => r.id === selectedReason);
      reasonText = reason?.label || '';
    }
    
    onConfirm(reasonText);
  };

  const handleClose = () => {
    setSelectedReason('');
    setCustomReason('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="w-[95vw] sm:w-[90vw] md:w-[80vw] lg:max-w-md max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0 pb-4">
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
            <AlertCircle className="w-5 h-5 text-orange-500" />
            Late Check In
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-muted-foreground mt-2">
            You are checking in after your scheduled shift start time.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 overflow-y-auto flex-1 min-h-0 pr-2 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600 scrollbar-track-transparent">
          {/* Time Information */}
          <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg border border-orange-200 dark:border-orange-800">
            <div className="flex items-center gap-3 text-sm">
              <Clock className="w-4 h-4 text-orange-600 flex-shrink-0" />
              <span className="font-medium text-orange-800 dark:text-orange-200">Shift Start Time:</span>
              <span className="text-orange-900 dark:text-orange-100 font-mono font-semibold">{shiftStartTime}</span>
            </div>
            <div className="flex items-center gap-3 text-sm mt-2">
              <Clock className="w-4 h-4 text-orange-600 flex-shrink-0" />
              <span className="font-medium text-orange-800 dark:text-orange-200">Current Time:</span>
              <span className="text-orange-900 dark:text-orange-100 font-mono font-semibold">{currentTime}</span>
            </div>
          </div>

          {/* Reason Selection */}
          <div className="space-y-4">
            <Label className="text-sm font-medium text-foreground">Select reason for being late:</Label>
            <RadioGroup
              value={selectedReason}
              onValueChange={setSelectedReason}
              className="space-y-3"
            >
              {LATE_REASONS.map((reason) => (
                <div
                  key={reason.id}
                  className="flex items-center gap-3 p-4 border rounded-lg hover:bg-accent hover:border-accent-foreground/20 transition-all cursor-pointer touch-manipulation"
                  onClick={() => setSelectedReason(reason.id)}
                >
                  <RadioGroupItem
                    value={reason.id}
                    id={reason.id}
                    className="flex-shrink-0"
                  />
                  <Label
                    htmlFor={reason.id}
                    className="flex-1 cursor-pointer min-w-0"
                  >
                    <div className="font-medium text-sm">{reason.label}</div>
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {/* Custom Reason Input */}
          {selectedReason === 'other' && (
            <div className="space-y-3">
              <Label className="text-sm font-medium text-foreground">Please specify:</Label>
              <Textarea
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Enter your reason for being late..."
                className="resize-none min-h-[80px]"
                rows={3}
              />
            </div>
          )}

        </div>

        {/* Action Buttons - Fixed at bottom */}
        <div className="flex-shrink-0 pt-6 border-t border-border">
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="flex-1 h-11 font-medium"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={!selectedReason || (selectedReason === 'other' && !customReason.trim()) || isSubmitting}
              className="flex-1 h-11 bg-orange-600 hover:bg-orange-700 text-white font-medium"
            >
              {isSubmitting ? 'Processing...' : 'Confirm Check In'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default LateClockInDialog;
