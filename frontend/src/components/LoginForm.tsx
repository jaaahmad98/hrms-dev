import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../services/auth';
import ThemeToggle from './ThemeToggle';
import type { User } from '../types/auth';

interface LoginFormProps {
  onLoginSuccess: (user: User) => void;
}

/* [ORIGINAL - DO NOT DELETE YET]
const SYSTEM_NAME = 'HRMS';
const SYSTEM_TAGLINE = 'Human Resource Management System';
*/
// [MODIFIED] -> Updated via product rename request for branding
const SYSTEM_NAME = 'MyWorkForce';
const SYSTEM_TAGLINE = 'MyWorkForce Management System';
// Reason: ensure login header uses the new system name.

export const LoginForm: React.FC<LoginFormProps> = ({ onLoginSuccess }) => {
  const [credentials, setCredentials] = useState({
    username: '',
    password: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleInputChange = (field: 'username' | 'password', value: string) => {
    setCredentials(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    // Basic validation
    if (!credentials.username || !credentials.password) {
      toast.error('Please fill in all fields');
      setIsLoading(false);
      return;
    }

    try {
      // Call the real API
      const result = await authService.login(credentials);
      
      if (result.error) {
        toast.error(result.error);
      } else if (result.user) {
        toast.success('Login successful!');
        onLoginSuccess(result.user);
      }
    } catch (err) {
      toast.error('Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };



  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-background to-muted">
      {/* Header with theme toggle */}
      <header className="flex h-12 sm:h-16 items-center justify-end px-3 sm:px-4">
        <ThemeToggle />
      </header>

      {/* Login form */}
      <div className="flex-1 flex items-center justify-center p-3 sm:p-4 lg:p-6">
        <div className="w-full max-w-sm sm:max-w-md lg:max-w-lg">
          <Card className="shadow-xl border-0 bg-card/80 backdrop-blur-sm">
            <CardHeader className="text-center space-y-2 p-4 sm:p-6">
              <CardTitle className="text-xl sm:text-2xl lg:text-3xl font-bold text-card-foreground">
                {SYSTEM_NAME} Login
              </CardTitle>
              <CardDescription className="text-sm sm:text-base text-muted-foreground">
                {SYSTEM_TAGLINE}
              </CardDescription>
            </CardHeader>

                    <CardContent className="p-4 sm:p-6">
            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-sm sm:text-base text-foreground">
                  Username
                </Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="Enter your username"
                  value={credentials.username}
                  onChange={(e) => handleInputChange('username', e.target.value)}
                  className="w-full h-10 sm:h-11"
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm sm:text-base text-foreground">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={credentials.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    className="w-full h-10 sm:h-11 pr-10"
                    disabled={isLoading}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-2 sm:px-3 py-2 hover:bg-transparent"
                    onClick={togglePasswordVisibility}
                    disabled={isLoading}
                  >
                    {showPassword ? (
                      <EyeOff className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-10 sm:h-11 text-sm sm:text-base"
                disabled={isLoading}
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs sm:text-sm">Signing in...</span>
                  </div>
                ) : (
                  'Sign In'
                )}
              </Button>
            </form>
          </CardContent>

            <CardFooter className="flex flex-col space-y-2 text-center p-4 sm:p-6">
              <Button variant="ghost" size="sm" className="text-xs sm:text-sm text-muted-foreground hover:text-foreground h-8 sm:h-9">
                Forgot Password?
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;
