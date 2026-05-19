import { parseISO } from "date-fns";
import type { LeaveRequest } from "../services/leave";

export interface MonthOption {
  value: string;
  label: string;
}

export interface LeaveHistoryFilterOptions {
  monthValue?: string;
  year?: number;
  month?: number;
  staffName?: string;
}

export const getRecentMonthOptions = (monthsBack = 24): MonthOption[] => {
  const months: MonthOption[] = [];
  const currentDate = new Date();

  for (let i = 0; i < monthsBack; i += 1) {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    months.push({
      value: `${year}-${month}`,
      label: date.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    });
  }

  return months;
};

const parseMonthValue = (value: string): { year: number; month: number } | null => {
  if (!value || value === "all") return null;
  const [yearRaw, monthRaw] = value.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  if (!Number.isInteger(year) || !Number.isInteger(month)) return null;
  if (month < 1 || month > 12) return null;
  return { year, month };
};

export const filterLeaveHistoryRequests = (
  requests: LeaveRequest[],
  options: LeaveHistoryFilterOptions
): LeaveRequest[] => {
  let filtered = [...requests];
  let filterYear = options.year;
  let filterMonth = options.month;

  if (options.monthValue) {
    const parsed = parseMonthValue(options.monthValue);
    if (parsed) {
      filterYear = parsed.year;
      filterMonth = parsed.month;
    }
  }

  if (filterYear || filterMonth) {
    filtered = filtered.filter((request) => {
      if (!request.created_at) return false;
      const requestDate = parseISO(request.created_at);
      if (Number.isNaN(requestDate.getTime())) return false;
      if (filterYear && requestDate.getFullYear() !== filterYear) return false;
      if (filterMonth && requestDate.getMonth() + 1 !== filterMonth) return false;
      return true;
    });
  }

  if (options.staffName && options.staffName !== "all") {
    filtered = filtered.filter((request) => request.staff_name === options.staffName);
  }

  filtered.sort((a, b) => {
    const dateA = a.created_at ? parseISO(a.created_at).getTime() : 0;
    const dateB = b.created_at ? parseISO(b.created_at).getTime() : 0;
    return dateB - dateA;
  });

  return filtered;
};






















