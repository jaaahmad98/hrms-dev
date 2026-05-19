import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent } from '../../ui/card';
import { Skeleton } from '../../ui/skeleton';
import { PageHeader } from '../../ui/page-header';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../ui/dialog';
import { useAuth } from '../../../hooks/useAuth';
import { useDelayedLoading } from '../../../hooks/useDelayedLoading';
import { 
  Calendar, 
  Clock, 
  TrendingUp,
  TrendingDown,
  FileText,
  Calculator,
  AlertCircle,
  PieChart
} from 'lucide-react';
import { toast } from 'sonner';
import { apiService } from '../../../services/api';
import LatestLeave from './LatestLeave';

interface LeaveBalance {
  carryForwardDays: number;
  entitledDays: number;
  totalEntitlement: number;
  usedDays: number;
  balanceThisYear: number;
  totalBalance: number;
  usedUnpaidLeave: number;
  balanceByType: string; // This could be a formatted string or JSON
  rawBalanceByType?: Record<string, BalanceByTypeEntry>;
}

type BalanceByTypeEntry = {
  remaining?: number;
  used?: number;
  remaining_carry_forward?: number;
  emergency_count?: number;
};



interface LeaveBalanceApiResponse {
  carry_forward_days?: number;
  leave_entitled?: number;
  total_entitlement?: number;
  used_days?: number;
  current_balance?: number;
  total_balance?: number;
  used_unpaid_leave?: number;
  balance_by_type?: Record<string, BalanceByTypeEntry>;
  debug?: {
    has_position?: boolean;
    position_found?: boolean;
    profile_position?: string;
    position_name?: string;
    entitlements_count?: number;
  };
}

const INITIAL_LEAVE_BALANCE: LeaveBalance = {
  carryForwardDays: 0,
  entitledDays: 0,
  totalEntitlement: 0,
  usedDays: 0,
  balanceThisYear: 0,
  totalBalance: 0,
  usedUnpaidLeave: 0,
  balanceByType: 'N/A',
  rawBalanceByType: {}
};

const parseNumericValue = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  const parsed = parseFloat(typeof value === 'string' ? value : '');
  return Number.isFinite(parsed) ? parsed : 0;
};

const buildBalanceByTypeLabel = (entries?: Record<string, BalanceByTypeEntry>): string => {
  if (!entries) return 'N/A';
  const formatted = Object.entries(entries).map(([type, stats]) => {
    const remaining = parseNumericValue(stats?.remaining);
    return `${type}: ${remaining}`;
  });
  return formatted.length ? formatted.join(', ') : 'N/A';
};



const resolveEntitledDays = (data: LeaveBalanceApiResponse): number => {
  const apiValue = parseNumericValue(data.leave_entitled);
  if (apiValue > 0) {
    return apiValue;
  }

  if (!data.balance_by_type) {
    return 0;
  }

  return Object.values(data.balance_by_type).reduce((total, entry) => {
    const used = parseNumericValue(entry?.used);
    const remaining = parseNumericValue(entry?.remaining);
    const remainingCarryForward = parseNumericValue(entry?.remaining_carry_forward);
    const totalAvailable = used + remaining;
    const entitlementPortion = Math.max(totalAvailable - remainingCarryForward, 0);
    return total + entitlementPortion;
  }, 0);
};

