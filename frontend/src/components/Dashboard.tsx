import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import DashboardLayout from './DashboardLayout';
import UserManagement from '../pages/admin/UserManagement';
import CompanyManagement from '../pages/admin/CompanyManagement';
import SettingsPage from '../pages/admin/SettingsPage';
import StaffDashboard from '../pages/staff/StaffDashboard';
import AttendanceRecords from '../pages/staff/AttendanceRecords';
import StaffProfilePage from '../pages/staff/StaffProfilePage';
import LeaveRequestPage from '../components/staff/staff_leave/LeaveRequestPage';
import AdminDashboard from '../pages/admin/AdminDashboard';
import HRDashboard from '../pages/hr/HRDashboard';
import HRCompanyManagement from '../pages/hr/HRCompanyManagement';
import HRStaffManagement from '../pages/hr/HRStaffManagement';
import HRDepartmentManagement from '../pages/hr/HRDepartmentManagement';
import HRPositionManagement from '../pages/hr/HRPositionManagement';
import HRLocationManagement from '../pages/hr/HRLocationManagement';
import HRShiftManagement from '../pages/hr/HRShiftManagement';
import HRAttendanceRecords from '../pages/hr/HRAttendanceRecords';
import HRLeaveManagement from '../pages/hr/HRLeaveManagement';
import AdminAttendanceRecords from '../pages/admin/AdminAttendanceRecords';
import AdminLeaveManagement from '../pages/admin/AdminLeaveManagement';
import AdminReports from '../pages/admin/AdminReports';
import AdminOvertimeManagement from '../pages/admin/AdminOvertimeManagement';
import HRClockLogReports from '../pages/hr/HRClockLogReports';
import HROvertimeManagement from '../pages/hr/HROvertimeManagement';
import StaffDocuments from '../pages/staff/StaffDocuments';
import StaffPayroll from '../pages/staff/StaffPayroll';
import { PAYROLL_ENABLED } from '../config/featureFlags';

interface DashboardProps {
  user: {
    type: 'admin' | 'hr' | 'employee';
    email: string;
    name: string;
    staff_id: number;
    profile: {
      full_name: string;
      departmentFK: number;
      companyFK: number;
    };
  };
  onLogout: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const location = useLocation();
  
  // Get current page from URL path
  const getCurrentPage = () => {
    const path = location.pathname;
    if (path.startsWith('/company-details/')) {
      return 'companies';
    }
    if (path === '/dashboard') return 'dashboard';
    if (path === '/users') return 'users';
    if (path === '/employees') return 'employees';
    if (path === '/companies') return 'companies';
    if (path === '/departments') return 'departments';
    if (path === '/locations') return 'locations';
    if (path === '/positions') return 'positions';
    if (path === '/shifts') return 'shifts';
    if (path === '/settings') return 'settings';
    if (path === '/profile') return 'profile';
    if (path === '/attendance-records') return 'attendance-records';
    if (path === '/admin-attendance-records') return 'admin-attendance-records';
    if (path === '/leave-management') return 'leave-management';
    if (path === '/leaves') return 'leaves';
    if (path === '/reports') return 'reports';
    if (path === '/clock-logs') return 'clock-logs';
    if (path === '/overtime') return 'overtime';
    if (path === '/documents') return 'documents';
    if (path === '/payroll' && PAYROLL_ENABLED) return 'payroll';
    return 'dashboard';
  };

  const currentPage = getCurrentPage();

  // Create user object for DashboardLayout
  const userObj = {
    type: user.type,
    email: user.email,
    name: user.name,
    staff_id: user.staff_id
  };

  // Handle navigation
  const handleNavigate = (page: string) => {
    switch (page) {
      case 'dashboard':
        navigate('/dashboard');
        break;
      case 'users':
        navigate('/users');
        break;
      case 'employees':
        navigate('/employees');
        break;
      case 'companies':
        navigate('/companies');
        break;
      case 'departments':
        navigate('/departments');
        break;
      case 'locations':
        navigate('/locations');
        break;
      case 'positions':
        navigate('/positions');
        break;
      case 'shifts':
        navigate('/shifts');
        break;
      case 'settings':
        navigate('/settings');
        break;
      case 'profile':
        navigate('/profile');
        break;
      case 'attendance-records':
        navigate('/attendance-records');
        break;
      case 'admin-attendance-records':
        navigate('/admin-attendance-records');
        break;
      case 'leave-management':
        navigate('/leave-management');
        break;
      case 'leaves':
        navigate('/leaves');
        break;
      case 'reports':
        navigate('/reports');
        break;
      case 'clock-logs':
        navigate('/clock-logs');
        break;
      case 'overtime':
        navigate('/overtime');
        break;
      case 'documents':
        navigate('/documents');
        break;
      case 'payroll':
        if (PAYROLL_ENABLED) {
          navigate('/payroll');
        } else {
          navigate('/dashboard');
        }
        break;
      default:
        navigate('/dashboard');
    }
  };



