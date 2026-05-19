import React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { MapPin, Settings, RefreshCw } from 'lucide-react';

interface LocationPermissionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onRequestPermission: () => void;
  onRefresh: () => void;
  isRequesting: boolean;
}

const LocationPermissionDialog: React.FC<LocationPermissionDialogProps> = ({
  isOpen,
  onClose,
  onRequestPermission,
  onRefresh,
  isRequesting
}) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center">
              <MapPin className="w-6 h-6 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <DialogTitle className="text-lg">Location Access Required</DialogTitle>
            </div>
          </div>
          <DialogDescription className="text-left space-y-3">
            <p>
              To use the clock in/out feature and view your work locations on the map, 
              we need access to your device's location.
            </p>
            <div className="bg-muted/50 rounded-lg p-4 space-y-2">
              <h4 className="font-medium text-sm text-foreground">Why we need location access:</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Verify you're at a valid work location</li>
                <li>• Show your position on the map</li>
                <li>• Enable accurate clock in/out functionality</li>
              </ul>
            </div>
            <p className="text-sm text-muted-foreground">
              Your location data is only used for attendance purposes and is not shared with third parties.
            </p>
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex flex-col sm:flex-row gap-3 mt-6">
          <Button
            onClick={onRequestPermission}
            disabled={isRequesting}
            className="flex-1 bg-primary hover:bg-primary/90"
          >
            {isRequesting ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Requesting...</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                <span>Allow Location Access</span>
              </div>
            )}
          </Button>
          
          <Button
            onClick={async () => {
              try {
                await onRefresh();
                // Close dialog if refresh is successful
                setTimeout(() => {
                  onClose();
                }, 1000);
              } catch (error) {
                console.error('Try again failed:', error);
              }
            }}
            variant="outline"
            className="flex-1"
            disabled={isRequesting}
          >
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4" />
              <span>Try Again</span>
            </div>
          </Button>
        </div>
        
        <div className="text-center">
          <Button
            onClick={onClose}
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground"
          >
            Continue without location
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default LocationPermissionDialog;
