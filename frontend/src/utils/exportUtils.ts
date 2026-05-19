import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

export interface ExportColumn {
  header: string;
  accessorKey: string;
  cell?: (value: any) => string;
}

export const exportToPDF = (
  data: any[],
  columns: ExportColumn[],
  title: string,
  filename: string
) => {
  const doc = new jsPDF();
  
  // Add title
  doc.setFontSize(16);
  doc.text(title, 14, 22);
  
  // Prepare table data
  const tableData = data.map(row => 
    columns.map(col => {
      const value = row[col.accessorKey];
      return col.cell ? col.cell(value) : (value?.toString() || '');
    })
  );
  
  const tableHeaders = columns.map(col => col.header);
  
  // Add table
  autoTable(doc, {
    head: [tableHeaders],
    body: tableData,
    startY: 30,
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [66, 139, 202],
      textColor: 255,
      fontStyle: 'bold',
    },
  });
  
  // Save the PDF
  doc.save(`${filename}.pdf`);
};

export interface LeaveHistoryExportFiltersSummary {
  year: number;
  month?: number;
  status: string;
  staffName?: string;
  companyName?: string;
}

export const exportLeaveHistoryToPDF = (
  data: any[],
  columns: ExportColumn[],
  title: string,
  filename: string,
  companyName: string,
  filters: LeaveHistoryExportFiltersSummary
) => {
  const doc = new jsPDF();

  // Header
  doc.setFontSize(16);
  doc.text(companyName || "Company", 14, 18);
  doc.setFontSize(12);
  doc.text(title, 14, 26);
  doc.setFontSize(10);
  doc.text(`Generated on ${formatDate(new Date())}`, 14, 32);

  // Filters summary
  const monthLabel = filters.month
    ? new Date(2000, filters.month - 1, 1).toLocaleDateString("en-US", { month: "long" })
    : "All Months";
  const statusLabel = filters.status === "all" ? "Approved & Rejected" : filters.status;
  const summaryLines = [
    `Year: ${filters.year}`,
    `Month: ${monthLabel}`,
    `Status: ${statusLabel}`,
    filters.companyName ? `Company: ${filters.companyName}` : null,
    filters.staffName ? `Staff: ${filters.staffName}` : null,
  ].filter(Boolean) as string[];

  doc.setFontSize(9);
  summaryLines.forEach((line, idx) => {
    doc.text(line, 14, 40 + idx * 5);
  });

  const tableData = data.map(row =>
    columns.map(col => {
      const value = row[col.accessorKey];
      return col.cell ? col.cell(value) : (value?.toString() || "");
    })
  );

  const tableHeaders = columns.map(col => col.header);

  autoTable(doc, {
    head: [tableHeaders],
    body: tableData,
    startY: 44 + summaryLines.length * 5,
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [66, 139, 202],
      textColor: 255,
      fontStyle: "bold",
    },
    theme: "grid",
  });

  doc.save(`${filename}.pdf`);
};

export const exportToExcel = (
  data: any[],
  columns: ExportColumn[],
  title: string,
  filename: string
) => {
  // Prepare data for Excel
  const excelData = data.map(row => {
    const excelRow: any = {};
    columns.forEach(col => {
      const value = row[col.accessorKey];
      excelRow[col.header] = col.cell ? col.cell(value) : (value?.toString() || '');
    });
    return excelRow;
  });
  
  // Create workbook and worksheet
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(excelData);
  
  // Add worksheet to workbook
  XLSX.utils.book_append_sheet(workbook, worksheet, title);
  
  // Generate Excel file
  const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  
  // Save the file
  saveAs(blob, `${filename}.xlsx`);
};

// Helper function to get current date for filename
export const getCurrentDate = () => {
  const now = new Date();
  return now.toISOString().split('T')[0]; // YYYY-MM-DD format
};

