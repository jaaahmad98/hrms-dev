import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { apiService } from '../../../../services/api';
import { BACKEND_ORIGIN } from '../../../../config/env';

import { Dialog, DialogClose, DialogContent } from '../../../ui/dialog';
import { Button } from '../../../ui/button';
import { Skeleton } from '../../../ui/skeleton';

import { Languages, Printer, X } from 'lucide-react';

type Language = 'en' | 'ms';

const translations = {
  en: {
    title: 'LEAVE APPLICATION FORM (HR-18)',
    company: 'MY-SUTERA SDN. BHD. (367254-M)',
    name: 'Name',
    position: 'Position',
    section: 'Section',
    staffId: 'Staff No',
    applicationDate: 'Application Date',
    department: 'Department',
    leaveType: 'Leave Type:',
    leaveTypeNote: '(Please mark the relevant box)',
    reason: 'Reason for leave:',
    totalDays: 'Number of days taken:',
    days: 'days',
    from: 'From',
    to: 'to',
    jobTakeover: 'My daily duties will be carried out by',
    applicantSignature: 'Applicant Signature:',
    date: 'Date:',
    supported: 'Supported / Not Supported',
    approved: 'Approved / Not Approved',
    sectionHeadSignature: 'Signature of Section Head',
    divisionHeadSignature: 'Signature of Division Head / Chief Executive Officer',
    hrConfirmation: 'For human resources & administration department confirmation:',
    lastYearBalance: 'Last year leave balance:',
    thisYearBalance: 'This year leave balance:',
    totalBalance: 'Total balance:',
    /* [ORIGINAL - DO NOT DELETE YET]
    leaveTaken: 'Leave taken:',
    */
    // [MODIFIED] -> Rename label to used leave
    leaveTaken: 'Used leave:',
    currentBalance: 'Current balance:',
    leaveApplied: 'Leave applied:',
    leaveBalance: 'Leave balance:',
    reviewedBy: 'Reviewed / Recorded by:',
    stamp: 'DATE PROCESSED STAMP',
    notes: 'Notes:',
    note1: 'Leave applications must be submitted at least 2 days before leave except in emergencies.',
    note2: 'Emergency leave qualification is only one day unless it involves travel outside the district.',
    leaveTypes: {
      annual: 'Annual Leave',
      unpaid: 'Unpaid Leave',
      sick: 'Sick Leave',
      emergency: 'Emergency Leave',
    },
  },
  ms: {
    title: 'BORANG PERMOHONAN CUTI (HR-18)',
    company: 'MY-SUTERA SDN. BHD. (367254-M)',
    name: 'Nama',
    staffId: 'No. Pekerja',
    position: 'Jawatan',
    section: 'Seksyen',
    applicationDate: 'Tarikh permohonan',
    department: 'Bahagian',
    leaveType: 'Jenis cuti:',
    leaveTypeNote: '(Sila tandakan pada kotak berkenaan)',
    reason: 'Sebab cuti:',
    totalDays: 'Bilangan cuti diambil:',
    days: 'hari',
    from: 'Dari',
    to: 'hingga',
    jobTakeover: 'Tugas harian saya akan dijalankan oleh',
    applicantSignature: 'T/tangan Pemohon:',
    date: 'Tarikh:',
    supported: 'Disokong / Tidak Sokong',
    approved: 'Diluluskan / Tidak Lulus',
    sectionHeadSignature: 'T/tangan Ketua Seksyen',
    divisionHeadSignature: 'T/tangan Ketua Bahagian / Ketua Pegawai Eksekutif',
    hrConfirmation: 'Untuk pengesahan jabatan sumber manusia & pentadbiran:',
    lastYearBalance: 'Baki cuti tahun lepas:',
    thisYearBalance: 'Baki cuti tahun ini:',
    totalBalance: 'Jumlah baki:',
    /* [ORIGINAL - DO NOT DELETE YET]
    leaveTaken: 'Cuti telah diambil:',
    */
    // [MODIFIED] -> Rename label to used leave (Malay)
    leaveTaken: 'Cuti digunakan:',
    currentBalance: 'Baki semasa:',
    leaveApplied: 'Cuti dipohon:',
    leaveBalance: 'Baki cuti:',
    reviewedBy: 'Disemak / Rekod oleh:',
    stamp: 'COP TARIKH DIPROSES',
    notes: 'Nota:',
    note1: 'Permohonan cuti hendaklah dipohon sekurang-kurangnya 2 hari sebelum cuti kecuali ada kecemasan.',
    note2: 'Kelayakan cuti kecemasan hanya satu hari kecuali yang melibatkan perjalanan keluar daerah.',
    leaveTypes: {
      annual: 'Cuti tahunan',
      unpaid: 'Cuti tanpa gaji',
      sick: 'Cuti sakit',
      emergency: 'Cuti kecemasan',
    },
  },
} as const;

