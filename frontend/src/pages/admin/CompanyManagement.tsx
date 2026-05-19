import React from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import { Building2 } from 'lucide-react';
import CompanyFormModal from '../../components/admin/CompanyFormModal';
import CompanyDetailsView from '../../components/admin/company/CompanyDetailsView';
import useCompanyTableColumns from '../../components/admin/company/CompanyTableColumns';
import { CompanySkeletonTable } from '../../components/ui/skeleton-table';
import { PageHeader } from '../../components/ui/page-header';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { DataTable } from '../../components/ui/data-table';
import { useCompanyManagement } from '../../hooks/useCompanyManagement';
import type { Company } from '../../types/company';
import type { ExportColumn } from '../../utils/exportUtils';

interface CompanyManagementProps {
  onCompaniesLoaded?: (companies: Company[]) => void;
}

const CompanyManagement: React.FC<CompanyManagementProps> = ({ onCompaniesLoaded }) => {
  const {
    // State
    companies,
    isLoading,
    showSkeleton,
    showOverviewSkeleton,
    isModalOpen,
    editingCompany,
    isSubmitting,
    deletingCompany,
    selectedCompany,
    activeTab,
    commandAction,
    isStatisticsLoading,
    showStatisticsSkeleton,
    isEditingCompany,
    editFormData,
    editErrors,
    
    // Actions
    handleTabChange,
    handleStartEdit,
    handleCancelEdit,
    handleInputChange,
    handleSaveEdit,
    handleSaveCompany,
    handleDeleteCompany,
    handleViewDetails,
    handleEditCompany,
    handleBackToCompanies,
    setIsModalOpen,
    setEditingCompany,
    setDeletingCompany
  } = useCompanyManagement(onCompaniesLoaded);

  // Export columns configuration
  const exportColumns: ExportColumn[] = [
    { header: 'ID', accessorKey: 'id' },
    { header: 'Company Name', accessorKey: 'company_name' },
    { header: 'Address Line 1', accessorKey: 'company_address1' },
    { header: 'Address Line 2', accessorKey: 'company_address2' },
    { header: 'Address Line 3', accessorKey: 'company_address3' },
    { header: 'Phone', accessorKey: 'company_phone' },
    { header: 'Email', accessorKey: 'company_email' },
    { header: 'Total Departments', accessorKey: 'statistics.total_departments' },
    { header: 'Total Locations', accessorKey: 'statistics.total_locations' },
    { header: 'Total Staff', accessorKey: 'statistics.total_staff' },
    { header: 'Total Shifts', accessorKey: 'statistics.total_shifts' },
  ];

  // Get table columns
  const columns = useCompanyTableColumns({
    onViewDetails: handleViewDetails,
    onEditCompany: handleEditCompany,
    onDeleteCompany: setDeletingCompany
  });

  // If we're in company details view
  if (selectedCompany) {
    return (
      <CompanyDetailsView
        company={selectedCompany}
        activeTab={activeTab}
        isEditingCompany={isEditingCompany}
        editFormData={editFormData}
        editErrors={editErrors}
        isSubmitting={isSubmitting}
        isLoading={isLoading}
        showOverviewSkeleton={showOverviewSkeleton}
        isStatisticsLoading={isStatisticsLoading}
        showStatisticsSkeleton={showStatisticsSkeleton}
        commandAction={commandAction}
        onTabChange={handleTabChange}
        onBackToCompanies={handleBackToCompanies}
        onStartEdit={handleStartEdit}
        onCancelEdit={handleCancelEdit}
        onSaveEdit={handleSaveEdit}
        onInputChange={handleInputChange}
      />
    );
  }

  // Loading state
  if (isLoading || showSkeleton) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Companies"
          description="Manage all companies in the system"
        >
          <Button onClick={() => setIsModalOpen(true)} className="flex items-center gap-2">
            <Building2 className="w-4 h-4" />
            Create Company
          </Button>
        </PageHeader>
        <Card>
          <CardContent className="p-6">
            <CompanySkeletonTable />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Main companies list view
  return (
    <div className="space-y-6">
      <PageHeader
        title="Companies"
        description="Manage all companies in the system"
      >
        <Button onClick={() => setIsModalOpen(true)} className="flex items-center gap-2">
          <Building2 className="w-4 h-4" />
          Create Company
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-6">
            <DataTable 
              columns={columns} 
              data={companies} 
              searchKey="company_name"
            createButtonText="Create Company"
            exportColumns={exportColumns}
            />
        </CardContent>
      </Card>

      {/* Company Form Modal */}
      <CompanyFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingCompany(null);
        }}
        onSave={handleSaveCompany}
        company={editingCompany}
        isLoading={isSubmitting}
      />

      <AlertDialog open={!!deletingCompany} onOpenChange={() => setDeletingCompany(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Company</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingCompany?.company_name}"? This action cannot be undone and will also delete all associated departments, locations, and shifts.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCompany} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default CompanyManagement;
