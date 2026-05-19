import { apiService } from './api';
import { tokenService } from './token';
import type { LoginCredentials, LoginResponse, User } from '../types/auth';

// User-friendly error messages that align with backend responses
const getFriendlyErrorMessage = (error: string): string => {
  const errorMap: Record<string, string> = {
    'Missing fields': 'Please fill in all required fields',
    'Invalid credentials': 'Please check your username and password',
    'Employee can login only from registered device': 'You can only login from your registered device. Please contact your administrator if you need to register a new device.',
    'User not found': 'Account not found. Please check your username',
    'User is inactive': 'Your account has been deactivated. Please contact your administrator',
    'Token contained no recognizable user identification': 'Session expired. Please login again',
    'Network error. Please check your connection.': 'Unable to connect to the server. Please check your internet connection and try again'
  };

  return errorMap[error] || 'An unexpected error occurred. Please try again';
};

// Get device info using navigator.userAgent
const getDeviceInfo = (): string => {
  return navigator.userAgent;
};

export const authService = {
  // Login user
  async login(credentials: LoginCredentials): Promise<{ user: User; error?: never } | { user?: never; error: string }> {
    try {
      const deviceInfo = getDeviceInfo();
      
             const response = await apiService.post<LoginResponse>(
         '/login/',
         {
           username: credentials.username,
           password: credentials.password,
           device_info: deviceInfo,
         },
         false // Don't include auth header for login
       );

      if (response.error) {
        return { error: getFriendlyErrorMessage(response.error) };
      }

      if (!response.data) {
        return { error: 'Login failed. Please try again.' };
      }

      const { staff_id, username, role, profile, access, refresh } = response.data;

      // Save tokens to localStorage
      tokenService.saveTokens(access, refresh);

      // Create user object with profile information
      const user: User = {
        staff_id,
        username,
        role,
        profile,
      };

      // Save user data to localStorage
      tokenService.saveUserData({
        staff_id,
        username,
        role,
        profile,
        login_time: Date.now(),
      });

      return { user };
    } catch (error) {
      console.error('Login error:', error);
      return { error: 'Login failed. Please try again.' };
    }
  },

  // Logout user (explicit logout)
  logout(): void {
    tokenService.clearAll();
  },

  // Clear tokens due to expiration
  clearExpiredTokens(): void {
    tokenService.clearTokens();
  },

  // Check if user is authenticated (tokens only, not session)
  isAuthenticated(): boolean {
    return tokenService.isAuthenticated();
  },

  // Get current user from token and localStorage
  getCurrentUser(): User | null {
    if (!this.isAuthenticated()) {
      return null;
    }

    try {
      // First try to get user data from localStorage (includes profile)
      const storedUserData = tokenService.getUserData();
      if (storedUserData && storedUserData.profile) {
        return {
          staff_id: storedUserData.staff_id,
          username: storedUserData.username,
          role: storedUserData.role,
          profile: storedUserData.profile,
        };
      }

      // Fallback to JWT token if localStorage data is not available
      const accessToken = tokenService.getAccessToken();
      if (!accessToken) {
        return null;
      }

      // Decode the JWT token to get user info
      const payload = JSON.parse(atob(accessToken.split('.')[1]));
      
      // Handle case-insensitive role mapping
      const rawRole = payload.role || payload.user_type || 'employee';
      const normalizedRole = rawRole?.toLowerCase();
      
      const user: User = {
        staff_id: payload.staff_id || payload.user_id || 0,
        username: payload.username || payload.email || '',
        role: normalizedRole,
        profile: {
          full_name: '',
          departmentFK: 0,
          companyFK: 0,
        },
      };

      return user;
    } catch (error) {
      console.error('Error getting current user:', error);
      return null;
    }
  },

  // Refresh token (if needed for future use)
  async refreshToken(): Promise<boolean> {
    try {
      const refreshToken = tokenService.getRefreshToken();
      if (!refreshToken) {
        return false;
      }

             const response = await apiService.post<{ access: string }>(
         '/refresh-token/',
         { refresh: refreshToken },
         false
       );

      if (response.error || !response.data) {
        this.clearExpiredTokens();
        return false;
      }

      // Save new access token
      tokenService.saveTokens(response.data.access, refreshToken);
      return true;
    } catch (error) {
      console.error('Token refresh error:', error);
      this.clearExpiredTokens();
      return false;
    }
  },

  // Check and refresh token if needed
  async checkAndRefreshToken(): Promise<boolean> {
    // Check if token is expired first
    if (tokenService.isTokenExpired()) {
      // Try to refresh the token
      const refreshed = await this.refreshToken();
      if (!refreshed) {
        // If refresh fails, clear expired tokens
        this.clearExpiredTokens();
        return false;
      }
      return true;
    }

    // Check if access token is about to expire (within 5 minutes)
    const accessToken = tokenService.getAccessToken();
    if (!accessToken) {
      return false;
    }

    try {
      // Try to decode the token to check expiration
      const payload = JSON.parse(atob(accessToken.split('.')[1]));
      const currentTime = Math.floor(Date.now() / 1000);
      
      // If token expires in less than 5 minutes, refresh it
      if (payload.exp && payload.exp - currentTime < 300) {
        return await this.refreshToken();
      }
      
      return true;
    } catch (error) {
      console.error('Token validation error:', error);
      // If token is invalid, try to refresh
      return await this.refreshToken();
    }
  }
};
