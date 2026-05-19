import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { apiService } from '../../../../services/api';
import { cn } from '../../../../lib/utils';

import { Dialog, DialogContent, DialogClose } from '../../../ui/dialog';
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
import { Languages } from 'lucide-react';

type Language = 'en' | 'ms';

const translations = {
  en: {
    title: 'Edit Leave',
    requestId: 'Request ID',
    name: 'Name',
    position: 'Position',
    department: 'Department',
    leaveType: 'Leave Type',
    selectLeaveType: 'Select leave type',
    reason: 'Reason',
    totalDays: 'Total Days',
    startDate: 'Start Date',
    endDate: 'End Date',
    isHalfDay: 'Half Day',
    jobTakenOverBy: 'Job Taken Over By',
    attachment: 'Attachment (optional)',
    fileSizeNote: 'Note: Please upload files no larger than 2 MB.',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving...',
    error: {
      fileSize: 'File size should not exceed 2 MB.',
    },
  },
  ms: {
    title: 'Edit Cuti',
    requestId: 'ID Permohonan',
    name: 'Nama',
    position: 'Jawatan',
    department: 'Bahagian',
    leaveType: 'Jenis Cuti',
    selectLeaveType: 'Pilih jenis cuti',
    reason: 'Sebab',
    totalDays: 'Jumlah Hari',
    startDate: 'Tarikh Mula',
    endDate: 'Tarikh Tamat',
    isHalfDay: 'Separuh Hari',
    jobTakenOverBy: 'Tugas Diambil Alih Oleh',
    attachment: 'Lampiran (pilihan)',
    fileSizeNote: 'Nota: Sila muat naik fail tidak melebihi 2 MB.',
    cancel: 'Batal',
    save: 'Simpan',
    saving: 'Menyimpan...',
    error: {
      fileSize: 'Saiz fail tidak boleh melebihi 2 MB.',
    },
  },
} as const;

interface LeaveTypeOption {
  value: number;
  label: string;
}

export interface EditableLeaveRequest {
  request_id: number;
  full_name?: string;
  staff_position?: string;
  staff_department?: string;
  leave_type_id?: number;
  leave_type?: string;
  start_date: string;
  end_date: string;
  total_days?: number;
  reason?: string;
  is_half_day?: boolean;
  job_taken_over_by?: string;
  status?: string;
}

interface EditLeaveModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leave: EditableLeaveRequest | null;
  onSuccess?: () => void;
}

const MAX_FILE_BYTES = 2 * 1024 * 1024;

