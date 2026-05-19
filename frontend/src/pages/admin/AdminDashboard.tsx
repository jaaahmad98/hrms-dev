import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/ui/page-header';
import { useDashboardData } from '../../hooks/useDashboardData';
import WelcomeSection from '../../components/dashboard/WelcomeSection';
import MetricsCards from '../../components/dashboard/MetricsCards';
import RecentActivities from '../../components/dashboard/RecentActivities';
import CompanyOverview from '../../components/dashboard/CompanyOverview';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Users, Building2, Settings, MapPin } from 'lucide-react';

interface AdminDashboardProps {
  user: {
    type: 'admin' | 'hr' | 'employee';
    email: string;
    name: string;
    staff_id: number;
  };
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ user }) => {
  const { dashboardData, isLoading, showSkeleton } = useDashboardData();
  const navigate = useNavigate();

  const handleCreateUser = () => {
    navigate('/users');
  };

  const handleCreateCompany = () => {
    navigate('/companies');
  };

  const handleManageDepartments = () => {
    navigate('/departments');
  };

  const handleManageLocations = () => {
    navigate('/locations');
  };

  // QuickActions component inline
  const QuickActions = () => {
    if (isLoading || showSkeleton) {
      return (
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, index) => (
                <div key={index} className="flex flex-col items-center gap-2 p-4 border rounded-lg">
                  <div className="h-8 w-8 bg-muted animate-pulse rounded"></div>
                  <div className="h-4 w-16 bg-muted animate-pulse rounded"></div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      );
    }

    const actions = [
      {
        title: 'User Management',
        description: 'Manage system administrators',
        icon: Users,
        onClick: handleCreateUser,
        color: 'bg-blue-500 hover:bg-blue-600'
      },
      {
        title: 'Company Management',
        description: 'Manage companies and staff',
        icon: Building2,
        onClick: handleCreateCompany,
        color: 'bg-green-500 hover:bg-green-600'
      },
      {
        title: 'Manage Departments',
        description: 'Organize departments',
        icon: Settings,
        onClick: handleManageDepartments,
        color: 'bg-purple-500 hover:bg-purple-600'
      },
      {
        title: 'Manage Locations',
        description: 'Set work locations',
        icon: MapPin,
        onClick: handleManageLocations,
        color: 'bg-orange-500 hover:bg-orange-600'
      }
    ];

    return (
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {actions.map((action, index) => (
              <Button
                key={index}
                variant="outline"
                className="h-auto p-4 flex flex-col items-center gap-2 hover:shadow-md transition-all"
                onClick={action.onClick}
              >
                <div className={`p-2 rounded-lg ${action.color} text-white`}>
                  <action.icon className="h-5 w-5" />
                </div>
                <div className="text-center">
                  <p className="font-medium text-sm">{action.title}</p>
                  <p className="text-xs text-muted-foreground">{action.description}</p>
                </div>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Admin Dashboard" 
        description="System overview and management controls"
      />

      {/* Welcome Section */}
      <WelcomeSection 
        userName={user.name} 
        isLoading={isLoading || showSkeleton}
      />

      {/* Metrics Cards */}
      <MetricsCards
        totalUsers={dashboardData?.key_metrics.total_users || 0}
        totalAdmins={dashboardData?.key_metrics.total_admins || 0}
        activeCompanies={dashboardData?.key_metrics.active_companies || 0}
        todayClockIns={dashboardData?.key_metrics.today_clock_ins || 0}
        isLoading={isLoading || showSkeleton}
      />

      {/* Quick Actions */}
      <QuickActions />

      {/* Recent Activities and Company Overview - Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RecentActivities
          activities={dashboardData?.recent_activities || []}
          isLoading={isLoading || showSkeleton}
        />
        <CompanyOverview
          companies={dashboardData?.company_overview || []}
          isLoading={isLoading || showSkeleton}
        />
      </div>
    </div>
  );
};

export default AdminDashboard;