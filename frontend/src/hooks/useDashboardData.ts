import { useState, useEffect } from 'react';
import { dashboardService, type AdminDashboardData } from '../services/dashboard';
import { toast } from 'sonner';

export const useDashboardData = () => {
  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        setShowSkeleton(true);
        const data = await dashboardService.getAdminDashboard();
        setDashboardData(data);
      } catch (error) {
        console.error('Failed to load dashboard data:', error);
        toast.error('Failed to load dashboard data');
      } finally {
        setIsLoading(false);
        // Show skeleton for 0.5 seconds before showing animated counters
        setTimeout(() => {
          setShowSkeleton(false);
        }, 500);
      }
    };

    fetchDashboardData();
  }, []);

  return {
    dashboardData,
    isLoading,
    showSkeleton
  };
};










