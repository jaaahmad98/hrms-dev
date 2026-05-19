import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { positionService } from '../../services/position';
import type { Position } from '../../types/position';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface PositionSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (positionId: number, positionName: string) => Promise<void>;
  companyId: number | null | undefined;
  currentPositionId?: number | null;
  currentPosition?: string | null;
}

const PositionSelectionModal: React.FC<PositionSelectionModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  companyId,
  currentPositionId,
  currentPosition
}) => {
  const [positions, setPositions] = useState<Position[]>([]);
  const [selectedPositionId, setSelectedPositionId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Helper function to get display name for position
  const getDisplayName = (position: Position): string => {
    if (position.description) {
      return `${position.position_name} - ${position.description}`;
    }
    return `${position.position_name} (#${position.position_id || position.id})`;
  };

  useEffect(() => {
    if (isOpen && companyId) {
      loadPositions();
    }
  }, [isOpen, companyId]);

  useEffect(() => {
    if (isOpen) {
      if (currentPositionId) {
        setSelectedPositionId(currentPositionId);
      } else if (currentPosition) {
        // Fallback: try to find position by name
        const found = positions.find(p => p.position_name === currentPosition);
        if (found) {
          setSelectedPositionId(found.position_id || found.id);
        } else {
          setSelectedPositionId(null);
        }
      } else {
        setSelectedPositionId(null);
      }
    }
  }, [isOpen, currentPositionId, currentPosition, positions]);

  const loadPositions = async () => {
    if (!companyId) return;
    
    setIsLoading(true);
    try {
      const result = await positionService.listPositionsByCompany(companyId);
      if (result.error) {
        toast.error(result.error);
      } else if (result.positions) {
        setPositions(result.positions);
      }
    } catch (error) {
      console.error('Load positions error:', error);
      toast.error('Failed to load positions');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPositionId) {
      toast.error('Please select a position');
      return;
    }

    const selectedPosition = positions.find(p => (p.position_id || p.id) === selectedPositionId);
    if (!selectedPosition) {
      toast.error('Selected position not found');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSelect(selectedPositionId, selectedPosition.position_name);
      onClose();
      setSelectedPositionId(null);
    } catch (error) {
      console.error('Select position error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
      setSelectedPositionId(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Select Position</DialogTitle>
          <DialogDescription>
            Choose a position from the available positions for this company.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : positions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No positions available for this company.
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {positions.map((position) => {
                const positionId = position.position_id || position.id;
                const isSelected = selectedPositionId === positionId;
                return (
                  <label
                    key={positionId}
                    className={`flex items-center space-x-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:bg-accent'
                    }`}
                  >
                    <input
                      type="radio"
                      name="position"
                      value={positionId}
                      checked={isSelected}
                      onChange={() => setSelectedPositionId(positionId)}
                      className="w-4 h-4 text-primary"
                    />
                    <div className="flex-1">
                      <div className="font-medium">{getDisplayName(position)}</div>
                      <div className="text-sm text-muted-foreground">
                        ID: {positionId}
                        {position.description && (
                          <span className="ml-2">• {position.description}</span>
                        )}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || !selectedPositionId || positions.length === 0}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              'Save'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PositionSelectionModal;

