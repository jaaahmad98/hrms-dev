import React from 'react';
import { Card, CardContent } from '../../ui/card';
import { DataTable } from '../../ui/data-table';
import { PageHeader } from '../../ui/page-header';
import { Button } from '../../ui/button';
import { Building2 } from 'lucide-react';
import type { Company } from '../../../types/company';
import type { ExportColumn } from '../../../utils/exportUtils';
import type { ColumnDef } from '@tanstack/react-table';

interface CompanyListProps {
  companies: Company[];
  columns: ColumnDef<Company>[];
  exportColumns: ExportColumn[];
  onCreateCompany: () => void;
}

const CompanyList: React.FC<CompanyListProps> = ({
  companies,
  columns,
  exportColumns,
  onCreateCompany
}) => {
  return (
    <div className="pt-6 space-y-6">
      <PageHeader
        title="Companies"
        description="Manage all companies in the system"
      >
        <Button onClick={onCreateCompany} className="flex items-center gap-2">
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
    </div>
  );
};

export default CompanyList;



