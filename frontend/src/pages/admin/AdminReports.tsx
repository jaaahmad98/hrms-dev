import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { PageHeader } from '../../components/ui/page-header';
import {
  BarChart3,
  Clock,
  Calendar,
  TrendingUp,
  Users,
  Building2,
  ArrowRight,
} from 'lucide-react';

interface ReportCard {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  bgColor: string;
  path: string;
}

const AdminReports: React.FC = () => {
  const navigate = useNavigate();

  const reports: ReportCard[] = [
    {
      title: 'Attendance Records',
      description: 'View staff clock in/out history across companies and export reports.',
      icon: Clock,
      iconColor: 'text-blue-600 dark:text-blue-400',
      bgColor: 'bg-blue-100 dark:bg-blue-900/20',
      path: '/admin-attendance-records',
    },
    {
      title: 'Leave Reports',
      description: 'Review leave request history, balances, and signed forms.',
      icon: Calendar,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      bgColor: 'bg-emerald-100 dark:bg-emerald-900/20',
      path: '/leave-management',
    },
    {
      title: 'Overtime Reports',
      description: 'Track overtime records, types, and total OT hours per staff.',
      icon: TrendingUp,
      iconColor: 'text-orange-600 dark:text-orange-400',
      bgColor: 'bg-orange-100 dark:bg-orange-900/20',
      path: '/overtime',
    },
    {
      title: 'User Reports',
      description: 'Audit system users, roles, and account activity.',
      icon: Users,
      iconColor: 'text-purple-600 dark:text-purple-400',
      bgColor: 'bg-purple-100 dark:bg-purple-900/20',
      path: '/users',
    },
    {
      title: 'Company Reports',
      description: 'Browse company directories with department and staff statistics.',
      icon: Building2,
      iconColor: 'text-indigo-600 dark:text-indigo-400',
      bgColor: 'bg-indigo-100 dark:bg-indigo-900/20',
      path: '/companies',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Centralized access to all administrative reports and analytics"
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <BarChart3 className="w-5 h-5" />
            Available Reports
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {reports.map((report) => (
              <Card
                key={report.title}
                className="hover:shadow-md transition-all cursor-pointer border"
                onClick={() => navigate(report.path)}
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className={`p-3 rounded-xl ${report.bgColor} shadow-sm`}>
                      <report.icon className={`h-5 w-5 ${report.iconColor}`} />
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-base">{report.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      {report.description}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(report.path);
                    }}
                  >
                    Open Report
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminReports;
