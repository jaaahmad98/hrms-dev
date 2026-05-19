import type { AttendanceRecord } from '../services/attendance';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

interface ExportCompany {
  id: number;
  company_name: string;
  company_address1?: string;
  company_address2?: string;
  company_address3?: string;
  company_phone?: string;
  company_email?: string;
}

interface User {
  id: number;
  username: string;
  role: string;
  first_name?: string;
  last_name?: string;
  staff?: {
    staff_id?: string;
    location?: {
      location_name: string;
    };
    department?: {
      department_name: string;
    };
    shift?: {
      start_time: string;
      end_time: string;
      is_weekend_work: boolean;
    };
  };
}

interface ExportAttendanceData {
  user: User;
  company: ExportCompany;
  clockLogs: AttendanceRecord[];
  selectedMonth: number;
  selectedYear: number;
  monthOptions: { value: number; label: string }[];
  summary?: {
    total_late_hours_formatted: string;
  };
}

// Helper function to calculate total hours (reused from component)
const calculateTotalHours = (logs: AttendanceRecord[]) => {
  const totalMinutes = logs.reduce((total, log) => {
    if (log.total_hours) {
      const [hours, minutes] = log.total_hours.toString().split(':').map(Number);
      return total + (hours * 60) + minutes;
    }
    return total;
  }, 0);
  
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}:${minutes.toString().padStart(2, '0')}`;
};

const calculateTotalOvertimeHours = (logs: AttendanceRecord[]) => {
  const totalMinutes = logs.reduce((total, log) => {
    if (log.overtime && typeof log.overtime === 'object' && log.overtime.total_overtime_hours) {
      const overtimeHours = log.overtime.total_overtime_hours;
      return total + (overtimeHours * 60); // Convert hours to minutes
    }
    return total;
  }, 0);
  
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}:${minutes.toString().padStart(2, '0')}`;
};

