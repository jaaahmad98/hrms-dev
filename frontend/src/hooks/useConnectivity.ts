import { useState, useEffect } from 'react';

export interface ConnectivityStatus {
  isOnline: boolean;
  connectionQuality: 'good' | 'low' | 'poor' | 'offline';
  lastChecked: Date | null;
}

export const useConnectivity = () => {
  const [status, setStatus] = useState<ConnectivityStatus>({
    isOnline: navigator.onLine,
    connectionQuality: 'offline',
    lastChecked: null,
  });

  // Test connection quality by measuring response time
  const testConnectionQuality = async (): Promise<'good' | 'low' | 'poor'> => {
    try {
      const startTime = performance.now();
      
      // Test with a small image request to measure latency
      await fetch('data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', {
        cache: 'no-cache',
        mode: 'no-cors'
      });
      
      const endTime = performance.now();
      const latency = endTime - startTime;
      
      // Determine quality based on latency
      if (latency < 100) return 'good';
      if (latency < 500) return 'low';
      return 'poor';
    } catch (error) {
      return 'poor';
    }
  };

  // Update connectivity status
  const updateStatus = async () => {
    const isOnline = navigator.onLine;
    let connectionQuality: 'good' | 'low' | 'poor' | 'offline' = 'offline';
    
    if (isOnline) {
      connectionQuality = await testConnectionQuality();
    }
    
    setStatus({
      isOnline,
      connectionQuality,
      lastChecked: new Date(),
    });
  };

  useEffect(() => {
    // Initial check
    updateStatus();

    // Listen for online/offline events
    const handleOnline = () => updateStatus();
    const handleOffline = () => updateStatus();

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Periodic quality check every 30 seconds when online
    const interval = setInterval(() => {
      if (navigator.onLine) {
        updateStatus();
      }
    }, 30000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  return {
    ...status,
    refresh: updateStatus,
  };
};
