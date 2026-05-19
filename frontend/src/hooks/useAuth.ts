import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/auth';
import { tokenService } from '../services/token';

import type { AppUser, UserType } from '../types/auth';

export type { AppUser };

export const useAuth = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<AppUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showLoginPopup, setShowLoginPopup] = useState(false);

  // Check for existing authentication on app load
  useEffect(() => {
    const checkAuth = async () => {
      try {
        // First check if we have valid tokens
        if (!authService.isAuthenticated()) {
          // No valid tokens, clear any stale session data
          tokenService.clearSession();
          setIsLoading(false);
          return;
        }

        // Check if session is still active (using localStorage for persistence across refreshes)
        if (!tokenService.isSessionActive()) {
          // Session is not active, clear all auth data
          authService.clearExpiredTokens();
          setIsLoading(false);
          return;
        }

        // Check and refresh token if needed
        const tokenValid = await authService.checkAndRefreshToken();
        
        if (tokenValid) {
          // Get user data from token or stored data
          let storedUser = authService.getCurrentUser();
          
          // If token decoding failed, try to get from localStorage
          if (!storedUser) {
            const userData = tokenService.getUserData();
            if (userData) {
              storedUser = {
                staff_id: userData.staff_id,
                username: userData.username,
                role: userData.role,
                profile: userData.profile,
              };
            }
          }
          
          if (storedUser) {
            // More robust role mapping with case-insensitive comparison
            let userType: 'admin' | 'hr' | 'employee' = 'employee'; // Default fallback
            
            const role = storedUser.role?.toLowerCase();
            
            if (role === 'admin') {
              userType = 'admin';
            } else if (role === 'hr') {
              userType = 'hr';
            } else if (role === 'employee') {
              userType = 'employee';
            } else {
              console.warn('Unknown role in stored user:', storedUser.role, 'Defaulting to employee');
            }
            
            // Convert API user to AppUser format
            const appUser: AppUser = {
              type: userType,
              email: storedUser.username,
              name: storedUser.profile?.full_name || storedUser.username,
              staff_id: storedUser.staff_id,
              profile: storedUser.profile || {
                full_name: storedUser.username,
                departmentFK: 0,
                companyFK: 0,
              }
            };
            
            setUser(appUser);
            setIsAuthenticated(true);
          } else {
            // If no user data available, clear expired tokens
            authService.clearExpiredTokens();
          }
        } else {
          // Token refresh failed, clear expired tokens
          authService.clearExpiredTokens();
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        authService.clearExpiredTokens();
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  // Set up periodic token refresh
  useEffect(() => {
    if (!isAuthenticated) return;

    // Add a small delay before starting the first check to prevent immediate checks after login
    const initialDelay = setTimeout(() => {
      // Check token every 5 minutes
      const interval = setInterval(async () => {
        try {
          const isValid = await authService.checkAndRefreshToken();
          if (!isValid) {
            handleTokenExpired();
          }
        } catch (error) {
          console.error('Token refresh failed:', error);
          handleTokenExpired();
        }
      }, 5 * 60 * 1000); // 5 minutes

      return () => clearInterval(interval);
    }, 1000); // 1 second delay

    return () => {
      clearTimeout(initialDelay);
    };
  }, [isAuthenticated]);

  // Set up simple heartbeat update on visibility change
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && isAuthenticated) {
        // Tab became visible - update heartbeat
        tokenService.updateHeartbeat();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated]);

  const handleTokenExpired = () => {
    if (isAuthenticated) {
      setShowLoginPopup(true);
    }
  };

  const handleLoginSuccess = (apiUser: any) => {
    // More robust role mapping with case-insensitive comparison
    let userType: 'admin' | 'hr' | 'employee' = 'employee'; // Default fallback
    
    const role = apiUser.role?.toLowerCase();
    
    if (role === 'admin') {
      userType = 'admin';
    } else if (role === 'hr') {
      userType = 'hr';
    } else if (role === 'employee') {
      userType = 'employee';
    } else {
      console.warn('Unknown role received:', apiUser.role, 'Defaulting to employee');
    }
    
    const appUser: AppUser = {
      type: userType,
      email: apiUser.username,
      name: apiUser.profile?.full_name || apiUser.username,
      staff_id: apiUser.staff_id,
      profile: apiUser.profile || {
        full_name: apiUser.username,
        departmentFK: 0,
        companyFK: 0,
      }
    };
    
    setUser(appUser);
    setIsAuthenticated(true);
    
    // Hide any session expired popup after successful login
    setShowLoginPopup(false);
    
    // Mark session as active after successful login
    tokenService.markSessionActive();
    
    // Always navigate to dashboard after successful login
    navigate('/dashboard', { replace: true });
  };

  const handleLogout = () => {
    authService.logout();
    setUser(null);
    setIsAuthenticated(false);
    setShowLoginPopup(false);
    navigate('/');
  };

  const handleLoginAgain = () => {
    // Reset authentication state
    setUser(null);
    setIsAuthenticated(false);
    setShowLoginPopup(false);
    
    // Clear all session data
    authService.clearExpiredTokens();
    tokenService.clearSession();
    
    // Navigate to login
    navigate('/', { replace: true });
  };

  const handleRefresh = async () => {
    try {
      if (authService.isAuthenticated()) {
        // Update heartbeat before refresh to maintain session
        tokenService.updateHeartbeat();
        // Reload the page
        window.location.reload();
      } else {
        // Session expired, show login popup
        handleTokenExpired();
      }
    } catch (error) {
      console.error('Refresh failed:', error);
      // If refresh fails, show login popup
      handleTokenExpired();
    }
  };

  return {
    user,
    isAuthenticated,
    isLoading,
    showLoginPopup,
    handleLoginSuccess,
    handleLogout,
    handleLoginAgain,
    handleRefresh,
    handleTokenExpired
  };
};

