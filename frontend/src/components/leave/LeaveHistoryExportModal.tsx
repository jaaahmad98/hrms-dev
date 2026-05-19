import React, { useEffect, useMemo, useState } from "react";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import type { MonthOption } from "../../utils/leaveHistoryFilters";

export type LeaveHistoryExportRole = "staff" | "hr" | "admin";

export interface StaffOption {
  id: number;
  name: string;
}

export interface CompanyOption {
  id: number;
  name: string;
}

export interface LeaveHistoryExportFilters {
  year: number;
  month?: number;
  status: string;
  staffName?: string;
  companyId?: number | null;
}

interface LeaveHistoryExportModalProps<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: LeaveHistoryExportRole;
  yearOptions: number[];
  monthOptions?: MonthOption[];
  statusOptions: string[];
  staffOptions?: StaffOption[];
  companyOptions?: CompanyOption[];
  onLoadStaffOptions?: (companyId: number) => Promise<StaffOption[]>;
  onApplyFilters: (filters: LeaveHistoryExportFilters) => T[];
  onExport: (data: T[], filters: LeaveHistoryExportFilters) => void;
}

const buildDefaultMonthOptions = (): MonthOption[] => {
  return Array.from({ length: 12 }, (_, idx) => {
    const monthIndex = idx + 1;
    const label = new Date(2000, idx, 1).toLocaleDateString("en-US", { month: "long" });
    return { value: String(monthIndex), label };
  });
};

