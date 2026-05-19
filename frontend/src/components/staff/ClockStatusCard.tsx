import React from 'react';
import { Button } from '../ui/button';
import { LogIn, LogOut, CheckCircle } from 'lucide-react';

interface ClockStatusCardProps {
  isClockedIn: boolean;
  isClockLoading: boolean;
  isComplete: boolean;
  locationValidation: {
    isValid: boolean;
    nearestLocation?: { name: string; distance: number };
    error?: string;
  };
  onClockIn: () => void;
  onClockOut: () => void;
}

const ClockStatusCard: React.FC<ClockStatusCardProps> = ({
  isClockedIn,
  isClockLoading,
  isComplete,
  locationValidation,
  onClockIn,
  onClockOut
}) => {

  const getButtonContent = () => {
    if (isClockLoading) {
      return (
        <>
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          Processing...
        </>
      );
    }
    
    if (isComplete) {
      return (
        <>
          <CheckCircle className="w-4 h-4" />
          Complete
        </>
      );
    }
    
    if (isClockedIn) {
      return (
        <>
          <LogOut className="w-4 h-4" />
          Clock Out
        </>
      );
    }
    
    return (
      <>
        <LogIn className="w-4 h-4" />
        Clock In
      </>
    );
  };

  const isButtonDisabled = isClockLoading || isComplete || (!isClockedIn && !locationValidation.isValid);

  return (
    <Button
      onClick={isClockedIn ? onClockOut : onClockIn}
      disabled={isButtonDisabled}
      size="sm"
      className={`w-full sm:w-auto flex items-center justify-center gap-2 transition-all duration-200 ${
        isComplete
          ? 'bg-green-600 text-white cursor-not-allowed'
          : isClockedIn 
            ? 'bg-red-600 hover:bg-red-700 text-white' 
            : locationValidation.isValid 
              ? 'bg-green-600 hover:bg-green-700 text-white'
              : 'bg-gray-400 cursor-not-allowed text-gray-200'
      }`}
    >
      {getButtonContent()}
    </Button>
  );
};

export default ClockStatusCard;


