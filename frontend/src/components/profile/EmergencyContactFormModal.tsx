import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { toast } from 'sonner';
import { emergencyContactService } from '../../services/profileExtended';
import type { EmergencyContact, CreateEmergencyContactRequest, UpdateEmergencyContactRequest } from '../../types/profileExtended';

interface EmergencyContactFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  emergencyContact?: EmergencyContact | null;
  profileId: number;
}

const EmergencyContactFormModal: React.FC<EmergencyContactFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  emergencyContact,
  profileId
}) => {
  const [formData, setFormData] = useState({
    contact_name: '',
    contact_relationship: '',
    contact_phone: '',
    contact_address1: '',
    contact_address2: '',
    contact_address3: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (emergencyContact) {
        // Edit mode
        setFormData({
          contact_name: emergencyContact.contact_name,
          contact_relationship: emergencyContact.contact_relationship,
          contact_phone: emergencyContact.contact_phone,
          contact_address1: emergencyContact.contact_address1,
          contact_address2: emergencyContact.contact_address2,
          contact_address3: emergencyContact.contact_address3
        });
      } else {
        // Create mode
        setFormData({
          contact_name: '',
          contact_relationship: '',
          contact_phone: '',
          contact_address1: '',
          contact_address2: '',
          contact_address3: ''
        });
      }
      setErrors({});
    }
  }, [isOpen, emergencyContact]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.contact_name.trim()) {
      newErrors.contact_name = 'Contact name is required';
    }

    if (!formData.contact_relationship.trim()) {
      newErrors.contact_relationship = 'Relationship is required';
    }

    if (!formData.contact_phone.trim()) {
      newErrors.contact_phone = 'Phone number is required';
    }

    if (!formData.contact_address1.trim()) {
      newErrors.contact_address1 = 'Address is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (emergencyContact) {
        // Update existing emergency contact
        const updateData: UpdateEmergencyContactRequest = {
          contact_name: formData.contact_name,
          contact_relationship: formData.contact_relationship,
          contact_phone: formData.contact_phone,
          contact_address1: formData.contact_address1,
          contact_address2: formData.contact_address2,
          contact_address3: formData.contact_address3
        };

        const result = await emergencyContactService.updateEmergencyContact(emergencyContact.id, updateData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Emergency contact updated successfully');
          onSave();
          onClose();
        }
      } else {
        // Create new emergency contact
        const createData: CreateEmergencyContactRequest = {
          profileFK: profileId,
          contact_name: formData.contact_name,
          contact_relationship: formData.contact_relationship,
          contact_phone: formData.contact_phone,
          contact_address1: formData.contact_address1,
          contact_address2: formData.contact_address2,
          contact_address3: formData.contact_address3
        };

        const result = await emergencyContactService.createEmergencyContact(createData);
        
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Emergency contact created successfully');
          onSave();
          onClose();
        }
      }
    } catch (error) {
      console.error('Emergency contact form error:', error);
      toast.error('Failed to save emergency contact');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {emergencyContact ? 'Edit Emergency Contact' : 'Add Emergency Contact'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="contact_name">Contact Name</Label>
            <Input
              id="contact_name"
              value={formData.contact_name}
              onChange={(e) => handleInputChange('contact_name', e.target.value)}
              placeholder="Enter contact name"
              className={errors.contact_name ? 'border-red-500' : ''}
            />
            {errors.contact_name && (
              <p className="text-sm text-red-500">{errors.contact_name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact_relationship">Relationship</Label>
            <Input
              id="contact_relationship"
              value={formData.contact_relationship}
              onChange={(e) => handleInputChange('contact_relationship', e.target.value)}
              placeholder="e.g., Father, Mother, Spouse"
              className={errors.contact_relationship ? 'border-red-500' : ''}
            />
            {errors.contact_relationship && (
              <p className="text-sm text-red-500">{errors.contact_relationship}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact_phone">Phone Number</Label>
            <Input
              id="contact_phone"
              value={formData.contact_phone}
              onChange={(e) => handleInputChange('contact_phone', e.target.value)}
              placeholder="Enter phone number"
              className={errors.contact_phone ? 'border-red-500' : ''}
            />
            {errors.contact_phone && (
              <p className="text-sm text-red-500">{errors.contact_phone}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact_address1">Address Line 1</Label>
            <Input
              id="contact_address1"
              value={formData.contact_address1}
              onChange={(e) => handleInputChange('contact_address1', e.target.value)}
              placeholder="Street address"
              className={errors.contact_address1 ? 'border-red-500' : ''}
            />
            {errors.contact_address1 && (
              <p className="text-sm text-red-500">{errors.contact_address1}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact_address2">Address Line 2</Label>
            <Input
              id="contact_address2"
              value={formData.contact_address2}
              onChange={(e) => handleInputChange('contact_address2', e.target.value)}
              placeholder="Apartment, suite, etc."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact_address3">Address Line 3</Label>
            <Input
              id="contact_address3"
              value={formData.contact_address3}
              onChange={(e) => handleInputChange('contact_address3', e.target.value)}
              placeholder="City, state, postal code"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : (emergencyContact ? 'Update' : 'Create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EmergencyContactFormModal;









