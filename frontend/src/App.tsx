import { BrowserRouter as Router } from 'react-router-dom';
import { ThemeProvider } from './components/theme-provider';
import { Toaster } from './components/ui/sonner';
import { useAuth } from './hooks/useAuth';
import { useThemeReady } from './hooks/useThemeReady';
import LoadingScreen from './components/LoadingScreen';
import SessionExpiredModal from './components/SessionExpiredModal';
import AppRoutes from './components/AppRoutes';
import LoginForm from './components/LoginForm';
import './App.css';

// Pre-load critical components to prevent lazy loading
// These imports ensure components are bundled immediately
import './pages/admin/AdminDashboard';
import './pages/admin/UserManagement';
import './pages/admin/CompanyManagement';
import './pages/admin/SettingsPage';
import './components/admin/CompanyFormModal';
import './components/admin/DepartmentManagementTab';
import './components/admin/LocationManagementTab';
import './components/admin/ShiftManagementTab';
import './components/admin/CompanyUserFormModal';
import './components/admin/QuickStaffAssignmentModal';
import './components/admin/StaffShiftAssignmentModal';
import './components/admin/LocationFormModal';
import './components/admin/DepartmentFormModal';
import './components/admin/ShiftFormModal';
import './components/ConnectivityIndicator';
import './components/ThemeToggle';
import './components/AppMenubar';
import './components/AppSidebar';
import './components/DashboardLayout';

// Inner component that can use hooks
function AppContent() {
  const {
    user,
    isAuthenticated,
    isLoading,
    showLoginPopup,
    handleLoginSuccess,
    handleLogout,
    handleLoginAgain,
    handleRefresh,
  } = useAuth();

  const isThemeReady = useThemeReady();

  // Show loading screen while checking authentication or theme
  if (isLoading || !isThemeReady) {
    return <LoadingScreen />;
  }

  return (
    <>
      {!isAuthenticated ? (
        <LoginForm onLoginSuccess={handleLoginSuccess} />
      ) : user ? (
        <AppRoutes 
          user={user} 
          onLogout={handleLogout} 
          onRefresh={handleRefresh}
        />
      ) : (
        <LoadingScreen message="Initializing..." />
      )}
      
      {showLoginPopup && (
        <SessionExpiredModal 
          isOpen={showLoginPopup}
          onLoginAgain={handleLoginAgain}
        />
      )}
    </>
  );
}

// Main App component
function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="hrms-ui-theme">
      <Router>
        <AppContent />
        <Toaster />
      </Router>
    </ThemeProvider>
  );
}

export default App;