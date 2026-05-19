import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { PageHeader } from '../../components/ui/page-header';
import { Button } from '../../components/ui/button';
import CompanyFormModal from '../../components/admin/CompanyFormModal';
import { Building2, Edit, BarChart3, MapPin, Users, Clock } from 'lucide-react';

import { companyService } from '../../services/company';
import type { Company } from '../../types/company';
interface HRCompanyManagementProps {
  user: {
    type: 'admin' | 'hr' | 'employee';
    email: string;
    name: string;
    staff_id: number;
    profile: {
      companyFK: number;
      departmentFK?: number;
    };
  };
}

const HRCompanyManagement: React.FC<HRCompanyManagementProps> = ({ user }) => {
  const [company, setCompany] = useState<Company | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Removed unused tab state
  const [statistics, setStatistics] = useState({
    total_departments: 0,
    total_locations: 0,
    total_staff: 0,
    total_shifts: 0
  });

  useEffect(() => {
    loadCompanyData();
  }, []);

  const loadCompanyData = async () => {
    try {
      setIsLoading(true);
      
      // Get HR user's company ID from profile
      const companyId = user.profile?.companyFK;
      if (!companyId) {
        toast.error('Unable to determine your company. Please contact administrator.');
        return;
      }

      // Get company details from API
      const result = await companyService.getCompany(companyId);
      if ('error' in result) {
        toast.error(`Failed to load company details: ${result.error}`);
        return;
      }

      // Map statistics from result if present
      if (result.company && result.statistics) {
        const stats = result.statistics;
        const companyData: Company = {
          id: result.company.id,
          company_name: result.company.name,
          company_address1: result.company.address1,
          company_address2: result.company.address2,
          company_address3: result.company.address3,
          company_phone: result.company.phone,
          company_email: result.company.email,
          full_address: result.company.address,
          statistics: {
            total_departments: stats.total_departments,
            total_locations: stats.total_locations,
            total_staff: stats.total_staff,
            total_shifts: stats.total_shifts
          }
        };
        setCompany(companyData);
        setStatistics(companyData.statistics);
      }
    } catch (error) {
      console.error('Error loading company data:', error);
      toast.error('Failed to load company data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditCompany = () => {
    setIsModalOpen(true);
  };

  const handleSaveCompany = async (companyData: any) => {
    if (!company) {
      throw new Error('No company selected for editing');
    }

    setIsSubmitting(true);
    try {
      const result = await companyService.updateCompany(company.id, companyData);
      
      if (result.error) {
        throw new Error(result.error);
      }

      if (result.company) {
        setCompany(result.company);
        toast.success('Company details updated successfully');
      }
    } catch (error) {
      console.error('Error updating company:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to update company details';
      throw new Error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Removed unused tab change handler



  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Company Management"
          description="Manage your company details and resources"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <div className="h-4 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-muted animate-pulse rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Company Management"
          description="Manage your company details and resources"
        />
        <Card>
          <CardContent className="p-6 text-center">
            <Building2 className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Company Found</h3>
            <p className="text-muted-foreground">Unable to load company information.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Company Management"
        description="Manage your company details and resources"
      />

      {/* Company Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500 text-white">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-2xl">{company?.company_name || 'Company'}</CardTitle>
                <p className="text-sm text-muted-foreground">Company profile and contact details</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleEditCompany}>
              <Edit className="w-4 h-4 mr-2" />
              Edit Company
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <h4 className="font-semibold mb-2">Address</h4>
              <div className="text-sm text-muted-foreground">
                <p className="leading-relaxed">
                  {company.company_address1}
                  {company.company_address2 && `, ${company.company_address2}`}
                  {company.company_address3 && `, ${company.company_address3}`}
                </p>
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Contact</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center justify-between">
                  <span>Phone</span>
                  <span className="font-medium text-foreground">{company.company_phone || '-'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Email</span>
                  <span className="font-medium text-foreground truncate max-w-[200px] text-right">{company.company_email || '-'}</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Departments</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statistics.total_departments}</div>
            <p className="text-xs text-muted-foreground">Total departments</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Locations</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statistics.total_locations}</div>
            <p className="text-xs text-muted-foreground">Work locations</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Staff</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statistics.total_staff}</div>
            <p className="text-xs text-muted-foreground">Total employees</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Shifts</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statistics.total_shifts}</div>
            <p className="text-xs text-muted-foreground">Active shifts</p>
          </CardContent>
        </Card>
      </div>



      {/* Company Form Modal */}
      <CompanyFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveCompany}
        company={company}
        isLoading={isSubmitting}
      />

    </div>
  );
};

export default HRCompanyManagement;
