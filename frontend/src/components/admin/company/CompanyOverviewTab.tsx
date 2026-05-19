import React from 'react';
import { Card, CardContent } from '../../ui/card';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Edit } from 'lucide-react';
import { SkeletonForm } from '../../ui/skeleton-cards';
import type { Company, UpdateCompanyRequest } from '../../../types/company';

interface CompanyOverviewTabProps {
  company: Company;
  isEditing: boolean;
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
  showSkeleton: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onInputChange: (field: string, value: string) => void;
}

const CompanyOverviewTab: React.FC<CompanyOverviewTabProps> = ({
  company,
  isEditing,
  editFormData,
  editErrors,
  isSubmitting,
  showSkeleton,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onInputChange
}) => {
  if (showSkeleton) {
    return (
      <Card>
        <CardContent className="p-3 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="h-6 w-32 bg-muted animate-pulse rounded"></div>
            <div className="h-8 w-20 bg-muted animate-pulse rounded"></div>
          </div>
          <SkeletonForm fields={4} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-3 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h4 className="text-base sm:text-lg font-semibold">Company Information</h4>
          {!isEditing ? (
            <Button
              onClick={onStartEdit}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 w-fit"
            >
              <Edit className="w-4 h-4" />
              <span className="hidden sm:inline">Edit Company</span>
              <span className="sm:hidden">Edit</span>
            </Button>
          ) : (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <Button
                onClick={onCancelEdit}
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                onClick={onSaveEdit}
                size="sm"
                disabled={isSubmitting}
                className="w-full sm:w-auto"
              >
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </div>
        
        {!isEditing ? (
          // View Mode
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground">Company Name</label>
              <p className="text-sm">{company.company_name}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Phone</label>
              <p className="text-sm">{company.company_phone || 'Not set'}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Email</label>
              <p className="text-sm">{company.company_email || 'Not set'}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Address</label>
              <p className="text-sm">
                {company.company_address1 || 'Not set'}
                {company.company_address2 && `, ${company.company_address2}`}
                {company.company_address3 && `, ${company.company_address3}`}
              </p>
            </div>
          </div>
        ) : (
          // Edit Mode
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit_company_name">Company Name *</Label>
              <Input
                id="edit_company_name"
                value={editFormData.company_name}
                onChange={(e) => onInputChange('company_name', e.target.value)}
                className={editErrors.company_name ? 'border-red-500' : ''}
                disabled={isSubmitting}
              />
              {editErrors.company_name && (
                <p className="text-sm text-red-500">{editErrors.company_name}</p>
              )}
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit_company_phone">Phone Number *</Label>
              <Input
                id="edit_company_phone"
                value={editFormData.company_phone}
                onChange={(e) => onInputChange('company_phone', e.target.value)}
                className={editErrors.company_phone ? 'border-red-500' : ''}
                disabled={isSubmitting}
              />
              {editErrors.company_phone && (
                <p className="text-sm text-red-500">{editErrors.company_phone}</p>
              )}
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit_company_email">Email Address *</Label>
              <Input
                id="edit_company_email"
                type="email"
                value={editFormData.company_email}
                onChange={(e) => onInputChange('company_email', e.target.value)}
                className={editErrors.company_email ? 'border-red-500' : ''}
                disabled={isSubmitting}
              />
              {editErrors.company_email && (
                <p className="text-sm text-red-500">{editErrors.company_email}</p>
              )}
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit_company_address1">Address Line 1 *</Label>
              <Input
                id="edit_company_address1"
                value={editFormData.company_address1}
                onChange={(e) => onInputChange('company_address1', e.target.value)}
                className={editErrors.company_address1 ? 'border-red-500' : ''}
                disabled={isSubmitting}
              />
              {editErrors.company_address1 && (
                <p className="text-sm text-red-500">{editErrors.company_address1}</p>
              )}
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit_company_address2">Address Line 2</Label>
              <Input
                id="edit_company_address2"
                value={editFormData.company_address2}
                onChange={(e) => onInputChange('company_address2', e.target.value)}
                disabled={isSubmitting}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit_company_address3">Address Line 3</Label>
              <Input
                id="edit_company_address3"
                value={editFormData.company_address3}
                onChange={(e) => onInputChange('company_address3', e.target.value)}
                disabled={isSubmitting}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CompanyOverviewTab;



