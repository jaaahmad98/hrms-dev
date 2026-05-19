from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from datetime import date
import logging

from ..models import (
    Profile, Position, Leave_Balance, Position_Leave_Entitlement,
    SpouseInfo, EmergencyContact, ChildInfo, EducationInfo,
    WorkExperience, cocurricularActivity
)
from ..serializers import (
    ProfileSerializer, ProfileDetailSerializer, SpouseInfoSerializer,
    EmergencyContactSerializer, ChildInfoSerializer, EducationInfoSerializer,
    WorkExperienceSerializer, CocurricularActivitySerializer
)
from ..permission import IsOwnerOrCompanyHROrAdmin
from .utils import sync_leave_balances_from_position, get_hr_company

logger = logging.getLogger(__name__)

# -------------------------------
# Profile Management
# -------------------------------
@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def create_profile(request):
    # Ensure regular users can only create their own profile
    staff_id = request.data.get('staffFK')
    
    if staff_id and staff_id != request.user.id:
        # Check if the user is Admin or HR
        role = getattr(request.user, 'roleFk', None)
        if not role or role.role_name.lower() not in ['admin', 'hr']:
            return Response(
                {"error": "You can only create a profile for yourself."},
                status=status.HTTP_403_FORBIDDEN
            )

    serializer = ProfileSerializer(data=request.data)
    if serializer.is_valid():
        profile = serializer.save()
        
        # If position is provided, sync leave balances from Position_Leave_Entitlement
        if profile.position:
            try:
                # Try to find Position by name (matching company if possible)
                company = profile.departmentFK.companyFK if profile.departmentFK else None
                if company:
                    try:
                        position = Position.objects.get(position_name=profile.position, companyFK=company)
                    except Position.DoesNotExist:
                        # Fallback: try without company filter
                        try:
                            position = Position.objects.get(position_name=profile.position)
                        except Position.DoesNotExist:
                            position = None
                else:
                    try:
                        position = Position.objects.get(position_name=profile.position)
                    except Position.DoesNotExist:
                        position = None
                
                if position:
                    year = date.today().year
                    # Force update entitled_days because this is a position assignment
                    sync_leave_balances_from_position(profile, position, year, force_update_entitled_days=True)
            except Exception as e:
                # Log error but don't fail profile creation
                logger.warning(f"Failed to sync leave balances for profile {profile.id}: {str(e)}")
        
        return Response({
            "message": "Profile successfully created",
            "profile": {
                "id": profile.id,
                "staffFK": profile.staffFK.id,
                "departmentFK": profile.departmentFK.id,
                "full_name": profile.full_name,
                "gender": profile.gender,
                "position": profile.position,
                "email": profile.email,
                "phone_number": profile.phone_number
            }
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def update_profile(request, profile_id):
    try:
        profile = Profile.objects.get(id=profile_id)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow update if user is owner, admin, or HR
    if profile.staffFK != request.user and getattr(request.user, 'roleFk', None) and request.user.roleFk.role_name.lower() not in ['admin', 'hr']:
        return Response({"error": "You can only update your own profile."},
                        status=status.HTTP_403_FORBIDDEN)

    # Store old position to check if it changed
    old_position = profile.position
    
    serializer = ProfileSerializer(profile, data=request.data, partial=True)
    if serializer.is_valid():
        updated_profile = serializer.save()
        
        # Check if position was updated
        new_position = updated_profile.position
        if new_position and new_position != old_position:
            # Position was updated, sync leave balances from Position_Leave_Entitlement
            try:
                # Try to find Position by name (matching company if possible)
                company = updated_profile.departmentFK.companyFK if updated_profile.departmentFK else None
                if company:
                    try:
                        position = Position.objects.get(position_name=new_position, companyFK=company)
                    except Position.DoesNotExist:
                        # Fallback: try without company filter
                        try:
                            position = Position.objects.get(position_name=new_position)
                        except Position.DoesNotExist:
                            position = None
                else:
                    try:
                        position = Position.objects.get(position_name=new_position)
                    except Position.DoesNotExist:
                        position = None
                
                if position:
                    year = date.today().year
                    # Force update entitled_days because position was changed
                    sync_leave_balances_from_position(updated_profile, position, year, force_update_entitled_days=True)
            except Exception as e:
                # Log error but don't fail profile update
                logger.warning(f"Failed to sync leave balances for profile {updated_profile.id}: {str(e)}")
        
        return Response({
            "message": "Profile successfully updated",
            "profile": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def delete_profile(request, profile_id):
    try:
        profile = Profile.objects.get(id=profile_id)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

    # Check if user is owner or has role Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if profile.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to delete this profile."},
                        status=status.HTTP_403_FORBIDDEN)

    profile.delete()
    return Response({"message": "Profile successfully deleted"}, status=status.HTTP_204_NO_CONTENT)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def get_profile_details(request, profile_id):
    """
    Get detailed profile information by profile_id.
    Accessible by profile owner, Admin, or HR users.
    """
    try:
        profile = Profile.objects.get(id=profile_id)
    except Profile.DoesNotExist:
        return Response({
            "success": False,
            "error": "Profile not found"
        }, status=status.HTTP_404_NOT_FOUND)

    # Check if user is owner or has role Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if profile.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({
            "success": False,
            "error": "You do not have permission to view this profile."
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Additional check for HR users - they can only access profiles from their own company
    if role and role.role_name.lower() == 'hr' and profile.staffFK != request.user:
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        if hr_company != profile.departmentFK.companyFK:
            return Response({
                "success": False,
                "error": "You can only access profiles from your own company"
            }, status=status.HTTP_403_FORBIDDEN)

    # Use the comprehensive serializer to get all profile data
    serializer = ProfileDetailSerializer(profile)
    
    return Response({
        "success": True,
        "message": f"Profile details for {profile.full_name} retrieved successfully",
        "data": serializer.data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def get_profile_by_staff(request, staff_id):
    """
    Get detailed profile information by staff_id.
    Accessible by profile owner, Admin, or HR users.
    """
    try:
        profile = Profile.objects.get(staffFK_id=staff_id)
    except Profile.DoesNotExist:
        return Response({
            "success": False,
            "error": "Profile not found for this staff member"
        }, status=status.HTTP_404_NOT_FOUND)

    # Check if user is owner or has role Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if profile.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({
            "success": False,
            "error": "You do not have permission to view this profile."
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Additional check for HR users - they can only access profiles from their own company
    if role and role.role_name.lower() == 'hr' and profile.staffFK != request.user:
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        if hr_company != profile.departmentFK.companyFK:
            return Response({
                "success": False,
                "error": "You can only access profiles from your own company"
            }, status=status.HTTP_403_FORBIDDEN)

    # Use the comprehensive serializer to get all profile data
    serializer = ProfileDetailSerializer(profile)
    
    return Response({
        "success": True,
        "message": f"Profile details for {profile.full_name} retrieved successfully",
        "data": serializer.data
    }, status=status.HTTP_200_OK)


# -------------------------------
# Spouse Management
# -------------------------------

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def create_spouse(request):
    profile_id = request.data.get('profileFK')
    try:
        profile = Profile.objects.get(id=profile_id)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow creation if user owns the profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if profile.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to add spouse info to this profile."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = SpouseInfoSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Spouse info successfully created",
            "spouse": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def update_spouse(request, spouse_id):
    try:
        spouse = SpouseInfo.objects.get(id=spouse_id)
    except SpouseInfo.DoesNotExist:
        return Response({"error": "Spouse info not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow update if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if spouse.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to update this spouse info."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = SpouseInfoSerializer(spouse, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Spouse info successfully updated",
            "spouse": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def delete_spouse(request, spouse_id):
    try:
        spouse = SpouseInfo.objects.get(id=spouse_id)
    except SpouseInfo.DoesNotExist:
        return Response({"error": "Spouse info not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow delete if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if spouse.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to delete this spouse info."},
                        status=status.HTTP_403_FORBIDDEN)

    spouse.delete()
    return Response({"message": "Spouse info successfully deleted"}, status=status.HTTP_204_NO_CONTENT)



# -------------------------------
# Emergency Contact Management
# -------------------------------

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def create_emergency_contact(request):
    profile_id = request.data.get('profileFK')
    try:
        profile = Profile.objects.get(id=profile_id)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow creation if user owns the profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if profile.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to add emergency contact to this profile."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = EmergencyContactSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Emergency contact successfully created",
            "contact": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def update_emergency_contact(request, contact_id):
    try:
        contact = EmergencyContact.objects.get(id=contact_id)
    except EmergencyContact.DoesNotExist:
        return Response({"error": "Emergency contact not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow update if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if contact.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to update this emergency contact."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = EmergencyContactSerializer(contact, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Emergency contact successfully updated",
            "contact": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def delete_emergency_contact(request, contact_id):
    try:
        contact = EmergencyContact.objects.get(id=contact_id)
    except EmergencyContact.DoesNotExist:
        return Response({"error": "Emergency contact not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow delete if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if contact.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to delete this emergency contact."},
                        status=status.HTTP_403_FORBIDDEN)

    contact.delete()
    return Response({"message": "Emergency contact successfully deleted"}, status=status.HTTP_204_NO_CONTENT)


# -------------------------------
# Child Info Management
# -------------------------------

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def create_child(request):
    profile_id = request.data.get('profileFK')
    try:
        profile = Profile.objects.get(id=profile_id)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow creation if user owns the profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if profile.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to add child info to this profile."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = ChildInfoSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Child info successfully created",
            "child": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def update_child(request, child_id):
    try:
        child = ChildInfo.objects.get(id=child_id)
    except ChildInfo.DoesNotExist:
        return Response({"error": "Child info not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow update if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if child.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to update this child info."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = ChildInfoSerializer(child, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Child info successfully updated",
            "child": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def delete_child(request, child_id):
    try:
        child = ChildInfo.objects.get(id=child_id)
    except ChildInfo.DoesNotExist:
        return Response({"error": "Child info not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow delete if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if child.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to delete this child info."},
                        status=status.HTTP_403_FORBIDDEN)

    child.delete()
    return Response({"message": "Child info successfully deleted"}, status=status.HTTP_204_NO_CONTENT)



# -------------------------------
# Education Info Management
# -------------------------------

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def create_education(request):
    profile_id = request.data.get('profileFK')
    try:
        profile = Profile.objects.get(id=profile_id)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow creation if user owns the profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if profile.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to add education info to this profile."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = EducationInfoSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Education info successfully created",
            "education": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)



@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def update_education(request, education_id):
    try:
        education = EducationInfo.objects.get(id=education_id)
    except EducationInfo.DoesNotExist:
        return Response({"error": "Education info not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow update if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if education.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to update this education info."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = EducationInfoSerializer(education, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Education info successfully updated",
            "education": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def delete_education(request, education_id):
    try:
        education = EducationInfo.objects.get(id=education_id)
    except EducationInfo.DoesNotExist:
        return Response({"error": "Education info not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow delete if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if education.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to delete this education info."},
                        status=status.HTTP_403_FORBIDDEN)

    education.delete()
    return Response({"message": "Education info successfully deleted"}, status=status.HTTP_204_NO_CONTENT)




# -------------------------------
# Cocurricular Info Management
# -------------------------------



@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def create_cocurricular(request):
    profile_id = request.data.get('profileFK')
    try:
        profile = Profile.objects.get(id=profile_id)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow creation if user owns the profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if profile.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to add cocurricular activity info to this profile."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = CocurricularActivitySerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Cocurricular activity info successfully created",
            "activity": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def update_cocurricular(request, activity_id):
    try:
        activity = cocurricularActivity.objects.get(id=activity_id)
    except cocurricularActivity.DoesNotExist:
        return Response({"error": "Cocurricular activity not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow update if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if activity.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to update this cocurricular activity info."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = CocurricularActivitySerializer(activity, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Cocurricular activity info successfully updated",
            "activity": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def delete_cocurricular(request, activity_id):
    try:
        activity = cocurricularActivity.objects.get(id=activity_id)
    except cocurricularActivity.DoesNotExist:
        return Response({"error": "Cocurricular activity not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow delete if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if activity.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to delete this cocurricular activity info."},
                        status=status.HTTP_403_FORBIDDEN)

    activity.delete()
    return Response({"message": "Cocurricular activity info successfully deleted"}, status=status.HTTP_204_NO_CONTENT)



# -------------------------------
# Work Info Management
# -------------------------------

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def create_work_experience(request):
    profile_id = request.data.get('profileFK')
    try:
        profile = Profile.objects.get(id=profile_id)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow creation if user owns the profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if profile.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to add work experience info to this profile."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = WorkExperienceSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Work experience info successfully created",
            "work_experience": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def update_work_experience(request, work_id):
    try:
        work = WorkExperience.objects.get(id=work_id)
    except WorkExperience.DoesNotExist:
        return Response({"error": "Work experience info not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow update if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if work.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to update this work experience info."},
                        status=status.HTTP_403_FORBIDDEN)

    serializer = WorkExperienceSerializer(work, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Work experience info successfully updated",
            "work_experience": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def delete_work_experience(request, experience_id):
    try:
        work = WorkExperience.objects.get(id=experience_id)
    except WorkExperience.DoesNotExist:
        return Response({"error": "Work experience info not found"}, status=status.HTTP_404_NOT_FOUND)

    # Only allow delete if user owns the related profile or is Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if work.profileFK.staffFK != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({"error": "You do not have permission to delete this work experience info."},
                        status=status.HTTP_403_FORBIDDEN)

    work.delete()
    return Response({"message": "Work experience info successfully deleted"}, status=status.HTTP_204_NO_CONTENT)