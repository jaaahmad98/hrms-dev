import { useState, useEffect } from 'react';

export const useThemeReady = () => {
  const [isThemeReady, setIsThemeReady] = useState(false);

  useEffect(() => {
    const checkThemeReady = () => {
      const root = document.documentElement;
      const isPreInitialized = root.getAttribute('data-theme-initialized') === 'true';
      
      if (isPreInitialized) {
        setIsThemeReady(true);
      } else {
        // Fallback: wait a bit for theme to initialize
        setTimeout(() => setIsThemeReady(true), 100);
      }
    };

    checkThemeReady();
  }, []);

  // Add loaded class to body when theme is ready
  useEffect(() => {
    if (isThemeReady) {
      document.body.classList.add('loaded');
    }
  }, [isThemeReady]);

  return isThemeReady;
};










