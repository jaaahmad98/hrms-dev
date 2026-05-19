import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Skeleton } from '../ui/skeleton';
import { DataTable } from '../ui/data-table';
import { type ColumnDef } from '@tanstack/react-table';
import { type LeaveRequest } from '../../services/leave';
import { buildLeaveRequestColumns } from './leaveRequestTableColumns';

type PanelCompany = {
  id: number;
  company_name: string;
};

export interface TodayLeaveRequestsPanelProps {
  leaveRequests: LeaveRequest[];
  companies?: PanelCompany[];
  onViewDetails: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
  isLoading?: boolean;
  enableCompanyFilter?: boolean;
  showCompanyColumn?: boolean;
}

const TodayLeaveRequestsPanel: React.FC<TodayLeaveRequestsPanelProps> = ({
  leaveRequests,
  companies = [],
  onViewDetails,
  onApprove,
  onReject,
  isLoading = false,
  enableCompanyFilter = true,
  showCompanyColumn = true,
}) => {
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const columns: ColumnDef<LeaveRequest>[] = useMemo(() => {
    return buildLeaveRequestColumns({
      onViewDetails,
      onApprove,
      onReject,
      showCompanyColumn,
      includeDateSubmitted: true,
      includeDocumentColumns: true,
    });
  }, [onViewDetails, onApprove, onReject, showCompanyColumn]);

  const filteredData = useMemo(() => {
    return leaveRequests.filter((request) => {
      if (statusFilter !== 'all' && request.status !== statusFilter) {
        return false;
      }

      if (enableCompanyFilter && selectedCompanyId !== 'all') {
        const company = companies.find((c) => c.id === selectedCompanyId);
        if (company && request.company_name !== company.company_name) {
          return false;
        }
      }

      return true;
    });
  }, [companies, enableCompanyFilter, leaveRequests, selectedCompanyId, statusFilter]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Today Leave Requests</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {enableCompanyFilter && (
              <div className="space-y-2">
                <Label htmlFor="today-leave-request-company">Company</Label>
                <Select
                  value={selectedCompanyId === 'all' ? 'all' : selectedCompanyId.toString()}
                  onValueChange={(value) =>
                    setSelectedCompanyId(value === 'all' ? 'all' : parseInt(value, 10))
                  }
                >
                  <SelectTrigger id="today-leave-request-company">
                    <SelectValue placeholder="All Companies" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Companies</SelectItem>
                    {companies.map((company) => (
                      <SelectItem key={company.id} value={company.id.toString()}>
                        {company.company_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="today-leave-request-status">Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger id="today-leave-request-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="Pending">Pending</SelectItem>
                  <SelectItem value="Approved">Approved</SelectItem>
                  <SelectItem value="Rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredData.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-center">
              <p className="text-muted-foreground text-lg">No leave requests submitted today</p>
            </div>
          ) : (
            <DataTable columns={columns} data={filteredData} />
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default TodayLeaveRequestsPanel;


