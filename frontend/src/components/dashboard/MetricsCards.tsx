import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/card';
import { UserPlus, Building2 as BuildingIcon, Clock3 } from 'lucide-react';
import { useAnimatedCounter } from '../../hooks/useAnimatedCounter';

interface MetricCardProps {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  bgColor: string;
  borderColor: string;
  description: string;
  delay?: number;
  isLoading?: boolean;
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  icon: Icon,
  iconColor,
  bgColor,
  borderColor,
  description,
  delay = 0,
  isLoading = false
}) => {
  const animatedValue = useAnimatedCounter({ end: value, delay });

  if (isLoading) {
    return (
      <Card className="border-l-4 border-muted">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="h-4 w-24 bg-muted animate-pulse rounded"></div>
          <div className="h-10 w-10 bg-muted animate-pulse rounded-xl"></div>
        </CardHeader>
        <CardContent>
          <div className="h-8 w-16 bg-muted animate-pulse rounded mb-1"></div>
          <div className="h-3 w-32 bg-muted animate-pulse rounded"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`border-l-4 ${borderColor}`}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <div className={`p-3 rounded-xl ${bgColor} shadow-sm`}>
          <Icon className={`h-5 w-5 ${iconColor}`} />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold text-foreground mb-1">
          {animatedValue.toLocaleString()}
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
};

interface MetricsCardsProps {
  totalUsers: number;
  totalAdmins: number;
  activeCompanies: number;
  todayClockIns: number;
  isLoading?: boolean;
}

export const MetricsCards: React.FC<MetricsCardsProps> = ({
  totalUsers,
  totalAdmins,
  activeCompanies,
  todayClockIns,
  isLoading = false
}) => {
  const metrics = [
    {
      title: 'Total Users',
      value: totalUsers,
      icon: UserPlus,
      iconColor: 'text-blue-600 dark:text-blue-400',
      bgColor: 'bg-blue-100 dark:bg-blue-900/20',
      borderColor: 'border-blue-200 dark:border-blue-800',
      description: 'Active system users',
      delay: 0,
    },
    {
      title: 'Total Admins',
      value: totalAdmins,
      icon: UserPlus,
      iconColor: 'text-purple-600 dark:text-purple-400',
      bgColor: 'bg-purple-100 dark:bg-purple-900/20',
      borderColor: 'border-purple-200 dark:border-purple-800',
      description: 'Administrative users',
      delay: 200,
    },
    {
      title: 'Active Companies',
      value: activeCompanies,
      icon: BuildingIcon,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      bgColor: 'bg-emerald-100 dark:bg-emerald-900/20',
      borderColor: 'border-emerald-200 dark:border-emerald-800',
      description: 'Registered organizations',
      delay: 400,
    },
    {
      title: 'Today\'s Clock-ins',
      value: todayClockIns,
      icon: Clock3,
      iconColor: 'text-orange-600 dark:text-orange-400',
      bgColor: 'bg-orange-100 dark:bg-orange-900/20',
      borderColor: 'border-orange-200 dark:border-orange-800',
      description: 'Staff clocked in today',
      delay: 600,
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {metrics.map((metric) => (
        <MetricCard
          key={metric.title}
          {...metric}
          isLoading={isLoading}
        />
      ))}
    </div>
  );
};

export default MetricsCards;










