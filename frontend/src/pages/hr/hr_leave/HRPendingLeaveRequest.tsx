import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { DataTable } from '../../../components/ui/data-table';
import { Skeleton } from '../../../components/ui/skeleton';
import { type LeaveRequest } from '../../../services/leave';
import { type HRLeaveManagementProps } from './types';
import { createLeaveRequestColumns } from '../../admin/admin_leave/LeaveRequestColumns';

interface HRPendingLeaveRequestProps extends HRLeaveManagementProps {
  onViewDetails: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
  isLoading?: boolean;
}

const HRPendingLeaveRequest: React.FC<HRPendingLeaveRequestProps> = ({
  leaveRequests,
  onViewDetails,
  onApprove,
  onReject,
  isLoading = false,
}) => {
  const filteredData = useMemo(() => {
    return leaveRequests.filter((request) => request.status === 'Pending');
  }, [leaveRequests]);

  const columns = createLeaveRequestColumns({
    onViewDetails,
    onApprove,
    onReject,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pending Leave Request</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : filteredData.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-center">
            <p className="text-muted-foreground text-lg">No pending leave requests</p>
          </div>
        ) : (
          <DataTable columns={columns} data={filteredData} />
        )}
      </CardContent>
    </Card>
  );
};

export default HRPendingLeaveRequest;

