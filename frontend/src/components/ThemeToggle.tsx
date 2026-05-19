import React from 'react';
import { Button } from './ui/button';
import { useTheme } from './theme-provider';

export const ThemeToggle: React.FC = () => {
  const { theme, setTheme, isTransitioning } = useTheme();

  const toggleTheme = () => {
    if (isTransitioning) return; // Prevent multiple rapid clicks
    
    if (theme === 'light') {
      setTheme('dark');
    } else {
      setTheme('light');
    }
  };

  const SunIcon = () => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );

  const MoonIcon = () => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );

  const getThemeIcon = () => {
    return theme === 'light' ? <SunIcon /> : <MoonIcon />;
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={toggleTheme}
      disabled={isTransitioning}
      className={`flex items-center justify-center theme-transition ${
        isTransitioning ? 'opacity-50 cursor-not-allowed' : ''
      }`}
    >
      {getThemeIcon()}
    </Button>
  );
};

export default ThemeToggle;
