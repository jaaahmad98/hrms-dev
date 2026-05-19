import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { User, Edit } from 'lucide-react';
import type { ExtendedProfile } from '../../types/profileExtended';

interface BasicInfoTabProps {
  profile: ExtendedProfile;
  onEdit: () => void;
  isLoading?: boolean;
}

const BasicInfoTab: React.FC<BasicInfoTabProps> = ({
  profile,
  onEdit,
  isLoading = false
}) => {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(4)].map((_, index) => (
          <Card key={index}>
            <CardHeader>
              <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[...Array(6)].map((_, index) => (
                  <div key={index} className="space-y-2">
                    <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                    <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Profile Overview Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Profile Overview
            </CardTitle>
            <Button onClick={onEdit} className="flex items-center gap-2" size="sm">
              <Edit className="w-4 h-4" />
              <span className="hidden sm:inline">Edit Profile</span>
              <span className="sm:hidden">Edit</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Full Name</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100 break-words">{profile.full_name || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Position</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100 break-words">{profile.position || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Email</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100 break-words">{profile.email || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Phone</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.phone_number || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Gender</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.gender || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Date of Birth</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.date_of_birth || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Date of Joining</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.date_of_joining || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Department</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.department_info?.department_name || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Company</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.department_info?.company_name || 'Not specified'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Personal Information */}
      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">IC Number</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.ic_number || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Race</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.race || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Religion</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.religion || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Marital Status</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.marital_status || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Nationality</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.nationality || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Place of Birth</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.place_of_birth || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Father's Name</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.father_name || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Father's Occupation</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.father_occupation || 'Not specified'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Address Information */}
      <Card>
        <CardHeader>
          <CardTitle>Address Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Current Address</label>
            <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100 break-words">
              {[profile.current_address1, profile.current_address2, profile.current_address3]
                .filter(Boolean)
                .join(', ') || 'Not specified'}
            </p>
          </div>
          <div>
            <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Mailing Address</label>
            <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100 break-words">
              {[profile.mailing_address1, profile.mailing_address2, profile.mailing_address3]
                .filter(Boolean)
                .join(', ') || 'Not specified'}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Employment Information */}
      <Card>
        <CardHeader>
          <CardTitle>Employment Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">KWSP Number</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.kwsp_number || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">SOCSO Number</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.socso_number || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Bank Name</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.bank_name || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Bank Account</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.bank_account_number || 'Not specified'}</p>
            </div>
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Home Phone</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.home_phone || 'Not specified'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Health Information */}
      <Card>
        <CardHeader>
          <CardTitle>Health Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Health Status</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.health_status || 'Not specified'}</p>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Health Description</label>
              <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.health_description || 'Not specified'}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default BasicInfoTab;









