import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { profileService } from '../../services/profile';
import { spouseService, emergencyContactService, childService, educationService, workExperienceService, cocurricularActivityService } from '../../services/profileExtended';
import { passwordService } from '../../services/password';
import { toast } from 'sonner';
import StaffProfileView from '../../components/staff/StaffProfileView';
import { PageHeader } from '../../components/ui/page-header';
import StaffProfileEditModal from '../../components/staff/StaffProfileEditModal';
import SpouseFormModal from '../../components/profile/SpouseFormModal';
import EmergencyContactFormModal from '../../components/profile/EmergencyContactFormModal';
import ChildFormModal from '../../components/profile/ChildFormModal';
import EducationFormModal from '../../components/profile/EducationFormModal';
import WorkExperienceFormModal from '../../components/profile/WorkExperienceFormModal';
import CocurricularActivityFormModal from '../../components/profile/CocurricularActivityFormModal';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import type { ExtendedProfile, Spouse, EmergencyContact, Child, Education, WorkExperience, CocurricularActivity } from '../../types/profileExtended';
import { PAYROLL_ENABLED } from '../../config/featureFlags';

const StaffProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, handleLogout } = useAuth();
  const [profile, setProfile] = useState<ExtendedProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [tabLoading, setTabLoading] = useState(false);
  const [operationLoading, setOperationLoading] = useState(false);
  
  // Modal states
  const [spouseModalOpen, setSpouseModalOpen] = useState(false);
  const [editingSpouse, setEditingSpouse] = useState<Spouse | null>(null);
  const [emergencyContactModalOpen, setEmergencyContactModalOpen] = useState(false);
  const [editingEmergencyContact, setEditingEmergencyContact] = useState<EmergencyContact | null>(null);
  const [childModalOpen, setChildModalOpen] = useState(false);
  const [editingChild, setEditingChild] = useState<Child | null>(null);
  const [educationModalOpen, setEducationModalOpen] = useState(false);
  const [editingEducation, setEditingEducation] = useState<Education | null>(null);
  const [workExperienceModalOpen, setWorkExperienceModalOpen] = useState(false);
  const [editingWorkExperience, setEditingWorkExperience] = useState<WorkExperience | null>(null);
  const [cocurricularModalOpen, setCocurricularModalOpen] = useState(false);
  const [editingCocurricular, setEditingCocurricular] = useState<CocurricularActivity | null>(null);
  
  // Delete confirmation states
  const [deletingSpouse, setDeletingSpouse] = useState<Spouse | null>(null);
  const [deletingEmergencyContact, setDeletingEmergencyContact] = useState<EmergencyContact | null>(null);
  const [deletingChild, setDeletingChild] = useState<Child | null>(null);
  const [deletingEducation, setDeletingEducation] = useState<Education | null>(null);
  const [deletingWorkExperience, setDeletingWorkExperience] = useState<WorkExperience | null>(null);
  const [deletingCocurricular, setDeletingCocurricular] = useState<CocurricularActivity | null>(null);
  
  // Password change state
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  useEffect(() => {
    if (user?.staff_id) {
      loadProfile();
    }
  }, [user?.staff_id]);

  const loadProfile = async () => {
    if (!user?.staff_id) return;
    
    setIsLoading(true);
    try {
      const result = await profileService.getProfileByStaff(user.staff_id);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.profile) {
        setProfile(result.profile as ExtendedProfile);
      }
    } catch (error) {
      console.error('Load profile error:', error);
      toast.error('Failed to load profile');
    } finally {
      // Add 0.5 second delay to show skeleton
      setTimeout(() => {
        setIsLoading(false);
      }, 500);
    }
  };

  const handleEditProfile = () => {
    setIsEditModalOpen(true);
  };

  const handleSaveProfile = async () => {
    await handleOperationWithSkeleton(loadProfile); // Reload profile data after update
  };

  const handleNavigate = (page: string) => {
    switch (page) {
      case 'dashboard':
        navigate('/dashboard');
        break;
      case 'profile':
        navigate('/profile');
        break;
      case 'timesheet':
        navigate('/timesheet');
        break;
      case 'leaves':
        navigate('/leaves');
        break;
      case 'documents':
        navigate('/documents');
        break;
      case 'payroll':
        if (PAYROLL_ENABLED) {
          navigate('/payroll');
        } else {
          navigate('/dashboard');
        }
        break;
      default:
        navigate('/dashboard');
    }
  };

  const handleTabChange = (tab: string) => {
    setTabLoading(true);
    // Simulate loading delay for tab content
    setTimeout(() => {
      setTabLoading(false);
    }, 500);
  };

  const handleOperationWithSkeleton = async (operation: () => Promise<void>) => {
    setOperationLoading(true);
    try {
      await operation();
      // Show skeleton for 0.5 seconds after successful operation
      setTimeout(() => {
        setOperationLoading(false);
      }, 500);
    } catch (error) {
      setOperationLoading(false);
      throw error;
    }
  };

  // Password validation function (same as user creation)
  const validatePassword = (password: string): string[] => {
    const errors: string[] = [];
    
    if (password.length < 8) {
      errors.push('at least 8 characters');
    }
    
    if (!/[A-Z]/.test(password)) {
      errors.push('one uppercase letter');
    }
    
    if (!/[a-z]/.test(password)) {
      errors.push('one lowercase letter');
    }
    
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('one special character');
    }
    
    return errors;
  };

  // Password change functions
  const validatePasswordForm = () => {
    const errors: Record<string, string> = {};

    if (!passwordData.currentPassword.trim()) {
      errors.currentPassword = 'Current password is required';
    }

    if (!passwordData.newPassword.trim()) {
      errors.newPassword = 'New password is required';
    } else {
      const passwordErrors = validatePassword(passwordData.newPassword);
      if (passwordErrors.length > 0) {
        errors.newPassword = `Password must contain ${passwordErrors.join(', ')}`;
      }
    }

    if (!passwordData.confirmPassword.trim()) {
      errors.confirmPassword = 'Please confirm your new password';
    } else if (passwordData.newPassword !== passwordData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    if (passwordData.currentPassword === passwordData.newPassword) {
      errors.newPassword = 'New password must be different from current password';
    }

    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePasswordChange = async (): Promise<boolean> => {
    if (!validatePasswordForm()) {
      return false;
    }

    setIsChangingPassword(true);
    try {
      const result = await passwordService.updateOwnPassword({
        current_password: passwordData.currentPassword,
        new_password: passwordData.newPassword
      });

      if (result.error) {
        toast.error(result.error);
        return false;
      }

      toast.success('Password updated successfully');
      
      // Clear form
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      setPasswordErrors({});
      
      // Close modal after successful password change
      setTimeout(() => {
        setIsPasswordModalOpen(false);
      }, 1000);
      
      return true;
      
    } catch (error) {
      console.error('Password change error:', error);
      toast.error('Failed to update password');
      return false;
    } finally {
      setIsChangingPassword(false);
    }
  };

  const togglePasswordVisibility = (field: 'current' | 'new' | 'confirm') => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const handleOpenPasswordModal = () => {
    // Clear all errors and form data when opening modal
    setPasswordErrors({});
    setPasswordData({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
    });
    setShowPasswords({
      current: false,
      new: false,
      confirm: false
    });
    setIsPasswordModalOpen(true);
  };

  // Spouse handlers
  const handleAddSpouse = () => {
    setEditingSpouse(null);
    setSpouseModalOpen(true);
  };

  const handleEditSpouse = (spouse: Spouse) => {
    setEditingSpouse(spouse);
    setSpouseModalOpen(true);
  };

  const handleDeleteSpouse = (spouse: Spouse) => {
    setDeletingSpouse(spouse);
  };

  const confirmDeleteSpouse = async () => {
    if (!deletingSpouse) return;
    
    try {
      await handleOperationWithSkeleton(async () => {
        const result = await spouseService.deleteSpouse(deletingSpouse.id);
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Spouse information deleted successfully');
          await loadProfile();
        }
      });
    } catch (error) {
      console.error('Delete spouse error:', error);
      toast.error('Failed to delete spouse information');
    } finally {
      setDeletingSpouse(null);
    }
  };

  // Emergency Contact handlers
  const handleAddEmergencyContact = () => {
    setEditingEmergencyContact(null);
    setEmergencyContactModalOpen(true);
  };

  const handleEditEmergencyContact = (contact: EmergencyContact) => {
    setEditingEmergencyContact(contact);
    setEmergencyContactModalOpen(true);
  };

  const handleDeleteEmergencyContact = (contact: EmergencyContact) => {
    setDeletingEmergencyContact(contact);
  };

  const confirmDeleteEmergencyContact = async () => {
    if (!deletingEmergencyContact) return;
    
    try {
      await handleOperationWithSkeleton(async () => {
        const result = await emergencyContactService.deleteEmergencyContact(deletingEmergencyContact.id);
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Emergency contact deleted successfully');
          await loadProfile();
        }
      });
    } catch (error) {
      console.error('Delete emergency contact error:', error);
      toast.error('Failed to delete emergency contact');
    } finally {
      setDeletingEmergencyContact(null);
    }
  };

  // Child handlers
  const handleAddChild = () => {
    setEditingChild(null);
    setChildModalOpen(true);
  };

  const handleEditChild = (child: Child) => {
    setEditingChild(child);
    setChildModalOpen(true);
  };

  const handleDeleteChild = (child: Child) => {
    setDeletingChild(child);
  };

  const confirmDeleteChild = async () => {
    if (!deletingChild) return;
    
    try {
      await handleOperationWithSkeleton(async () => {
        const result = await childService.deleteChild(deletingChild.id);
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Child information deleted successfully');
          await loadProfile();
        }
      });
    } catch (error) {
      console.error('Delete child error:', error);
      toast.error('Failed to delete child information');
    } finally {
      setDeletingChild(null);
    }
  };

  // Education handlers
  const handleAddEducation = () => {
    setEditingEducation(null);
    setEducationModalOpen(true);
  };

  const handleEditEducation = (education: Education) => {
    setEditingEducation(education);
    setEducationModalOpen(true);
  };

  const handleDeleteEducation = (education: Education) => {
    setDeletingEducation(education);
  };

  const confirmDeleteEducation = async () => {
    if (!deletingEducation) return;
    
    try {
      await handleOperationWithSkeleton(async () => {
        const result = await educationService.deleteEducation(deletingEducation.id);
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Education information deleted successfully');
          await loadProfile();
        }
      });
    } catch (error) {
      console.error('Delete education error:', error);
      toast.error('Failed to delete education information');
    } finally {
      setDeletingEducation(null);
    }
  };

  // Work Experience handlers
  const handleAddWorkExperience = () => {
    setEditingWorkExperience(null);
    setWorkExperienceModalOpen(true);
  };

  const handleEditWorkExperience = (work: WorkExperience) => {
    setEditingWorkExperience(work);
    setWorkExperienceModalOpen(true);
  };

  const handleDeleteWorkExperience = (work: WorkExperience) => {
    setDeletingWorkExperience(work);
  };

  const confirmDeleteWorkExperience = async () => {
    if (!deletingWorkExperience) return;
    
    try {
      await handleOperationWithSkeleton(async () => {
        const result = await workExperienceService.deleteWorkExperience(deletingWorkExperience.id);
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Work experience deleted successfully');
          await loadProfile();
        }
      });
    } catch (error) {
      console.error('Delete work experience error:', error);
      toast.error('Failed to delete work experience');
    } finally {
      setDeletingWorkExperience(null);
    }
  };

  // Cocurricular handlers
  const handleAddCocurricular = () => {
    setEditingCocurricular(null);
    setCocurricularModalOpen(true);
  };

  const handleEditCocurricular = (activity: CocurricularActivity) => {
    setEditingCocurricular(activity);
    setCocurricularModalOpen(true);
  };

  const handleDeleteCocurricular = (activity: CocurricularActivity) => {
    setDeletingCocurricular(activity);
  };

  const confirmDeleteCocurricular = async () => {
    if (!deletingCocurricular) return;
    
    try {
      await handleOperationWithSkeleton(async () => {
        const result = await cocurricularActivityService.deleteCocurricularActivity(deletingCocurricular.id);
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success('Cocurricular activity deleted successfully');
          await loadProfile();
        }
      });
    } catch (error) {
      console.error('Delete cocurricular activity error:', error);
      toast.error('Failed to delete cocurricular activity');
    } finally {
      setDeletingCocurricular(null);
    }
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Access Denied</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">Please login to access your profile.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
          {/* Header - Always show, no skeleton */}
          <PageHeader 
            title="My Profile" 
            description="Manage your personal information and details"
          >
            <div className="h-8 w-20 bg-muted animate-pulse rounded"></div>
          </PageHeader>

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
            <div className="grid w-full grid-cols-3 md:grid-cols-6 gap-1 h-auto">
              {[...Array(6)].map((_, index) => (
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

  if (operationLoading) {
    return (
      <div className="space-y-6">
          {/* Header - Always show, no skeleton */}
          <PageHeader 
            title="My Profile" 
            description="Manage your personal information and details"
          >
            <div className="h-8 w-20 bg-muted animate-pulse rounded"></div>
          </PageHeader>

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
            <div className="grid w-full grid-cols-3 md:grid-cols-6 gap-1 h-auto">
              {[...Array(6)].map((_, index) => (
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

  if (!profile) {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Profile Not Found</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">Your profile could not be found. Please contact your administrator.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <StaffProfileView 
        profile={profile} 
        onEdit={handleEditProfile}
        onAddSpouse={handleAddSpouse}
        onEditSpouse={handleEditSpouse}
        onDeleteSpouse={handleDeleteSpouse}
        onAddEmergencyContact={handleAddEmergencyContact}
        onEditEmergencyContact={handleEditEmergencyContact}
        onDeleteEmergencyContact={handleDeleteEmergencyContact}
        onAddChild={handleAddChild}
        onEditChild={handleEditChild}
        onDeleteChild={handleDeleteChild}
        onAddEducation={handleAddEducation}
        onEditEducation={handleEditEducation}
        onDeleteEducation={handleDeleteEducation}
        onAddWorkExperience={handleAddWorkExperience}
        onEditWorkExperience={handleEditWorkExperience}
        onDeleteWorkExperience={handleDeleteWorkExperience}
        onAddCocurricular={handleAddCocurricular}
        onEditCocurricular={handleEditCocurricular}
        onDeleteCocurricular={handleDeleteCocurricular}
        onTabChange={handleTabChange}
        tabLoading={tabLoading}
        // Password change props
        passwordData={passwordData}
        setPasswordData={setPasswordData}
        showPasswords={showPasswords}
        togglePasswordVisibility={togglePasswordVisibility}
        passwordErrors={passwordErrors}
        isChangingPassword={isChangingPassword}
        handlePasswordChange={handlePasswordChange}
        onOpenPasswordModal={handleOpenPasswordModal}
        isPasswordModalOpen={isPasswordModalOpen}
        onClosePasswordModal={() => setIsPasswordModalOpen(false)} 
      />
      
      {/* Basic Profile Edit Modal */}
      <StaffProfileEditModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        profile={profile}
      />

      {/* Spouse Form Modal */}
      <SpouseFormModal
        isOpen={spouseModalOpen}
        onClose={() => setSpouseModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        spouse={editingSpouse}
        profileId={profile?.id || 0}
      />

      {/* Emergency Contact Form Modal */}
      <EmergencyContactFormModal
        isOpen={emergencyContactModalOpen}
        onClose={() => setEmergencyContactModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        emergencyContact={editingEmergencyContact}
        profileId={profile?.id || 0}
      />

      {/* Child Form Modal */}
      <ChildFormModal
        isOpen={childModalOpen}
        onClose={() => setChildModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        child={editingChild}
        profileId={profile?.id || 0}
      />

      {/* Education Form Modal */}
      <EducationFormModal
        isOpen={educationModalOpen}
        onClose={() => setEducationModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        education={editingEducation}
        profileId={profile?.id || 0}
      />

      {/* Work Experience Form Modal */}
      <WorkExperienceFormModal
        isOpen={workExperienceModalOpen}
        onClose={() => setWorkExperienceModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        workExperience={editingWorkExperience}
        profileId={profile?.id || 0}
      />

      {/* Cocurricular Activity Form Modal */}
      <CocurricularActivityFormModal
        isOpen={cocurricularModalOpen}
        onClose={() => setCocurricularModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        activity={editingCocurricular}
        profileId={profile?.id || 0}
      />

      {/* Delete Confirmation Dialogs */}
      <AlertDialog open={!!deletingSpouse} onOpenChange={() => setDeletingSpouse(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Spouse Information</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingSpouse?.spouse_name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteSpouse} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deletingEmergencyContact} onOpenChange={() => setDeletingEmergencyContact(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Emergency Contact</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingEmergencyContact?.contact_name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteEmergencyContact} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deletingChild} onOpenChange={() => setDeletingChild(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Child Information</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingChild?.child_name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteChild} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deletingEducation} onOpenChange={() => setDeletingEducation(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Education Information</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingEducation?.institution_name}" - "{deletingEducation?.qualification}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteEducation} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deletingWorkExperience} onOpenChange={() => setDeletingWorkExperience(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Work Experience</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingWorkExperience?.company_name}" - "{deletingWorkExperience?.position}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteWorkExperience} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deletingCocurricular} onOpenChange={() => setDeletingCocurricular(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Cocurricular Activity</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingCocurricular?.institution_name}" - "{deletingCocurricular?.qualification}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteCocurricular} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default StaffProfilePage;
