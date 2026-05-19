import React from 'react';
import { Button } from '../../ui/button';
import { Tabs, TabsContent } from '../../ui/tabs';
import { ArrowLeft, Building2 } from 'lucide-react';
import CompanyTabsNavigation from './CompanyTabsNavigation';
import CompanyOverviewTab from './CompanyOverviewTab';
import CompanyStatisticsTab from './CompanyStatisticsTab';
import CompanyUserManagementTab from '../CompanyUserManagementTab';
import DepartmentManagementTab from '../DepartmentManagementTab';
import PositionManagementTab from '../PositionManagementTab';
import LocationManagementTab from '../LocationManagementTab';
import ShiftManagementTab from '../ShiftManagementTab';
import type { Company } from '../../../types/company';

interface CompanyDetailsViewProps {
  company: Company;
  activeTab: string;
  isEditingCompany: boolean;
  editFormData: {
    company_name: string;
    company_address1: string;
    company_address2: string;
    company_address3: string;
    company_phone: string;
    company_email: string;
  };
  editErrors: Record<string, string>;
  isSubmitting: boolean;
  isLoading: boolean;
  showOverviewSkeleton: boolean;
  isStatisticsLoading: boolean;
  showStatisticsSkeleton: boolean;
  commandAction: string | null;
  onTabChange: (tab: string) => void;
  onBackToCompanies: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onInputChange: (field: string, value: string) => void;
}

const CompanyDetailsView: React.FC<CompanyDetailsViewProps> = ({
  company,
  activeTab,
  isEditingCompany,
  editFormData,
  editErrors,
  isSubmitting,
  isLoading,
  showOverviewSkeleton,
  isStatisticsLoading,
  showStatisticsSkeleton,
  commandAction,
  onTabChange,
  onBackToCompanies,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onInputChange
}) => {
  // Show skeleton loading for initial page load
  if (isLoading) {
    return (
      <div className="pt-2 space-y-4">
        {/* Back button and company info skeleton */}
        <div className="flex flex-col gap-4">
          <div className="h-10 w-20 bg-muted animate-pulse rounded"></div>
          
          {/* Company info skeleton */}
          <div className="flex flex-col items-center text-center gap-2 py-2">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-muted animate-pulse"></div>
            <div className="space-y-2">
              <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
              <div className="h-4 w-24 bg-muted animate-pulse rounded"></div>
            </div>
          </div>
        </div>

        {/* Tabs skeleton */}
        <div className="space-y-4">
          <div className="grid w-full grid-cols-3 md:grid-cols-7 gap-1 h-auto">
            {[...Array(7)].map((_, index) => (
              <div key={index} className="flex flex-col items-center gap-1 text-xs py-2 px-1">
                <div className="w-4 h-4 bg-muted animate-pulse rounded"></div>
                <div className="h-3 w-12 bg-muted animate-pulse rounded"></div>
              </div>
            ))}
          </div>

          {/* Tab content skeleton */}
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="h-6 w-32 bg-muted animate-pulse rounded"></div>
              <div className="h-4 w-64 bg-muted animate-pulse rounded"></div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[...Array(4)].map((_, index) => (
                <div key={index} className="space-y-2">
                  <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                  <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-2 space-y-4">
      {/* Back button and company info */}
      <div className="flex flex-col gap-4">
        <Button 
          variant="outline" 
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onBackToCompanies();
          }} 
          className="w-fit"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        
        {/* Centered company info */}
        <div className="flex flex-col items-center text-center gap-2 py-2">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-blue-100 flex items-center justify-center shadow-sm">
            <Building2 className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-center">{company.company_name}</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">Company ID: {company.id}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={onTabChange} className="space-y-4">
        <CompanyTabsNavigation 
          activeTab={activeTab} 
          onTabChange={onTabChange} 
        />

        <TabsContent value="overview" className="space-y-4">
          <div>
            <h3 className="text-base sm:text-lg font-semibold">Overview</h3>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Manage company information for {company.company_name}
            </p>
          </div>
          
          <CompanyOverviewTab
            company={company}
            isEditing={isEditingCompany}
            editFormData={editFormData}
            editErrors={editErrors}
            isSubmitting={isSubmitting}
            showSkeleton={showOverviewSkeleton}
            onStartEdit={onStartEdit}
            onCancelEdit={onCancelEdit}
            onSaveEdit={onSaveEdit}
            onInputChange={onInputChange}
          />
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <CompanyUserManagementTab 
            companyId={company.id}
            companyName={company.company_name}
          />
        </TabsContent>

        <TabsContent value="departments" className="space-y-4">
          <DepartmentManagementTab 
            companyId={company.id}
            companyName={company.company_name}
            commandAction={commandAction === 'create-department' ? 'create-department' : null}
          />
        </TabsContent>

        <TabsContent value="positions" className="space-y-4">
          <PositionManagementTab 
            companyId={company.id}
            companyName={company.company_name}
            commandAction={commandAction === 'create-position' ? 'create-position' : null}
          />
        </TabsContent>

        <TabsContent value="locations" className="space-y-4">
          <LocationManagementTab 
            companyId={company.id}
            companyName={company.company_name}
            commandAction={commandAction === 'create-location' ? 'create-location' : null}
          />
        </TabsContent>

        <TabsContent value="shifts" className="space-y-4">
          <ShiftManagementTab 
            companyId={company.id}
            companyName={company.company_name}
            commandAction={commandAction === 'create-shift' ? 'create-shift' : null}
          />
        </TabsContent>

        <TabsContent value="statistics" className="space-y-4">
          <div>
            <h3 className="text-base sm:text-lg font-semibold">Statistics</h3>
            <p className="text-xs sm:text-sm text-muted-foreground">
              View statistics for {company.company_name}
            </p>
          </div>
          
          <CompanyStatisticsTab
            company={company}
            isLoading={isStatisticsLoading}
            showSkeleton={showStatisticsSkeleton}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default CompanyDetailsView;
