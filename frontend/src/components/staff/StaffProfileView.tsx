import React, { useState } from 'react';
import { Button } from '../ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { PageHeader } from '../ui/page-header';
import { User, Download, Heart, Phone, Users, GraduationCap, Briefcase, Activity, Lock } from 'lucide-react';
import type { ExtendedProfile } from '../../types/profileExtended';
import { exportUserProfileToPDF } from '../../utils/exportUtils';
import PasswordChangeModal from '../profile/PasswordChangeModal';
import BasicInfoTab from './BasicInfoTab';
import SpouseInfoTab from './SpouseInfoTab';
import EmergencyContactTab from './EmergencyContactTab';
import ChildrenInfoTab from './ChildrenInfoTab';
import EducationInfoTab from './EducationInfoTab';
import WorkExperienceTab from './WorkExperienceTab';
import CocurricularTab from './CocurricularTab';

interface StaffProfileViewProps {
  profile: ExtendedProfile;
  onEdit: () => void;
  onAddSpouse?: () => void;
  onEditSpouse?: (spouse: any) => void;
  onDeleteSpouse?: (spouse: any) => void;
  onAddEmergencyContact?: () => void;
  onEditEmergencyContact?: (contact: any) => void;
  onDeleteEmergencyContact?: (contact: any) => void;
  onAddChild?: () => void;
  onEditChild?: (child: any) => void;
  onDeleteChild?: (child: any) => void;
  onAddEducation?: () => void;
  onEditEducation?: (education: any) => void;
  onDeleteEducation?: (education: any) => void;
  onAddWorkExperience?: () => void;
  onEditWorkExperience?: (work: any) => void;
  onDeleteWorkExperience?: (work: any) => void;
  onAddCocurricular?: () => void;
  onEditCocurricular?: (activity: any) => void;
  onDeleteCocurricular?: (activity: any) => void;
  onTabChange?: (tab: string) => void;
  tabLoading?: boolean;
  isLoading?: boolean;
  // Password change props
  passwordData?: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  };
  setPasswordData?: (data: any) => void;
  showPasswords?: {
    current: boolean;
    new: boolean;
    confirm: boolean;
  };
  togglePasswordVisibility?: (field: 'current' | 'new' | 'confirm') => void;
  passwordErrors?: Record<string, string>;
  isChangingPassword?: boolean;
  handlePasswordChange?: () => Promise<boolean>;
  onOpenPasswordModal?: () => void;
  isPasswordModalOpen?: boolean;
  onClosePasswordModal?: () => void;
}

