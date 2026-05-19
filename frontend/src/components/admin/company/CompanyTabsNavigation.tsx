import React from 'react';
import { TabsList, TabsTrigger } from '../../ui/tabs';
import { 
  Building2,
  Users,
  MapPin,
  Clock,
  Building,
  BarChart3,
  Briefcase
} from 'lucide-react';

interface CompanyTabsNavigationProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const CompanyTabsNavigation: React.FC<CompanyTabsNavigationProps> = ({
  activeTab,
  onTabChange
}) => {
  const tabs = [
    {
      value: 'overview',
      icon: Building2,
      label: 'Overview',
      shortLabel: 'Overview',
      color: 'text-blue-600 dark:text-blue-400',
      count: 0
    },
    {
      value: 'users',
      icon: Users,
      label: 'Staff',
      shortLabel: 'Staff',
      color: 'text-green-600 dark:text-green-400',
      count: 0
    },
    {
      value: 'departments',
      icon: Building,
      label: 'Departments',
      shortLabel: 'Dept',
      color: 'text-purple-600 dark:text-purple-400',
      count: 0
    },
    {
      value: 'positions',
      icon: Briefcase,
      label: 'Positions',
      shortLabel: 'Position',
      color: 'text-cyan-600 dark:text-cyan-400',
      count: 0
    },
    {
      value: 'locations',
      icon: MapPin,
      label: 'Locations',
      shortLabel: 'Loc',
      color: 'text-orange-600 dark:text-orange-400',
      count: 0
    },
    {
      value: 'shifts',
      icon: Clock,
      label: 'Shifts',
      shortLabel: 'Shifts',
      color: 'text-red-600 dark:text-red-400',
      count: 0
    },
    {
      value: 'statistics',
      icon: BarChart3,
      label: 'Statistics',
      shortLabel: 'Stats',
      color: 'text-pink-600 dark:text-pink-400',
      count: 0
    }
  ];

  return (
    <div className="w-full">
      <div className="grid w-full grid-cols-3 md:grid-cols-7 gap-1 h-auto bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.value}
              onClick={() => onTabChange(tab.value)}
              className={`flex flex-col items-center gap-1 text-xs py-2 px-1 rounded-md transition-all duration-200 ${
                activeTab === tab.value
                  ? 'bg-white dark:bg-gray-700 shadow-sm'
                  : 'hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              <Icon className={`w-4 h-4 ${tab.color}`} />
              <span className="text-xs">{tab.shortLabel}</span>
              {tab.count > 0 && (
                <span className={`text-xs rounded-full px-1 min-w-[16px] h-4 flex items-center justify-center ${
                  tab.value === 'users' ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200' :
                  tab.value === 'departments' ? 'bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200' :
                  tab.value === 'positions' ? 'bg-cyan-100 dark:bg-cyan-900 text-cyan-800 dark:text-cyan-200' :
                  tab.value === 'locations' ? 'bg-orange-100 dark:bg-orange-900 text-orange-800 dark:text-orange-200' :
                  tab.value === 'shifts' ? 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200' :
                  tab.value === 'statistics' ? 'bg-pink-100 dark:bg-pink-900 text-pink-800 dark:text-pink-200' :
                  'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default CompanyTabsNavigation;

