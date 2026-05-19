import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Label } from '../../../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { DataTable } from '../../../components/ui/data-table';
import { Skeleton } from '../../../components/ui/skeleton';
import { type LeaveRequest } from '../../../services/leave';
import { type LeaveManagementProps } from './types';
import { createLeaveRequestColumns } from './LeaveRequestColumns';

interface TodayStaffLeaveProps extends LeaveManagementProps {
  onViewDetails: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
  isLoading?: boolean;
}

const TodayStaffLeave: React.FC<TodayStaffLeaveProps> = ({
  leaveRequests,
  companies,
  onViewDetails,
  onApprove,
  onReject,
  isLoading = false,
}) => {
  const [selectedCompany, setSelectedCompany] = useState<number | null>(null);

  const filteredData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return leaveRequests.filter((request) => {
      // Only show approved leaves (people currently on leave)
      if (request.status !== 'Approved') return false;

      // Company filter
      if (selectedCompany !== null) {
        if (request.company_name) {
          const company = companies.find((c) => c.id === selectedCompany);
          if (company && request.company_name !== company.company_name) return false;
        }
      }

      // Check if today falls within the leave period
      const startDate = new Date(request.start_date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(request.end_date);
      endDate.setHours(23, 59, 59, 999);

      return today >= startDate && today <= endDate;
    });
  }, [leaveRequests, companies, selectedCompany]);

  const columns = createLeaveRequestColumns({
    onViewDetails,
    onApprove,
    onReject,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Today Staff Leave</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-1">
            <div className="space-y-2">
              <Label htmlFor="today-staff-leave-company">Company</Label>
              <Select
                value={selectedCompany?.toString() || 'all'}
                onValueChange={(value) => setSelectedCompany(value === 'all' ? null : parseInt(value))}
              >
                <SelectTrigger id="today-staff-leave-company">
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
          </div>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredData.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-center">
              <p className="text-muted-foreground text-lg">No staff on leave today</p>
            </div>
          ) : (
            <DataTable columns={columns} data={filteredData} />
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default TodayStaffLeave;

