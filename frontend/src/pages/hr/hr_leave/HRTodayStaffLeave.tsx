import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { DataTable } from '../../../components/ui/data-table';
import { Skeleton } from '../../../components/ui/skeleton';
import { type LeaveRequest } from '../../../services/leave';
import { type HRLeaveManagementProps } from './types';
import { createLeaveRequestColumns } from '../../admin/admin_leave/LeaveRequestColumns';

interface HRTodayStaffLeaveProps extends HRLeaveManagementProps {
  onViewDetails: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
  isLoading?: boolean;
}

const HRTodayStaffLeave: React.FC<HRTodayStaffLeaveProps> = ({
  leaveRequests,
  onViewDetails,
  onApprove,
  onReject,
  isLoading = false,
}) => {
  const filteredData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return leaveRequests.filter((request) => {
      // Only show approved leaves (people currently on leave)
      if (request.status !== 'Approved') return false;

      // Check if today falls within the leave period
      const startDate = new Date(request.start_date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(request.end_date);
      endDate.setHours(23, 59, 59, 999);

      return today >= startDate && today <= endDate;
    });
  }, [leaveRequests]);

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

export default HRTodayStaffLeave;

