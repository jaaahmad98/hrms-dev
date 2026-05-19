interface TokenData {
  access: string;
  refresh: string;
  expires_at: number;
}

interface UserData {
  staff_id: number;
  username: string;
  role: string;
  profile: {
    full_name: string;
    departmentFK: number;
    companyFK: number;
  };
  login_time: number;
}

const TOKEN_KEY = 'hrms_tokens';
const USER_KEY = 'hrms_user';
const SESSION_KEY = 'hrms_session';
const TOKEN_LIFETIME = 8 * 60 * 60 * 1000; // 8 hours in milliseconds

export const tokenService = {
  // Save tokens to localStorage with 8-hour expiration
  saveTokens(access: string, refresh: string): void {
    const tokenData: TokenData = {
      access,
      refresh,
      expires_at: Date.now() + TOKEN_LIFETIME // 8 hours from now
    };
    localStorage.setItem(TOKEN_KEY, JSON.stringify(tokenData));
    
    // Mark session as active
    this.markSessionActive();
  },

  // Save user data to localStorage
  saveUserData(user: UserData): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  // Get access token from localStorage
  getAccessToken(): string | null {
    const tokenData = this.getTokenData();
    if (!tokenData) return null;

    // Check if token is expired
    if (Date.now() > tokenData.expires_at) {
      return null;
    }

    return tokenData.access;
  },

  // Get refresh token from localStorage
  getRefreshToken(): string | null {
    const tokenData = this.getTokenData();
    if (!tokenData) return null;

    // Check if token is expired
    if (Date.now() > tokenData.expires_at) {
      return null;
    }

    return tokenData.refresh;
  },

  // Get token data from localStorage
  getTokenData(): TokenData | null {
    try {
      const tokenData = localStorage.getItem(TOKEN_KEY);
      return tokenData ? JSON.parse(tokenData) : null;
    } catch (error) {
      console.error('Error parsing token data:', error);
      return null;
    }
  },

  // Check if user is authenticated
  isAuthenticated(): boolean {
    return this.getAccessToken() !== null;
  },

  // Get user data from localStorage
  getUserData(): UserData | null {
    try {
      const userData = localStorage.getItem(USER_KEY);
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.error('Error parsing user data:', error);
      this.clearUserData();
      return null;
    }
  },

  // Clear tokens from localStorage
  clearTokens(): void {
    localStorage.removeItem(TOKEN_KEY);
  },

  // Clear user data from localStorage
  clearUserData(): void {
    localStorage.removeItem(USER_KEY);
  },

  // Clear all authentication data
  clearAll(): void {
    this.clearTokens();
    this.clearUserData();
    this.clearSession();
  },

  // Check if token is expired
  isTokenExpired(): boolean {
    const tokenData = this.getTokenData();
    if (!tokenData) return true;
    return Date.now() > tokenData.expires_at;
  },

  // Get time until token expires (in milliseconds)
  getTimeUntilExpiry(): number {
    const tokenData = this.getTokenData();
    if (!tokenData) return 0;
    return Math.max(0, tokenData.expires_at - Date.now());
  },

  // Check if token will expire soon (within 5 minutes)
  isTokenExpiringSoon(): boolean {
    const timeUntilExpiry = this.getTimeUntilExpiry();
    return timeUntilExpiry > 0 && timeUntilExpiry < (5 * 60 * 1000); // 5 minutes
  },

  // Session management methods - simplified approach for refresh-friendly behavior
  markSessionActive(): void {
    const sessionData = {
      active: true,
      timestamp: Date.now(),
      lastHeartbeat: Date.now(),
      lastActivity: Date.now()
    };
    
    // Store in localStorage for persistence across refreshes
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
  },

  updateHeartbeat(): void {
    try {
      const sessionData = localStorage.getItem(SESSION_KEY);
      if (sessionData) {
        const session = JSON.parse(sessionData);
        session.lastHeartbeat = Date.now();
        session.lastActivity = Date.now();
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      }
    } catch (error) {
      console.error('Error updating heartbeat:', error);
    }
  },

  isSessionActive(): boolean {
    try {
      // Check session data in localStorage
      const sessionData = localStorage.getItem(SESSION_KEY);
      if (!sessionData) {
        return false;
      }

      const session = JSON.parse(sessionData);
      const now = Date.now();
      
      // Check if session is expired (more than 30 minutes of inactivity)
      const timeSinceLastHeartbeat = now - session.lastHeartbeat;
      if (timeSinceLastHeartbeat > 30 * 60 * 1000) { // 30 minutes
        this.clearSession();
        return false;
      }

      // Check if session is active
      if (session.active !== true) {
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error checking session:', error);
      return false;
    }
  },

  clearSession(): void {
    // Clear localStorage session data
    localStorage.removeItem(SESSION_KEY);
  },

  generateTabId(): string {
    return `tab_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  },

  generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
};
