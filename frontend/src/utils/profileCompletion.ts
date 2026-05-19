import type { ExtendedProfile } from '../types/profileExtended';

export const calculateProfileCompletion = (profile: ExtendedProfile): number => {
  let completedFields = 0;
  let totalFields = 0;

  // Basic Information (weight: 40%)
  const basicInfoFields = [
    'full_name',
    'email',
    'phone_number',
    'address',
    'date_of_birth',
    'gender',
    'marital_status',
    'nationality',
    'ic_number',
    'passport_number',
    'emergency_contact_name',
    'emergency_contact_phone',
    'emergency_contact_relationship'
  ];

  basicInfoFields.forEach(field => {
    totalFields++;
    if (profile[field as keyof ExtendedProfile] && 
        String(profile[field as keyof ExtendedProfile]).trim() !== '') {
      completedFields++;
    }
  });

  // Spouse Information (weight: 10%)
  if (profile.spouse_info && profile.spouse_info.length > 0) {
    totalFields++;
    completedFields++;
  } else {
    totalFields++;
  }

  // Emergency Contacts (weight: 10%)
  if (profile.emergency_contacts && profile.emergency_contacts.length > 0) {
    totalFields++;
    completedFields++;
  } else {
    totalFields++;
  }

  // Children Information (weight: 10%)
  if (profile.children_info && profile.children_info.length > 0) {
    totalFields++;
    completedFields++;
  } else {
    totalFields++;
  }

  // Education (weight: 15%)
  if (profile.education_info && profile.education_info.length > 0) {
    totalFields++;
    completedFields++;
  } else {
    totalFields++;
  }

  // Work Experience (weight: 10%)
  if (profile.work_experience && profile.work_experience.length > 0) {
    totalFields++;
    completedFields++;
  } else {
    totalFields++;
  }

  // Cocurricular Activities (weight: 5%)
  if (profile.cocurricular_activities && profile.cocurricular_activities.length > 0) {
    totalFields++;
    completedFields++;
  } else {
    totalFields++;
  }

  return Math.round((completedFields / totalFields) * 100);
};

export const getProfileCompletionStatus = (completion: number): {
  status: 'incomplete' | 'partial' | 'good' | 'complete';
  color: string;
  message: string;
} => {
  if (completion === 100) {
    return {
      status: 'complete',
      color: 'text-green-500',
      message: 'Profile Complete!'
    };
  } else if (completion >= 75) {
    return {
      status: 'good',
      color: 'text-blue-500',
      message: 'Almost Complete'
    };
  } else if (completion >= 50) {
    return {
      status: 'partial',
      color: 'text-yellow-500',
      message: 'Partially Complete'
    };
  } else {
    return {
      status: 'incomplete',
      color: 'text-red-500',
      message: 'Needs Attention'
    };
  }
};