// Helper function to format date for display
export const formatDate = (date: Date) => {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

// Export user profile to PDF with clean layout
export const exportUserProfileToPDF = (profile: any) => {
  if (!profile) {
    throw new Error('No profile data provided');
  }
  
  console.log('Starting PDF export for profile:', profile);
  
  const doc = new jsPDF();
  
  // Set up fonts and colors
  const primaryColor: [number, number, number] = [66, 139, 202]; // Blue
  const secondaryColor: [number, number, number] = [108, 117, 125]; // Gray
  
  // Title
  doc.setFontSize(22);
  doc.setTextColor(...primaryColor);
  doc.text(`${profile.full_name || 'Profile'} Biodata`, 14, 25);
  
  // Subtitle
  doc.setFontSize(11);
  doc.setTextColor(...secondaryColor);
  doc.text(`Generated on ${formatDate(new Date())}`, 14, 32);
  
  // Add a decorative line under the title
  doc.setDrawColor(...primaryColor);
  doc.setLineWidth(1);
  doc.line(14, 35, 196, 35);
  
  let yPosition = 50;
  
  // Helper function to add section
  const addSection = (title: string, data: any[], startY: number) => {
    // Check if we need a new page
    if (startY > 250) {
      doc.addPage();
      startY = 20;
    }
    
    // Section title with better formatting
    doc.setFontSize(15);
    doc.setTextColor(...primaryColor);
    doc.text(title, 14, startY);
    
    // Add beautiful full-width underline with gradient effect
    doc.setDrawColor(...primaryColor);
    doc.setLineWidth(0.8);
    doc.line(14, startY + 2, 196, startY + 2); // Full width (A4 width is ~210mm, margin 14mm each side)
    
    // Add subtle shadow line for depth
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.3);
    doc.line(14, startY + 2.3, 196, startY + 2.3);
    
    let currentY = startY + 12;
    
    data.forEach((item, index) => {
      // Check if we need a new page
      if (currentY > 270) {
        doc.addPage();
        currentY = 20;
      }
      
      if (index % 2 === 0 && index > 0) {
        currentY += 8;
      }
      
      const xPos = index % 2 === 0 ? 14 : 110;
      
      // Field label with better styling
      doc.setFontSize(10);
      doc.setTextColor(...secondaryColor);
      doc.setFont('helvetica', 'bold');
      doc.text(item.label + ':', xPos, currentY);
      
      // Field value with better styling
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      const value = item.value || 'Not specified';
      // Split long text to prevent overflow
      const maxWidth = 60;
      const textLines = doc.splitTextToSize(value, maxWidth);
      doc.text(textLines, xPos + 40, currentY);
      
      if (textLines.length > 1) {
        currentY += (textLines.length - 1) * 4;
      }
    });
    
    return currentY + 15;
  };
  
  // Basic Information Section
  const basicInfo = [
    { label: 'Full Name', value: profile.full_name },
    { label: 'Position', value: profile.position },
    { label: 'Email', value: profile.email },
    { label: 'Phone', value: profile.phone_number },
    { label: 'Gender', value: profile.gender },
    { label: 'Date of Birth', value: profile.date_of_birth },
    { label: 'Date of Joining', value: profile.date_of_joining },
    { label: 'Department', value: profile.department_info?.department_name },
    { label: 'Company', value: profile.department_info?.company_name }
  ];
  
  yPosition = addSection('Basic Information', basicInfo, yPosition);
  
  // Personal Information Section
  const personalInfo = [
    { label: 'IC Number', value: profile.ic_number },
    { label: 'Race', value: profile.race },
    { label: 'Religion', value: profile.religion },
    { label: 'Marital Status', value: profile.marital_status },
    { label: 'Nationality', value: profile.nationality },
    { label: 'Place of Birth', value: profile.place_of_birth },
    { label: 'Father Name', value: profile.father_name },
    { label: 'Father Occupation', value: profile.father_occupation }
  ];
  
  yPosition = addSection('Personal Information', personalInfo, yPosition);
  
  // Address Information Section
  const addressInfo = [
    { label: 'Current Address 1', value: profile.current_address1 },
    { label: 'Current Address 2', value: profile.current_address2 },
    { label: 'Current Address 3', value: profile.current_address3 },
    { label: 'Mailing Address 1', value: profile.mailing_address1 },
    { label: 'Mailing Address 2', value: profile.mailing_address2 },
    { label: 'Mailing Address 3', value: profile.mailing_address3 },
    { label: 'Home Phone', value: profile.home_phone }
  ];
  
  yPosition = addSection('Address Information', addressInfo, yPosition);
  
  // Financial Information Section
  const financialInfo = [
    { label: 'Bank Name', value: profile.bank_name },
    { label: 'Bank Account', value: profile.bank_account_number },
    { label: 'KWSP Number', value: profile.kwsp_number },
    { label: 'SOCSO Number', value: profile.socso_number }
  ];
  
  yPosition = addSection('Financial Information', financialInfo, yPosition);
  
  // Health Information Section
  const healthInfo = [
    { label: 'Health Status', value: profile.health_status },
    { label: 'Health Description', value: profile.health_description }
  ];
  
  yPosition = addSection('Health Information', healthInfo, yPosition);
  
  // Spouse Information Section
  if (profile.spouse_info && profile.spouse_info.length > 0) {
    yPosition = addSection('Spouse Information', [
      { label: 'Spouse Name', value: profile.spouse_info[0].spouse_name },
      { label: 'Spouse IC', value: profile.spouse_info[0].spouse_ic_number },
      { label: 'Spouse Income', value: `RM ${parseFloat(profile.spouse_info[0].spouse_income || '0').toFixed(2)}` }
    ], yPosition);
  }
  
  // Children Information Section
  if (profile.children_info && profile.children_info.length > 0) {
    const childrenData = profile.children_info.map((child: any, index: number) => ({
      label: `Child ${index + 1} Name`,
      value: child.child_name
    }));
    
    yPosition = addSection('Children Information', childrenData, yPosition);
  }
  
  // Emergency Contacts Section
  if (profile.emergency_contacts && profile.emergency_contacts.length > 0) {
    const emergencyData = profile.emergency_contacts.map((contact: any, index: number) => ({
      label: `Emergency Contact ${index + 1}`,
      value: `${contact.contact_name} - ${contact.contact_phone}`
    }));
    
    yPosition = addSection('Emergency Contacts', emergencyData, yPosition);
  }
  
  // Education Information Section
  if (profile.education_info && profile.education_info.length > 0) {
    const educationData = profile.education_info.map((edu: any, index: number) => ({
      label: `Education ${index + 1}`,
      value: `${edu.institution_name} - ${edu.qualification}`
    }));
    
    yPosition = addSection('Education Information', educationData, yPosition);
  }
  
  // Work Experience Section
  if (profile.work_experience && profile.work_experience.length > 0) {
    const workData = profile.work_experience.map((work: any, index: number) => ({
      label: `Work Experience ${index + 1}`,
      value: `${work.company_name} - ${work.position}`
    }));
    
    yPosition = addSection('Work Experience', workData, yPosition);
  }
  
  // Cocurricular Activities Section
  if (profile.cocurricular_activities && profile.cocurricular_activities.length > 0) {
    const activityData = profile.cocurricular_activities.map((activity: any, index: number) => ({
      label: `Activity ${index + 1}`,
      value: `${activity.institution_name} - ${activity.qualification}`
    }));
    
    yPosition = addSection('Cocurricular Activities', activityData, yPosition);
  }
  
  // Save the PDF
  try {
    const filename = `${profile.full_name?.replace(/\s+/g, ' ') || 'Profile'} Biodata`;
    console.log('Saving PDF with filename:', filename);
    doc.save(`${filename}.pdf`);
    console.log('PDF saved successfully');
  } catch (error) {
    console.error('Error saving PDF:', error);
    throw new Error('Failed to save PDF file');
  }
};





