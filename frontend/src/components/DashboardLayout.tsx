import React from 'react';
import AppMenubar from './AppMenubar';

type UserType = 'admin' | 'hr' | 'employee';

interface User {
  type: UserType;
  email: string;
  name: string;
  staff_id: number;
}

interface DashboardLayoutProps {
  user: User;
  onLogout: () => void;
  children: React.ReactNode;
  currentPage: string;
  onNavigate: (page: string) => void;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  user,
  onLogout,
  children,
  currentPage,
  onNavigate,
}) => {
  return (
    <div className="min-h-screen flex flex-col">
      <AppMenubar
        userType={user.type}
        onLogout={onLogout}
        onNavigate={onNavigate}
        currentPage={currentPage}
      />
      
      <main className="flex-1 p-3 sm:p-4 lg:p-6">
        {children}
      </main>
    </div>
  );
};

export default DashboardLayout;