  // Render content based on current page and user type
  const renderContent = () => {
    // Staff users see their dashboard, profile, or attendance records
    if (user.type === 'employee') {
      if (currentPage === 'profile') {
        return <StaffProfilePage />;
      }
      if (currentPage === 'attendance-records') {
        return <AttendanceRecords />;
      }
      if (currentPage === 'leaves') {
        return <LeaveRequestPage />;
      }
      if (currentPage === 'documents') {
        return <StaffDocuments />;
      }
      if (PAYROLL_ENABLED && currentPage === 'payroll') {
        return <StaffPayroll />;
      }
      return <StaffDashboard user={user} />;
    }

    // HR users see HR-specific dashboard and management interface
    if (user.type === 'hr') {
      const hrUser = user as { type: 'hr'; email: string; name: string; staff_id: number; profile: { full_name: string; departmentFK: number; companyFK: number; }; };
      
      // Create user objects for components that expect different types
      const hrUserForStaffManagement = hrUser;
      const hrUserForCompanyManagement = hrUser;
      const hrUserForClockLogs = hrUser;
      
      // For components that expect { id, username, profile: { companyFK, staff_id } }
      const hrUserForDepartmentManagement = {
        id: user.staff_id,
        username: user.name,
        profile: {
          companyFK: user.profile.companyFK,
          staff_id: user.staff_id
        }
      };
      
      const hrUserForLocationManagement = {
        id: user.staff_id,
        username: user.name,
        profile: {
          companyFK: user.profile.companyFK,
          staff_id: user.staff_id
        }
      };
      
      const hrUserForPositionManagement = {
        id: user.staff_id,
        username: user.name,
        profile: {
          companyFK: user.profile.companyFK,
          staff_id: user.staff_id
        }
      };
      
      // For components that expect User type from auth
      const hrUserForShiftManagement = {
        staff_id: user.staff_id,
        username: user.name,
        role: 'HR',
        profile: user.profile
      };
      
      switch (currentPage) {
        case 'dashboard':
          return <HRDashboard />;
        case 'employees':
          return <HRStaffManagement user={hrUserForStaffManagement} />;
        case 'companies':
          return <HRCompanyManagement user={hrUserForCompanyManagement} />;
        case 'departments':
          return <HRDepartmentManagement user={hrUserForDepartmentManagement} />;
        case 'locations':
          return <HRLocationManagement user={hrUserForLocationManagement} />;
        case 'positions':
          return <HRPositionManagement user={hrUserForPositionManagement} />;
        case 'shifts':
          return <HRShiftManagement user={hrUserForShiftManagement} />;
        case 'attendance-records':
          return <HRAttendanceRecords user={hrUserForClockLogs} />;
        case 'clock-logs':
          return <HRClockLogReports user={hrUser} />;
        case 'overtime':
          return <HROvertimeManagement />;
        case 'leave-management':
          return <HRLeaveManagement user={hrUser} />;
        case 'settings':
          return <SettingsPage />;
        default:
          return <HRDashboard />;
      }
    }

    // Admin users see the full admin interface
    if (user.type === 'admin') {
      const adminUser = user as DashboardProps['user'] & { type: 'admin' };

      // Admin reuses HR management UIs for departments / locations /
      // positions / shifts / employees. Build the user shape those
      // components expect.
      const adminUserForManagement = {
        id: user.staff_id,
        username: user.name,
        profile: {
          companyFK: user.profile.companyFK,
          staff_id: user.staff_id,
        },
      };

      const adminUserForShiftManagement = {
        staff_id: user.staff_id,
        username: user.name,
        role: 'admin',
        profile: user.profile,
      };

      switch (currentPage) {
        case 'dashboard':
          return <AdminDashboard user={adminUser} />;
        case 'users':
          return <UserManagement />;
        case 'employees':
          return <HRStaffManagement user={adminUser} />;
        case 'companies':
          return <CompanyManagement />;
        case 'departments':
          return <HRDepartmentManagement user={adminUserForManagement} />;
        case 'locations':
          return <HRLocationManagement user={adminUserForManagement} />;
        case 'positions':
          return <HRPositionManagement user={adminUserForManagement} />;
        case 'shifts':
          return <HRShiftManagement user={adminUserForShiftManagement} />;
        case 'settings':
          return <SettingsPage />;
        case 'admin-attendance-records':
          return <AdminAttendanceRecords user={adminUser} />;
        case 'leave-management':
          return <AdminLeaveManagement user={adminUser} />;
        case 'reports':
          return <AdminReports />;
        case 'overtime':
          return <AdminOvertimeManagement />;
        default:
          return <AdminDashboard user={adminUser} />;
      }
    }

    // Fallback for unknown user types
    return <StaffDashboard user={user} />;
  };

  return (
    <>
      <DashboardLayout
        user={userObj}
        onLogout={onLogout}
        onNavigate={handleNavigate}
        currentPage={currentPage}
      >
        {renderContent()}
      </DashboardLayout>
    </>
  );
};

export default Dashboard;