const EditLeaveModal: React.FC<EditLeaveModalProps> = ({
  open,
  onOpenChange,
  leave,
  onSuccess,
}) => {
  const [language, setLanguage] = useState<Language>('en');
  const t = translations[language];

  const [loading, setLoading] = useState(false);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeOption[]>([]);

  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [reason, setReason] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [jobTakenOverBy, setJobTakenOverBy] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

  const isEditable = useMemo(() => {
    const status = (leave?.status || '').toLowerCase();
    return !status.includes('approved');
  }, [leave?.status]);

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'en' ? 'ms' : 'en'));
  };

  const totalDaysLabel = useMemo(() => {
    if (!startDate || !endDate) return '—';
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '—';
    if (end < start) return '—';

    if (isHalfDay) return '0.5';

    const diffDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return String(diffDays);
  }, [endDate, isHalfDay, startDate]);

  useEffect(() => {
    if (!open) return;

    const loadTypes = async () => {
      try {
        const res = await apiService.get<LeaveTypeOption[]>('/leave-type-list/');
        if (res.error) {
          toast.error(res.error);
          return;
        }
        setLeaveTypes(res.data || []);
      } catch (e) {
        console.error('Failed to load leave types:', e);
        toast.error('Failed to load leave types');
      }
    };

    loadTypes();
  }, [open]);

  useEffect(() => {
    if (!open || !leave) return;

    setLeaveTypeId(leave.leave_type_id ? String(leave.leave_type_id) : '');
    setReason(leave.reason || '');
    setStartDate(leave.start_date || '');
    setEndDate(leave.end_date || '');
    setIsHalfDay(Boolean(leave.is_half_day));
    setJobTakenOverBy(leave.job_taken_over_by || '');
    setAttachmentFile(null);
  }, [leave, open]);

  const handleFileChange = (file: File | null) => {
    if (!file) {
      setAttachmentFile(null);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      toast.error(t.error.fileSize);
      setAttachmentFile(null);
      return;
    }

    setAttachmentFile(file);
  };

  const validate = () => {
    if (!leave) return false;
    if (!isEditable) {
      toast.error('Approved leave cannot be updated.');
      return false;
    }
    if (!leaveTypeId) {
      toast.error('Please select leave type');
      return false;
    }
    if (!startDate || !endDate) {
      toast.error('Please select start and end date');
      return false;
    }
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) {
      toast.error('End date cannot be earlier than start date');
      return false;
    }
    if (!reason.trim()) {
      toast.error('Reason is required');
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validate() || !leave) return;

    try {
      setLoading(true);

      const formData = new FormData();
      formData.append('leave_type_id', leaveTypeId);
      formData.append('start_date', startDate);
      formData.append('end_date', endDate);
      formData.append('reason', reason);
      formData.append('is_half_day', String(isHalfDay));
      formData.append('job_taken_over_by', jobTakenOverBy);
      if (attachmentFile) {
        formData.append('attachment', attachmentFile);
      }

      const res = await apiService.postForm(
        `/leave-application/${leave.request_id}/update/`,
        formData
      );

      if (res.error) {
        toast.error(res.error);
        return;
      }

      toast.success('Leave updated successfully');
      onOpenChange(false);
      onSuccess?.();
    } catch (e) {
      console.error('Failed to update leave:', e);
      toast.error('Update failed');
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
          <div className="text-base font-semibold">{t.title}</div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="bg-transparent text-primary-foreground border-primary-foreground/40 hover:bg-primary-foreground/10"
              onClick={toggleLanguage}
              type="button"
            >
              <Languages className="mr-2 h-4 w-4" />
              {language === 'en' ? 'BM' : 'EN'}
            </Button>
            <DialogClose asChild>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-primary-foreground/30 hover:bg-primary-foreground/10 focus:outline-none focus:ring-2 focus:ring-primary-foreground/30"
                aria-label="Close"
              >
                ×
              </button>
            </DialogClose>
          </div>
        </div>

        <div className="flex-1 px-5 py-4 space-y-4 overflow-y-auto">
          {!leave ? (
            <div className="text-sm text-muted-foreground">No record selected</div>
          ) : (
            <>
              {/* Read-only staff details */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>{t.name}</Label>
                  <Input value={leave.full_name || ''} disabled />
                </div>

                <div className="space-y-2">
                  <Label>{t.requestId}</Label>
                  <Input value={String(leave.request_id)} disabled />
                </div>

                <div className="space-y-2">
                  <Label>{t.position}</Label>
                  <Input value={leave.staff_position || ''} disabled />
                </div>

                <div className="space-y-2">
                  <Label>{t.department}</Label>
                  <Input value={leave.staff_department || ''} disabled />
                </div>
              </div>

              {/* Editable fields */}
              <div className="pt-2 space-y-4">
                <div className="space-y-2">
                  <Label>{t.leaveType}</Label>
                  <Select value={leaveTypeId} onValueChange={setLeaveTypeId} disabled={!isEditable}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t.selectLeaveType} />
                    </SelectTrigger>
                    <SelectContent>
                      {leaveTypes.map((opt) => (
                        <SelectItem key={opt.value} value={String(opt.value)}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>{t.reason}</Label>
                  <Textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    disabled={!isEditable}
                  />
                </div>

                <div className="space-y-2">
                  <Label>{t.totalDays}</Label>
                  <Input value={totalDaysLabel} disabled />
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <DatePicker
                    label={t.startDate}
                    value={startDate}
                    onChange={(v) => {
                      setStartDate(v);
                      if (endDate && v) {
                        const s = new Date(v);
                        const e = new Date(endDate);
                        if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e < s) {
                          setEndDate('');
                        }
                      }
                    }}
                    disablePast={true}
                    disabled={!isEditable}
                  />

                  <DatePicker
                    label={t.endDate}
                    value={endDate}
                    onChange={setEndDate}
                    minDate={startDate ? new Date(startDate) : undefined}
                    disabled={!isEditable || !startDate}
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <Label>{t.isHalfDay}</Label>
                    <p className="text-xs text-muted-foreground">If enabled, total days will be 0.5</p>
                  </div>
                  <Switch checked={isHalfDay} onCheckedChange={setIsHalfDay} disabled={!isEditable} />
                </div>

                <div className="space-y-2">
                  <Label>{t.jobTakenOverBy}</Label>
                  <Input
                    value={jobTakenOverBy}
                    onChange={(e) => setJobTakenOverBy(e.target.value)}
                    disabled={!isEditable}
                  />
                </div>

                <div className="space-y-2">
                  <Label>{t.attachment}</Label>
                  <Input
                    type="file"
                    onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                    disabled={!isEditable}
                  />
                  <p className={cn('text-xs', 'text-destructive')}>{t.fileSizeNote}</p>
                </div>

                {!isEditable ? (
                  <div className="rounded-lg border bg-muted/20 p-3 text-sm text-muted-foreground">
                    This leave request is already approved and cannot be edited.
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>

        <div className="mt-auto border-t p-4 flex items-center justify-between gap-2">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            {t.cancel}
          </Button>
          <Button type="button" onClick={handleSave} disabled={loading || !leave || !isEditable}>
            {loading ? t.saving : t.save}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EditLeaveModal;
