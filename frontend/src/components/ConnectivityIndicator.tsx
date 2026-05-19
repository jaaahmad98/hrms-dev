import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useConnectivity } from '../hooks/useConnectivity';

export const ConnectivityIndicator: React.FC = () => {
  const { isOnline, connectionQuality } = useConnectivity();

  const getStatusInfo = () => {
    if (!isOnline || connectionQuality === 'offline') {
      return {
        icon: WifiOff,
        color: 'text-red-500',
        description: 'No internet connection'
      };
    }
    
    switch (connectionQuality) {
      case 'poor':
        return {
          icon: Wifi,
          color: 'text-red-500',
          description: 'Poor connection'
        };
      case 'low':
        return {
          icon: Wifi,
          color: 'text-yellow-500',
          description: 'Low connection'
        };
      case 'good':
        return {
          icon: Wifi,
          color: 'text-green-500',
          description: 'Good connection'
        };
      default:
        return {
          icon: Wifi,
          color: 'text-gray-500',
          description: 'Checking connection...'
        };
    }
  };

  const statusInfo = getStatusInfo();
  const Icon = statusInfo.icon;

  return (
    <div className="flex items-center">
      {/* WiFi Icon Only */}
      <div className="relative group">
        <Icon 
          className={`h-5 w-5 ${statusInfo.color} transition-colors duration-200`}
        />
        
        {/* Tooltip on hover */}
        <div className="hidden group-hover:block absolute top-full right-0 mt-1 p-2 bg-popover border rounded-md shadow-lg z-50 min-w-32">
          <div className="text-xs">
            <div className="font-medium">{statusInfo.description}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConnectivityIndicator;
