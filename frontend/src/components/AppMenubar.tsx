import React from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from './ui/command';
import {
  Users,
  Settings,
  BarChart3,
  User,
  FileText,
  Calendar,
  UserCheck,
  CreditCard,
  LogOut,
  Home,
  Building2,
  Menu,
  Search,
  Clock,
  MapPin,
  Briefcase,
  TrendingUp,
} from 'lucide-react';
import { Button } from './ui/button';
import ThemeToggle from './ThemeToggle';
import ConnectivityIndicator from './ConnectivityIndicator';
import { companyService } from '../services/company';
import type { Company } from '../types/company';
import { PAYROLL_ENABLED } from '../config/featureFlags';

type UserType = 'admin' | 'hr' | 'employee' | 'staff';

/* [ORIGINAL - DO NOT DELETE YET]
const SYSTEM_NAME = 'HRMS';
*/
// [MODIFIED] -> Updated via product rename request for branding
const SYSTEM_NAME = 'MyWorkForce';
// Reason: ensure menu label reflects the new system name.

interface AppMenubarProps {
  userType: UserType;
  onLogout: () => void;
  onNavigate: (page: string) => void;
  currentPage: string;
}

// Admin menu items
const adminMenuItems = [
  { title: 'Dashboard', page: 'dashboard', icon: Home },
  { title: 'User Management', page: 'users', icon: Users },
  { title: 'Company Management', page: 'companies', icon: Building2 },
  { title: 'Attendance Records', page: 'admin-attendance-records', icon: Clock },
  { title: 'Leave Management', page: 'leave-management', icon: Calendar },
  { title: 'Overtime', page: 'overtime', icon: TrendingUp },
  { title: 'Reports', page: 'reports', icon: BarChart3 },
  { title: 'Settings', page: 'settings', icon: Settings },
];

// HR menu items
const hrMenuItems = [
  { title: 'Dashboard', page: 'dashboard', icon: Home },
  { title: 'Staff Management', page: 'employees', icon: UserCheck },
  { title: 'Company Details', page: 'companies', icon: Building2 },
  { title: 'Positions', page: 'positions', icon: Briefcase },
  { title: 'Departments', page: 'departments', icon: BarChart3 },
  { title: 'Locations', page: 'locations', icon: MapPin },
  { title: 'Shifts', page: 'shifts', icon: Clock },
  { title: 'Attendance Records', page: 'attendance-records', icon: Clock },
  { title: 'Clock Log Reports', page: 'clock-logs', icon: FileText },
  { title: 'Leave Management', page: 'leave-management', icon: Calendar },
  { title: 'Overtime', page: 'overtime', icon: TrendingUp },
  { title: 'Settings', page: 'settings', icon: Settings },
];

// Staff menu items
const employeeMenuItems = [
  { title: 'Dashboard', page: 'dashboard', icon: Home },
  { title: 'My Profile', page: 'profile', icon: User },
  { title: 'Attendance Records', page: 'attendance-records', icon: Clock },
  { title: 'Leave Requests', page: 'leaves', icon: Calendar },
  { title: 'Documents', page: 'documents', icon: FileText },
  ...(PAYROLL_ENABLED ? [{ title: 'Payroll', page: 'payroll', icon: CreditCard }] : []),
];

export const AppMenubar: React.FC<AppMenubarProps> = ({
  userType,
  onLogout,
  onNavigate,
  currentPage,
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [searchQuery, setSearchQuery] = React.useState('');

  // Load companies for search (only for admin users)
  React.useEffect(() => {
    // Only load companies for admin users who need company search
    // HR users can't access list-companies API
    if (userType === 'admin') {
      const loadCompanies = async () => {
        try {
          const result = await companyService.listCompanies();
          if (result.companies) {
            setCompanies(result.companies);
          }
        } catch (error) {
          console.error('Failed to load companies for search:', error);
        }
      };
      loadCompanies();
    }
  }, [userType]);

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

  const handleNavigate = (page: string) => {
    onNavigate(page);
    setIsOpen(false);
  };

  const handleCommandNavigate = (page: string) => {
    onNavigate(page);
    setCommandOpen(false);
  };

  const handleCompanySelect = (company: Company) => {
    // Navigate to company details page
    window.location.href = `/company-details/${company.id}`;
    setCommandOpen(false);
  };

  // Keyboard shortcut for command palette
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  const handleLogout = () => {
    onLogout();
    setIsOpen(false);
    setCommandOpen(false);
  };

  const menuItems = getMenuItems();

  // Filter companies based on search query
  const filteredCompanies = companies.filter(company =>
    company.company_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    company.company_email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <div className="flex h-14 sm:h-16 items-center justify-between px-3 sm:px-4 border-b">
        {/* Left side - Menu */}
        <div className="flex items-center">
          {/* Navigation Dropdown */}
          <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center gap-2 px-3 py-2">
                <Menu className="w-4 h-4" />
                <span className="hidden sm:inline">{`${SYSTEM_NAME} ${getRoleLabel()}`}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-64">
              {menuItems.map((item) => (
                <DropdownMenuItem
                  key={item.title}
                  onClick={() => handleNavigate(item.page)}
                  className={`flex-nowrap ${currentPage === item.page ? 'bg-accent' : ''}`}
                >
                  <item.icon className="w-4 h-4 mr-2 shrink-0" />
                  <span className="whitespace-nowrap">{item.title}</span>
                  {currentPage === item.page && (
                    <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">Active</span>
                  )}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                <LogOut className="w-4 h-4 mr-2" />
                <span>Logout</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Right side - Connectivity, Command Bar and Theme Toggle */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Connectivity Indicator */}
          <div className="relative group">
            <ConnectivityIndicator />
          </div>

          {/* Command Bar Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCommandOpen(true)}
            className="h-8 w-8 sm:h-9 sm:w-auto px-2 sm:px-3"
          >
            <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline ml-2 text-xs">Search...</span>
            <span className="hidden sm:inline ml-auto text-xs text-muted-foreground">⌘K</span>
          </Button>
          
          <ThemeToggle />
        </div>
      </div>

      {/* Command Palette */}
      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <CommandInput 
          placeholder="Search pages, companies, and actions..." 
          value={searchQuery}
          onValueChange={setSearchQuery}
        />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          
          {/* Companies Section - Only for admin and HR users */}
          {searchQuery && filteredCompanies.length > 0 && (userType === 'admin' || userType === 'hr') && (
            <CommandGroup heading="Companies">
              {filteredCompanies.map((company) => (
                <CommandItem
                  key={company.id}
                  onSelect={() => handleCompanySelect(company)}
                >
                  <Building2 className="mr-2 h-4 w-4" />
                  <span>{company.company_name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {company.company_email}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* Pages Section */}
          <CommandGroup heading="Pages">
            {menuItems.map((item) => (
              <CommandItem
                key={item.title}
                onSelect={() => handleCommandNavigate(item.page)}
              >
                <item.icon className="mr-2 h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{item.title}</span>
                {currentPage === item.page && (
                  <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">Active</span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>

          {/* Actions Section */}
          <CommandGroup heading="Actions">
            <CommandItem onSelect={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              <span>Logout</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
};

export default AppMenubar;