export const exportAttendanceCSV = ({
  user,
  company,
  clockLogs,
  selectedMonth,
  selectedYear,
  monthOptions
}: ExportAttendanceData) => {
  // Get company details
  const companyAddress = [
    company.company_address1 || '',
    company.company_address2 || '',
    company.company_address3 || ''
  ].filter(addr => addr.trim() !== '').join(', ');
  
  // Create CSV content with headers
  const reportTitle = 'ATTENDANCE RECORDS REPORT';
  const reportDate = `Generated on: ${new Date().toLocaleDateString()}`;
  const staffInfo = `Staff Name: ${user.username}`;
  const companyInfo = `Company: ${company.company_name || 'N/A'}`;
  const companyAddressInfo = `Company Address: ${companyAddress}`;
  const periodInfo = `Period: ${monthOptions.find(m => m.value === selectedMonth)?.label} ${selectedYear}`;
  const totalRecords = `Total Records: ${clockLogs.length}`;
  const totalHours = `Total Hours: ${calculateTotalHours(clockLogs)}`;
  const totalOvertimeHours = `Total Overtime Hours: ${calculateTotalOvertimeHours(clockLogs)}`;
  
  // Empty line separator
  const emptyLine = '';
  
  // Data headers
  const dataHeaders = ['Date', 'Clock In', 'Clock Out', 'Total Hours', 'Overtime Hours', 'Location', 'Status', 'Notes'];
  
  // Data rows
  const dataRows = clockLogs.map(log => [
    new Date(log.clock_in_time).toLocaleDateString(),
    new Date(log.clock_in_time).toLocaleTimeString(),
    log.clock_out_time ? new Date(log.clock_out_time).toLocaleTimeString() : 'N/A',
    log.total_hours || 'N/A',
    formatOvertimeHours(log.overtime),
    log.location_name || 'N/A',
    log.status,
    log.notes || 'N/A'
  ]);

  // Combine all content
  const csvContent = [
    reportTitle,
    reportDate,
    emptyLine,
    staffInfo,
    companyInfo,
    companyAddressInfo,
    periodInfo,
    totalRecords,
    totalHours,
    totalOvertimeHours,
    emptyLine,
    dataHeaders.join(','),
    ...dataRows.map(row => row.join(','))
  ].join('\n');

  // Create and download file
  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${user.username}-attendance-records-${selectedYear}-${selectedMonth.toString().padStart(2, '0')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
};

// Bulk export function for all staff in a company - generates separate files for each staff
export const exportCompanyAttendancePDF = async (params: {
  company: ExportCompany;
  attendanceData: { [staffId: number]: AttendanceRecord[] };
  staffNames?: { [staffId: number]: string };
  staffSummaries?: { [staffId: number]: { total_late_hours_formatted?: string } };
  selectedMonth: number;
  selectedYear: number;
  monthOptions: { value: number; label: string }[];
  onProgress?: (completed: number, total: number, currentStaffName?: string) => void;
}) => {
  const { company, attendanceData, staffNames = {}, staffSummaries = {}, selectedMonth, selectedYear, monthOptions, onProgress } = params;
  
  const monthName = monthOptions.find(m => m.value === selectedMonth)?.label || 'Unknown';
  // Include all staff, even those with zero logs
  const staffEntries = Object.entries(attendanceData);
  
  console.log(`Starting bulk PDF export for ${staffEntries.length} staff members`);
  console.log('Staff members to process:', staffEntries.map(([id, logs]) => ({
    staffId: id,
    name: logs[0]?.staff_name || `Staff_${id}`,
    recordCount: logs.length
  })));
  
  // Generate PDFs one by one with proper delays
  for (let i = 0; i < staffEntries.length; i++) {
    const [staffId, clockLogs] = staffEntries[i];
    const staffName = staffNames[Number(staffId)] || clockLogs[0]?.staff_name || `Staff_${staffId}`;
    const cleanStaffName = staffName.replace(/[^a-zA-Z0-9]/g, '_');
    
    console.log(`\n=== Processing Staff ${i + 1}/${staffEntries.length} ===`);
    console.log(`Staff Name: ${staffName}`);
    console.log(`Staff ID: ${staffId}`);
    console.log(`Records Count: ${clockLogs.length}`);
    console.log(`Generating PDF: ${cleanStaffName}_Attendance_${monthName}_${selectedYear}.pdf`);
    
    try {
      // Use the existing PDF export function with custom filename
      exportAttendancePDF({
        user: {
          id: parseInt(staffId),
          username: staffName,
          role: 'staff',
          first_name: staffName.split(' ')[0] || '',
          last_name: staffName.split(' ').slice(1).join(' ') || ''
        },
        company,
        clockLogs,
        selectedMonth,
        selectedYear,
        monthOptions,
        summary: {
          total_late_hours_formatted:
            staffSummaries[Number(staffId)]?.total_late_hours_formatted ?? '0h 0m',
        },
        customFilename: `${cleanStaffName}_Attendance_${monthName}_${selectedYear}`
      });
      
      // Update progress with current staff name
      if (onProgress) {
        onProgress(i + 1, staffEntries.length, staffName);
      }
      
      console.log(`✅ PDF generated successfully for ${staffName}`);
      
      // Add delay between downloads to prevent browser blocking
      if (i < staffEntries.length - 1) {
        console.log(`⏳ Waiting 2 seconds before next download...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
    } catch (error) {
      console.error(`Error generating PDF for ${staffName}:`, error);
    }
  }
  
  console.log('Bulk PDF export completed');
};

// Bulk export function for CSV - generates separate files for each staff
export const exportCompanyAttendanceCSV = async (params: {
  company: ExportCompany;
  attendanceData: { [staffId: number]: AttendanceRecord[] };
  staffNames?: { [staffId: number]: string };
  selectedMonth: number;
  selectedYear: number;
  monthOptions: { value: number; label: string }[];
  onProgress?: (completed: number, total: number) => void;
}) => {
  const { company, attendanceData, staffNames = {}, selectedMonth, selectedYear, monthOptions, onProgress } = params;
  
  const monthName = monthOptions.find(m => m.value === selectedMonth)?.label || 'Unknown';
  // Instead of filtering, include all staff, even those with no logs
  const staffEntries = Object.entries(attendanceData);

  // CSV escaping for free-text fields
  const csvEscape = (value: any) => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    return /[",\n]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
  };

  const toDDHHMM = (totalMinutes: number) => {
    const days = Math.floor(totalMinutes / (24 * 60));
    const remaining = totalMinutes % (24 * 60);
    const hours = Math.floor(remaining / 60);
    const minutes = remaining % 60;
    return `${days.toString().padStart(2, '0')}.${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };
  
  // Generate individual CSV files for each staff member
  for (let i = 0; i < staffEntries.length; i++) {
    const [staffId, clockLogs] = staffEntries[i];
    // If no logs, prefer provided staffNames mapping; else fallback to logs or generic
    const staffName =
      staffNames[Number(staffId)] ||
      (clockLogs.length > 0 ? (clockLogs[0]?.staff_name || `Staff_${staffId}`) : `Staff_${staffId}`);
    const cleanStaffName = staffName.replace(/[^a-zA-Z0-9]/g, '_'); // Clean filename
    
    // Build CSV to match PDF-like tabular content (Date, Day, PH, TimeIn, TimeOut, TimeMisc, Planned TI, Planned TO, Work Hour, OT Hour, Amend Remark)
    let csvContent = '';
    csvContent += `Company,${company.company_name || 'Company Name'}\n`;
    const address1 = company.company_address1 || '';
    const address2 = company.company_address2 || '';
    const address3 = company.company_address3 || '';
    const addressLine = [address1, address2].filter(Boolean).join(' ');
    if (addressLine) csvContent += `Address,${addressLine}\n`;
    if (address3) csvContent += `,${address3}\n`;
    const tel = company.company_phone || '';
    if (tel) csvContent += `Tel,${tel}\n`;
    csvContent += `Staff,${staffName}\n`;
    csvContent += `Period,${monthName} ${selectedYear}\n`;
    csvContent += `Generated,${new Date().toLocaleDateString()}\n`;
    csvContent += `\n`;

    // Header row matching PDF
    const headers = ['Date','Day','PH','TimeIn','TimeOut','TimeMisc','Planned TI','Planned TO','Work Hour','OT Hour','Amend Remark'];
    csvContent += headers.join(',') + '\n';

    // Generate month grid similar to PDF
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    let totalWorkMinutes = 0;
    let totalOTMinutes = 0;
    let totalLateMinutes = 0;
    const defaultShift = clockLogs.length > 0 ? clockLogs[0].shift_info : null;
    const defaultStart = defaultShift?.start_time ? defaultShift.start_time.substring(0,5) : '09:00';
    const defaultEnd = defaultShift?.end_time ? defaultShift.end_time.substring(0,5) : '17:00';
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(selectedYear, selectedMonth - 1, day);
      const dateStr = date.toISOString().split('T')[0];
      const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
      const record = clockLogs.find(log => new Date(log.clock_in_time).toISOString().split('T')[0] === dateStr);
      const clockIn = record ? new Date(record.clock_in_time).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }) : ' ';
      const clockOut = record && record.clock_out_time ? new Date(record.clock_out_time).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }) : ' ';
      const plannedTI = record?.shift_info?.start_time ? record.shift_info.start_time.substring(0,5) : defaultStart;
      const plannedTO = record?.shift_info?.end_time ? record.shift_info.end_time.substring(0,5) : defaultEnd;
      const workHour = formatHours(record?.total_hours) || '00:00';
      const otHour = formatOvertimeHours(record?.overtime) || '00:00';
      const amendRemark = csvEscape(record?.notes || '');
      csvContent += [dateStr, dayName, ' ', clockIn, clockOut, ' ', plannedTI, plannedTO, workHour, otHour, amendRemark].join(',') + '\n';

      // accumulate totals
      if (workHour && workHour.includes(':')) {
        const [wh, wm] = workHour.split(':').map(n => parseInt(n || '0', 10));
        totalWorkMinutes += (wh * 60) + wm;
      }
      if (otHour && otHour.includes(':')) {
        const [oh, om] = otHour.split(':').map(n => parseInt(n || '0', 10));
        totalOTMinutes += (oh * 60) + om;
      }
      if (record) {
        const ci = new Date(record.clock_in_time);
        const late = Math.max(0, (ci.getHours() - 8) * 60 + ci.getMinutes());
        totalLateMinutes += late;
      }
    }

    // Cumulative row (no label) with Work Hour and OT Hour like PDF
    const totalWorkDDHHMM = toDDHHMM(totalWorkMinutes);
    const totalOTDDHHMM = toDDHHMM(totalOTMinutes);
    csvContent += ['', '', '', '', '', '', '', '', totalWorkDDHHMM, totalOTDDHHMM, ''].join(',') + '\n';

    // Extra informational rows similar to PDF block
    const staffIdText = clockLogs.length > 0 ? clockLogs[0].staff_name : staffName;
    const employeeName = clockLogs.length > 0 ? (clockLogs[0].full_name || staffName) : staffName;
    const locationName = clockLogs.length > 0 ? (clockLogs[0].location_name || 'N/A') : 'N/A';
    const departmentName = clockLogs.length > 0 ? (clockLogs[0].department || 'N/A') : 'N/A';
    const startDate = new Date(selectedYear, selectedMonth - 1, 1);
    const endDate = new Date(selectedYear, selectedMonth, 0);
    const fmtDate = (d: Date) => `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`;
    const lateHoursText = `${Math.floor(totalLateMinutes / 60)} h ${totalLateMinutes % 60} m`;

    const padded = (text: string) => [csvEscape(text), '', '', '', '', '', '', '', '', '', ''].join(',');
    const rightAmend = (text: string) => ['', '', '', '', '', '', '', '', '', '', csvEscape(text)].join(',');

    // empty line
    csvContent += padded('');
    // Employee info lines
    csvContent += '\n' + padded(`Employee ID: ${staffIdText}`);
    csvContent += '\n' + padded('');
    csvContent += '\n' + padded(`Name: ${employeeName}`);
    csvContent += '\n' + padded('');
    csvContent += '\n' + padded(`Location: ${locationName}`);
    csvContent += '\n' + padded('');
    csvContent += '\n' + padded(`Department: ${departmentName}`);
    csvContent += '\n' + padded('');
    csvContent += '\n' + padded(`Normal Working Day: ${defaultStart} - ${defaultEnd}`);
    csvContent += '\n' + padded('');
    // Total Hours Late label and value placed in Amend Remark column
    csvContent += '\n' + rightAmend('Total Hours Late');
    csvContent += '\n' + rightAmend(lateHoursText);
    // blank row
    csvContent += '\n' + padded('');
    // Date Range and HR note
    csvContent += '\n' + padded(`Date Range: ${fmtDate(startDate)} to ${fmtDate(endDate)}`);
    const hrNote = `Kindly ensure this attendance sheet is sent to HR by 15 ${monthName} ${selectedYear}`;
    csvContent += '\n' + padded(hrNote);
    
    // Create and download CSV for this staff member
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    
    const filename = `${cleanStaffName}_Attendance_${monthName}_${selectedYear}.csv`;
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Update progress
    if (onProgress) {
      onProgress(i + 1, staffEntries.length);
    }
    
    // Revoke URL after a short delay
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 100);

    // Add a small delay between downloads to avoid browser throttling/pop-up blocking
    // eslint-disable-next-line no-await-in-loop
    await new Promise(resolve => setTimeout(resolve, 600));
  }
};

