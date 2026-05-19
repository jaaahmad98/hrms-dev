import React from 'react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from './ui/sidebar';
import {
  Users,
  Settings,
  BarChart3,
  User,
  FileText,
  Calendar,
  Clock,
  Building,
  UserCheck,
  CreditCard,
  LogOut,
  Home,
  Building2,
  ChevronLeft,
  MapPin,
  Briefcase,
  TrendingUp,
} from 'lucide-react';
import { Button } from './ui/button';
import { PAYROLL_ENABLED } from '../config/featureFlags';

type UserType = 'admin' | 'hr' | 'employee' | 'staff';


const SYSTEM_NAME = 'MyWorkForce';

interface AppSidebarProps {
  userType: UserType;
  onLogout: () => void;
  onNavigate: (page: string) => void;
  currentPage: string;
}

// Admin menu items
const adminMenuItems = [
  {
    title: 'Dashboard',
    page: 'dashboard',
    icon: Home,
  },
  {
    title: 'User Management',
    page: 'users',
    icon: Users,
  },
  {
    title: 'Company Management',
    page: 'companies',
    icon: Building,
  },
  {
    title: 'Attendance Records',
    page: 'admin-attendance-records',
    icon: Clock,
  },
  {
    title: 'Leave Management',
    page: 'leave-management',
    icon: Calendar,
  },
  {
    title: 'Overtime',
    page: 'overtime',
    icon: TrendingUp,
  },
  {
    title: 'Reports',
    page: 'reports',
    icon: BarChart3,
  },
  {
    title: 'System Settings',
    page: 'settings',
    icon: Settings,
  },
];

// HR menu items
const hrMenuItems = [
  {
    title: 'Dashboard',
    page: 'dashboard',
    icon: Home,
  },
  {
    title: 'Staff Management',
    page: 'employees',
    icon: UserCheck,
  },
  {
    title: 'Company Details',
    page: 'companies',
    icon: Building2,
  },
  {
    title: 'Positions',
    page: 'positions',
    icon: Briefcase,
  },
  {
    title: 'Departments',
    page: 'departments',
    icon: BarChart3,
  },
  {
    title: 'Locations',
    page: 'locations',
    icon: MapPin,
  },
  {
    title: 'Shifts',
    page: 'shifts',
    icon: Clock,
  },
  {
    title: 'Clock Log Reports',
    page: 'clock-logs',
    icon: FileText,
  },
  {
    title: 'Attendance Records',
    page: 'attendance-records',
    icon: Clock,
  },
  {
    title: 'Leave Management',
    page: 'leave-management',
    icon: Calendar,
  },
  {
    title: 'Overtime',
    page: 'overtime',
    icon: TrendingUp,
  },
  {
    title: 'Settings',
    page: 'settings',
    icon: Settings,
  },
];

// Staff menu items
const employeeMenuItems = [
  {
    title: 'Dashboard',
    page: 'dashboard',
    icon: Home,
  },
  {
    title: 'My Profile',
    page: 'profile',
    icon: User,
  },
  {
    title: 'Attendance Records',
    page: 'attendance-records',
    icon: Clock,
  },
  {
    title: 'Leave Requests',
    page: 'leaves',
    icon: Calendar,
  },
  {
    title: 'Documents',
    page: 'documents',
    icon: FileText,
  },
  ...(PAYROLL_ENABLED
    ? [
        {
          title: 'Payroll',
          page: 'payroll',
          icon: CreditCard,
        },
      ]
    : []),
];

export const AppSidebar: React.FC<AppSidebarProps> = ({
  userType,
  onLogout,
  onNavigate,
  currentPage,
}) => {
  const { state, toggleSidebar } = useSidebar();

  const getMenuItems = () => {
    switch (userType) {
      case 'admin':
        return adminMenuItems;
      case 'hr':
        return hrMenuItems;
      case 'employee':
        return employeeMenuItems;
      default:
        return [];
    }
  };

  const getRoleLabel = () => {
    switch (userType) {
      case 'admin':
        return 'Administration';
      case 'hr':
        return 'Human Resources';
      case 'staff':
        return 'Staff Portal';
      default:
        return 'Portal';
    }
  };

  const handleSidebarClick = () => {
    // Only handle click-to-expand on desktop when collapsed
    if (state === 'collapsed') {
      toggleSidebar();
    }
  };

  const menuItems = getMenuItems();

  return (
    <Sidebar 
      collapsible="icon" 
      className="cursor-pointer md:cursor-pointer border-r" 
      side="left" 
      variant="sidebar"
      onClick={handleSidebarClick}
    >
      <SidebarHeader className="border-b h-14 sm:h-16 flex items-center px-3 sm:px-4">
        {state === 'collapsed' ? (
          <div className="w-full flex items-center justify-center">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-primary flex items-center justify-center">
              <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary-foreground" />
            </div>
          </div>
        ) : (
          <div className="w-full flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
                <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary-foreground" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-xs sm:text-sm leading-tight">{SYSTEM_NAME}</span>
                <span className="text-xs text-muted-foreground leading-tight truncate">{getRoleLabel()}</span>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                toggleSidebar();
              }}
              className="p-1 h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Button>
          </div>
        )}
      </SidebarHeader>

      <SidebarContent className="px-2 sm:px-3">
        <SidebarGroup>
          {state === 'expanded' && <SidebarGroupLabel className="text-xs sm:text-sm px-2">Navigation</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={currentPage === item.page}
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(item.page);
                    }}
                    className="h-9 sm:h-10"
                  >
                    <button className="w-full flex items-center justify-center sm:justify-start">
                      <item.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      {state === 'expanded' && <span className="text-xs sm:text-sm ml-2">{item.title}</span>}
                    </button>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t p-3 sm:p-4">
        {state === 'collapsed' ? (
          <div className="w-full flex items-center justify-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onLogout();
              }}
              className="w-7 h-7 sm:w-8 sm:h-8 p-0 text-muted-foreground hover:text-foreground"
            >
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onLogout();
            }}
            className="w-full justify-start text-muted-foreground hover:text-foreground h-9 sm:h-10"
          >
            <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="text-xs sm:text-sm ml-2">Logout</span>
          </Button>
        )}
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
};

export default AppSidebar;