const isImage = (filename: string | undefined | null) =>
  /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(filename || '');

const getDocumentUrl = (doc: string | undefined | null) => {
  if (!doc) return null;
  if (doc.startsWith('http')) return doc;
  return `${BACKEND_ORIGIN}${doc}`;
};

interface StaffLeaveDashboardResponse {
  carry_forward_days: number;
  leave_entitled: number;
  total_entitlement: number;
  used_days: number;
  current_balance: number;
  total_balance: number;
}

interface ProfileByStaffResponse {
  success: boolean;
  data?: {
    department_info?: {
      company_name?: string;
    };
  };
  error?: string;
}

export interface ViewableLeaveRequest {
  request_id: number;
  created_at?: string;
  full_name?: string;
  staff_position?: string;
  staff_department?: string;
  leave_type?: string;
  start_date?: string;
  end_date?: string;
  total_days?: number;
  is_half_day?: boolean;
  reason?: string;
  job_taken_over_by?: string;
  attachment?: string | null;
  scanned_form?: string | null;
  printed_form_at?: string | null;
  uploaded_proof_at?: string | null;
  status_finalized_at?: string | null;
}

interface ViewLeaveModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leave: ViewableLeaveRequest | null;
  staffId: number;
}

const PRINT_CSS = `
/* [ORIGINAL - DO NOT DELETE YET]
@page { size: A4; margin: 3mm; }
html, body { margin: 0; padding: 0; font-family: Arial, sans-serif; }
#printable-content { border: 2px solid #000; padding: 10px; box-sizing: border-box; }
* { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box !important; }
*/
/* [MODIFIED] -> Stretch leave form to occupy a full A4 sheet cleanly */
@page {
  size: A4 portrait;
  margin: 8mm;
}

@media print {
  html,
  body {
    width: 210mm;
    height: 297mm;
    margin: 0;
    padding: 0;
    font-family: Arial, sans-serif;
    font-size: 11px;
    line-height: 1.4;
    background: #fff;
  }

  body {
    display: flex;
    justify-content: center;
    align-items: flex-start;
  }

  #printable-content {
    width: 100%;
    max-width: 194mm;
    min-height: calc(297mm - 16mm);
    border: 1px solid #000;
    padding: 10mm 12mm;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 6mm;
  }

  #printable-content .form-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6mm;
  }

  #printable-content .form-section {
    page-break-inside: avoid;
  }

  #printable-content .form-section.stretch {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  #printable-content .leave-type-grid {
    display: flex;
    gap: 10mm;
  }

  #printable-content .signature-row,
  #printable-content .leave-type-grid {
    width: 100%;
  }

  #printable-content .signature-row {
    display: flex;
    gap: 10mm;
  }

  #printable-content .hr-balance-list {
    margin-top: 4mm;
  }

  #printable-content .notes-list {
    font-size: 10px;
    margin-top: 4mm;
  }

  .print-hidden,
  .print-hidden * {
    display: none !important;
  }
}

* {
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
  box-sizing: border-box !important;
}
`;