export const exportAttendancePDF = ({
  user,
  company,
  clockLogs,
  selectedMonth,
  selectedYear,
  monthOptions,
  summary,
  customFilename
}: ExportAttendanceData & { customFilename?: string }) => {
  try {
    const doc = new jsPDF('portrait', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Colors
    const headerBgColor = [59, 130, 246]; // Professional blue color (blue-500)
    
    // Header Section - Enhanced styling
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageWidth, 45, 'F'); // Increased height for better spacing
    
    // Company Name - Bold, black, centered, smaller font
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14); // Reduced font size
    doc.setTextColor(0, 0, 0); // Black color
    const companyName = company.company_name || 'Company Name';
    doc.text(companyName.toUpperCase(), pageWidth / 2, 20, { align: 'center' });
    
    // Address Section - Consistent font and alignment
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9); // Consistent font size
    doc.setTextColor(0, 0, 0);
    
    // Format address with proper spacing and line breaking for long addresses
    const address1 = company.company_address1 || '';
    const address2 = company.company_address2 || '';
    const address3 = company.company_address3 || '';
    
    // Helper function to split long text into multiple lines
    const splitLongText = (text: string, maxLength: number = 50) => {
      if (text.length <= maxLength) return [text];
      
      const words = text.split(' ');
      const lines = [];
      let currentLine = '';
      
      for (const word of words) {
        if ((currentLine + word).length <= maxLength) {
          currentLine += (currentLine ? ' ' : '') + word;
        } else {
          if (currentLine) lines.push(currentLine);
          currentLine = word;
        }
      }
      if (currentLine) lines.push(currentLine);
      
      return lines;
    };
    
    // Draw address lines with increased line height (5mm spacing)
    let addressY = 28;
    
    // Handle address1 and address2 on one line (force single line)
    const firstLineAddress = [address1, address2].filter(part => part.trim() !== '').join(', ');
    if (firstLineAddress) {
      // Force single line - don't use splitLongText for address1+2
      doc.text(firstLineAddress.toUpperCase(), pageWidth / 2, addressY, { align: 'center' });
      addressY += 5; // Increased line height
    }
    
    // Handle address3 on new line
    if (address3) {
      const address3Lines = splitLongText(address3.toUpperCase());
      address3Lines.forEach(line => {
        doc.text(line, pageWidth / 2, addressY, { align: 'center' });
        addressY += 5; // Increased line height
      });
    }
    
    // Contact Information - Add TEL only (EMAIL removed)
    const telText = `TEL: ${company.company_phone || 'N/A'}`;
    
    // Add TEL with increased line height
    doc.text(telText, pageWidth / 2, addressY, { align: 'center' });
    addressY += 5; // Increased line height
    
    const tableStartY = addressY + 6;
    
    // Month/Year above the table - Normal font
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10); // Reduced from 12 to 10
    doc.setTextColor(0, 0, 0);
    const monthYearText = `${monthOptions.find(m => m.value === selectedMonth)?.label.toUpperCase()} ${selectedYear}`;
    doc.text(monthYearText, pageWidth - 10, addressY, { align: 'right' });
    const tableWidth = pageWidth - 20;
    // Column widths with moderate gaps, more space for Amend Remark
    const colWidths = [16, 12, 10, 16, 16, 16, 16, 16, 16, 16, 35]; // Moderate gaps, Amend Remark gets more space
    const headers = ['Date', 'Day', 'PH', 'TimeIn', 'TimeOut', 'TimeMisc', 'Planned TI', 'Planned TO', 'Work Hour', 'OT Hour', 'Amend Remark'];
    
    // Table header background with professional blue color
    doc.setFillColor(59, 130, 246); // Professional blue color (blue-500)
    doc.rect(10, tableStartY, tableWidth, 6, 'F');
    
    // Add outer border to the entire table
    doc.setDrawColor(0, 0, 0); // Black border
    doc.setLineWidth(0.1); // Match other border thickness
    doc.rect(10, tableStartY, tableWidth, 6, 'S'); // Header border
    
    // Header text - Consistent font
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);
    
    let currentX = 10;
    headers.forEach((header, index) => {
      doc.text(header, currentX + colWidths[index] / 2, tableStartY + 3, { align: 'center' });
      currentX += colWidths[index];
    });
    
    // Generate attendance data for the month
    const attendanceData = generateMonthlyAttendanceData(clockLogs, selectedMonth, selectedYear);
    
    // Table rows - compact spacing - Consistent font
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(0, 0, 0);
    
    let currentY = tableStartY + 6;
    attendanceData.forEach((day, index) => {
      // Check if it's a working day (Mon-Fri)
      const isWorkingDay = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(day.day);
      
      // Add background color for working days
      if (isWorkingDay) {
        doc.setFillColor(240, 248, 255); // Light blue background for working days
        doc.rect(10, currentY, tableWidth, 5, 'F'); // Fill background
      }
      
      // Add border for each row
      doc.setDrawColor(0, 0, 0); // Black border
      doc.setLineWidth(0.1); // Reduced from 0.3 to 0.1
      doc.rect(10, currentY, tableWidth, 5, 'S'); // Row border
      
      // Row data
      const rowData = [
        day.date,
        day.day,
        day.publicHoliday,
        day.timeIn,
        day.timeOut,
        day.timeMisc,
        day.plannedTimeIn,
        day.plannedTimeOut,
        day.workHour,
        day.otHour,
        day.notes
      ];
      
      currentX = 10;
      rowData.forEach((data, colIndex) => {
        // Check if this is a late entry (TimeIn column is now index 3)
        if (colIndex === 3 && day.isLate) {
          doc.setTextColor(255, 0, 0); // Red for late entries
        } else {
          doc.setTextColor(0, 0, 0);
        }
        
        doc.text(data, currentX + colWidths[colIndex] / 2, currentY + 3, { align: 'center' });
        currentX += colWidths[colIndex];
      });
      
      currentY += 5;
    });
    
    // Add cumulative row for total work hours and OT hours
    const cumulativeRowY = currentY;
    
    // Calculate total work hours and OT hours
    let totalWorkMinutes = 0;
    let totalOTMinutes = 0;
    
    attendanceData.forEach((day) => {
      // Parse work hours (format: "HH:MM" or "00:00")
      const workTime = day.workHour === "00:00" || day.workHour === " " ? "00:00" : day.workHour;
      const workParts = workTime.split(':');
      if (workParts.length === 2) {
        const workHours = parseInt(workParts[0]) || 0;
        const workMins = parseInt(workParts[1]) || 0;
        totalWorkMinutes += (workHours * 60) + workMins;
      }
      
      // Parse OT hours (format: "HH:MM" or "00:00")
      const otTime = day.otHour === "00:00" || day.otHour === " " ? "00:00" : day.otHour;
      const otParts = otTime.split(':');
      if (otParts.length === 2) {
        const otHours = parseInt(otParts[0]) || 0;
        const otMins = parseInt(otParts[1]) || 0;
        totalOTMinutes += (otHours * 60) + otMins;
      }
    });
    
    // Convert minutes to DD.HH:MM format (days.hours:minutes)
    const formatToDDHHMM = (totalMinutes: number) => {
      const days = Math.floor(totalMinutes / (24 * 60)); // Convert to days
      const remainingMinutes = totalMinutes % (24 * 60); // Remaining minutes after days
      const hours = Math.floor(remainingMinutes / 60); // Hours from remaining minutes
      const minutes = remainingMinutes % 60; // Minutes from remaining minutes
      return `${days.toString().padStart(2, '0')}.${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    };
    
    const totalWorkHours = formatToDDHHMM(totalWorkMinutes);
    const totalOTHours = formatToDDHHMM(totalOTMinutes);
    
    // No cumulative row background color
    
    // Cumulative row border
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.1); // Reduced from 0.3 to 0.1
    doc.rect(10, cumulativeRowY, tableWidth, 5, 'S');
    
    // Cumulative row text
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(0, 0, 0);
    
    // Fill cumulative row data
    const cumulativeData = [
      '', // Date column (removed TOTAL word)
      '', // Day column
      '', // PH column
      '', // TimeIn column
      '', // TimeOut column
      '', // TimeMisc column
      '', // Planned TI column
      '', // Planned TO column
      totalWorkHours, // Work Hour column
      totalOTHours, // OT Hour column
      '' // Amend Remark column
    ];
    
    let cumulativeX = 10;
    cumulativeData.forEach((data, colIndex) => {
      doc.text(data, cumulativeX + colWidths[colIndex] / 2, cumulativeRowY + 3, { align: 'center' });
      cumulativeX += colWidths[colIndex];
    });
    
    currentY += 5; // Move currentY down for the cumulative row
    
    // Add 8 extra empty lines with employee info after 2nd line
    for (let i = 0; i < 8; i++) {
      // No empty row background color
      
      // Empty row border
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.1); // Reduced from 0.3 to 0.1
      doc.rect(10, currentY, tableWidth, 5, 'S');
      
      // Add employee information after 2nd empty line
      if (i === 1) {
        // Employee ID
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(0, 0, 0);
        // Employee ID - Use username from clock logs
        const employeeId = clockLogs.length > 0 ? clockLogs[0].staff_name : user.username;
        doc.text(`Employee ID: ${employeeId || 'N/A'}`, 12, currentY + 3);
        
        currentY += 5;
        
        // Empty row for Employee ID - no background color
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1); // Reduced from 0.3 to 0.1
        doc.rect(10, currentY, tableWidth, 5, 'S');
        
        // Employee Name - Use full_name from clock logs
        const employeeName = clockLogs.length > 0 ? clockLogs[0].full_name : user.username;
        doc.text(`Name: ${employeeName || 'N/A'}`, 12, currentY + 3);
        
        currentY += 5;
        
        // Empty row for Name - no background color
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1); // Reduced from 0.3 to 0.1
        doc.rect(10, currentY, tableWidth, 5, 'S');
        
        // Location - Use location_name from clock logs
        const locationName = clockLogs.length > 0 ? clockLogs[0].location_name : 'N/A';
        doc.text(`Location: ${locationName}`, 12, currentY + 3);
        
        currentY += 5;
        
        // Empty row for Location - no background color
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1); // Reduced from 0.3 to 0.1
        doc.rect(10, currentY, tableWidth, 5, 'S');
        
        // Department - Use department from user object or default
        const departmentName = user.role || 'N/A';
        doc.text(`Department: ${departmentName}`, 12, currentY + 3);
        
        currentY += 5;
        
        // Empty row for Department - no background color
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1); // Reduced from 0.3 to 0.1
        doc.rect(10, currentY, tableWidth, 5, 'S');
        
        // Normal Working Day - Use shift times from clock logs
        const defaultShift = clockLogs.length > 0 ? clockLogs[0].shift_info : null;
        const startTime = defaultShift?.start_time ? defaultShift.start_time.substring(0, 5) : '09:00';
        const endTime = defaultShift?.end_time ? defaultShift.end_time.substring(0, 5) : '17:00';
        doc.text(`Normal Working Day: ${startTime} - ${endTime}`, 12, currentY + 3);
        
        currentY += 5;
        
        // Empty row for Normal Working Day - no background color
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1); // Reduced from 0.3 to 0.1
        doc.rect(10, currentY, tableWidth, 5, 'S');
        
        // Sat/Sun/PH - Use same shift times as Normal Working Hours
        doc.text(`Sat/Sun/PH: ${startTime} - ${endTime}`, 12, currentY + 3);
        
        // Add "Total Hours Late" in the Amend Remark column (right-aligned, closer to border) - BOLD
        const amendRemarkColumnStart = 10 + colWidths.slice(0, 10).reduce((sum, width) => sum + width, 0);
        doc.setFont('helvetica', 'bold'); // Make text bold
        doc.text('Total Hours Late', amendRemarkColumnStart + colWidths[10] - 0.5, currentY + 3, { align: 'right' });
        
        // Add left border for "Total Hours Late" row
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1);
        doc.line(amendRemarkColumnStart, currentY, amendRemarkColumnStart, currentY + 5);
        
        currentY += 5;
        
        // Add actual total hours late value under "Total Hours Late"
        // Use total_late_hours_formatted from API response if available
        let lateTimeText = '0 h 0 m'; // Default fallback
        
        if (summary && summary.total_late_hours_formatted) {
          lateTimeText = summary.total_late_hours_formatted;
        } else {
          // Fallback to calculate from attendance data
          const totalLateHoursString = calculateTotalLateHours(attendanceData);
          const [hours, minutes] = totalLateHoursString.split(':').map(Number);
          lateTimeText = `${hours} h ${minutes} m`;
        }
        
        // Position the late time value in the Amend Remark column (right-aligned) - BOLD
        doc.setFont('helvetica', 'bold'); // Make value bold
        doc.text(lateTimeText, amendRemarkColumnStart + colWidths[10] - 0.5, currentY + 3, { align: 'right' });
        
        // Add left border for the hours late value row
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1);
        doc.line(amendRemarkColumnStart, currentY, amendRemarkColumnStart, currentY + 5);
        
        // Empty row for SAT/SUN/PH - no background color
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1); // Reduced from 0.3 to 0.1
        doc.rect(10, currentY, tableWidth, 5, 'S');
        
        // Date Range - Calculate actual start and end dates
        const startDate = new Date(selectedYear, selectedMonth - 1, 1);
        const endDate = new Date(selectedYear, selectedMonth, 0); // Last day of the month
        
        const formatDate = (date: Date) => {
          const year = date.getFullYear();
          const month = (date.getMonth() + 1).toString().padStart(2, '0');
          const day = date.getDate().toString().padStart(2, '0');
          return `${year}-${month}-${day}`;
        };
        
        const startDateStr = formatDate(startDate);
        const endDateStr = formatDate(endDate);
        
        doc.text(`Date Range: ${startDateStr} to ${endDateStr}`, 12, currentY + 3);
        
        currentY += 5;
        
        // Add HR note directly under Date Range with single top border
        
        // Draw single top border
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1);
        doc.line(10, currentY, 10 + tableWidth, currentY); // Single line
        
        // Add HR note text
        const monthName = monthOptions.find(m => m.value === selectedMonth)?.label || 'Unknown';
        const hrNote = `Kindly ensure this attendance sheet is sent to HR by 15 ${monthName} ${selectedYear}`;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(0, 0, 0);
        doc.text(hrNote, 12, currentY + 3);
        
        // Complete the outer border for the table (ending at HR note) - no individual HR note border
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.1); // Reduced thickness to match internal lines
        doc.rect(10, tableStartY, tableWidth, currentY - tableStartY, 'S');
        break; // Exit the loop after HR note - table ends here
      } else {
        currentY += 5;
      }
    }
    
    // Add signature section OUTSIDE the table (after the loop)
    currentY += 25; // Increased space after table for easier signing
    
    // Signature line for employee (left side) - above text
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.line(15, currentY, 60, currentY); // Line above text
    
    // Employee Signature (left side) - below line, removed colon
    currentY += 4; // Reduced gap between line and text from 8 to 4
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text('Employee Signature', 15, currentY); // Removed colon
    
    // Signature line for authorized official (right side) - above text
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.line(100, currentY - 4, 145, currentY - 4); // Line above text, adjusted for reduced gap
    
    // Authorized Official (right side) - below line, removed colon
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('Authorized Official', 100, currentY); // Removed colon
    
    // Outer border is already completed above at the HR note
    
    // Download the PDF
    const filename = customFilename || `${user.username}-attendance-sheet-${selectedYear}-${selectedMonth.toString().padStart(2, '0')}`;
    doc.save(`${filename}.pdf`);
  } catch (error) {
    console.error('PDF generation error:', error);
    throw error;
  }
};

// Helper functions
const generateMonthlyAttendanceData = (clockLogs: AttendanceRecord[], month: number, year: number) => {
  const daysInMonth = getDaysInMonth(month, year);
  const data = [];

  // Filter clockLogs to only include records from the selected month
  const filteredClockLogs = clockLogs.filter(log => {
    const logDate = new Date(log.clock_in_time);
    return logDate.getMonth() === month - 1 && logDate.getFullYear() === year;
  });

  for (let day = 1; day <= daysInMonth; day++) {
    // Create date in UTC to avoid timezone issues
    const date = new Date(Date.UTC(year, month - 1, day));
    const dateStr = date.toISOString().split('T')[0];
    
    // Find attendance record for this date from filtered logs
    const attendance = filteredClockLogs.find(log => {
      const logDate = new Date(log.clock_in_time).toISOString().split('T')[0];
      return logDate === dateStr;
    });

    if (attendance) {
      const clockIn = new Date(attendance.clock_in_time);
      const clockOut = attendance.clock_out_time ? new Date(attendance.clock_out_time) : null;
      
      const dayName = date.toLocaleDateString('en-US', { weekday: 'short' }); // Remove toUpperCase() for proper case
      const formattedDate = date.toISOString().split('T')[0]; // YYYY-MM-DD format
      
      // Use shift times from attendance data
      const plannedTimeIn = attendance.shift_info?.start_time ? 
        attendance.shift_info.start_time.substring(0, 5) : '09:00'; // Extract HH:MM from HH:MM:SS
      const plannedTimeOut = attendance.shift_info?.end_time ? 
        attendance.shift_info.end_time.substring(0, 5) : '17:00'; // Extract HH:MM from HH:MM:SS
      
      data.push({
        date: formattedDate,
        day: dayName,
        publicHoliday: ' ',
        timeIn: clockIn.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
        timeOut: clockOut ? clockOut.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }) : ' ',
        timeMisc: ' ', // Empty space for TimeMisc
        plannedTimeIn: plannedTimeIn, // Use shift start time
        plannedTimeOut: plannedTimeOut, // Use shift end time
        workHour: formatHours(attendance.total_hours) || '00:00',
        otHour: formatOvertimeHours(attendance.overtime) || '00:00',
        notes: attendance.notes || '', // Show full text
        isLate: clockIn.getHours() > 8 || (clockIn.getHours() === 8 && clockIn.getMinutes() > 0)
      });
    } else {
      const dayName = date.toLocaleDateString('en-US', { weekday: 'short' }); // Remove toUpperCase() for proper case
      const formattedDate = date.toISOString().split('T')[0]; // YYYY-MM-DD format
      
      // Use shift times from first available attendance record or default
      const defaultShift = filteredClockLogs.length > 0 ? filteredClockLogs[0].shift_info : null;
      const plannedTimeIn = defaultShift?.start_time ? 
        defaultShift.start_time.substring(0, 5) : '09:00';
      const plannedTimeOut = defaultShift?.end_time ? 
        defaultShift.end_time.substring(0, 5) : '17:00';
      
      data.push({
        date: formattedDate,
        day: dayName,
        publicHoliday: ' ',
        timeIn: ' ',
        timeOut: ' ',
        timeMisc: ' ', // Empty space for TimeMisc
        plannedTimeIn: plannedTimeIn, // Use shift start time
        plannedTimeOut: plannedTimeOut, // Use shift end time
        workHour: '00:00',
        otHour: '00:00',
        notes: '',
        isLate: false
      });
    }
  }

  return data;
};

const getDaysInMonth = (month: number, year: number) => {
  return new Date(year, month, 0).getDate(); // month is 1-indexed, so this gives correct result
};

const calculateTotalLateHours = (attendanceData: any[]) => {
  const lateMinutes = attendanceData.reduce((total, day) => {
    if (day.isLate && day.timeIn !== 'N/A') {
      const [hours, minutes] = day.timeIn.split(':').map(Number);
      const lateMinutes = Math.max(0, (hours - 8) * 60 + minutes);
      return total + lateMinutes;
    }
    return total;
  }, 0);
  
  const hours = Math.floor(lateMinutes / 60);
  const minutes = lateMinutes % 60;
  return `${hours}:${minutes.toString().padStart(2, '0')}`;
};

const formatHours = (totalHours: any) => {
  if (!totalHours) return '00:00';
  
  // Handle different formats
  if (typeof totalHours === 'string') {
    // If it's already in HH:MM format, return as is
    if (totalHours.match(/^\d{1,2}:\d{2}$/)) {
      return totalHours;
    }
    
    // If it's in H:MM:SS.milliseconds format, extract hours and minutes
    if (totalHours.includes(':')) {
      const parts = totalHours.split(':');
      const hours = parseInt(parts[0]) || 0;
      const minutes = parseInt(parts[1]) || 0;
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    }
  }
  
  // If it's a number (total minutes), convert to HH:MM
  if (typeof totalHours === 'number') {
    const hours = Math.floor(totalHours / 60);
    const minutes = totalHours % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }
  
  return '00:00';
};

const formatOvertimeHours = (overtime: any) => {
  if (!overtime) return '00:00';
  
  // Handle overtime object structure
  if (typeof overtime === 'object' && overtime.total_overtime_hours !== undefined) {
    const totalHours = overtime.total_overtime_hours;
    if (typeof totalHours === 'number') {
      const hours = Math.floor(totalHours);
      const minutes = Math.round((totalHours - hours) * 60);
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    }
  }
  
  // Handle direct number format
  if (typeof overtime === 'number') {
    const hours = Math.floor(overtime);
    const minutes = Math.round((overtime - hours) * 60);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }
  
  // Handle string format
  if (typeof overtime === 'string') {
    if (overtime.includes(':')) {
      return overtime;
    }
    if (overtime.includes('.')) {
      const [hours, decimalMinutes] = overtime.split('.');
      const minutes = Math.round(parseFloat('0.' + decimalMinutes) * 60);
      return `${hours.padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    }
  }
  
  return '00:00';
};