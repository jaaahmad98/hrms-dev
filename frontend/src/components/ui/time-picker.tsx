import React from 'react';
import { Button } from './button';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { Clock, ChevronUp, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

interface TimePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  error?: boolean;
}

export const TimePicker: React.FC<TimePickerProps> = ({
  value,
  onChange,
  placeholder = "Select time",
  className,
  disabled = false,
  error = false,
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  
  // Parse time value (HH:MM:SS or HH:MM)
  const parseTime = (timeStr: string) => {
    if (!timeStr) return { hours: 0, minutes: 0, period: 'AM' };
    
    const time = timeStr.replace(':00', ''); // Remove seconds
    const [hours, minutes] = time.split(':').map(Number);
    
    let period = 'AM';
    let displayHours = hours;
    
    if (hours >= 12) {
      period = 'PM';
      if (hours > 12) {
        displayHours = hours - 12;
      }
    }
    if (hours === 0) {
      displayHours = 12;
    }
    
    return { hours: displayHours, minutes, period };
  };

  const formatTime = (hours: number, minutes: number, period: string) => {
    let militaryHours = hours;
    
    if (period === 'PM' && hours !== 12) {
      militaryHours = hours + 12;
    } else if (period === 'AM' && hours === 12) {
      militaryHours = 0;
    }
    
    return `${militaryHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
  };

  const { hours, minutes, period } = parseTime(value);

  const handleHourChange = (newHour: number) => {
    onChange(formatTime(newHour, minutes, period));
  };

  const handleMinuteChange = (newMinute: number) => {
    onChange(formatTime(hours, newMinute, period));
  };

  const handlePeriodChange = (newPeriod: string) => {
    onChange(formatTime(hours, minutes, newPeriod));
  };

  const displayValue = value ? `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')} ${period}` : '';

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal",
            !value && "text-muted-foreground",
            error && "border-red-500 focus:ring-red-500",
            className
          )}
          disabled={disabled}
        >
          <Clock className="mr-2 h-4 w-4" />
          {displayValue || placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="p-3">
          <div className="flex items-center justify-center space-x-2">
            {/* Hours */}
            <div className="flex flex-col items-center">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => {
                  const newHour = hours === 12 ? 1 : hours + 1;
                  handleHourChange(newHour);
                }}
              >
                <ChevronUp className="h-4 w-4" />
              </Button>
              <div className="flex h-10 w-12 items-center justify-center rounded-md border bg-background text-lg font-semibold">
                {hours.toString().padStart(2, '0')}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => {
                  const newHour = hours === 1 ? 12 : hours - 1;
                  handleHourChange(newHour);
                }}
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>

            <div className="text-lg font-semibold">:</div>

            {/* Minutes */}
            <div className="flex flex-col items-center">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => {
                  const newMinute = minutes === 59 ? 0 : minutes + 1;
                  handleMinuteChange(newMinute);
                }}
              >
                <ChevronUp className="h-4 w-4" />
              </Button>
              <div className="flex h-10 w-12 items-center justify-center rounded-md border bg-background text-lg font-semibold">
                {minutes.toString().padStart(2, '0')}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => {
                  const newMinute = minutes === 0 ? 59 : minutes - 1;
                  handleMinuteChange(newMinute);
                }}
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>

            {/* AM/PM */}
            <div className="flex flex-col items-center">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => handlePeriodChange(period === 'AM' ? 'PM' : 'AM')}
              >
                <ChevronUp className="h-4 w-4" />
              </Button>
              <div className="flex h-10 w-12 items-center justify-center rounded-md border bg-background text-sm font-semibold">
                {period}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => handlePeriodChange(period === 'AM' ? 'PM' : 'AM')}
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Quick time presets */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            {['09:00 AM', '12:00 PM', '05:00 PM'].map((preset) => {
              const presetTime = preset === '09:00 AM' ? '09:00:00' : 
                               preset === '12:00 PM' ? '12:00:00' : '17:00:00';
              return (
                <Button
                  key={preset}
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => {
                    onChange(presetTime);
                    setIsOpen(false);
                  }}
                >
                  {preset}
                </Button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
