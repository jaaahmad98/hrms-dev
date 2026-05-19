import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './Dashboard';
import PullToRefresh from './PullToRefresh';
import UserProfileManagement from '../pages/admin/UserProfileManagement';
import { PAYROLL_ENABLED } from '../config/featureFlags';
import type { AppUser } from '../types/auth';

interface AppRoutesProps {
  user: AppUser;
  onLogout: () => void;
  onRefresh: () => void;
}

export const AppRoutes: React.FC<AppRoutesProps> = ({ user, onLogout, onRefresh }) => {
  return (
    <PullToRefresh onRefresh={onRefresh}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/users" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/employees" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/companies" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/departments" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/positions" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/locations" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/shifts" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/settings" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/attendance-records" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/admin-attendance-records" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/leave-management" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/leaves" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/reports" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/clock-logs" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/overtime" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/documents" element={<Dashboard user={user} onLogout={onLogout} />} />
        {PAYROLL_ENABLED && (
          <Route path="/payroll" element={<Dashboard user={user} onLogout={onLogout} />} />
        )}
        <Route path="/company-details/:companyId" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="/user-profile/:staffId" element={<UserProfileManagement />} />
        <Route path="/profile" element={<Dashboard user={user} onLogout={onLogout} />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </PullToRefresh>
  );
};

export default AppRoutes;