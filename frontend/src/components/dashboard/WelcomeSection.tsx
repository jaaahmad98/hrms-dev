import React from 'react';
import { Card, CardContent } from '../ui/card';
import { Sparkles } from 'lucide-react';

interface WelcomeSectionProps {
  userName: string;
  isLoading?: boolean;
}

export const WelcomeSection: React.FC<WelcomeSectionProps> = ({ 
  userName, 
  isLoading = false 
}) => {
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  if (isLoading) {
    return (
      <Card className="border-0 shadow-lg bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-950/20 dark:via-indigo-950/20 dark:to-purple-950/20 overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 via-purple-600/5 to-pink-600/5 dark:from-blue-400/5 dark:via-purple-400/5 dark:to-pink-400/5"></div>
        <CardContent className="p-4 sm:p-6 lg:p-8 relative">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-muted animate-pulse flex-shrink-0 mx-auto sm:mx-0"></div>
            <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
              <div className="space-y-2">
                <div className="h-6 sm:h-8 w-48 sm:w-64 bg-muted animate-pulse rounded mx-auto sm:mx-0"></div>
              </div>
              <div className="space-y-1">
                <div className="h-4 w-full bg-muted animate-pulse rounded"></div>
                <div className="h-4 w-3/4 bg-muted animate-pulse rounded mx-auto sm:mx-0"></div>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <div className="w-2 h-2 bg-muted animate-pulse rounded-full"></div>
                <div className="h-3 w-20 bg-muted animate-pulse rounded"></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-lg bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-950/20 dark:via-indigo-950/20 dark:to-purple-950/20 overflow-hidden relative">
      <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 via-purple-600/5 to-pink-600/5 dark:from-blue-400/5 dark:via-purple-400/5 dark:to-pink-400/5"></div>
      <CardContent className="p-4 sm:p-6 lg:p-8 relative">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg flex-shrink-0 mx-auto sm:mx-0">
            <Sparkles className="h-8 w-8 sm:h-10 sm:w-10 text-white" />
          </div>
          <div className="flex-1 min-w-0 text-center sm:text-left">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground mb-2">
              {getGreeting()}, {userName}! 👋
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mb-3">
              Manage your organization's human resources, track employee activities, 
              and oversee company operations from this centralized control panel.
            </p>
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-xs font-medium text-green-600 dark:text-green-400">
                System Online
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default WelcomeSection;
