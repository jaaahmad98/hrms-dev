import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { apiService } from '../../../../services/api';
import { useAuth } from '../../../../hooks/useAuth';
import { cn } from '../../../../lib/utils';

import { Dialog, DialogClose, DialogContent } from '../../../ui/dialog';
import { Button } from '../../../ui/button';
import { Input } from '../../../ui/input';
import { Label } from '../../../ui/label';
import { Textarea } from '../../../ui/textarea';
import { Switch } from '../../../ui/switch';
import { DatePicker } from '../../../ui/date-picker';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../ui/select';
import { X } from 'lucide-react';

interface LeaveTypeOption {
  value: number;
  label: string;
  display_label?: string;
  remaining_days?: number | string | null;
}

interface LeaveBalanceByType {
  used: number;
  remaining: number;
  remaining_carry_forward: number;
  emergency_count?: number;
}

interface StaffLeaveDashboardResponse {
  balance_by_type?: Record<string, LeaveBalanceByType>;
  [key: string]: any;
}

interface ProfileByStaffResponse {
  success: boolean;
  data?: {
    id: number;
    full_name?: string;
    position?: string;
    department_info?: {
      department_name?: string;
    };
  };
  error?: string;
}

interface ApplyLeaveResponse {
  message: string;
  leave_request?: {
    request_id: number;
  };
  is_emergency?: boolean;
  form_download_url?: string;
}

interface ApplyLeaveModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffId: number;
  onSuccess?: () => void;
}

const MAX_FILE_BYTES = 2 * 1024 * 1024;

