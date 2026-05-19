import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/card';
import { Building2, Users, MapPin, Layers } from 'lucide-react';

interface Company {
  company_name: string;
  staff_count: number;
  departments_count: number;
  locations_count: number;
}

interface CompanyOverviewProps {
  companies: Company[];
  isLoading?: boolean;
}

export const CompanyOverview: React.FC<CompanyOverviewProps> = ({
  companies,
  isLoading = false
}) => {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Company Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(4)].map((_, index) => (
              <div key={index} className="flex items-center gap-3 p-2 rounded-lg">
                <div className="h-8 w-8 bg-muted animate-pulse rounded-xl"></div>
                <div className="flex-1">
                  <div className="h-4 w-32 bg-muted animate-pulse rounded mb-1"></div>
                  <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                </div>
                <div className="h-6 w-8 bg-muted animate-pulse rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (companies.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Company Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-muted-foreground text-center">No Company Overview</p>
            <p className="text-sm text-muted-foreground text-center mt-1">
              Company data will appear here
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Company Overview</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 max-h-80 overflow-y-auto">
          {companies.slice(0, 4).map((company, index) => (
            <div key={index} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
              <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
                <Building2 className="h-4 w-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {company.company_name}
                </p>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    <span>{company.staff_count}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Layers className="h-3 w-3" />
                    <span>{company.departments_count}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    <span>{company.locations_count}</span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-foreground">
                  {company.staff_count}
                </p>
                <p className="text-xs text-muted-foreground">staff</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default CompanyOverview;










