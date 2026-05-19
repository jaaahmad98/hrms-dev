import React from 'react';
import { Card, CardContent } from '../ui/card';
import { Building, User, Clock, Calendar } from 'lucide-react';

interface StatsCardsProps {
  department?: string;
  company?: string;
  weeklyHours?: string;
  lateHours?: string;
}

const StatsCards: React.FC<StatsCardsProps> = ({
  department,
  company,
  weeklyHours,
  lateHours
}) => {
  // Updated to accept string values for formatted hours and late hours
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Department</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 truncate">
                {department || 'N/A'}
              </p>
            </div>
            <Building className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600 flex-shrink-0 ml-2" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Company</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 truncate">
                {company || 'N/A'}
              </p>
            </div>
            <User className="h-6 w-6 sm:h-8 sm:w-8 text-green-600 flex-shrink-0 ml-2" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Weekly Hours</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100">
                {weeklyHours || '0h 0m'}
              </p>
            </div>
            <Clock className="h-6 w-6 sm:h-8 sm:w-8 text-orange-600 flex-shrink-0 ml-2" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Late Hours (Weekly)</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100">
                {lateHours || '0h 0m'}
              </p>
            </div>
            <Calendar className="h-6 w-6 sm:h-8 sm:w-8 text-red-600 flex-shrink-0 ml-2" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default StatsCards;