const ApplyLeaveModal: React.FC<ApplyLeaveModalProps> = ({
  open,
  onOpenChange,
  staffId,
  onSuccess,
}) => {
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);

  const [profileId, setProfileId] = useState<number | null>(null);
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('');
  const [department, setDepartment] = useState('');

  const createdAtLabel = useMemo(() => new Date().toLocaleString(), [open]);

  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeOption[]>([]);
  const [leaveTypeId, setLeaveTypeId] = useState('');

  const [reason, setReason] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [isHalfDay, setIsHalfDay] = useState(false);
  const [jobTakenOverBy, setJobTakenOverBy] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const personalInfoRef = useRef<HTMLDivElement | null>(null);
  const leaveDetailsRef = useRef<HTMLDivElement | null>(null);
  const additionalInfoRef = useRef<HTMLDivElement | null>(null);
  const reviewRef = useRef<HTMLDivElement | null>(null);

  const totalDaysLabel = useMemo(() => {
    if (!startDate || !endDate) return '';

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
    if (end < start) return '';

    // Calculate days: (end_date - start_date) + 1
    const diffDays =
      Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    
    // If half-day: total_days = days × 0.5 (applies to ENTIRE date range)
    if (isHalfDay) {
      return String(diffDays * 0.5);
    }

    return String(diffDays);
  }, [endDate, isHalfDay, startDate]);

  const isBackdatedStart = useMemo(() => {
    if (!startDate) return false;
    const s = new Date(startDate);
    if (Number.isNaN(s.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    s.setHours(0, 0, 0, 0);
    return s <= today;
  }, [startDate]);

  const resetForm = () => {
    setLoading(false);

    setProfileId(null);
    setFullName('');
    setPosition('');
    setDepartment('');

    setLeaveTypes([]);
    setLeaveTypeId('');

    setReason('');
    setStartDate('');
    setEndDate('');

    setIsHalfDay(false);
    setJobTakenOverBy('');
    setAttachmentFile(null);
  };

  useEffect(() => {
    if (!open) {
      resetForm();
      return;
    }

    const load = async () => {
      if (!staffId) {
        toast.error('User not available');
        return;
      }

      try {
        setLoading(true);

        const [profileRes, leaveTypeRes, balanceRes] = await Promise.all([
          apiService.get<ProfileByStaffResponse>(`/get-profile-by-staff/${staffId}/`),
          apiService.get<LeaveTypeOption[]>(`/leave-type-list/?staff_id=${staffId}`),
          apiService.get<StaffLeaveDashboardResponse>(`/staff-leave-dashboard/${staffId}/`),
        ]);

        if (profileRes.error) {
          toast.error(profileRes.error);
        } else {
          const payload = profileRes.data as unknown as ProfileByStaffResponse;
          if (!payload?.success || !payload.data?.id) {
            toast.error(payload?.error || 'Failed to load profile');
          } else {
            setProfileId(payload.data.id);
            setFullName(payload.data.full_name || user?.name || '');
            setPosition(payload.data.position || '');
            setDepartment(payload.data.department_info?.department_name || '');
          }
        }

        // Get leave balances first (useful fallback if API lacks display labels)
        let balances: Record<string, LeaveBalanceByType> = {};
        if (balanceRes.error) {
          console.warn('Failed to load leave balances:', balanceRes.error);
        } else {
          const balanceData = balanceRes.data as StaffLeaveDashboardResponse;
          balances = balanceData.balance_by_type || {};
        }

        if (leaveTypeRes.error) {
          toast.error(leaveTypeRes.error);
        } else {
          const allLeaveTypes = leaveTypeRes.data || [];
          const computedLeaveTypes = allLeaveTypes.map((leaveType) => {
            if (leaveType.display_label) {
              return leaveType;
            }

            const balance = balances[leaveType.label];
            if (!balance) {
              return leaveType;
            }

            const remainingText =
              typeof balance.remaining === 'number'
                ? `${balance.remaining} days`
                : balance.remaining;

            return {
              ...leaveType,
              display_label: `${leaveType.label} (Remaining: ${remainingText ?? '0 days'})`,
            };
          });

          setLeaveTypes(computedLeaveTypes);
        }
      } catch (e) {
        console.error('Failed to load apply leave data:', e);
        toast.error('Failed to load apply leave data');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [open, staffId, user?.name]);

  const handleFileChange = (file: File | null) => {
    if (!file) {
      setAttachmentFile(null);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      toast.error('File size should not exceed 2 MB.');
      setAttachmentFile(null);
      return;
    }

    setAttachmentFile(file);
  };

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const { [field]: _, ...rest } = prev;
      return rest;
    });
  };

  const validate = () => {
    if (!profileId) {
      toast.error('Profile not loaded');
      return false;
    }

    const errors: Record<string, string> = {};

    if (!leaveTypeId) {
      errors.leaveTypeId = 'Please select leave type';
    }
    if (!startDate) {
      errors.startDate = 'Start date is required';
    }
    if (!endDate) {
      errors.endDate = 'End date is required';
    } else if (startDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (end < start) {
        errors.endDate = 'End date cannot be earlier than start date';
      }
    }
    if (!reason || reason.trim() === '') {
      errors.reason = 'Please provide a reason for leave';
    }
    if (!jobTakenOverBy || jobTakenOverBy.trim() === '') {
      errors.jobTakenOverBy = 'Please specify who will take over your job';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return false;
    }

    setFieldErrors({});
    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    try {
      setLoading(true);

      const formData = new FormData();
      formData.append('profileFK', String(profileId));
      formData.append('leave_type_id', leaveTypeId);
      formData.append('start_date', startDate);
      formData.append('end_date', endDate);
      formData.append('reason', reason || '');
      formData.append('is_half_day', String(isHalfDay));
      formData.append('job_taken_over_by', jobTakenOverBy || '');
      if (attachmentFile) {
        formData.append('attachment', attachmentFile);
      }

      const response = await apiService.postForm<ApplyLeaveResponse>(
        `/apply-leave-request/${staffId}/`,
        formData
      );

      if (response.error) {
        toast.error(response.error);
        return;
      }

      const payload = response.data as ApplyLeaveResponse | undefined;
      const message = payload?.message || 'Leave request submitted successfully';

      toast.success(message);

      onOpenChange(false);
      onSuccess?.();
    } catch (e) {
      console.error('Failed to submit leave request:', e);
      toast.error('Failed to submit leave request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="p-0 gap-0 flex flex-col w-[95vw] max-w-[420px] max-h-[90vh] overflow-hidden"
      >
        {/* Top bar */}
        <div className="bg-primary text-primary-foreground px-5 py-4 flex items-center justify-between">
          <div className="text-base font-semibold">Apply for Leave</div>
          <DialogClose asChild>
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-primary-foreground/30 hover:bg-primary-foreground/10 focus:outline-none focus:ring-2 focus:ring-primary-foreground/30"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </DialogClose>
        </div>

        {/* Body (all sections visible like old system) */}
        <div className="flex-1 px-5 py-4 space-y-8 overflow-y-auto">
          {/* 1) Personal Info */}
          <div ref={personalInfoRef} className="scroll-mt-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary text-sm font-semibold">
                1
              </div>
              <div className="text-sm font-semibold text-primary">Personal Info</div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={fullName} disabled />
              </div>
              <div className="space-y-2">
                <Label>Position</Label>
                <Input value={position} disabled />
              </div>
              <div className="space-y-2">
                <Label>Created At</Label>
                <Input value={createdAtLabel} disabled />
              </div>
              <div className="space-y-2">
                <Label>Department</Label>
                <Input value={department} disabled />
              </div>
            </div>
          </div>

          {/* 2) Leave Details */}
          <div ref={leaveDetailsRef} className="scroll-mt-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary text-sm font-semibold">
                2
              </div>
              <div className="text-sm font-semibold text-primary">Leave Details</div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label className={fieldErrors.leaveTypeId ? 'text-destructive' : undefined}>Leave Type</Label>
                <Select
                  value={leaveTypeId}
                  onValueChange={(value) => {
                    setLeaveTypeId(value);
                    clearFieldError('leaveTypeId');
                  }}
                >
                  <SelectTrigger
                    className={cn(
                      'w-full',
                      fieldErrors.leaveTypeId ? 'border-destructive focus-visible:ring-destructive' : ''
                    )}
                  >
                    <SelectValue placeholder="Select leave type" />
                  </SelectTrigger>
                  <SelectContent>
                    {leaveTypes.map((t) => (
                      <SelectItem key={t.value} value={String(t.value)}>
                        {t.display_label ?? t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors.leaveTypeId && (
                  <p className="text-xs text-destructive">{fieldErrors.leaveTypeId}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label className={fieldErrors.reason ? 'text-destructive' : undefined}>
                  Reason <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    clearFieldError('reason');
                  }}
                  placeholder="Please provide a reason for leave"
                  required
                  className={fieldErrors.reason ? 'border-destructive focus-visible:ring-destructive' : ''}
                />
                {fieldErrors.reason && (
                  <p className="text-xs text-destructive">{fieldErrors.reason}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4">
                <DatePicker
                  label="Start Date"
                  value={startDate}
                  onChange={(v) => {
                    setStartDate(v);
                    if (v) {
                      clearFieldError('startDate');
                      clearFieldError('endDate');
                    }

                    if (!v) {
                      setEndDate('');
                      return;
                    }

                    const s = new Date(v);
                    if (Number.isNaN(s.getTime())) {
                      return;
                    }

                    if (!endDate) {
                      setEndDate(v);
                      return;
                    }

                    const e = new Date(endDate);
                    if (Number.isNaN(e.getTime()) || e < s) {
                      setEndDate(v);
                    }
                  }}
                  placeholder="dd/mm/yyyy"
                  disablePast={false}
                  error={Boolean(fieldErrors.startDate)}
                />

                <DatePicker
                  label="End Date"
                  value={endDate}
                  onChange={(value) => {
                    setEndDate(value);
                    if (value) {
                      clearFieldError('endDate');
                    }
                  }}
                  placeholder="dd/mm/yyyy"
                  minDate={startDate ? new Date(startDate) : undefined}
                  disabled={!startDate}
                  error={Boolean(fieldErrors.endDate)}
                />
                {isBackdatedStart && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    This will be treated as Emergency Leave (EL) and deducted from your Annual Leave balance upon approval.
                  </div>
                )}
                {fieldErrors.startDate && (
                  <p className="text-xs text-destructive">{fieldErrors.startDate}</p>
                )}
                {fieldErrors.endDate && (
                  <p className="text-xs text-destructive">{fieldErrors.endDate}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Total Days</Label>
                <Input value={totalDaysLabel} disabled />
              </div>

              <div className="flex items-center justify-between gap-4 pt-1">
                <div className="space-y-1">
                  <Label>Is Half Day</Label>
                </div>
                <Switch checked={isHalfDay} onCheckedChange={setIsHalfDay} />
              </div>
            </div>
          </div>

          {/* 3) Additional Info */}
          <div ref={additionalInfoRef} className="scroll-mt-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary text-sm font-semibold">
                3
              </div>
              <div className="text-sm font-semibold text-primary">Additional Info</div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label className={fieldErrors.jobTakenOverBy ? 'text-destructive' : undefined}>
                  Job Taken Over By: <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={jobTakenOverBy}
                  onChange={(e) => {
                    setJobTakenOverBy(e.target.value);
                    clearFieldError('jobTakenOverBy');
                  }}
                  placeholder="Enter name of person taking over"
                  required
                  className={fieldErrors.jobTakenOverBy ? 'border-destructive focus-visible:ring-destructive' : ''}
                />
                {fieldErrors.jobTakenOverBy && (
                  <p className="text-xs text-destructive">{fieldErrors.jobTakenOverBy}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Attachment (optional)</Label>
                <Input
                  type="file"
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                />
                <p className="text-xs text-destructive">
                  Note: Please attach files no larger than 2 MB. Larger files will not be accepted.
                </p>
              </div>
            </div>
          </div>

          {/* 4) Review */}
          <div ref={reviewRef} className="scroll-mt-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary text-sm font-semibold">
                4
              </div>
              <div className="text-sm font-semibold text-primary">Review</div>
            </div>

            <div className="rounded-lg border bg-muted/20 p-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Name</span>
                <span className="font-medium">{fullName || '—'}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Department</span>
                <span className="font-medium">{department || '—'}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Leave Type</span>
                <span className="font-medium">
                  {leaveTypes.find((t) => String(t.value) === leaveTypeId)?.display_label ??
                    leaveTypes.find((t) => String(t.value) === leaveTypeId)?.label ??
                    '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Date</span>
                <span className="font-medium">
                  {startDate && endDate ? `${startDate} to ${endDate}` : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total Days</span>
                <span className="font-medium">{totalDaysLabel || '—'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-auto border-t p-4 flex items-center justify-between gap-2">
          <Button
            variant="destructive"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>

          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? 'Submitting...' : 'Submit'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ApplyLeaveModal;
