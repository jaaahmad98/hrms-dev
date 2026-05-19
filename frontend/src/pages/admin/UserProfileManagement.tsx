import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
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
import { ArrowLeft, User, Heart, Phone, GraduationCap, Briefcase, Users, Activity, Edit, Trash2, Download, Building } from 'lucide-react';
import { toast } from 'sonner';
import { profileService } from '../../services/profile';
import { spouseService, emergencyContactService, childService, educationService, workExperienceService, cocurricularActivityService } from '../../services/profileExtended';
import { departmentService } from '../../services/department';
import { exportUserProfileToPDF } from '../../utils/exportUtils';
import SpouseFormModal from '../../components/profile/SpouseFormModal';
import EmergencyContactFormModal from '../../components/profile/EmergencyContactFormModal';
import ChildFormModal from '../../components/profile/ChildFormModal';
import EducationFormModal from '../../components/profile/EducationFormModal';
import WorkExperienceFormModal from '../../components/profile/WorkExperienceFormModal';
import CocurricularActivityFormModal from '../../components/profile/CocurricularActivityFormModal';
import DepartmentUpdateModal from '../../components/profile/DepartmentUpdateModal';
import PositionSelectionModal from '../../components/profile/PositionSelectionModal';
import ProfileEditModal from '../../components/profile/ProfileEditModal';
import StaffLeaveEntitlementEditor from '../../components/admin/StaffLeaveEntitlementEditor';
import DashboardLayout from '../../components/DashboardLayout';
import type { ExtendedProfile, Spouse, EmergencyContact, Child, Education, WorkExperience, CocurricularActivity } from '../../types/profileExtended';

