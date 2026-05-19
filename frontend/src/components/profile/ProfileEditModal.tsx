import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Textarea } from '../ui/textarea';
import { DatePicker } from '../ui/date-picker';
import { Checkbox } from '../ui/checkbox';
import { toast } from 'sonner';
import { profileService } from '../../services/profile';
import type { ExtendedProfile } from '../../types/profileExtended';

interface ProfileEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  profile: ExtendedProfile;
}

const ProfileEditModal: React.FC<ProfileEditModalProps> = ({
  isOpen,
  onClose,
  onSave,
  profile
}) => {
  const [formData, setFormData] = useState({
    full_name: '',
    gender: '',
    position: '',
    email: '',
    phone_number: '',
    home_phone: '',
    current_address1: '',
    current_address2: '',
    current_address3: '',
    mailing_address1: '',
    mailing_address2: '',
    mailing_address3: '',
    race: '',
    marital_status: '',
    date_of_birth: '',
    place_of_birth: '',
    nationality: '',
    religion: '',
    ic_number: '',
    kwsp_number: '',
    socso_number: '',
    father_name: '',
    father_occupation: '',
    health_status: '',
    health_description: '',
    date_of_joining: '',
    bank_name: '',
    bank_account_number: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [useSameAsCurrent, setUseSameAsCurrent] = useState(false);

  useEffect(() => {
    if (isOpen && profile) {
      setFormData({
        full_name: profile.full_name || '',
        gender: profile.gender || '',
        position: profile.position || '',
        email: profile.email || '',
        phone_number: profile.phone_number || '',
        home_phone: profile.home_phone || '',
        current_address1: profile.current_address1 || '',
        current_address2: profile.current_address2 || '',
        current_address3: profile.current_address3 || '',
        mailing_address1: profile.mailing_address1 || '',
        mailing_address2: profile.mailing_address2 || '',
        mailing_address3: profile.mailing_address3 || '',
        race: profile.race || '',
        marital_status: profile.marital_status || '',
        date_of_birth: profile.date_of_birth || '',
        place_of_birth: profile.place_of_birth || '',
        nationality: profile.nationality || '',
        religion: profile.religion || '',
        ic_number: profile.ic_number || '',
        kwsp_number: profile.kwsp_number || '',
        socso_number: profile.socso_number || '',
        father_name: profile.father_name || '',
        father_occupation: profile.father_occupation || '',
        health_status: profile.health_status || '',
        health_description: profile.health_description || '',
        date_of_joining: profile.date_of_joining || '',
        bank_name: profile.bank_name || '',
        bank_account_number: profile.bank_account_number || ''
      });
      setErrors({});
      setUseSameAsCurrent(false);
    }
  }, [isOpen, profile]);

  // Handle checkbox change for "Same as Current Address"
  useEffect(() => {
    if (useSameAsCurrent) {
      setFormData(prev => ({
        ...prev,
        mailing_address1: prev.current_address1,
        mailing_address2: prev.current_address2,
        mailing_address3: prev.current_address3
      }));
    }
  }, [useSameAsCurrent]);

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

    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (formData.phone_number && !/^[\+]?[0-9\s\-\(\)]+$/.test(formData.phone_number)) {
      newErrors.phone_number = 'Please enter a valid phone number';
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
      const updateData = {
        full_name: formData.full_name,
        gender: formData.gender || undefined,
        position: formData.position || undefined,
        email: formData.email || undefined,
        phone_number: formData.phone_number || undefined,
        home_phone: formData.home_phone || undefined,
        current_address1: formData.current_address1 || undefined,
        current_address2: formData.current_address2 || undefined,
        current_address3: formData.current_address3 || undefined,
        mailing_address1: formData.mailing_address1 || undefined,
        mailing_address2: formData.mailing_address2 || undefined,
        mailing_address3: formData.mailing_address3 || undefined,
        race: formData.race || undefined,
        marital_status: formData.marital_status || undefined,
        date_of_birth: formData.date_of_birth || undefined,
        place_of_birth: formData.place_of_birth || undefined,
        nationality: formData.nationality || undefined,
        religion: formData.religion || undefined,
        ic_number: formData.ic_number || undefined,
        kwsp_number: formData.kwsp_number || undefined,
        socso_number: formData.socso_number || undefined,
        father_name: formData.father_name || undefined,
        father_occupation: formData.father_occupation || undefined,
        health_status: formData.health_status || undefined,
        health_description: formData.health_description || undefined,
        date_of_joining: formData.date_of_joining || undefined,
        bank_name: formData.bank_name || undefined,
        bank_account_number: formData.bank_account_number || undefined
      };

      const result = await profileService.updateProfile(profile.id, updateData);
      
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Profile updated successfully');
        onSave();
        onClose();
      }
    } catch (error) {
      console.error('Profile update error:', error);
      toast.error('Failed to update profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Profile Information</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Personal Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Personal Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => handleInputChange('full_name', e.target.value)}
                  placeholder="Enter full name"
                  className={errors.full_name ? 'border-red-500' : ''}
                />
                {errors.full_name && (
                  <p className="text-sm text-red-500">{errors.full_name}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="gender">Gender</Label>
                <Select value={formData.gender} onValueChange={(value) => handleInputChange('gender', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="position">Position</Label>
                <Input
                  id="position"
                  value={formData.position}
                  onChange={(e) => handleInputChange('position', e.target.value)}
                  placeholder="Enter position"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  placeholder="Enter email"
                  className={errors.email ? 'border-red-500' : ''}
                />
                {errors.email && (
                  <p className="text-sm text-red-500">{errors.email}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone_number">Phone Number</Label>
                <Input
                  id="phone_number"
                  value={formData.phone_number}
                  onChange={(e) => handleInputChange('phone_number', e.target.value)}
                  placeholder="Enter phone number"
                  className={errors.phone_number ? 'border-red-500' : ''}
                />
                {errors.phone_number && (
                  <p className="text-sm text-red-500">{errors.phone_number}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="home_phone">Home Phone</Label>
                <Input
                  id="home_phone"
                  value={formData.home_phone}
                  onChange={(e) => handleInputChange('home_phone', e.target.value)}
                  placeholder="Enter home phone"
                />
              </div>

              <div className="space-y-2">
                <DatePicker
                  id="date_of_birth"
                  label="Date of Birth"
                  value={formData.date_of_birth}
                  onChange={(value) => handleInputChange('date_of_birth', value)}
                  placeholder="Select date of birth"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="place_of_birth">Place of Birth</Label>
                <Input
                  id="place_of_birth"
                  value={formData.place_of_birth}
                  onChange={(e) => handleInputChange('place_of_birth', e.target.value)}
                  placeholder="Enter place of birth"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="race">Race</Label>
                <Input
                  id="race"
                  value={formData.race}
                  onChange={(e) => handleInputChange('race', e.target.value)}
                  placeholder="Enter race"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="religion">Religion</Label>
                <Input
                  id="religion"
                  value={formData.religion}
                  onChange={(e) => handleInputChange('religion', e.target.value)}
                  placeholder="Enter religion"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="marital_status">Marital Status</Label>
                <Select value={formData.marital_status} onValueChange={(value) => handleInputChange('marital_status', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select marital status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Single">Single</SelectItem>
                    <SelectItem value="Married">Married</SelectItem>
                    <SelectItem value="Divorced">Divorced</SelectItem>
                    <SelectItem value="Widowed">Widowed</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="nationality">Nationality</Label>
                <Input
                  id="nationality"
                  value={formData.nationality}
                  onChange={(e) => handleInputChange('nationality', e.target.value)}
                  placeholder="Enter nationality"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ic_number">IC Number</Label>
                <Input
                  id="ic_number"
                  value={formData.ic_number}
                  onChange={(e) => handleInputChange('ic_number', e.target.value)}
                  placeholder="Enter IC number"
                />
              </div>
            </div>
          </div>

          {/* Address Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Address Information</h3>
            <div className="space-y-4">
              <div>
                <h4 className="text-md font-medium text-gray-700 dark:text-gray-300 mb-2">Current Address</h4>
                <div className="grid grid-cols-1 gap-2">
                  <Input
                    value={formData.current_address1}
                    onChange={(e) => handleInputChange('current_address1', e.target.value)}
                    placeholder="Address Line 1"
                  />
                  <Input
                    value={formData.current_address2}
                    onChange={(e) => handleInputChange('current_address2', e.target.value)}
                    placeholder="Address Line 2"
                  />
                  <Input
                    value={formData.current_address3}
                    onChange={(e) => handleInputChange('current_address3', e.target.value)}
                    placeholder="Address Line 3"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2">
                  <h4 className="text-md font-medium text-gray-700 dark:text-gray-300">Mailing Address</h4>
                </div>
                
                {/* Checkbox for "Same as Current Address" */}
                <div className="flex items-center space-x-2 mb-3">
                  <Checkbox
                    id="same-as-current"
                    checked={useSameAsCurrent}
                    onCheckedChange={(checked) => setUseSameAsCurrent(checked as boolean)}
                  />
                  <Label 
                    htmlFor="same-as-current" 
                    className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer"
                  >
                    Same as Current Address
                  </Label>
                </div>
                
                <div className="grid grid-cols-1 gap-2">
                  <Input
                    value={formData.mailing_address1}
                    onChange={(e) => handleInputChange('mailing_address1', e.target.value)}
                    placeholder="Address Line 1"
                    disabled={useSameAsCurrent}
                    className={useSameAsCurrent ? "bg-gray-100 dark:bg-gray-800" : ""}
                  />
                  <Input
                    value={formData.mailing_address2}
                    onChange={(e) => handleInputChange('mailing_address2', e.target.value)}
                    placeholder="Address Line 2"
                    disabled={useSameAsCurrent}
                    className={useSameAsCurrent ? "bg-gray-100 dark:bg-gray-800" : ""}
                  />
                  <Input
                    value={formData.mailing_address3}
                    onChange={(e) => handleInputChange('mailing_address3', e.target.value)}
                    placeholder="Address Line 3"
                    disabled={useSameAsCurrent}
                    className={useSameAsCurrent ? "bg-gray-100 dark:bg-gray-800" : ""}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Employment Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Employment Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <DatePicker
                  id="date_of_joining"
                  label="Date of Joining"
                  value={formData.date_of_joining}
                  onChange={(value) => handleInputChange('date_of_joining', value)}
                  placeholder="Select date of joining"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="kwsp_number">KWSP Number</Label>
                <Input
                  id="kwsp_number"
                  value={formData.kwsp_number}
                  onChange={(e) => handleInputChange('kwsp_number', e.target.value)}
                  placeholder="Enter KWSP number"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="socso_number">SOCSO Number</Label>
                <Input
                  id="socso_number"
                  value={formData.socso_number}
                  onChange={(e) => handleInputChange('socso_number', e.target.value)}
                  placeholder="Enter SOCSO number"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bank_name">Bank Name</Label>
                <Input
                  id="bank_name"
                  value={formData.bank_name}
                  onChange={(e) => handleInputChange('bank_name', e.target.value)}
                  placeholder="Enter bank name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bank_account_number">Bank Account Number</Label>
                <Input
                  id="bank_account_number"
                  value={formData.bank_account_number}
                  onChange={(e) => handleInputChange('bank_account_number', e.target.value)}
                  placeholder="Enter bank account number"
                />
              </div>
            </div>
          </div>

          {/* Family Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Family Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="father_name">Father's Name</Label>
                <Input
                  id="father_name"
                  value={formData.father_name}
                  onChange={(e) => handleInputChange('father_name', e.target.value)}
                  placeholder="Enter father's name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="father_occupation">Father's Occupation</Label>
                <Input
                  id="father_occupation"
                  value={formData.father_occupation}
                  onChange={(e) => handleInputChange('father_occupation', e.target.value)}
                  placeholder="Enter father's occupation"
                />
              </div>
            </div>
          </div>

          {/* Health Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Health Information</h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="health_status">Health Status</Label>
                <Select value={formData.health_status} onValueChange={(value) => handleInputChange('health_status', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select health status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Excellent">Excellent</SelectItem>
                    <SelectItem value="Good">Good</SelectItem>
                    <SelectItem value="Fair">Fair</SelectItem>
                    <SelectItem value="Poor">Poor</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="health_description">Health Description</Label>
                <Textarea
                  id="health_description"
                  value={formData.health_description}
                  onChange={(e) => handleInputChange('health_description', e.target.value)}
                  placeholder="Enter health description"
                  rows={3}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Updating...' : 'Update Profile'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileEditModal;