const LeaveRequestPage: React.FC = () => {
  const { user } = useAuth();
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalance>(INITIAL_LEAVE_BALANCE);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const cardsLoading = useDelayedLoading({ delay: 500, initialLoading: true });
  const cardsLoadingControlsRef = useRef(cardsLoading);
  cardsLoadingControlsRef.current = cardsLoading;

  const mapResponseToBalance = (data: LeaveBalanceApiResponse): LeaveBalance => {
    const entitledDays = resolveEntitledDays(data);
    return {
      carryForwardDays: parseNumericValue(data.carry_forward_days),
      entitledDays,
      totalEntitlement: parseNumericValue(data.total_entitlement),
      usedDays: parseNumericValue(data.used_days),
      balanceThisYear: parseNumericValue(data.current_balance),
      totalBalance: parseNumericValue(data.total_balance),
      // [MODIFIED] -> Use backend-calculated approved unpaid leave total
      usedUnpaidLeave: parseNumericValue(data.used_unpaid_leave),
      balanceByType: buildBalanceByTypeLabel(data.balance_by_type),
      rawBalanceByType: data.balance_by_type || {}
    };
  };

  const fetchLeaveBalanceData = async (staffId: number): Promise<LeaveBalance | null> => {
    try {
      const response = await apiService.get(`/staff-leave-dashboard/${staffId}/`);
      
      if (response.error) {
        toast.error(response.error);
        return null;
      }

      const data = response.data as LeaveBalanceApiResponse | undefined;
      if (!data) {
        toast.error('No leave balance data received');
        return null;
      }

      if (data.debug) {
        console.log('Leave Balance Debug Info:', data.debug);
        if (data.debug.has_position && !data.debug.position_found) {
          console.warn(`Position '${data.debug.profile_position}' not found in database`);
        } else if (data.debug.position_found && data.debug.entitlements_count === 0) {
          console.warn(`Position '${data.debug.position_name}' has no leave entitlements configured`);
        }
      }

      const mapped = mapResponseToBalance(data);

      console.log('Leave Balance Data:', {
        carryForwardDays: mapped.carryForwardDays,
        entitledDays: mapped.entitledDays,
        totalEntitlement: mapped.totalEntitlement,
        usedDays: mapped.usedDays,
        balanceThisYear: mapped.balanceThisYear,
        totalBalance: mapped.totalBalance,
      });

      return mapped;
    } catch (error) {
      console.error('Error fetching leave balance:', error);
      toast.error('Failed to fetch leave balance');
      return null;
    }
  };

 
  // [MODIFIED] -> Updated via /staff-leave-dashboard contract to refetch when staff context changes
  useEffect(() => {
    if (!user?.staff_id) {
      setLeaveBalance(INITIAL_LEAVE_BALANCE);
      setLoading(false);
      cardsLoadingControlsRef.current?.stopLoading?.();
      return;
    }

    let isMounted = true;

    const loadBalance = async (isInitialLoad = false) => {
      if (isInitialLoad) {
        setLoading(true);
        cardsLoadingControlsRef.current?.startLoading?.();
      }

      const balance = await fetchLeaveBalanceData(user.staff_id);

      if (isMounted && balance) {
        setLeaveBalance(balance);
      }

      if (isMounted) {
        if (isInitialLoad) {
          setLoading(false);
          cardsLoadingControlsRef.current?.stopLoading?.();
        }
      }
    };

    loadBalance(true);

    // [MODIFIED] -> Keep balance in sync after approvals/rejections
    const intervalId = window.setInterval(() => {
      loadBalance(false);
    }, 60000);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [user?.staff_id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader 
          title="Leave Request" 
          description="View your leave balance and entitlement"
        />
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, index) => (
            <Card key={index}>
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center">
                  <Skeleton className="h-6 w-6 sm:h-8 sm:w-8 rounded" />
                  <div className="ml-3 sm:ml-4 min-w-0">
                    <Skeleton className="h-4 w-24 mb-2" />
                    <Skeleton className="h-6 w-12" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader 
        title="Leave Request" 
        description="View your leave balance and entitlement"
      />

      {/* Summary Cards - 8 Cards */}
      {cardsLoading.showSkeleton ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, index) => (
            <Card key={index}>
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center">
                  <Skeleton className="h-6 w-6 sm:h-8 sm:w-8 rounded" />
                  <div className="ml-3 sm:ml-4 min-w-0">
                    <Skeleton className="h-4 w-24 mb-2" />
                    <Skeleton className="h-6 w-12" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Carry Forward Days */}
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <TrendingUp className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Carry Forward Days</p>
                  <p className="text-xl sm:text-2xl font-bold truncate">{leaveBalance.carryForwardDays}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Entitled Days */}
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <Calendar className="h-6 w-6 sm:h-8 sm:w-8 text-green-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Entitled Days</p>
                  <p className="text-xl sm:text-2xl font-bold truncate">{leaveBalance.entitledDays}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Total Entitlement */}
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <Calculator className="h-6 w-6 sm:h-8 sm:w-8 text-purple-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Total Entitlement</p>
                  <p className="text-xl sm:text-2xl font-bold truncate">{leaveBalance.totalEntitlement}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Used Days */}
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <Clock className="h-6 w-6 sm:h-8 sm:w-8 text-orange-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Used Days</p>
                  <p className="text-xl sm:text-2xl font-bold truncate">{leaveBalance.usedDays}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Balance This Year */}
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <FileText className="h-6 w-6 sm:h-8 sm:w-8 text-indigo-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Balance This Year</p>
                  <p className="text-xl sm:text-2xl font-bold truncate">{leaveBalance.balanceThisYear}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Total Balance */}
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <TrendingDown className="h-6 w-6 sm:h-8 sm:w-8 text-teal-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Total Balance</p>
                  <p className="text-xl sm:text-2xl font-bold truncate">{leaveBalance.totalBalance}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Used Unpaid Leave */}
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <AlertCircle className="h-6 w-6 sm:h-8 sm:w-8 text-red-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Used Unpaid Leave</p>
                  <p className="text-xl sm:text-2xl font-bold truncate">{leaveBalance.usedUnpaidLeave}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Balance By Type */}
          <Card
            className="cursor-pointer transition-colors hover:bg-muted/50"
            onClick={() => setIsModalOpen(true)}
          >
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center">
                <PieChart className="h-6 w-6 sm:h-8 sm:w-8 text-pink-600 flex-shrink-0" />
                <div className="ml-3 sm:ml-4 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Balance By Type</p>
                  <p className="text-xl sm:text-xl font-bold truncate">Click to view details</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Balance Details Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Leave Balance Breakdown</DialogTitle>
            <DialogDescription>
              Detailed view of your leave balances by type
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {leaveBalance.rawBalanceByType && Object.keys(leaveBalance.rawBalanceByType).length > 0 ? (
              Object.entries(leaveBalance.rawBalanceByType).map(([type, stats]) => (
                <div
                  key={type}
                  className="rounded-lg border bg-muted/20 p-3"
                >
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="font-semibold text-primary">{type}</span>
                    <span className="text-xs font-medium rounded-full bg-primary/10 px-2 py-0.5 text-primary">
                      {parseNumericValue(stats?.remaining)} remaining
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground text-xs">Used</span>
                      <span className="font-medium">{parseNumericValue(stats?.used)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground text-xs">Carry Forward</span>
                      <span className="font-medium">{parseNumericValue(stats?.remaining_carry_forward)}</span>
                    </div>
                    {type === 'Annual Leave' &&
                      typeof stats?.emergency_count !== 'undefined' && (
                      <div className="col-span-2 flex justify-between">
                        <span className="text-muted-foreground text-xs">Emergency Count</span>
                        <span className="font-medium">{stats?.emergency_count}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No detailed balance data available.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Latest Leave Requests Card */}
      <LatestLeave />
    </div>
  );
};

export default LeaveRequestPage;

