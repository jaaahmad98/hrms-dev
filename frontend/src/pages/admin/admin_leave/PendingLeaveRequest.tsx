import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { DataTable } from '../../../components/ui/data-table';
import { Skeleton } from '../../../components/ui/skeleton';
import { type LeaveRequest } from '../../../services/leave';
import { type LeaveManagementProps } from './types';
import { createLeaveRequestColumns } from './LeaveRequestColumns';

interface PendingLeaveRequestProps extends LeaveManagementProps {
  onViewDetails: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
  isLoading?: boolean;
}

const PendingLeaveRequest: React.FC<PendingLeaveRequestProps> = ({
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

export default PendingLeaveRequest;