const StaffProfileView: React.FC<StaffProfileViewProps> = ({
  profile,
  onEdit,
  onAddSpouse,
  onEditSpouse,
  onDeleteSpouse,
  onAddEmergencyContact,
  onEditEmergencyContact,
  onDeleteEmergencyContact,
  onAddChild,
  onEditChild,
  onDeleteChild,
  onAddEducation,
  onEditEducation,
  onDeleteEducation,
  onAddWorkExperience,
  onEditWorkExperience,
  onDeleteWorkExperience,
  onAddCocurricular,
  onEditCocurricular,
  onDeleteCocurricular,
  onTabChange,
  tabLoading = false,
  isLoading = false,
  // Password change props
  passwordData,
  setPasswordData,
  showPasswords,
  togglePasswordVisibility,
  passwordErrors,
  isChangingPassword,
  handlePasswordChange,
  onOpenPasswordModal,
  isPasswordModalOpen = false,
  onClosePasswordModal
}) => {
  const [activeTab, setActiveTab] = useState('basic');

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (onTabChange) {
      onTabChange(tab);
    }
  };

  const handleExportProfile = () => {
    try {
      exportUserProfileToPDF(profile);
    } catch (error) {
      console.error('Export error:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between gap-4">
          <div className="h-8 w-20 bg-muted animate-pulse rounded"></div>
          <div className="h-8 w-20 bg-muted animate-pulse rounded"></div>
        </div>

        {/* User Info Skeleton */}
        <div className="flex flex-col items-center text-center gap-2 py-4">
          <div className="w-12 h-12 sm:w-14 sm:h-14 bg-muted animate-pulse rounded-full"></div>
          <div className="space-y-2">
            <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
            <div className="h-4 w-24 bg-muted animate-pulse rounded"></div>
          </div>
        </div>

        {/* Tabs Skeleton */}
        <div className="space-y-4">
          {/* Tabs List Skeleton */}
          <div className="grid w-full grid-cols-3 md:grid-cols-7 gap-1 h-auto">
            {[...Array(7)].map((_, index) => (
              <div key={index} className="flex flex-col items-center gap-1 text-xs py-2 px-1">
                <div className="w-4 h-4 bg-muted animate-pulse rounded"></div>
                <div className="h-3 w-12 bg-muted animate-pulse rounded"></div>
              </div>
            ))}
          </div>

          {/* Tab Content Skeleton */}
          <div className="space-y-4">
            <div className="bg-card rounded-lg border p-6">
              <div className="space-y-4">
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[...Array(6)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader 
        title="My Profile" 
        description="Manage your personal information and details"
      >
        <Button 
          onClick={handleExportProfile} 
          variant="outline" 
          size="sm"
          className="flex-1 sm:flex-none"
        >
          <Download className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline">Export PDF</span>
        </Button>
      </PageHeader>

      {/* User Info */}
      <div className="flex flex-col items-center text-center gap-2 py-4">
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center shadow-sm mb-2">
          <User className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600 dark:text-blue-400" />
        </div>
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-center">{profile.full_name}</h2>
          <button
            onClick={() => {
              if (onOpenPasswordModal) {
                onOpenPasswordModal();
              }
            }}
            className="inline-flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 px-3 py-1.5 rounded-md transition-colors duration-200 mt-2"
          >
            <Lock className="w-4 h-4" />
            Change Password
          </button>
        </div>
      </div>

      {/* Detailed Information Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3 md:grid-cols-7 gap-1 h-auto">
          <TabsTrigger value="basic" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-xs">Basic</span>
          </TabsTrigger>
          <TabsTrigger value="spouse" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <Heart className="w-4 h-4 text-pink-600 dark:text-pink-400" />
            <span className="text-xs">Spouse</span>
          </TabsTrigger>
          <TabsTrigger value="emergency" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <Phone className="w-4 h-4 text-red-600 dark:text-red-400" />
            <span className="text-xs">Emergency</span>
          </TabsTrigger>
          <TabsTrigger value="children" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <Users className="w-4 h-4 text-green-600 dark:text-green-400" />
            <span className="text-xs">Children</span>
          </TabsTrigger>
          <TabsTrigger value="education" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <GraduationCap className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span className="text-xs">Education</span>
          </TabsTrigger>
          <TabsTrigger value="work" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <Briefcase className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            <span className="text-xs">Work</span>
          </TabsTrigger>
          <TabsTrigger value="cocurricular" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span className="text-xs">Activities</span>
          </TabsTrigger>
        </TabsList>

        {/* Basic Information Tab */}
        <TabsContent value="basic" className="space-y-4">
          {tabLoading ? (
            <div className="space-y-4">
              <div className="bg-card rounded-lg border p-6">
                <div className="space-y-4">
                  <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...Array(9)].map((_, index) => (
                      <div key={index} className="space-y-2">
                        <div className="h-3 w-20 bg-muted animate-pulse rounded"></div>
                        <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <BasicInfoTab 
              profile={profile} 
              onEdit={onEdit} 
              isLoading={isLoading} 
            />
          )}
        </TabsContent>

        {/* Spouse Information Tab */}
        <TabsContent value="spouse" className="space-y-4">
          {tabLoading ? (
            <div className="bg-card rounded-lg border p-6">
              <div className="space-y-4">
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <SpouseInfoTab
              profile={profile}
              onAdd={onAddSpouse}
              onEdit={onEditSpouse}
              onDelete={onDeleteSpouse}
              isLoading={isLoading}
            />
          )}
        </TabsContent>

        {/* Emergency Contacts Tab */}
        <TabsContent value="emergency" className="space-y-4">
          {tabLoading ? (
            <div className="bg-card rounded-lg border p-6">
              <div className="space-y-4">
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <EmergencyContactTab
              profile={profile}
              onAdd={onAddEmergencyContact}
              onEdit={onEditEmergencyContact}
              onDelete={onDeleteEmergencyContact}
              isLoading={isLoading}
            />
          )}
        </TabsContent>

        {/* Children Information Tab */}
        <TabsContent value="children" className="space-y-4">
          {tabLoading ? (
            <div className="bg-card rounded-lg border p-6">
              <div className="space-y-4">
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <ChildrenInfoTab
              profile={profile}
              onAdd={onAddChild}
              onEdit={onEditChild}
              onDelete={onDeleteChild}
              isLoading={isLoading}
            />
          )}
        </TabsContent>

        {/* Education Information Tab */}
        <TabsContent value="education" className="space-y-4">
          {tabLoading ? (
            <div className="bg-card rounded-lg border p-6">
              <div className="space-y-4">
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <EducationInfoTab
              profile={profile}
              onAdd={onAddEducation}
              onEdit={onEditEducation}
              onDelete={onDeleteEducation}
              isLoading={isLoading}
            />
          )}
        </TabsContent>

        {/* Work Experience Tab */}
        <TabsContent value="work" className="space-y-4">
          {tabLoading ? (
            <div className="bg-card rounded-lg border p-6">
              <div className="space-y-4">
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <WorkExperienceTab
              profile={profile}
              onAdd={onAddWorkExperience}
              onEdit={onEditWorkExperience}
              onDelete={onDeleteWorkExperience}
              isLoading={isLoading}
            />
          )}
        </TabsContent>

        {/* Cocurricular Activities Tab */}
        <TabsContent value="cocurricular" className="space-y-4">
          {tabLoading ? (
            <div className="bg-card rounded-lg border p-6">
              <div className="space-y-4">
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <CocurricularTab
              profile={profile}
              onAdd={onAddCocurricular}
              onEdit={onEditCocurricular}
              onDelete={onDeleteCocurricular}
              isLoading={isLoading}
            />
          )}
        </TabsContent>
      </Tabs>

      {/* Password Change Modal */}
      <PasswordChangeModal
        isOpen={isPasswordModalOpen}
        onClose={() => {
          if (onClosePasswordModal) {
            onClosePasswordModal();
          }
        }}
        passwordData={passwordData || { currentPassword: '', newPassword: '', confirmPassword: '' }}
        setPasswordData={setPasswordData || (() => {})}
        showPasswords={showPasswords || { current: false, new: false, confirm: false }}
        togglePasswordVisibility={togglePasswordVisibility || (() => {})}
        passwordErrors={passwordErrors || {}}
        isChangingPassword={isChangingPassword || false}
        handlePasswordChange={handlePasswordChange || (() => Promise.resolve(false))}
      />
    </div>
  );
};

export default StaffProfileView;