const ViewLeaveModal: React.FC<ViewLeaveModalProps> = ({
  open,
  onOpenChange,
  leave,
  staffId,
}) => {
  const [language, setLanguage] = useState<Language>('ms');
  const t = translations[language];

  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceData, setBalanceData] = useState<StaffLeaveDashboardResponse | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);

  const printableRef = useRef<HTMLDivElement | null>(null);

  const toggleLanguage = () => setLanguage((prev) => (prev === 'en' ? 'ms' : 'en'));

  useEffect(() => {
    if (!open || !leave) return;

    const load = async () => {
      try {
        setLoadingBalance(true);

        const [dashRes, profileRes] = await Promise.all([
          apiService.get<StaffLeaveDashboardResponse>(`/staff-leave-dashboard/${staffId}/`),
          apiService.get<ProfileByStaffResponse>(`/get-profile-by-staff/${staffId}/`),
        ]);

        if (!dashRes.error && dashRes.data) setBalanceData(dashRes.data);
        if (dashRes.error) console.warn('Leave dashboard error:', dashRes.error);

        if (!profileRes.error && profileRes.data) {
          const payload = profileRes.data as unknown as ProfileByStaffResponse;
          if (payload?.success) {
            setCompanyName(payload.data?.department_info?.company_name || null);
          }
        }
      } catch (e) {
        console.error('Failed to load view leave data:', e);
      } finally {
        setLoadingBalance(false);
      }
    };

    load();
  }, [leave, open, staffId]);

  const markPrintProgress = async () => {
    if (!leave?.request_id) return;
    try {
      await apiService.post(`/leave-application/${leave.request_id}/mark-printed/`, {});
    } catch (error) {
      console.warn('Failed to mark print progress', error);
    }
  };

  const handlePrint = () => {
    if (!printableRef.current) {
      toast.error('Nothing to print');
      return;
    }

    // Print via hidden iframe to avoid popup blockers / blank windows
    const html = printableRef.current.outerHTML;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');

    let printed = false;
    const cleanup = () => {
      try {
        iframe.parentNode?.removeChild(iframe);
      } catch {
        // ignore
      }
    };

    const triggerPrint = () => {
      if (printed) return;
      printed = true;

      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        void markPrintProgress();
      } finally {
        // Give the print dialog time to open before cleanup
        setTimeout(cleanup, 1000);
      }
    };

    iframe.onload = () => {
      // Small delay helps layout before printing
      setTimeout(triggerPrint, 150);
    };

    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      toast.error('Unable to print');
      cleanup();
      return;
    }

    doc.open();
    doc.write(
      `<!doctype html><html><head><title>Leave Request Form</title><style>${PRINT_CSS}</style></head><body>${html}</body></html>`
    );
    doc.close();

    // Fallback in case onload doesn't fire reliably
    setTimeout(triggerPrint, 400);
  };

  const selectedType = (leave?.leave_type || '').toLowerCase();

  const leaveTypeChecks = useMemo(() => {
    const types = [
      { key: 'annual', label: t.leaveTypes.annual, match: ['annual', 'tahunan'] },
      { key: 'unpaid', label: t.leaveTypes.unpaid, match: ['unpaid', 'tanpa gaji'] },
      { key: 'sick', label: t.leaveTypes.sick, match: ['sick', 'mc', 'sakit', 'medical'] },
      { key: 'emergency', label: t.leaveTypes.emergency, match: ['emergency', 'kecemasan'] },
    ];

    const isChecked = (matches: string[]) => matches.some((m) => selectedType.includes(m));

    return types.map((type) => ({
      key: type.key,
      label: type.label,
      checked: isChecked(type.match),
    }));
  }, [selectedType, t.leaveTypes]);

  const attachmentUrl = getDocumentUrl(leave?.attachment || null);
  const scannedFormUrl = getDocumentUrl(leave?.scanned_form || null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="p-0 gap-0 flex flex-col w-[95vw] sm:max-w-[95vw] md:max-w-[1100px] max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="bg-primary text-primary-foreground px-5 py-4 pr-12">
          <div className="flex items-center justify-between gap-3">
            <div className="text-base font-semibold">View Leave Application</div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent text-primary-foreground border-primary-foreground/40 hover:bg-primary-foreground/10"
                onClick={toggleLanguage}
                type="button"
                title={language === 'en' ? 'Switch to Bahasa Malaysia' : 'Switch to English'}
              >
                <Languages className="mr-2 h-4 w-4" />
                {language === 'en' ? 'BM' : 'EN'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handlePrint}
                type="button"
                className="gap-2"
              >
                <Printer className="h-4 w-4" />
                Print
              </Button>
            </div>
          </div>
        </div>

        {/* Close (X) - keep same position */}
        <DialogClose asChild>
          <button
            type="button"
            className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-md border border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10 focus:outline-none focus:ring-2 focus:ring-primary-foreground/30"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </DialogClose>

        {/* Body */}
        <div className="flex-1 px-5 py-4 overflow-y-auto">
          {!leave ? (
            <div className="py-8">
              <Skeleton className="h-6 w-64" />
              <div className="mt-4 space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          ) : (
            <div className="rounded-md border bg-white text-black p-3">
              <div ref={printableRef} id="printable-content" className="printable-form">
                <div className="form-body">
                {/* Header of Form */}
                <div className="form-section form-header" style={{ textAlign: 'center', marginBottom: '30px' }}>
                  <h4 style={{ margin: '0 0 5px 0', fontSize: '18px', fontWeight: 'bold' }}>
                    {t.title}
                  </h4>
                  <h5 style={{ margin: 0, fontSize: '14px', fontWeight: 'bold' }}>
                    {companyName || t.company}
                  </h5>
                </div>

                {/* Applicant Details */}
                <div className="form-section applicant-details stretch" style={{ marginBottom: '14px' }}>
                  <div style={{ display: 'flex', gap: '20px' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', width: '70px', flexShrink: 0, fontSize: '14px' }}>{t.name}</span>
                        <span style={{ margin: '0 3px' }}>:</span>
                        <div style={{ borderBottom: '1px solid black', width: '180px', minHeight: '22px', display: 'flex', alignItems: 'center', paddingLeft: '5px', fontSize: '14px' }}>
                          {leave.full_name || ''}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', width: '70px', flexShrink: 0, fontSize: '14px' }}>{t.position}</span>
                        <span style={{ margin: '0 3px' }}>:</span>
                        <div style={{ borderBottom: '1px solid black', width: '180px', minHeight: '22px', display: 'flex', alignItems: 'center', paddingLeft: '5px', fontSize: '14px' }}>
                          {leave.staff_position || ''}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', width: '70px', flexShrink: 0, fontSize: '14px' }}>{t.section}</span>
                        <span style={{ margin: '0 3px' }}>:</span>
                        <div style={{ borderBottom: '1px solid black', width: '180px', minHeight: '22px' }} />
                      </div>
                    </div>

                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', width: '140px', flexShrink: 0, fontSize: '14px', whiteSpace: 'nowrap' }}>{t.staffId}</span>
                        <span style={{ margin: '0 3px' }}>:</span>
                        <div style={{ borderBottom: '1px solid black', width: '200px', minHeight: '22px', display: 'flex', alignItems: 'center', paddingLeft: '5px', fontSize: '14px' }}>
                          {String(staffId)}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', width: '140px', flexShrink: 0, fontSize: '14px', whiteSpace: 'nowrap' }}>{t.applicationDate}</span>
                        <span style={{ margin: '0 3px' }}>:</span>
                        <div style={{ borderBottom: '1px solid black', width: '200px', minHeight: '22px', display: 'flex', alignItems: 'center', paddingLeft: '5px', fontSize: '14px' }}>
                          {leave.created_at || ''}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', width: '140px', flexShrink: 0, fontSize: '14px' }}>{t.department}</span>
                        <span style={{ margin: '0 3px' }}>:</span>
                        <div style={{ borderBottom: '1px solid black', width: '200px', minHeight: '22px', display: 'flex', alignItems: 'center', paddingLeft: '5px', fontSize: '14px' }}>
                          {leave.staff_department || ''}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Leave Type and Reason */}
                <div className="form-section leave-type stretch" style={{ marginBottom: '16px' }}>
                  <div className="leave-type-grid" style={{ display: 'flex', gap: '20px' }}>
                    <div style={{ flex: 1, maxWidth: '50%' }}>
                      <div style={{ marginBottom: '12px' }}>
                        <div style={{ fontWeight: 'bold', marginBottom: '8px', fontSize: '14px' }}>{t.leaveType}</div>
                        <div style={{ fontSize: '11px', marginBottom: '8px' }}>{t.leaveTypeNote}</div>
                        <div style={{ fontSize: '12px' }}>
                          {leaveTypeChecks.map((type) => (
                            <div key={type.key} style={{ display: 'flex', alignItems: 'center', marginBottom: '6px', gap: '8px' }}>
                              <div style={{ width: '14px', height: '14px', border: '2px solid #333', display: 'inline-block', textAlign: 'center', lineHeight: '10px', fontSize: '10px', flexShrink: 0 }}>
                                {type.checked ? '✓' : ''}
                              </div>
                              <span style={{ fontSize: '12px' }}>{type.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div style={{ flex: 1, maxWidth: '50%' }}>
                      <div style={{ fontWeight: 'bold', marginBottom: '8px', fontSize: '14px' }}>{t.reason}</div>
                      <div style={{ borderBottom: '1px solid black', minHeight: '22px', fontSize: '14px', paddingLeft: '5px' }}>
                        {leave.reason || ''}
                      </div>
                      <div style={{ borderBottom: '1px solid black', minHeight: '22px' }} />
                      <div style={{ borderBottom: '1px solid black', minHeight: '22px' }} />
                    </div>
                  </div>
                </div>

                {/* Leave Duration */}
                <div className="form-section leave-duration stretch" style={{ marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: '18px', gap: '5px' }}>
                    <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>{t.totalDays}</span>
                    <div style={{ borderBottom: '1px solid black', width: '35px', minHeight: '20px', display: 'flex', alignItems: 'center', paddingLeft: '5px' }}>
                      {leave.total_days != null ? String(leave.total_days) : leave.is_half_day ? '0.5' : ''}
                    </div>
                    <span style={{ marginLeft: '3px', whiteSpace: 'nowrap' }}>{t.days}</span>

                    <span style={{ fontWeight: 'bold', marginLeft: '15px', whiteSpace: 'nowrap' }}>{t.from}:</span>
                    <div style={{ borderBottom: '1px solid black', width: '110px', minHeight: '20px', display: 'flex', alignItems: 'center', paddingLeft: '5px' }}>
                      {leave.start_date || ''}
                    </div>

                    <span style={{ fontWeight: 'bold', marginLeft: '15px', whiteSpace: 'nowrap' }}>{t.to}</span>
                    <div style={{ borderBottom: '1px solid black', width: '110px', minHeight: '20px', display: 'flex', alignItems: 'center', paddingLeft: '5px' }}>
                      {leave.end_date || ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: '10px' }}>
                    <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', marginRight: '5px' }}>{t.jobTakeover}:</span>
                    <div style={{ borderBottom: '1px solid black', flex: 1, minHeight: '20px', display: 'flex', alignItems: 'center', paddingLeft: '5px' }}>
                      {leave.job_taken_over_by || ''}
                    </div>
                  </div>
                </div>

                {/* Signatures */}
                <div className="form-section signature-row" style={{ marginBottom: '12px', display: 'flex', gap: '18px' }}>
                  {[t.applicantSignature, t.supported, t.approved].map((label) => (
                    <div key={label} style={{ flex: 1 }}>
                      <div style={{ fontWeight: 'bold', marginBottom: '24px', textAlign: 'center' }}>{label}</div>
                      <div style={{ borderBottom: '1px solid black', height: '35px', marginBottom: '8px' }} />
                      <div style={{ fontWeight: 'bold', textAlign: 'left' }}>{t.date}</div>
                    </div>
                  ))}
                </div>

                {/* HR Confirmation */}
                <div className="form-section hr-confirmation" style={{ borderTop: '2px solid black', paddingTop: '12px', marginTop: '0px', marginBottom: '14px' }}>
                  <div style={{ fontWeight: 'bold', marginBottom: '10px' }}>{t.hrConfirmation}</div>

                  {loadingBalance ? (
                    <div className="py-4">
                      <Skeleton className="h-4 w-72 mb-2" />
                      <Skeleton className="h-4 w-64 mb-2" />
                      <Skeleton className="h-4 w-80" />
                    </div>
                  ) : (
                    <div style={{ paddingLeft: '14px' }}>
                      {(
                        [
                          [t.lastYearBalance, balanceData?.carry_forward_days],
                          [t.thisYearBalance, balanceData?.leave_entitled],
                          [t.totalBalance, balanceData?.total_entitlement],
                          [t.leaveTaken, balanceData?.used_days],
                          [t.currentBalance, balanceData?.current_balance],
                          [t.leaveApplied, leave.total_days],
                          [t.leaveBalance, balanceData?.total_balance],
                        ] as Array<[string, number | undefined | null]>
                      ).map(([label, value]) => (
                        <div key={label} style={{ display: 'flex', alignItems: 'center', marginBottom: '6px' }}>
                          <span style={{ fontWeight: 'bold', minWidth: '320px' }}>{label}</span>
                          <div style={{ borderBottom: '1px solid black', width: '60px', minHeight: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {value != null ? String(value) : ''}
                          </div>
                          <span style={{ marginLeft: '5px' }}>{t.days}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div className="form-section notes" style={{ borderTop: '2px solid black', paddingTop: '10px' }}>
                  <div style={{ fontWeight: 'bold' }}>{t.notes}</div>
                  <ul className="notes-list" style={{ fontSize: '12px', marginTop: '5px', padding: '0 15px' }}>
                    <li>{t.note1}</li>
                    <li>{t.note2}</li>
                  </ul>
                </div>
              </div>
            </div>

              {/* Attachments */}
              {(attachmentUrl || scannedFormUrl) && (
                <div className="mt-4 rounded-md border bg-background p-3 text-sm print-hidden">
                  <div className="font-semibold mb-2">Attachments</div>

                  {attachmentUrl && (
                    <div className="mb-3">
                      <div className="text-muted-foreground text-xs mb-1">Attachment</div>
                      {isImage(attachmentUrl) ? (
                        <img
                          src={attachmentUrl}
                          alt="Attachment"
                          className="max-h-64 rounded border"
                        />
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => window.open(attachmentUrl, '_blank', 'noopener,noreferrer')}
                        >
                          Open attachment
                        </Button>
                      )}
                    </div>
                  )}

                  {scannedFormUrl && (
                    <div>
                      <div className="text-muted-foreground text-xs mb-1">Scanned form</div>
                      {isImage(scannedFormUrl) ? (
                        <img
                          src={scannedFormUrl}
                          alt="Scanned form"
                          className="max-h-64 rounded border"
                        />
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => window.open(scannedFormUrl, '_blank', 'noopener,noreferrer')}
                        >
                          Open scanned form
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-auto border-t p-4 flex items-center justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ViewLeaveModal;
