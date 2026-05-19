import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Building2, MapPin, Clock, Building } from 'lucide-react';
import type { Company } from '../../types/company';

interface CompanySelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  companies: Company[];
  createType: 'location' | 'shift' | 'department' | null;
  onCompanySelect: (company: Company) => void;
}

const getCreateTypeIcon = (type: 'location' | 'shift' | 'department') => {
  switch (type) {
    case 'location':
      return <MapPin className="w-5 h-5" />;
    case 'shift':
      return <Clock className="w-5 h-5" />;
    case 'department':
      return <Building className="w-5 h-5" />;
    default:
      return <Building2 className="w-5 h-5" />;
  }
};

const getCreateTypeLabel = (type: 'location' | 'shift' | 'department') => {
  switch (type) {
    case 'location':
      return 'Create Location';
    case 'shift':
      return 'Create Shift';
    case 'department':
      return 'Create Department';
    default:
      return 'Create';
  }
};

export const CompanySelectorModal: React.FC<CompanySelectorModalProps> = ({
  isOpen,
  onClose,
  companies,
  createType,
  onCompanySelect,
}) => {
  if (!createType) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {getCreateTypeIcon(createType)}
            {getCreateTypeLabel(createType)} for Company
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Select which company you want to create a {createType} for:
          </p>
          
          <div className="grid gap-3">
            {companies.map((company) => (
              <Card 
                key={company.id} 
                className="cursor-pointer hover:bg-accent transition-colors"
                onClick={() => onCompanySelect(company)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium">{company.company_name}</h3>
                      <p className="text-sm text-muted-foreground">
                        ID: {company.id} • {company.company_email}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm">
                      Select
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CompanySelectorModal;
