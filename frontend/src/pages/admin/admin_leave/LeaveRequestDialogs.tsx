import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { Switch } from '../../../components/ui/switch';
import { type LeaveRequest } from '../../../services/leave';

interface LeaveRequestDialogsProps {
  selectedRequest: LeaveRequest | null;
  approveDialogOpen: boolean;
  rejectDialogOpen: boolean;
  remarks: string;
  isSubmitting: boolean;
  onApproveDialogChange: (open: boolean) => void;
  onRejectDialogChange: (open: boolean) => void;
  onRemarksChange: (remarks: string) => void;
  waiveSignature: boolean;
  onToggleWaiveSignature: (value: boolean) => void;
  onApprove: () => void;
  onReject: () => void;
}

export const LeaveRequestDialogs: React.FC<LeaveRequestDialogsProps> = ({
  selectedRequest,
  approveDialogOpen,
  rejectDialogOpen,
  remarks,
  isSubmitting,
  onApproveDialogChange,
  onRejectDialogChange,
  onRemarksChange,
  waiveSignature,
  onToggleWaiveSignature,
  onApprove,
  onReject,
}) => {
  const approvalBlocked = selectedRequest?.signature_status === 'AWAITING_UPLOAD' && !waiveSignature;

  return (
    <>
      {/* Approve Dialog */}
      <Dialog open={approveDialogOpen} onOpenChange={onApproveDialogChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to approve this leave request?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {approvalBlocked && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                The signed form has not been uploaded yet. Approval is disabled until a signed copy is provided
                or the requirement is waived.
              </div>
            )}
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label className="text-sm">Waive signature requirement</Label>
                <p className="text-xs text-muted-foreground">
                  Use only if documentation is unavailable but approval is still necessary.
                </p>
              </div>
              <Switch
                checked={waiveSignature}
                disabled={selectedRequest?.signature_status !== 'AWAITING_UPLOAD'}
                onCheckedChange={onToggleWaiveSignature}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                onApproveDialogChange(false);
                onRemarksChange('');
                onToggleWaiveSignature(false);
              }}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={onApprove}
              disabled={isSubmitting || approvalBlocked}
              className="bg-green-600 hover:bg-green-700"
            >
              {approvalBlocked ? 'Awaiting Signed Form' : isSubmitting ? 'Approving...' : 'Approve'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={onRejectDialogChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to reject this leave request?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reject-remarks">Remarks (Required)</Label>
              <Textarea
                id="reject-remarks"
                placeholder="Please provide a reason for rejection..."
                value={remarks}
                onChange={(e) => onRemarksChange(e.target.value)}
                rows={3}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                onRejectDialogChange(false);
                onRemarksChange('');
              }}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={onReject}
              disabled={isSubmitting || !remarks.trim()}
              className="bg-red-600 hover:bg-red-700"
            >
              {isSubmitting ? 'Rejecting...' : 'Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