export const LeaveHistoryExportModal = <T,>({
  open,
  onOpenChange,
  role,
  yearOptions,
  monthOptions,
  statusOptions,
  staffOptions = [],
  companyOptions = [],
  onLoadStaffOptions,
  onApplyFilters,
  onExport,
}: LeaveHistoryExportModalProps<T>) => {
  const resolvedMonthOptions = useMemo(
    () => (monthOptions && monthOptions.length > 0 ? monthOptions : buildDefaultMonthOptions()),
    [monthOptions]
  );

  const [selectedYear, setSelectedYear] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedCompany, setSelectedCompany] = useState<string>("all");
  const [selectedStaff, setSelectedStaff] = useState<string>("all");
  const [staffList, setStaffList] = useState<StaffOption[]>(staffOptions);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [appliedData, setAppliedData] = useState<T[]>([]);
  const [errors, setErrors] = useState<{ year?: string }>({});

  useEffect(() => {
    if (!open) return;
    setSelectedYear("");
    setSelectedMonth("all");
    setSelectedStatus("all");
    setSelectedCompany("all");
    setSelectedStaff("all");
    setErrors({});
    setAppliedData([]);
    setStaffList(staffOptions);
  }, [open, staffOptions]);

  const validate = () => {
    const nextErrors: { year?: string } = {};
    if (!selectedYear) {
      nextErrors.year = "Year is required.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCompanyChange = async (value: string) => {
    setSelectedCompany(value);
    setSelectedStaff("all");
    setStaffList([]);
    if (role !== "admin" || value === "all" || !onLoadStaffOptions) return;
    const companyId = Number(value);
    if (!Number.isFinite(companyId)) return;
    setLoadingStaff(true);
    try {
      const nextStaff = await onLoadStaffOptions(companyId);
      setStaffList(nextStaff);
    } finally {
      setLoadingStaff(false);
    }
  };

  const buildFilters = (): LeaveHistoryExportFilters => {
    const yearValue = Number(selectedYear);
    const monthValue = selectedMonth !== "all" ? Number(selectedMonth) : undefined;
    const companyValue =
      role === "admin" && selectedCompany !== "all" ? Number(selectedCompany) : null;
    const staffValue = selectedStaff !== "all" ? selectedStaff : undefined;

    return {
      year: yearValue,
      month: monthValue,
      status: selectedStatus,
      staffName: staffValue,
      companyId: role === "admin" ? companyValue : undefined,
    };
  };

  useEffect(() => {
    const canApply = Boolean(selectedYear);
    if (!canApply) {
      setAppliedData([]);
      return;
    }
    const filters = buildFilters();
    const data = onApplyFilters(filters);
    setAppliedData(data);
  }, [selectedYear, selectedMonth, selectedStatus, selectedCompany, selectedStaff, onApplyFilters]);

  const summaryLines = useMemo(() => {
    const yearLabel = selectedYear ? selectedYear : "Not selected";
    const monthLabel =
      selectedMonth !== "all"
        ? new Date(2000, Number(selectedMonth) - 1, 1).toLocaleDateString("en-US", { month: "long" })
        : "All Months";
    const statusLabel = selectedStatus === "all" ? "All Status" : selectedStatus || "All Status";
    const companyLabel =
      role === "admin"
        ? selectedCompany === "all"
          ? "All Companies"
          : companyOptions.find((company) => String(company.id) === selectedCompany)?.name || "Selected Company"
        : null;
    const staffLabel =
      role === "staff" ? null : selectedStaff === "all" ? "All Staff" : selectedStaff;

    return [
      `Year: ${yearLabel}`,
      `Month: ${monthLabel}`,
      `Status: ${statusLabel}`,
      companyLabel ? `Company: ${companyLabel}` : null,
      staffLabel ? `Staff: ${staffLabel}` : null,
      selectedYear ? `Matched Records: ${appliedData.length}` : null,
    ].filter(Boolean) as string[];
  }, [
    selectedYear,
    selectedMonth,
    selectedStatus,
    selectedCompany,
    selectedStaff,
    role,
    companyOptions,
    appliedData.length,
  ]);

  const handleExport = () => {
    if (!validate()) return;
    const filters = buildFilters();
    const data = onApplyFilters(filters);
    setAppliedData(data);
    onExport(data, filters);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export Leave History</DialogTitle>
          <DialogDescription>
            Select filters before exporting to PDF.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="export-year">Year</Label>
              <Select
                value={selectedYear}
                onValueChange={(value) => {
                  setSelectedYear(value);
                  if (errors.year) {
                    setErrors((prev) => ({ ...prev, year: undefined }));
                  }
                }}
              >
                <SelectTrigger id="export-year" className="w-full">
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent>
                  {yearOptions.map((year) => (
                    <SelectItem key={year} value={String(year)}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.year ? (
                <p className="text-xs text-destructive">{errors.year}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="export-month">Month</Label>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger id="export-month" className="w-full">
                  <SelectValue placeholder="All Months" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Months</SelectItem>
                  {resolvedMonthOptions.map((month) => (
                    <SelectItem key={month.value} value={month.value}>
                      {month.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="export-status">Status</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger id="export-status" className="w-full">
                  <SelectValue placeholder="Approved & Rejected" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Approved & Rejected</SelectItem>
                  {statusOptions.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(role === "hr" || role === "admin") && (
              <div className="space-y-2">
                <Label htmlFor="export-staff">Staff</Label>
                <Select
                  value={selectedStaff}
                  onValueChange={setSelectedStaff}
                  disabled={role === "admin" ? selectedCompany === "all" || loadingStaff : loadingStaff}
                >
                  <SelectTrigger id="export-staff" className="w-full">
                    <SelectValue
                      placeholder={
                        loadingStaff
                          ? "Loading..."
                          : role === "admin" && selectedCompany === "all"
                            ? "Select Company First"
                            : "All Staff"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Staff</SelectItem>
                    {staffList.map((staff) => (
                      <SelectItem key={staff.id} value={staff.name}>
                        {staff.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {role === "admin" && (
              <div className="space-y-2">
                <Label htmlFor="export-company">Company</Label>
                <Select value={selectedCompany} onValueChange={handleCompanyChange}>
                  <SelectTrigger id="export-company" className="w-full">
                    <SelectValue placeholder="All Companies" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Companies</SelectItem>
                    {companyOptions.map((company) => (
                      <SelectItem key={company.id} value={String(company.id)}>
                        {company.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleExport}>
            Export PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LeaveHistoryExportModal;