const UserProfileManagement: React.FC = () => {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [profile, setProfile] = useState<ExtendedProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('basic');
  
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
  const [profileEditModalOpen, setProfileEditModalOpen] = useState(false);
  const [departmentModalOpen, setDepartmentModalOpen] = useState(false);
  const [positionModalOpen, setPositionModalOpen] = useState(false);
  const [entitlementEditorOpen, setEntitlementEditorOpen] = useState(false);
  const [departments, setDepartments] = useState<any[]>([]);
  const [tabLoading, setTabLoading] = useState(false);
  const [operationLoading, setOperationLoading] = useState(false);
  const [backLoading, setBackLoading] = useState(false);
  
  // Delete confirmation states
  const [deletingSpouse, setDeletingSpouse] = useState<Spouse | null>(null);
  const [deletingEmergencyContact, setDeletingEmergencyContact] = useState<EmergencyContact | null>(null);
  const [deletingChild, setDeletingChild] = useState<Child | null>(null);
  const [deletingEducation, setDeletingEducation] = useState<Education | null>(null);
  const [deletingWorkExperience, setDeletingWorkExperience] = useState<WorkExperience | null>(null);
  const [deletingCocurricular, setDeletingCocurricular] = useState<CocurricularActivity | null>(null);

  // Use the actual authenticated user for DashboardLayout
  const userForLayout = user || {
    type: 'admin' as const,
    email: 'admin@example.com',
    name: 'Admin User',
    staff_id: 1
  };

  const handleLogout = () => {
    // Handle logout logic
    navigate('/login');
  };

  const handleNavigate = (page: string) => {
    navigate(`/${page}`);
  };

  const handleTabChange = (tab: string) => {
    setTabLoading(true);
    setActiveTab(tab);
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


  useEffect(() => {
    if (staffId) {
      loadProfile();
    }
  }, [staffId]);

  const loadProfile = async () => {
    if (!staffId) return;
    
    setIsLoading(true);
    try {
      const result = await profileService.getProfileByStaff(parseInt(staffId!));
      
      if (result.error) {
        toast.error(result.error);
        navigate('/admin/companies');
        return;
      }

      if (result.profile) {
        console.log('Profile received:', result.profile);
        console.log('Spouse info in profile:', result.profile.spouse_info);
        
        // The profile already includes all related data arrays from the service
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

  const handleBack = () => {
    if (backLoading) return; // Prevent multiple clicks
    
    console.log('handleBack called, profile:', profile);
    console.log('department_info:', profile?.department_info);
    console.log('company_id:', profile?.department_info?.company_id);
    console.log('user type:', user?.type);
    
    setBackLoading(true);
    
    // If profile is not loaded yet, wait a bit and try again
    if (!profile) {
      console.log('Profile not loaded yet, waiting...');
      setTimeout(() => {
        setBackLoading(false);
        handleBack();
      }, 100);
      return;
    }
    
    // Check user type to determine navigation
    if (user?.type === 'hr') {
      // HR users should go back to staff management page
      console.log('HR user detected, navigating to staff management');
      navigate('/employees');
    } else if (user?.type === 'admin') {
      // Admin users should go back to company details page
      if (profile?.department_info?.company_id) {
        console.log('Admin user detected, navigating to company details:', `/company-details/${profile.department_info.company_id}`);
        navigate(`/company-details/${profile.department_info.company_id}`);
      } else {
        console.log('No company info for admin, using browser back');
        navigate(-1);
      }
    } else {
      // Fallback for other user types
      console.log('Unknown user type, using browser back');
      navigate(-1);
    }
    
    setBackLoading(false);
  };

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

  const handleEditProfile = () => {
    setProfileEditModalOpen(true);
  };

  const handleExportProfile = () => {
    if (!profile) {
      toast.error('No profile data available to export');
      return;
    }
    
    try {
      console.log('Exporting profile:', profile);
      exportUserProfileToPDF(profile);
      toast.success('Profile exported successfully');
    } catch (error) {
      console.error('Export error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      toast.error(`Failed to export profile: ${errorMessage}`);
    }
  };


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

  const handleAddWorkExperience = () => {
    setEditingWorkExperience(null);
    setWorkExperienceModalOpen(true);
  };

  const handleEditWorkExperience = (workExperience: WorkExperience) => {
    setEditingWorkExperience(workExperience);
    setWorkExperienceModalOpen(true);
  };

  const handleDeleteWorkExperience = (workExperience: WorkExperience) => {
    setDeletingWorkExperience(workExperience);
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

  const handleUpdateDepartment = async () => {
    try {
      // Get departments for the user's company
      const companyId = profile?.department_info?.company_id;
      
      console.log('Profile department_info:', profile?.department_info);
      console.log('Company ID:', companyId);
      
      if (!companyId) {
        // Try to get company ID from the current user context
        // For now, we'll show an error but in a real app, you'd get this from auth context
        console.error('Company ID not found in profile department_info');
        toast.error('Company information not available. Please ensure the user has a valid department assignment or contact administrator.');
        return;
      }

      console.log('Calling listDepartmentsByCompany with companyId:', companyId);
      const result = await departmentService.listDepartmentsByCompany(companyId);
      
      console.log('Department service result:', result);
      
      if (result.error) {
        console.error('Department service error:', result.error);
        toast.error(`Failed to load departments: ${result.error}`);
        return;
      }

      console.log('Departments loaded:', result.departments);
      
      if (!result.departments || result.departments.length === 0) {
        toast.error('No departments found for this company.');
        return;
      }
      
      setDepartments(result.departments);
      setDepartmentModalOpen(true);
    } catch (error) {
      console.error('Load departments error:', error);
      toast.error('Failed to load departments. Please try again.');
    }
  };

  const handleAddPosition = () => {
    const companyId = profile?.department_info?.company_id;
    if (!companyId) {
      toast.error('Company information not available. Please ensure the user has a valid department assignment.');
      return;
    }
    setPositionModalOpen(true);
  };

  const handlePositionSelect = async (positionName: string) => {
    if (!profile) return;
    
    try {
      await handleOperationWithSkeleton(async () => {
        const result = await profileService.updateProfile(profile.id, {
          position: positionName
        });
        
        if (result.error) {
          toast.error(result.error);
          throw new Error(result.error);
        }
        
        toast.success('Position updated successfully');
        await loadProfile();
      });
    } catch (error) {
      console.error('Update position error:', error);
      throw error;
    }
  };

  const handleDepartmentUpdate = async (departmentId: number) => {
    try {
      const updatePayload = {
        departmentFK: departmentId
      };
      
      console.log('Updating department with payload:', updatePayload);
      console.log('Profile ID:', profile!.id);
      
      await handleOperationWithSkeleton(async () => {
        const result = await profileService.updateProfile(profile!.id, updatePayload);

        if (result.error) {
          console.error('Department update error:', result.error);
          toast.error(result.error);
        } else {
          console.log('Department updated successfully');
          toast.success('Department updated successfully');
          await loadProfile(); // Reload profile data
          setDepartmentModalOpen(false);
        }
      });
    } catch (error) {
      console.error('Update department error:', error);
      toast.error('Failed to update department');
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout user={userForLayout} onLogout={handleLogout} onNavigate={handleNavigate} currentPage="user-profile">
        <div className="space-y-6">
          {/* Header - Always show, no skeleton */}
          <div className="flex items-center justify-between gap-4">
            <Button onClick={handleBack} className="flex items-center gap-2" size="sm" variant="outline">
              <ArrowLeft className="w-4 h-4" />
              {backLoading ? 'Loading...' : 'Back'}
            </Button>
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
            <div className="grid w-full grid-cols-3 md:grid-cols-9 gap-1 h-auto">
              {[...Array(9)].map((_, index) => (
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
      </DashboardLayout>
    );
  }

  if (!profile) {
    return (
      <DashboardLayout user={userForLayout} onLogout={handleLogout} onNavigate={handleNavigate} currentPage="user-profile">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Profile Not Found</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">The requested profile could not be found.</p>
          <Button onClick={handleBack} className="mt-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Go Back
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  if (operationLoading) {
    return (
      <DashboardLayout user={userForLayout} onLogout={handleLogout} onNavigate={handleNavigate} currentPage="user-profile">
        <div className="space-y-6">
          {/* Header - Always show, no skeleton */}
          <div className="flex items-center justify-between gap-4">
            <Button onClick={handleBack} className="flex items-center gap-2" size="sm" variant="outline">
              <ArrowLeft className="w-4 h-4" />
              {backLoading ? 'Loading...' : 'Back'}
            </Button>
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
            <div className="grid w-full grid-cols-3 md:grid-cols-9 gap-1 h-auto">
              {[...Array(9)].map((_, index) => (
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
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout user={userForLayout} onLogout={handleLogout} onNavigate={handleNavigate} currentPage="user-profile">
      <div className="space-y-6">
       {/* Header */}
       <div className="flex items-center justify-between gap-4">
         <Button variant="outline" onClick={handleBack} className="w-fit" disabled={backLoading}>
           <ArrowLeft className="w-4 h-4 mr-2" />
           {backLoading ? 'Loading...' : 'Back'}
         </Button>
         <Button onClick={handleExportProfile} className="flex items-center gap-2" size="sm" variant="outline">
           <Download className="w-4 h-4" />
           <span className="hidden sm:inline">Export PDF</span>
           <span className="sm:hidden">Export</span>
         </Button>
       </div>

       {/* User Info */}
       <div className="flex flex-col items-center text-center gap-2 py-4">
         <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-blue-100 flex items-center justify-center shadow-sm">
           <User className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600" />
         </div>
         <div>
           <h1 className="text-lg sm:text-xl font-semibold text-center">{profile.full_name}</h1>
           <p className="text-xs sm:text-sm text-muted-foreground mt-1">User ID: {profile.staffFK}</p>
         </div>
       </div>



      {/* Detailed Information Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3 md:grid-cols-9 gap-1 h-auto">
          <TabsTrigger value="basic" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-xs">Basic</span>
          </TabsTrigger>
          <TabsTrigger value="department" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <Building className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-xs">Department</span>
          </TabsTrigger>
          <TabsTrigger value="position" className="flex flex-col items-center gap-1 text-xs py-2 px-1">
            <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span className="text-xs">Position</span>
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
            <>
              {/* Profile Overview Card Skeleton */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-muted animate-pulse rounded"></div>
                      <div className="h-6 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                    <div className="h-8 w-24 bg-muted animate-pulse rounded"></div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...Array(9)].map((_, index) => (
                      <div key={index} className="space-y-2">
                        <div className="h-3 w-20 bg-muted animate-pulse rounded"></div>
                        <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              
              <Card>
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
            </>
          ) : (
            <>
            {/* Profile Overview Card */}
       <Card>
         <CardHeader>
           <div className="flex items-center justify-between">
             <CardTitle className="flex items-center gap-2">
               <User className="w-5 h-5" />
               Profile Overview
             </CardTitle>
             <Button onClick={handleEditProfile} className="flex items-center gap-2" size="sm">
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

            <Card>
              <CardHeader>
                <CardTitle>Personal Information</CardTitle>
              </CardHeader>
             <CardContent className="space-y-4">
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                 <div>
                   <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Full Name</label>
                   <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100 break-words">{profile.full_name}</p>
                 </div>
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
          </>
          )}
        </TabsContent>

        {/* Department Information Tab */}
        <TabsContent value="department" className="space-y-4">
          {tabLoading ? (
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                  <div className="h-4 w-24 bg-muted animate-pulse rounded"></div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span>Department Information</span>
                <Button size="sm" onClick={handleUpdateDepartment} className="w-full sm:w-auto">Update Department</Button>
              </CardTitle>
            </CardHeader>
             <CardContent className="space-y-4">
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                 <div>
                   <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Department</label>
                   <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.department_info?.department_name || 'Not specified'}</p>
                 </div>
                 <div>
                   <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Department Location</label>
                   <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.department_info?.department_location || 'Not specified'}</p>
                 </div>
                 <div>
                   <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Company</label>
                   <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.department_info?.company_name || 'Not specified'}</p>
                 </div>
                 <div>
                   <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Department ID</label>
                   <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{profile.department_info?.department_id || 'Not specified'}</p>
                 </div>
               </div>
             </CardContent>
          </Card>
          )}
        </TabsContent>

        {/* Position Information Tab */}
        <TabsContent value="position" className="space-y-4">
          {tabLoading ? (
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                  <div className="h-4 w-24 bg-muted animate-pulse rounded"></div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span>Position Information</span>
                  <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    {!profile.position_info || !profile.position_info.position_name ? (
                      <Button size="sm" onClick={handleAddPosition} className="w-full sm:w-auto bg-black hover:bg-gray-800">
                        Add Position
                      </Button>
                    ) : (
                      <>
                        <Button size="sm" onClick={handleAddPosition} className="w-full sm:w-auto bg-black hover:bg-gray-800">
                          Update Position
                        </Button>
                        <Button 
                          size="sm" 
                          onClick={() => setEntitlementEditorOpen(true)} 
                          className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700"
                          variant="default"
                        >
                          Edit Leave Entitlements
                        </Button>
                      </>
                    )}
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!profile.position_info || !profile.position_info.position_name ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500 dark:text-gray-400">No position information available</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Position</label>
                        <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">
                          {profile.position_info.position_name}
                        </p>
                      </div>
                    </div>
                    {profile.position_info.leave_types && profile.position_info.leave_types.length > 0 && (
                      <div>
                        <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400 mb-3 block">Leave Types & Entitlements</label>
                        <div className="space-y-2">
                          {profile.position_info.leave_types.map((lt: { leave_type_id: number; leave_name: string; entitled_days: number }) => (
                            <div key={lt.leave_type_id} className="flex items-center justify-between p-3 rounded-lg border bg-card">
                              <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{lt.leave_name}</span>
                              <span className="text-sm text-gray-600 dark:text-gray-400">{lt.entitled_days} days</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Spouse Information Tab */}
        <TabsContent value="spouse" className="space-y-4">
          {tabLoading ? (
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[...Array(3)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
             <CardHeader>
               <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                 <span>Spouse Information</span>
                 <Button size="sm" onClick={handleAddSpouse} className="w-full sm:w-auto">Add Spouse</Button>
               </CardTitle>
             </CardHeader>
            <CardContent>
              {profile.spouse_info.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No spouse information available</p>
              ) : (
                <div className="space-y-4">
                  {profile.spouse_info.map((spouse) => (
                    <div key={spouse.id} className="border rounded-lg p-4">
                       <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-4">
                         <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm sm:text-base">{spouse.spouse_name}</h4>
                         <div className="flex gap-2">
                           <Button
                             size="sm"
                             variant="outline"
                             onClick={() => handleEditSpouse(spouse)}
                             className="flex-1 sm:flex-none"
                           >
                             <Edit className="w-3 h-3 mr-1" />
                             <span className="hidden sm:inline">Edit</span>
                           </Button>
                           <Button
                             size="sm"
                             variant="outline"
                             onClick={() => handleDeleteSpouse(spouse)}
                             className="text-red-600 hover:text-red-700 flex-1 sm:flex-none"
                           >
                             <Trash2 className="w-3 h-3 mr-1" />
                             <span className="hidden sm:inline">Delete</span>
                           </Button>
                         </div>
                       </div>
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <div>
                           <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">IC Number</label>
                           <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{spouse.spouse_ic_number}</p>
                         </div>
                         <div>
                           <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Income</label>
                           <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">RM {parseFloat(String(spouse.spouse_income || '0')).toFixed(2)}</p>
                         </div>
                       </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          )}
        </TabsContent>

        {/* Emergency Contacts Tab */}
        <TabsContent value="emergency" className="space-y-4">
          {tabLoading ? (
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
             <CardHeader>
               <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                 <span>Emergency Contacts</span>
                 <Button size="sm" onClick={handleAddEmergencyContact} className="w-full sm:w-auto">Add Contact</Button>
               </CardTitle>
             </CardHeader>
            <CardContent>
              {profile.emergency_contacts.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No emergency contacts available</p>
              ) : (
                <div className="space-y-4">
                  {profile.emergency_contacts.map((contact) => (
                    <div key={contact.id} className="border rounded-lg p-4">
                       <div className="flex justify-between items-start mb-4">
                         <h4 className="font-medium text-gray-900 dark:text-gray-100">{contact.contact_name}</h4>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditEmergencyContact(contact)}
                          >
                            <Edit className="w-3 h-3 mr-1" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteEmergencyContact(contact)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Relationship</label>
                          <p className="text-gray-900 dark:text-gray-100">{contact.contact_relationship}</p>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Phone</label>
                          <p className="text-gray-900 dark:text-gray-100">{contact.contact_phone}</p>
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Address</label>
                          <p className="text-gray-900 dark:text-gray-100">
                            {[contact.contact_address1, contact.contact_address2, contact.contact_address3]
                              .filter(Boolean)
                              .join(', ')}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          )}
        </TabsContent>

        {/* Children Information Tab */}
        <TabsContent value="children" className="space-y-4">
          {tabLoading ? (
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
             <CardHeader>
               <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                 <span>Children Information</span>
                 <Button size="sm" onClick={handleAddChild} className="w-full sm:w-auto">Add Child</Button>
               </CardTitle>
             </CardHeader>
            <CardContent>
              {profile.children_info.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No children information available</p>
              ) : (
                <div className="space-y-4">
                  {profile.children_info.map((child) => (
                    <div key={child.id} className="border rounded-lg p-4">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-4">
                        <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm sm:text-base">{child.child_name}</h4>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditChild(child)}
                            className="flex-1 sm:flex-none"
                          >
                            <Edit className="w-3 h-3 mr-1" />
                            <span className="hidden sm:inline">Edit</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteChild(child)}
                            className="text-red-600 hover:text-red-700 flex-1 sm:flex-none"
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            <span className="hidden sm:inline">Delete</span>
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-4">
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Birth Date</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{child.child_birth_date}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          )}
        </TabsContent>

        {/* Education Information Tab */}
        <TabsContent value="education" className="space-y-4">
          {tabLoading ? (
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span>Education Information</span>
                <Button size="sm" onClick={handleAddEducation} className="w-full sm:w-auto">Add Education</Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {profile.education_info.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No education information available</p>
              ) : (
                <div className="space-y-4">
                  {profile.education_info.map((education) => (
                    <div key={education.id} className="border rounded-lg p-4">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-4">
                        <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm sm:text-base">{education.institution_name}</h4>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditEducation(education)}
                            className="flex-1 sm:flex-none"
                          >
                            <Edit className="w-3 h-3 mr-1" />
                            <span className="hidden sm:inline">Edit</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteEducation(education)}
                            className="text-red-600 hover:text-red-700 flex-1 sm:flex-none"
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            <span className="hidden sm:inline">Delete</span>
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Qualification</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{education.qualification}</p>
                        </div>
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Start Date</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{education.start_date}</p>
                        </div>
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">End Date</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{education.end_date}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          )}
        </TabsContent>

        {/* Work Experience Tab */}
        <TabsContent value="work" className="space-y-4">
          {tabLoading ? (
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span>Work Experience</span>
                <Button size="sm" onClick={handleAddWorkExperience} className="w-full sm:w-auto">Add Experience</Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {profile.work_experience.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No work experience available</p>
              ) : (
                <div className="space-y-4">
                  {profile.work_experience.map((work) => (
                    <div key={work.id} className="border rounded-lg p-4">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-4">
                        <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm sm:text-base">{work.company_name}</h4>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditWorkExperience(work)}
                            className="flex-1 sm:flex-none"
                          >
                            <Edit className="w-3 h-3 mr-1" />
                            <span className="hidden sm:inline">Edit</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteWorkExperience(work)}
                            className="text-red-600 hover:text-red-700 flex-1 sm:flex-none"
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            <span className="hidden sm:inline">Delete</span>
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Position</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{work.position}</p>
                        </div>
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Start Date</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{work.start_date}</p>
                        </div>
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">End Date</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{work.end_date}</p>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Resign Reason</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{work.resign_reason}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          )}
        </TabsContent>

        {/* Cocurricular Activities Tab */}
        <TabsContent value="cocurricular" className="space-y-4">
          {tabLoading ? (
            <Card>
              <CardHeader>
                <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[...Array(2)].map((_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span>Cocurricular Activities</span>
                <Button size="sm" onClick={handleAddCocurricular} className="w-full sm:w-auto">Add Activity</Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {profile.cocurricular_activities.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No cocurricular activities available</p>
              ) : (
                <div className="space-y-4">
                  {profile.cocurricular_activities.map((activity) => (
                    <div key={activity.id} className="border rounded-lg p-4">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-4">
                        <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm sm:text-base">{activity.institution_name}</h4>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditCocurricular(activity)}
                            className="flex items-center gap-1"
                          >
                            <Edit className="w-3 h-3" />
                            <span className="hidden sm:inline">Edit</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteCocurricular(activity)}
                            className="flex items-center gap-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-900/20"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span className="hidden sm:inline">Delete</span>
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Qualification</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{activity.qualification}</p>
                        </div>
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Start Date</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{activity.start_date}</p>
                        </div>
                        <div>
                          <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">End Date</label>
                          <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{activity.end_date}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          )}
        </TabsContent>

      </Tabs>

      {/* Modals */}
      <SpouseFormModal
        isOpen={spouseModalOpen}
        onClose={() => setSpouseModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        spouse={editingSpouse}
        profileId={profile.id}
      />

      <EmergencyContactFormModal
        isOpen={emergencyContactModalOpen}
        onClose={() => setEmergencyContactModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        emergencyContact={editingEmergencyContact}
        profileId={profile.id}
      />

      <ChildFormModal
        isOpen={childModalOpen}
        onClose={() => setChildModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        child={editingChild}
        profileId={profile.id}
      />

      <EducationFormModal
        isOpen={educationModalOpen}
        onClose={() => setEducationModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        education={editingEducation}
        profileId={profile.id}
      />

      <WorkExperienceFormModal
        isOpen={workExperienceModalOpen}
        onClose={() => setWorkExperienceModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        workExperience={editingWorkExperience}
        profileId={profile.id}
      />

      <CocurricularActivityFormModal
        isOpen={cocurricularModalOpen}
        onClose={() => setCocurricularModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        activity={editingCocurricular}
        profileId={profile.id}
      />

      <DepartmentUpdateModal
        isOpen={departmentModalOpen}
        onClose={() => setDepartmentModalOpen(false)}
        onUpdate={handleDepartmentUpdate}
        departments={departments}
        currentDepartmentId={profile.department_info?.department_id}
      />

      <PositionSelectionModal
        isOpen={positionModalOpen}
        onClose={() => setPositionModalOpen(false)}
        onSelect={async (positionId, positionName) => {
          // Update to use assign_position endpoint with position_id
          // For now, keeping backward compatibility with position name
          await handlePositionSelect(positionName);
        }}
        companyId={profile?.department_info?.company_id}
        currentPosition={profile?.position || null}
      />

      <StaffLeaveEntitlementEditor
        isOpen={entitlementEditorOpen}
        onClose={() => setEntitlementEditorOpen(false)}
        staffId={parseInt(staffId || '0')}
        staffName={profile?.full_name || undefined}
        onUpdate={loadProfile}
      />

      <ProfileEditModal
        isOpen={profileEditModalOpen}
        onClose={() => setProfileEditModalOpen(false)}
        onSave={() => handleOperationWithSkeleton(loadProfile)}
        profile={profile}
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
    </DashboardLayout>
  );
};

export default UserProfileManagement;
