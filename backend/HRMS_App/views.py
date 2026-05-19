# views.py
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser
from .models import *
from .serializers import *
from django.utils import timezone
from datetime import datetime, timedelta, date
from decimal import Decimal
from rest_framework.permissions import IsAuthenticated, AllowAny
from .permission import *
from rest_framework_simplejwt.exceptions import TokenError
from .authentication import CustomRefreshToken
from django.http import JsonResponse
from django.db.models import Sum, Q
from django.db import transaction
from django.conf import settings
from django.core.exceptions import ValidationError
from django.urls import reverse
from django.shortcuts import get_object_or_404
import math
import uuid
import boto3


def format_company_address(company):
    """
    Helper function to format company address by combining address fields
    """
    address_parts = []
    if company.company_address1:
        address_parts.append(company.company_address1)
    if company.company_address2:
        address_parts.append(company.company_address2)
    if company.company_address3:
        address_parts.append(company.company_address3)
    
    return ", ".join(address_parts) if address_parts else "No address provided"


def format_location_address(location):
    """Combine Location address lines for API payloads."""
    if not location:
        return ""
    parts = []
    for field in (location.address1, location.address2, location.address3):
        if field:
            parts.append(str(field).strip())
    return ", ".join(parts) if parts else ""


def get_active_staff_shift_for_date(staff, on_date):
    """
    StaffShift that applies on a calendar date: started on/before date,
    not deleted, active shift template, and either no end (ongoing) or end >= date.
    """
    if on_date is None:
        on_date = timezone.now().date()
    return (
        StaffShift.objects.filter(
            staffFK=staff,
            start_date__lte=on_date,
            is_deleted=False,
            shiftFK__is_active=True,
        )
        .filter(Q(end_date__gte=on_date) | Q(end_date__isnull=True))
        .select_related("shiftFK", "locationFK")
        .order_by("-start_date", "-id")
        .first()
    )


def haversine_distance_meters(lat1, lon1, lat2, lon2):
    """Great-circle distance in meters."""
    R = 6371000.0
    phi1 = math.radians(float(lat1))
    phi2 = math.radians(float(lat2))
    dphi = math.radians(float(lat2) - float(lat1))
    dlambda = math.radians(float(lon2) - float(lon1))
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    a = min(1.0, max(0.0, a))
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


def validate_clock_geo_for_location(latitude, longitude, location):
    """
    Returns (True, None) if within radius, else (False, error_message).
    """
    if location is None:
        return False, "Work location is not configured for your shift. Please contact HR."
    try:
        lat_f = float(latitude)
        lon_f = float(longitude)
    except (TypeError, ValueError):
        return False, "Invalid coordinates submitted."
    dist = haversine_distance_meters(
        lat_f, lon_f, float(location.latitude), float(location.longitude)
    )
    radius_m = int(location.radius) if location.radius is not None else 0
    if dist > radius_m:
        return False, (
            f"You are approximately {int(dist)}m from {location.location_name}; "
            f"must be within {radius_m}m to clock in or out."
        )
    return True, None


def sync_leave_balances_from_position(profile, position, year=None, force_update_entitled_days=False):
    """
    Helper function to sync leave balances from Position_Leave_Entitlement to Leave_Balance.
    
    IMPORTANT: This function copies position entitlements into staff leave balances.
    - Position entitlements are TEMPLATES
    - Staff balances are COPIES that should only update on position assignment
    
    Args:
        profile: Profile instance
        position: Position instance or position_id (int) or position_name (str)
        year: Year for leave balance (defaults to current year)
        force_update_entitled_days: If True, update entitled_days even for existing balances.
                                   Should only be True when position is being assigned/changed.
                                   If False, only create new balances, don't update existing ones.
    
    Returns:
        list: List of created/updated leave balance info
    """
    from datetime import date
    
    if year is None:
        year = date.today().year
    
    # Handle different position input types
    if isinstance(position, int):
        # position_id provided
        try:
            position_obj = Position.objects.get(pk=position)
        except Position.DoesNotExist:
            return []
    elif isinstance(position, str):
        # position_name provided - need to find by name
        # Try to get position from the same company as the profile
        try:
            company = profile.departmentFK.companyFK
            position_obj = Position.objects.get(position_name=position, companyFK=company)
        except Position.DoesNotExist:
            # Try without company filter as fallback
            try:
                position_obj = Position.objects.get(position_name=position)
            except Position.DoesNotExist:
                return []
    else:
        # Position object provided
        position_obj = position
    
    # Get entitlements for this position
    entitlements = Position_Leave_Entitlement.objects.filter(position_id=position_obj)
    
    created_balances = []
    for entitlement in entitlements:
        # Get or create leave balance
        leave_balance, created = Leave_Balance.objects.get_or_create(
            profileFK=profile,
            leave_type_id=entitlement.leave_type_id,
            year=year,
            defaults={
                "carry_forward_days": 0.0,
                "entitled_days": entitlement.entitled_days,
                "used_days": 0.0,
            },
        )
        
        # If balance already exists, only update entitled_days if this is a position assignment
        # (force_update_entitled_days=True). Otherwise, preserve existing entitled_days.
        # This ensures position entitlement changes don't affect existing staff balances.
        if not created and force_update_entitled_days:
            # Only update entitled_days if it's different (to avoid unnecessary updates)
            if leave_balance.entitled_days != entitlement.entitled_days:
                leave_balance.entitled_days = entitlement.entitled_days
                leave_balance.save()
                # Note: carry_forward_days and used_days are preserved (not reset)
        
        created_balances.append({
            "leave_type": entitlement.leave_type_id.leave_name,
            "entitled_days": entitlement.entitled_days,
            "created": created,
            "updated": not created and force_update_entitled_days
        })
    
    return created_balances


def get_company_info(company):
    """
    Helper function to get formatted company information
    """
    return {
        "id": company.id,
        "name": company.company_name,
        "address": format_company_address(company),
        "phone": company.company_phone,
        "email": company.company_email,
        "address1": company.company_address1,
        "address2": company.company_address2,
        "address3": company.company_address3
    }


SIGNED_FORM_MAX_BYTES = 5 * 1024 * 1024  # 5 MB
SIGNED_FORM_ALLOWED_MIME = {
    "application/pdf",
    "image/jpeg",
    "image/png"
}


def _can_user_access_leave_request(user, leave_request):
    if not user or not getattr(user, "is_authenticated", False):
        return False
    role = getattr(getattr(user, "roleFk", None), "role_name", "")
    if role and role.lower() in ["admin", "hr"]:
        return True
    staff = getattr(leave_request.profileFK, "staffFK", None)
    return staff and staff.id == user.id


def record_signature_audit(leave_request, action, actor=None, description=None, metadata=None):
    if not leave_request:
        return
    LeaveSignatureAudit.objects.create(
        leave_request=leave_request,
        actor=actor if isinstance(actor, Staff) else None,
        action=action,
        description=description,
        metadata=metadata or {}
    )


def _generate_presigned_form_url(key):
    bucket = getattr(settings, "AWS_STORAGE_BUCKET_NAME", None)
    if not bucket or not key:
        return None
    try:
        session = boto3.session.Session()
        client = session.client(
            "s3",
            region_name=getattr(settings, "AWS_S3_REGION_NAME", None),
            config=None
        )
        return client.generate_presigned_url(
            ClientMethod="get_object",
            Params={"Bucket": bucket, "Key": key},
            ExpiresIn=getattr(settings, "SIGNED_FORM_URL_EXPIRY_SECONDS", 900)
        )
    except Exception:
        return None


def _current_signed_form_url(leave_request):
    if leave_request and leave_request.signed_form_key:
        url = _generate_presigned_form_url(leave_request.signed_form_key)
        if url:
            return url
    if leave_request and leave_request.scanned_form:
        try:
            return leave_request.scanned_form.url
        except Exception:
            return None
    return None


def _save_signed_form(leave_request, uploaded_file, actor=None):
    if not uploaded_file:
        raise ValidationError("signed_form file is required.")
    if uploaded_file.size > SIGNED_FORM_MAX_BYTES:
        raise ValidationError("Signed form must be smaller than 5 MB.")
    content_type = uploaded_file.content_type or ""
    if content_type not in SIGNED_FORM_ALLOWED_MIME:
        raise ValidationError("Only PDF, JPEG, or PNG files are allowed.")

    storage_name = f"signed_forms/{leave_request.request_id}/{uuid.uuid4().hex}_{uploaded_file.name}"
    leave_request.scanned_form.save(storage_name, uploaded_file, save=False)
    leave_request.signed_form_key = leave_request.scanned_form.name
    leave_request.signature_status = LeaveSignatureStatus.UPLOADED
    leave_request.signature_uploaded_at = timezone.now()
    if not leave_request.uploaded_proof_at:
        leave_request.uploaded_proof_at = timezone.now()
    leave_request.save(update_fields=[
        "scanned_form",
        "signed_form_key",
        "signature_status",
        "signature_uploaded_at",
        "uploaded_proof_at"
    ])

    record_signature_audit(
        leave_request,
        LeaveSignatureAuditAction.SIGNED_FORM_UPLOADED,
        actor=actor,
        metadata={
            "filename": uploaded_file.name,
            "content_type": content_type,
            "size_bytes": uploaded_file.size
        }
    )

    return {
        "file_url": _current_signed_form_url(leave_request),
        "signature_status": leave_request.signature_status,
        "signature_uploaded_at": leave_request.signature_uploaded_at
    }


# -------------------------------
# User Management Views
# -------------------------------
@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def register_user(request):
    serializer = StaffSerializer(data=request.data)
    if serializer.is_valid():
        staff = serializer.save()
        return Response({
            "message": "User successfully created",
            "user": {
                "id": staff.id,
                "username": staff.username,
                "role_name": staff.roleFk.role_name if staff.roleFk else None,
                "role_id": staff.roleFk.id if staff.roleFk else None,
                "device_info": staff.device_info
            }
        }, status=status.HTTP_201_CREATED)
    
    # Handle specific validation errors with better messages
    if 'username' in serializer.errors:
        if 'unique' in str(serializer.errors['username']):
            return Response({
                "error": "Staff with this username already exists."
            }, status=status.HTTP_400_BAD_REQUEST)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def update_user(request, staff_id):
    try:
        staff = Staff.objects.get(id=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)

    serializer = StaffSerializer(staff, data=request.data, partial=True)
    if serializer.is_valid():
        password = request.data.get('password')
        password_updated = False
        
        if password:
            staff.set_password(password)
            staff.save()
            password_updated = True
            
        updated_staff = serializer.save()
        
        message = "User successfully updated"
        if password_updated:
            message += " (password updated)"
        else:
            message += " (password unchanged)"
            
        return Response({
            "message": message,
            "password_updated": password_updated,
            "user": {
                "id": updated_staff.id,
                "username": updated_staff.username,
                "role_name": updated_staff.roleFk.role_name if updated_staff.roleFk else None,
                "role_id": updated_staff.roleFk.id if updated_staff.roleFk else None,
                "device_info": updated_staff.device_info
            }
        }, status=status.HTTP_200_OK)

    # Handle specific validation errors with better messages
    if 'username' in serializer.errors:
        if 'unique' in str(serializer.errors['username']):
            return Response({
                "error": "Staff with this username already exists."
            }, status=status.HTTP_400_BAD_REQUEST)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def delete_user(request, staff_id):
    try:
        staff = Staff.objects.get(id=staff_id)
        staff.delete()
        return Response({"message": "Staff successfully deleted"}, status=status.HTTP_200_OK)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def reset_device_info(request, staff_id):
    """
    Reset device info for a staff member.
    Only Admin and HR (from the same company) can use this function.
    This allows staff to login from a new device.
    """
    try:
        staff = Staff.objects.get(id=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this staff (same company)
    if request.user.roleFk.role_name.lower() == 'hr':
        try:
            # Get HR user's company
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            # Get staff's company
            staff_profile = Profile.objects.get(staffFK=staff)
            staff_company = staff_profile.departmentFK.companyFK
            
            # Check if they're from the same company
            if hr_company != staff_company:
                return Response({
                    "error": "You can only reset device info for staff in your company"
                }, status=status.HTTP_403_FORBIDDEN)
                
        except Profile.DoesNotExist:
            return Response({
                "error": "Profile not found for staff member"
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Reset device info
    old_device_info = staff.device_info
    staff.device_info = None
    staff.save()
    
    # Get staff profile info for response
    try:
        staff_profile = Profile.objects.get(staffFK=staff)
        department_name = staff_profile.departmentFK.department_name
        company_name = staff_profile.departmentFK.companyFK.company_name
    except Profile.DoesNotExist:
        department_name = "N/A"
        company_name = "N/A"
    
    return Response({
        "success": True,
        "message": "Device info successfully reset",
        "staff_info": {
            "id": staff.id,
            "username": staff.username,
            "role_name": staff.roleFk.role_name if staff.roleFk else None,
            "department": department_name,
            "company": company_name,
            "old_device_info": old_device_info,
            "new_device_info": None
        }
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_own_password(request):
    """
    Allow users to update their own password.
    Requires current password for verification.
    """
    current_password = request.data.get('current_password')
    new_password = request.data.get('new_password')
    
    if not current_password or not new_password:
        return Response({
            "error": "Both current_password and new_password are required"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Validate new password strength
    if len(new_password) < 6:
        return Response({
            "error": "New password must be at least 6 characters long"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Verify current password
    if not request.user.check_password(current_password):
        return Response({
            "error": "Current password is incorrect"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Update password
    request.user.set_password(new_password)
    request.user.save()
    
    return Response({
        "success": True,
        "message": "Password updated successfully"
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_users(request):
    """
    List all users with username, role name, and role ID.
    Only accessible by Admin or HR users.
    Supports pagination with page and page_size query parameters.
    """
    # Get pagination parameters from query string
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    # Validate pagination parameters
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:  # Limit page size to prevent abuse
        page_size = 10
    
    # Get users based on user's role and company
    if request.user.roleFk.role_name.lower() == 'admin':
        # Admin can see all users
        total_users = Staff.objects.count()
        users = Staff.objects.select_related('roleFk').all()
    else:
        # HR can only see users from their own company
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            # Get users from HR's company through their profiles
            users = Staff.objects.filter(
                staff_profiles__departmentFK__companyFK=hr_company
            ).select_related('roleFk').distinct()
            total_users = users.count()
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    
    # Get paginated users with role information
    paginated_users = users[start_index:end_index]
    
    # Create a simplified data structure with only required fields
    users_data = []
    for user in paginated_users:
        user_data = {
            'id': user.id,
            'username': user.username,
            'role_name': user.roleFk.role_name if user.roleFk else None,
            'role_id': user.roleFk.id if user.roleFk else None,
            'device_info': user.device_info if user.device_info else None
        }
        users_data.append(user_data)
    
    # Calculate pagination metadata
    total_pages = (total_users + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": "Users retrieved successfully",
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_users": total_users,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "users": users_data
    }, status=status.HTTP_200_OK)

    
@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_users_by_company(request, company_id):
    """
    List users from a specific company with detailed information including username, role, device info, shifts, locations, and department.
    Only accessible by Admin or HR users.
    Supports pagination with page and page_size query parameters.
    """
    # Get pagination parameters from query string
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    # Validate pagination parameters
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:  # Limit page size to prevent abuse
        page_size = 10
    
    try:
        # Verify company exists
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({
            "success": False,
            "error": "Company not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this company
    if request.user.roleFk.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            if hr_company != company:
                return Response({
                    "success": False,
                    "error": "You can only access users from your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Get users from the specific company through their profiles
    # Users are connected to companies through Profile -> Department -> Company
    company_users = Staff.objects.filter(
        staff_profiles__departmentFK__companyFK=company
    ).select_related('roleFk').distinct()
    
    # Get total count for pagination info
    total_users = company_users.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    
    # Get paginated users with role information
    users = company_users[start_index:end_index]
    
    # Create detailed data structure for each user
    users_data = []
    for user in users:
        # Get basic staff information
        staff_data = {
            "id": user.id,
            "username": user.username,
            "role_name": user.roleFk.role_name if user.roleFk else None,
            "role_id": user.roleFk.id if user.roleFk else None,
            "device_info": user.device_info
        }

        # Get department information and profile position
        try:
            profile = Profile.objects.get(staffFK=user)
            department_data = {
                "id": profile.departmentFK.id,
                "name": profile.departmentFK.department_name,
                "location": profile.departmentFK.department_location
            }
            profile_data = {
                "position": profile.position
            }
        except Profile.DoesNotExist:
            department_data = None
            profile_data = None

        # Get staff location assignments from StaffShift (simplified)
        staff_shifts_for_locations = StaffShift.objects.filter(staffFK=user, is_deleted=False)
        location_assignments = [
            {
                "id": assignment.id,
                "location_name": assignment.locationFK.location_name,
                "location_type": assignment.locationFK.location_type,
                "shift_name": assignment.shiftFK.shift_name,
                "start_date": assignment.start_date,
                "end_date": assignment.end_date
            } for assignment in staff_shifts_for_locations
        ]

        # Get staff shift assignments (simplified)
        staff_shifts = StaffShift.objects.filter(staffFK=user, is_deleted=False)
        shift_assignments = [
            {
                "id": assignment.id,
                "location_name": assignment.locationFK.location_name,
                "shift_name": assignment.shiftFK.shift_name,
                "shift_type": assignment.shiftFK.shift_type,
                "start_hour": assignment.shiftFK.start_hour,
                "end_hour": assignment.shiftFK.end_hour,
                "start_date": assignment.start_date,
                "end_date": assignment.end_date
            } for assignment in staff_shifts
        ]

        user_data = {
            "staff": staff_data,
            "department": department_data,
            "profile": profile_data,
            "location_assignments": location_assignments,
            "shift_assignments": shift_assignments
        }
        users_data.append(user_data)
    
    # Calculate pagination metadata
    total_pages = (total_users + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": f"Users from company '{company.company_name}' retrieved successfully",
        "company_info": {
            "company_id": company.id,
            "company_name": company.company_name
        },
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_users": total_users,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "users": users_data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_users_by_department(request, department_id):
    """
    List users from a specific department with username, role name, and role ID.
    Only accessible by Admin or HR users.
    Supports pagination with page and page_size query parameters.
    """
    # Get pagination parameters from query string
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    # Validate pagination parameters
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:  # Limit page size to prevent abuse
        page_size = 10
    
    try:
        # Verify department exists
        department = Department.objects.get(id=department_id)
    except Department.DoesNotExist:
        return Response({
            "success": False,
            "error": "Department not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this department's company
    if request.user.roleFk.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            if hr_company != department.companyFK:
                return Response({
                    "success": False,
                    "error": "You can only access users from departments in your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Get users from the specific department through their profiles
    # Users are connected to departments through Profile -> Department
    department_users = Staff.objects.filter(
        staff_profiles__departmentFK=department
    ).select_related('roleFk').distinct()
    
    # Get total count for pagination info
    total_users = department_users.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    
    # Get paginated users with role information
    users = department_users[start_index:end_index]
    
    # Create a simplified data structure with only required fields
    users_data = []
    for user in users:
        user_data = {
            'id': user.id,
            'username': user.username,
            'role_name': user.roleFk.role_name if user.roleFk else None,
            'role_id': user.roleFk.id if user.roleFk else None,
            'device_info': user.device_info if user.device_info else None
        }
        users_data.append(user_data)
    
    # Calculate pagination metadata
    total_pages = (total_users + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": f"Users from department '{department.department_name}' from company '{department.companyFK.company_name}' retrieved successfully",
        "department_info": {
            "department_id": department.id,
            "department_name": department.department_name,
            "department_location": department.department_location,
            "company_id": department.companyFK.id,
            "company_name": department.companyFK.company_name
        },
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_users": total_users,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "users": users_data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdmin])
def list_admin_users(request):
    """
    List all users with admin role.
    Only accessible by Admin users.
    Supports pagination with page and page_size query parameters.
    """
    # Get pagination parameters from query string
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    # Validate pagination parameters
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:  # Limit page size to prevent abuse
        page_size = 10
    
    # Get admin role
    try:
        admin_role = Role.objects.get(role_name='admin')
    except Role.DoesNotExist:
        return Response({
            "success": False,
            "error": "Admin role not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Get all users with admin role
    admin_users = Staff.objects.filter(roleFk=admin_role).select_related('roleFk')
    total_users = admin_users.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    
    # Get paginated users
    paginated_users = admin_users[start_index:end_index]
    
    # Create response data
    users_data = []
    for user in paginated_users:
        user_data = {
            'id': user.id,
            'username': user.username,
            'role_name': user.roleFk.role_name if user.roleFk else None,
            'role_id': user.roleFk.id if user.roleFk else None,
            'device_info': user.device_info
        }
        users_data.append(user_data)
    
    # Calculate pagination info
    total_pages = (total_users + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": f"Admin users retrieved successfully",
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_users": total_users,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "admin_users": users_data
    }, status=status.HTTP_200_OK)



    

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
                import logging
                logger = logging.getLogger(__name__)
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
                import logging
                logger = logging.getLogger(__name__)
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
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            profile_company = profile.departmentFK.companyFK
            
            if hr_company != profile_company:
                return Response({
                    "success": False,
                    "error": "You can only access profiles from your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)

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
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            profile_company = profile.departmentFK.companyFK
            
            if hr_company != profile_company:
                return Response({
                    "success": False,
                    "error": "You can only access profiles from your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)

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


# -------------------------------
# Location  Management
# -------------------------------

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def create_location(request):
    serializer = LocationSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({"message": "Location created", "data": serializer.data}, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def update_location(request, location_id):
    try:
        location = Location.objects.get(id=location_id)
    except Location.DoesNotExist:
        return Response({"error": "Location not found"}, status=status.HTTP_404_NOT_FOUND)
    
    serializer = LocationSerializer(location, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({"message": "Location updated", "data": serializer.data})
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def delete_location(request, location_id):
    try:
        location = Location.objects.get(id=location_id, is_deleted=False)
    except Location.DoesNotExist:
        return Response({"error": "Location not found"}, status=status.HTTP_404_NOT_FOUND)
    
    # Soft delete - mark as deleted instead of removing from database
    location.is_deleted = True
    location.save()
    return Response({"message": "Location deleted"}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_location_details(request, location_id):
    """
    Get detailed location information by location_id.
    Accessible by Admin, HR users (within company), or staff assigned to the location.
    """
    try:
        location = Location.objects.get(id=location_id)
    except Location.DoesNotExist:
        return Response({
            "success": False,
            "error": "Location not found"
        }, status=status.HTTP_404_NOT_FOUND)

    # Check user permissions
    user_role = getattr(request.user, 'roleFk', None)
    
    # Admin can access any location
    if user_role and user_role.role_name.lower() == 'admin':
        pass  # Allow access
    
    # HR users can only access locations in their company
    elif user_role and user_role.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            if hr_company != location.companyFK:
                return Response({
                    "success": False,
                    "error": "You can only access locations in your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Regular staff can only access locations they are assigned to
    else:
        # Check if staff is assigned to this location via StaffShift
        is_assigned = StaffShift.objects.filter(
            staffFK=request.user,
            locationFK=location,
            is_deleted=False
        ).exists()
        
        # Also check if staff has shifts at this location
        has_shifts = StaffShift.objects.filter(
            staffFK=request.user,
            locationFK=location,
            is_deleted=False
        ).exists()
        
        if not (is_assigned or has_shifts):
            return Response({
                "success": False,
                "error": "You can only access locations you are assigned to or have shifts at"
            }, status=status.HTTP_403_FORBIDDEN)

    # Prepare simple location data
    location_data = {
        "id": location.id,
        "location_name": location.location_name,
        "location_type": location.location_type,
        "latitude": location.latitude,
        "longitude": location.longitude,
        "radius": location.radius,
        "address1": location.address1,
        "address2": location.address2,
        "address3": location.address3,
        "company_id": location.companyFK.id,
        "company_name": location.companyFK.company_name
    }

    return Response({
        "success": True,
        "message": f"Location details for '{location.location_name}' retrieved successfully",
        "data": location_data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdmin])
def list_locations(request):
    locations = Location.objects.filter(is_deleted=False)
    serializer = LocationSerializer(locations, many=True)
    return Response({"locations": serializer.data}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_locations_by_company(request, company_id):
    """
    List all locations for a specific company.
    Accessible by Admin or HR in the same company.
    """
    try:
        # Check if company exists
        company = Company.objects.get(id=company_id)
        
        # Get locations for the company
        locations = Location.objects.filter(companyFK=company, is_deleted=False)
        
        # Check if user is HR in the same company
        if request.user.roleFk and request.user.roleFk.role_name.lower() == "hr":
            try:
                hr_profile = Profile.objects.get(staffFK=request.user)
                hr_company = hr_profile.departmentFK.companyFK
                if hr_company != company:
                    return Response({
                        'success': False,
                        'error': 'You can only view locations in your own company'
                    }, status=status.HTTP_403_FORBIDDEN)
            except Profile.DoesNotExist:
                return Response({
                    'success': False,
                    'error': 'HR profile not found. Please create a profile first.'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        serializer = LocationSerializer(locations, many=True)
        
        return Response({
            'success': True,
            'message': f'Locations for company: {company.company_name}',
            'company_id': company_id,
            'company_name': company.company_name,
            'count': locations.count(),
            'locations': serializer.data
        }, status=status.HTTP_200_OK)
        
    except Company.DoesNotExist:
        return Response({
            'success': False,
            'error': 'Company not found'
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            'success': False,
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)





# -------------------------------
# Login View
# -------------------------------
@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    username = request.data.get("username")
    password = request.data.get("password")
    device_info = request.data.get("device_info")

    if not username or not password or not device_info:
        return Response({"error": "Missing fields"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = Staff.objects.get(username=username)
    except Staff.DoesNotExist:
        return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)

    if not user.check_password(password):
        return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)

    # Employee restriction: can login only from registered device
    if user.roleFk and user.roleFk.role_name.lower() == "employee":
        if user.device_info and user.device_info != device_info:
            return Response({"error": "Employee can login only from registered device"},
                            status=status.HTTP_403_FORBIDDEN)
        elif not user.device_info:
            user.device_info = device_info
            user.save()

    # Get profile information including company and department
    profile_info = None
    try:
        profile = Profile.objects.select_related('departmentFK__companyFK').get(staffFK=user)
        profile_info = {
            "full_name": profile.full_name,
            "departmentFK": profile.departmentFK.id,
            "companyFK": profile.departmentFK.companyFK.id
        }
    except Profile.DoesNotExist:
        profile_info = {
            "full_name": None,
            "departmentFK": None,
            "companyFK": None
        }

    # Use custom refresh token
    refresh = CustomRefreshToken.for_user(user)
    return Response({
        "message": "Login successful",
        "staff_id": user.id,
        "username": user.username,
        "role": user.roleFk.role_name if user.roleFk else None,
        "profile": profile_info,
        "refresh": str(refresh),
        "access": str(refresh.access_token),
    }, status=status.HTTP_200_OK)


# -------------------------------
# Company and Department Management
# -------------------------------

@api_view(['POST'])
@permission_classes([IsAuthenticated , IsAdmin]) 
def create_company(request):
    serializer = CompanySerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Company successfully created",
            "company": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdmin])
def list_companies(request):
    """
    List all companies in the system.
    Only accessible by Admin users.
    Supports pagination with page and page_size query parameters.
    """
    # Get pagination parameters from query string
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    # Validate pagination parameters
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:  # Limit page size to prevent abuse
        page_size = 10
    
    # Get all companies
    companies = Company.objects.all().order_by('id')
    total_companies = companies.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    paginated_companies = companies[start_index:end_index]
    
    # Create company data with statistics
    companies_data = []
    for company in paginated_companies:
        # Get company statistics
        total_departments = Department.objects.filter(companyFK=company).count()
        total_locations = Location.objects.filter(companyFK=company, is_deleted=False).count()
        # Count staff through Profile -> Department -> Company relationship
        total_staff = Staff.objects.filter(staff_profiles__departmentFK__companyFK=company).distinct().count()
        total_shifts = Shift.objects.filter(companyFK=company, is_deleted=False).count()
        
        company_data = {
            'id': company.id,
            'company_name': company.company_name,
            'company_address1': company.company_address1,
            'company_address2': company.company_address2,
            'company_address3': company.company_address3,
            'company_phone': company.company_phone,
            'company_email': company.company_email,
            'full_address': format_company_address(company),
            'statistics': {
                'total_departments': total_departments,
                'total_locations': total_locations,
                'total_staff': total_staff,
                'total_shifts': total_shifts
            }
        }
        companies_data.append(company_data)
    
    # Calculate pagination metadata
    total_pages = (total_companies + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": "Companies retrieved successfully",
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_companies": total_companies,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "companies": companies_data
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated , IsAdminOrCompanyHR])   
def update_company(request, company_id):
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({"error": "Company not found"}, status=status.HTTP_404_NOT_FOUND)

    serializer = CompanySerializer(company, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Company successfully updated",
            "company": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated , IsAdmin])
def delete_company(request, company_id):
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({"error": "Company not found"}, status=status.HTTP_404_NOT_FOUND)

    company.delete()
    return Response(
        {"message": "Company successfully deleted"},
        status=status.HTTP_204_NO_CONTENT
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def get_company_details(request, company_id):
    """
    Get detailed company information by company_id.
    Accessible by Admin or HR users (HR can only access their own company).
    """
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({
            "success": False,
            "error": "Company not found"
        }, status=status.HTTP_404_NOT_FOUND)

    # Check if HR user can access this company
    if request.user.roleFk.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            if hr_company != company:
                return Response({
                    "success": False,
                    "error": "You can only access details for your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
                            return Response({
                    "success": False,
                    "error": "HR profile not found. Please create a profile first."
                }, status=status.HTTP_404_NOT_FOUND)

    # Get related departments for this company
    departments = Department.objects.filter(companyFK=company)
    total_departments = departments.count()
    
    # Get related locations for this company
    locations = Location.objects.filter(companyFK=company, is_deleted=False)
    total_locations = locations.count()
    
    # Get related shifts for this company
    shifts = Shift.objects.filter(companyFK=company, is_deleted=False)
    total_shifts = shifts.count()
    
    # Get total staff count for this company through profiles
    total_staff = Staff.objects.filter(
        staff_profiles__departmentFK__companyFK=company
    ).distinct().count()

    # Prepare comprehensive company data
    company_data = {
        "company": {
            **get_company_info(company),

        },
        "statistics": {
            "total_departments": total_departments,
            "total_locations": total_locations,
            "total_shifts": total_shifts,
            "total_staff": total_staff
        },
        "departments": [
            {
                "id": dept.id,
                "department_name": dept.department_name
            } for dept in departments
        ],
        "locations": [
            {
                "id": loc.id,
                "location_name": loc.location_name
            } for loc in locations
        ],
        "shifts": [
            {
                "id": shift.id,
                "shift_name": shift.shift_name
            } for shift in shifts
        ]
    }

    return Response({
        "success": True,
        "message": f"Company details for '{company.company_name}' retrieved successfully",
        "data": company_data
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def create_department(request):
    serializer = DepartmentSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Department successfully created",
            "department": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def update_department(request, department_id):
    try:
        department = Department.objects.get(id=department_id)
    except Department.DoesNotExist:
        return Response({"error": "Department not found"}, status=status.HTTP_404_NOT_FOUND)

    serializer = DepartmentSerializer(department, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Department successfully updated",
            "department": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def delete_department(request, department_id):
    try:
        department = Department.objects.get(id=department_id)
    except Department.DoesNotExist:
        return Response({"error": "Department not found"}, status=status.HTTP_404_NOT_FOUND)

    department.delete()
    return Response(
        {"message": "Department successfully deleted"},
        status=status.HTTP_204_NO_CONTENT
        
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def get_department_details(request, department_id):
    """
    Get detailed department information by department_id.
    Accessible by Admin or HR users (HR can only access departments in their company).
    """
    try:
        department = Department.objects.get(id=department_id)
    except Department.DoesNotExist:
        return Response({
            "success": False,
            "error": "Department not found"
        }, status=status.HTTP_404_NOT_FOUND)

    # Check if HR user can access this department's company
    if request.user.roleFk.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            if hr_company != department.companyFK:
                return Response({
                    "success": False,
                    "error": "You can only access departments in your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)

    # Get total staff count for this department
    total_staff_in_department = Profile.objects.filter(departmentFK=department).count()

    # Prepare focused department data
    department_data = {
        "department": {
            "id": department.id,
            "department_name": department.department_name,
            "department_location": department.department_location
        },
        "company": {
            "id": department.companyFK.id,
            "company_name": department.companyFK.company_name
        },
        "total_staff_in_department": total_staff_in_department
    }

    return Response({
        "success": True,
        "message": f"Department details for '{department.department_name}' from company '{department.companyFK.company_name}' retrieved successfully",
        "data": department_data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdmin])
def list_all_departments(request):
    """
    List every department across every company. Admin-only — used by the
    admin Manage Departments page since admin staff are not bound to a
    single company.
    """
    departments = Department.objects.select_related('companyFK').all()
    departments_data = []
    for department in departments:
        total_staff = Profile.objects.filter(departmentFK=department).count()
        company = department.companyFK
        departments_data.append({
            "id": department.id,
            "department_name": department.department_name,
            "department_location": department.department_location,
            "total_staff": total_staff,
            "company": {
                "id": company.id,
                "company_name": company.company_name,
            },
        })

    return Response({
        "success": True,
        "message": "All departments retrieved successfully",
        "data": {
            "total_departments": len(departments_data),
            "departments": departments_data,
        },
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_departments_by_company(request, company_id):
    """
    List all departments for a specific company by company_id.
    Only accessible by Admin users for administrative purposes.
    """
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({
            "success": False,
            "error": "Company not found"
        }, status=status.HTTP_404_NOT_FOUND)

    # Get all departments for this company
    departments = Department.objects.filter(companyFK=company)
    
    # Prepare department data with staff count
    departments_data = []
    for department in departments:
        total_staff = Profile.objects.filter(departmentFK=department).count()
        department_data = {
            "id": department.id,
            "department_name": department.department_name,
            "department_location": department.department_location,
            "total_staff": total_staff
        }
        departments_data.append(department_data)

    return Response({
        "success": True,
        "message": f"Departments for company '{company.company_name}' retrieved successfully",
        "data": {
            "company": {
                "id": company.id,
                "company_name": company.company_name
            },
            "total_departments": len(departments_data),
            "departments": departments_data
        }
    }, status=status.HTTP_200_OK)


# -------------------------------
# Shift Management
# -------------------------------
@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def create_shift(request):
    """
    Create a new shift template for the company.
    Only accessible by Admin or HR users.
    """
    try:
        # Check if shift name already exists for this company
        shift_name = request.data.get('shift_name')
        companyFK = request.data.get('companyFK')
        
        if shift_name and companyFK:
            if Shift.objects.filter(shift_name=shift_name, companyFK=companyFK).exists():
                return Response({
                    'success': False,
                    'error': f'Shift name "{shift_name}" already exists in this company'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        serializer = ShiftSerializer(data=request.data)
        if serializer.is_valid():
            shift = serializer.save()
            return Response({
                "success": True,
                "message": "Shift created successfully",
                "shift": serializer.data
            }, status=status.HTTP_201_CREATED)
        else:
            return Response({
                "success": False,
                "error": serializer.errors
            }, status=status.HTTP_400_BAD_REQUEST)
            
    except Exception as e:
        return Response({
            'success': False,
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def update_shift(request, shift_id):
    """
    Update an existing shift template for the company.
    Only accessible by Admin or HR users.
    """
    try:
        shift = Shift.objects.get(id=shift_id)
        
        # Check if the updated name conflicts with existing shifts in the same company
        new_shift_name = request.data.get('shift_name')
        companyFK = request.data.get('companyFK', shift.companyFK.id)
        
        if new_shift_name and new_shift_name != shift.shift_name:
            # Check if the new name already exists for this company
            if Shift.objects.filter(shift_name=new_shift_name, companyFK=companyFK).exclude(id=shift_id).exists():
                return Response({
                    'success': False,
                    'error': f'Shift name "{new_shift_name}" already exists in this company'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # Proceed with update if no duplicate
        serializer = ShiftSerializer(shift, data=request.data, partial=True)
        if serializer.is_valid():
            updated_shift = serializer.save()
            return Response({
                'message': 'Shift successfully updated',
                'shift': serializer.data
            }, status=status.HTTP_200_OK)
        else:
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
            
    except Shift.DoesNotExist:
        return Response({
            'success': False,
            'error': 'Shift not found'
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            'success': False,
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def delete_shift(request, shift_id):
    """
    Delete an existing shift template for the company.
    Only accessible by Admin or HR users in the same company.

    Active staff shift assignments for this template are soft-deleted first so
    HR does not need to remove them manually; clock history stays intact.
    """
    try:
        shift = Shift.objects.get(id=shift_id, is_deleted=False)

        user = request.user
        user_profile = Profile.objects.get(staffFK=user)
        role_name = (
            (user_profile.roleFK.role_name or "").strip().lower()
            if user_profile.roleFK
            else ""
        )

        if role_name == "admin":
            pass
        elif role_name == "hr":
            if user_profile.departmentFK.companyFK != shift.companyFK:
                return Response(
                    {
                        "success": False,
                        "error": "You can only delete shifts from your own company",
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
        else:
            return Response(
                {
                    "success": False,
                    "error": "Only Admin and HR users can delete shifts",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        shift_name = shift.shift_name
        company_name = shift.companyFK.company_name if shift.companyFK else "Unknown Company"

        with transaction.atomic():
            cleared = StaffShift.objects.filter(
                shiftFK=shift, is_deleted=False
            ).update(is_deleted=True)
            shift.is_deleted = True
            shift.save(update_fields=["is_deleted"])

        msg = f'Shift "{shift_name}" from {company_name} successfully deleted'
        if cleared:
            msg += f" ({cleared} staff assignment(s) ended)."

        return Response({"success": True, "message": msg}, status=status.HTTP_200_OK)
            
    except Shift.DoesNotExist:
        return Response({
            'success': False,
            'error': 'Shift not found'
        }, status=status.HTTP_404_NOT_FOUND)
    except Profile.DoesNotExist:
        return Response({
            'success': False,
            'error': 'User profile not found'
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            'success': False,
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_shifts(request):
    """
    List all shifts for the company with pagination.
    Only accessible by Admin or HR users.
    """
    # Get pagination parameters
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:
        page_size = 10
    
    # Get shifts based on user's role and company
    if request.user.roleFk.role_name.lower() == 'admin':
        # Admin can see all shifts
        shifts = Shift.objects.filter(is_deleted=False).select_related('companyFK').all()
    else:
        # HR can only see shifts from their own company
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            # Get shifts from HR's company
            shifts = Shift.objects.filter(companyFK=hr_company, is_deleted=False).select_related('companyFK').all()
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    total_shifts = shifts.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    paginated_shifts = shifts[start_index:end_index]
    
    serializer = ShiftSerializer(paginated_shifts, many=True)
    
    total_pages = (total_shifts + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": "Shifts retrieved successfully",
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_shifts": total_shifts,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "shifts": serializer.data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_shifts_by_company(request, company_id):
    """
    List shifts for a specific company with pagination.
    Only accessible by Admin or HR users.
    """
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:
        page_size = 10
    
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({
            "success": False,
            "error": "Company not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this company
    if request.user.roleFk.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            if hr_company != company:
                return Response({
                    "success": False,
                    "error": "You can only access shifts from your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Get shifts for the specific company
    shifts = Shift.objects.filter(companyFK=company, is_deleted=False).select_related('companyFK').all()
    total_shifts = shifts.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    paginated_shifts = shifts[start_index:end_index]
    
    serializer = ShiftSerializer(paginated_shifts, many=True)
    
    total_pages = (total_shifts + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": f"Shifts for company '{company.company_name}' retrieved successfully",
        "company_info": {
            "company_id": company.id,
            "company_name": company.company_name
        },
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_shifts": total_shifts,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "shifts": serializer.data
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def assign_staff_shift(request):
    """
    Assign a staff member to a specific shift at a specific location with custom times.
    Only accessible by Admin or HR users.
    """
    # Use the new serializer for validation and creation
    serializer = CreateStaffShiftSerializer(data=request.data)
    if serializer.is_valid():
        staff_shift = serializer.save()
        
        return Response({
            "success": True,
            "message": f"Shift assigned successfully to {staff_shift.staffFK.username}",
            "assignment": {
                "id": staff_shift.id,
                "staff_username": staff_shift.staffFK.username,
                "location_name": staff_shift.locationFK.location_name,
                "shift_name": staff_shift.shiftFK.shift_name,
                "shift_start_hour": staff_shift.shiftFK.start_hour,
                "shift_end_hour": staff_shift.shiftFK.end_hour,
                "start_date": staff_shift.start_date
            }
        }, status=status.HTTP_201_CREATED)
    
    return Response({
        "success": False,
        "error": serializer.errors
    }, status=status.HTTP_400_BAD_REQUEST)


# -------------------------------
# Clock Management
# -------------------------------
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def clock_in(request):

    # Get current user
    staff = request.user
    
    # Get required data
    latitude = request.data.get('latitude')
    longitude = request.data.get('longitude')
    device_info = request.data.get('device_info')
    notes = request.data.get('notes', '')
    
    if not all([latitude, longitude, device_info]):
        return Response({
            "success": False,
            "error": "latitude, longitude, and device_info are required"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Check if user is already clocked in today
    today = timezone.now().date()
    existing_clock_in = ClockLog.objects.filter(
        staffFk=staff,
        clock_in_time__date=today,
        clock_out_time__isnull=True
    ).first()
    
    if existing_clock_in:
        return Response({
            "success": False,
            "error": "You are already clocked in today"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    staff_shift = get_active_staff_shift_for_date(staff, today)
    if not staff_shift:
        return Response(
            {
                "success": False,
                "error": "No active shift assigned for you for today. Please contact HR.",
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    ok_geo, geo_err = validate_clock_geo_for_location(
        latitude, longitude, staff_shift.locationFK
    )
    if not ok_geo:
        return Response(
            {"success": False, "error": geo_err},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Calculate time difference and determine status if shift exists
    clock_status = 'clocked_in'
    time_diff = None
    
    if staff_shift and staff_shift.shiftFK.start_hour:
        shift_start_time = timezone.make_aware(datetime.combine(today, staff_shift.shiftFK.start_hour))
        current_time = timezone.now()
        time_diff = current_time - shift_start_time
        
        # Check if user is late (more than grace period after shift start)
        grace_period = staff_shift.shiftFK.grace_period_minutes
        late_threshold = shift_start_time + timedelta(minutes=grace_period)
        
        if current_time > late_threshold:
            clock_status = 'late'
        else:
            clock_status = 'on_time'
    
    # Create clock in record
    clock_log = ClockLog.objects.create(
        staffFk=staff,
        staff_shiftFk=staff_shift,
        clock_in_time=timezone.now(),
        clockin_latitude=latitude,
        clockin_longitude=longitude,
        device_info=device_info,
        notes=notes,
        status=clock_status,
        timediff_clock_in=time_diff
    )
    
    return Response({
        "success": True,
        "message": "Successfully clocked in",
        "clock_log": {
            "id": clock_log.id,
            "clock_in_time": clock_log.clock_in_time,
            "status": clock_log.status,
            "time_difference": str(clock_log.timediff_clock_in) if clock_log.timediff_clock_in else None,
            "shift_start_time": staff_shift.shiftFK.start_hour.strftime('%H:%M') if staff_shift and staff_shift.shiftFK.start_hour else None,
            "is_late": clock_log.status == 'late',
            "notes": clock_log.notes
        }
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def clock_out(request):

    # Get current user
    staff = request.user
    
    # Get required data
    latitude = request.data.get('latitude')
    longitude = request.data.get('longitude')
    notes = request.data.get('notes', '')
    reason = request.data.get('reason', '')  # Reason for overtime (if applicable)
    
    if not all([latitude, longitude]):
        return Response({
            "success": False,
            "error": "latitude and longitude are required"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Find the active clock in record for today
    today = timezone.now().date()
    clock_log = ClockLog.objects.filter(
        staffFk=staff,
        clock_in_time__date=today,
        clock_out_time__isnull=True
    ).first()
    
    if not clock_log:
        return Response({
            "success": False,
            "error": "No active clock in record found for today"
        }, status=status.HTTP_400_BAD_REQUEST)

    if clock_log.staff_shiftFk and clock_log.staff_shiftFk.locationFK:
        ok_geo, geo_err = validate_clock_geo_for_location(
            latitude, longitude, clock_log.staff_shiftFk.locationFK
        )
        if not ok_geo:
            return Response(
                {"success": False, "error": geo_err},
                status=status.HTTP_400_BAD_REQUEST,
            )
    
    # Update clock out
    current_time = timezone.now()
    clock_log.clock_out_time = current_time
    clock_log.clockout_latitude = latitude
    clock_log.clockout_longitude = longitude
    clock_log.notes = notes if notes else clock_log.notes
    
    # Calculate time difference if shift exists
    if clock_log.staff_shiftFk and clock_log.staff_shiftFk.shiftFK.end_hour:
        shift_end_time = timezone.make_aware(datetime.combine(today, clock_log.staff_shiftFk.shiftFK.end_hour))
        time_diff = current_time - shift_end_time
        clock_log.timediff_clock_out = time_diff
    
    clock_log.save()
    
    # Check for overtime and create overtime record if applicable
    overtime_record = None
    if clock_log.staff_shiftFk and clock_log.staff_shiftFk.shiftFK.end_hour:
        shift_end_time = timezone.make_aware(datetime.combine(today, clock_log.staff_shiftFk.shiftFK.end_hour))
        overtime_start_time = shift_end_time + timedelta(hours=1)  # 1 hour break required
        
        # Check if clock out time is after the 1-hour break period
        if current_time > overtime_start_time:
            # Create overtime record
            overtime_record = Overtime.objects.create(
                clock_logFK=clock_log,
                overtime_type='regular',  # Default to regular overtime
                overtime_start_time=overtime_start_time,
                overtime_end_time=current_time,
                reason=reason if reason else 'Overtime work',
                total_overtime_hours=(current_time - overtime_start_time).total_seconds() / 3600
            )
    
    # Calculate total work hours
    total_hours = current_time - clock_log.clock_in_time
    
    # Prepare response data
    response_data = {
        "success": True,
        "message": "Successfully clocked out",
        "clock_log": {
            "id": clock_log.id,
            "clock_in_time": clock_log.clock_in_time,
            "clock_out_time": clock_log.clock_out_time,
            "total_hours": str(total_hours),
            "status": clock_log.status,
            "time_difference_clock_out": str(clock_log.timediff_clock_out) if clock_log.timediff_clock_out else None,
            "shift_end_time": clock_log.staff_shiftFk.shiftFK.end_hour.strftime('%H:%M') if clock_log.staff_shiftFk and clock_log.staff_shiftFk.shiftFK.end_hour else None,
            "is_late": clock_log.status == 'late',
            "left_early": clock_log.timediff_clock_out.total_seconds() < 0 if clock_log.timediff_clock_out else False,
            "worked_overtime": clock_log.timediff_clock_out.total_seconds() > 0 if clock_log.timediff_clock_out else False,
            "notes": clock_log.notes
        }
    }
    
    # Add overtime information if overtime was worked
    if overtime_record:
        response_data["overtime"] = {
            "id": overtime_record.id,
            "overtime_type": overtime_record.overtime_type,
            "overtime_start_time": overtime_record.overtime_start_time,
            "overtime_end_time": overtime_record.overtime_end_time,
            "total_overtime_hours": float(overtime_record.total_overtime_hours),
            "reason": overtime_record.reason
        }
        response_data["message"] = "Successfully clocked out with overtime recorded"
    
    return Response(response_data, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def get_clock_status(request, staff_id):
    """
    Get clock status for a specific staff member by staff_id.
    Accessible by staff owner, Admin, or HR users.
    """
    try:
        staff = Staff.objects.get(id=staff_id)
    except Staff.DoesNotExist:
        return Response({
            "success": False,
            "error": "Staff member not found"
        }, status=status.HTTP_404_NOT_FOUND)

    # Check if user is owner or has role Admin/HR
    role = getattr(request.user, 'roleFk', None)
    if staff != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({
            "success": False,
            "error": "You do not have permission to view this staff member's clock status."
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Additional check for HR users - they can only access staff from their own company
    if role and role.role_name.lower() == 'hr' and staff != request.user:
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            staff_profile = Profile.objects.get(staffFK=staff)
            staff_company = staff_profile.departmentFK.companyFK
            
            if hr_company != staff_company:
                return Response({
                    "success": False,
                    "error": "You can only access staff from your own company."
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "Profile not found for staff member."
            }, status=status.HTTP_404_NOT_FOUND)
    today = timezone.now().date()
    
    # Get today's clock records
    today_clocks = ClockLog.objects.filter(
        staffFk=staff,
        clock_in_time__date=today
    ).order_by('-clock_in_time')
    
    if not today_clocks.exists():
        return Response({
            "success": True,
            "message": "No clock records for today",
            "status": "not_clocked_in",
            "staff_id": staff.id,
            "staff_name": staff.username,
            "today_records": []
        }, status=status.HTTP_200_OK)
    
    # Get the latest record
    latest_record = today_clocks.first()
    
    if latest_record.clock_out_time is None:
        # Still clocked in
        clock_status = "clocked_in"
        location_name = latest_record.staff_shiftFk.locationFK.location_name if latest_record.staff_shiftFk else "Unknown Location"
        message = f"Currently clocked in at {location_name}"
    else:
        # Clocked out
        clock_status = "clocked_out"
        location_name = latest_record.staff_shiftFk.locationFK.location_name if latest_record.staff_shiftFk else "Unknown Location"
        message = f"Last clocked out at {location_name}"
    
    # Format today's records
    today_records = []
    for clock in today_clocks:
        location_name = clock.staff_shiftFk.locationFK.location_name if clock.staff_shiftFk else "Unknown Location"
        record = {
            "id": clock.id,
            "staff_id": clock.staffFk.id,
            "staff_name": clock.staffFk.username,
            "location_name": location_name,
            "clock_in_time": clock.clock_in_time,
            "clock_out_time": clock.clock_out_time,
            "status": clock.status,
            "total_hours": str(clock.clock_out_time - clock.clock_in_time) if clock.clock_out_time else None
        }
        today_records.append(record)
    
    return Response({
        "success": True,
        "message": message,
        "status": clock_status,
        "staff_id": staff.id,
        "staff_name": staff.username,
        "current_location": latest_record.staff_shiftFk.locationFK.location_name if latest_record.staff_shiftFk else "Unknown Location",
        "today_records": today_records
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_clock_history(request):
    """
    Get clock history for the authenticated user with pagination.
    Accessible by all authenticated users.
    """
    staff = request.user
    
    # Get pagination parameters
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:
        page_size = 10
    
    # Get all clock records for the user
    clock_records = ClockLog.objects.filter(
        staffFk=staff
    ).select_related('staff_shiftFk__locationFK', 'staff_shiftFk').order_by('-clock_in_time')
    
    total_records = clock_records.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    paginated_records = clock_records[start_index:end_index]
    
    # Format the records
    history_records = []
    total_overtime_hours = 0.0
    overtime_count = 0
    
    for record in paginated_records:
        location_name = record.staff_shiftFk.locationFK.location_name if record.staff_shiftFk else "Unknown Location"
        history_record = {
            "id": record.id,
            "staff_id": record.staffFk.id,
            "staff_name": record.staffFk.username,
            "date": record.clock_in_time.date(),
            "location_name": location_name,
            "clock_in_time": record.clock_in_time,
            "clock_out_time": record.clock_out_time,
            "status": record.status,
            "total_hours": str(record.clock_out_time - record.clock_in_time) if record.clock_out_time else None,
            "clock_in_latitude": record.clockin_latitude,
            "clock_in_longitude": record.clockin_longitude,
            "clock_out_latitude": record.clockout_latitude,
            "clock_out_longitude": record.clockout_longitude,
            "device_info": record.device_info,
            "notes": record.notes
        }
        
        # Add overtime information if available
        try:
            overtime_record = Overtime.objects.get(clock_logFK=record, is_deleted=False)
            history_record["overtime"] = {
                "id": overtime_record.id,
                "overtime_type": overtime_record.overtime_type,
                "overtime_start_time": overtime_record.overtime_start_time,
                "overtime_end_time": overtime_record.overtime_end_time,
                "total_overtime_hours": float(overtime_record.total_overtime_hours),
                "reason": overtime_record.reason
            }
            # Add to totals
            total_overtime_hours += float(overtime_record.total_overtime_hours)
            overtime_count += 1
        except Overtime.DoesNotExist:
            history_record["overtime"] = None
        
        history_records.append(history_record)
    
    # Calculate pagination metadata
    total_pages = (total_records + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": "Clock history retrieved successfully",
        "staff_id": staff.id,
        "staff_name": staff.username,
        "summary": {
            "total_records": total_records,
            "total_overtime_hours": round(total_overtime_hours, 2),
            "total_overtime_hours_formatted": f"{int(total_overtime_hours)}h {int((total_overtime_hours % 1) * 60)}m",
            "overtime_count": overtime_count
        },
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_records": total_records,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "clock_history": history_records
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def get_staff_clock_history(request, staff_id):
    """
    Get clock history for a specific staff member (Admin/HR only).
    Accessible by Admin or HR users.
    """
    try:
        staff = Staff.objects.get(id=staff_id)
    except Staff.DoesNotExist:
        return Response({
            "success": False,
            "error": "Staff not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this staff's clock history
    if request.user.roleFk.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            # Get staff's company through their profile
            try:
                staff_profile = Profile.objects.get(staffFK=staff)
                staff_company = staff_profile.departmentFK.companyFK
                
                if hr_company != staff_company:
                    return Response({
                        "success": False,
                        "error": "You can only access clock history for staff in your own company"
                    }, status=status.HTTP_403_FORBIDDEN)
            except Profile.DoesNotExist:
                return Response({
                    "success": False,
                    "error": "Staff profile not found"
                }, status=status.HTTP_404_NOT_FOUND)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Get pagination parameters
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:
        page_size = 10
    
    # Get all clock records for the specific staff
    clock_records = ClockLog.objects.filter(
        staffFk=staff
    ).select_related('staff_shiftFk__locationFK', 'staff_shiftFk').order_by('-clock_in_time')
    
    total_records = clock_records.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    paginated_records = clock_records[start_index:end_index]
    
    # Format the records
    history_records = []
    total_overtime_hours = 0.0
    overtime_count = 0
    
    for record in paginated_records:
        location_name = record.staff_shiftFk.locationFK.location_name if record.staff_shiftFk else "Unknown Location"
        history_record = {
            "id": record.id,
            "staff_id": staff.id,
            "staff_name": staff.username,
            "date": record.clock_in_time.date(),
            "location_name": location_name,
            "clock_in_time": record.clock_in_time,
            "clock_out_time": record.clock_out_time,
            "status": record.status,
            "total_hours": str(record.clock_out_time - record.clock_in_time) if record.clock_out_time else None,
            "clock_in_latitude": record.clockin_latitude,
            "clock_in_longitude": record.clockin_longitude,
            "clock_out_latitude": record.clockout_latitude,
            "clock_out_longitude": record.clockout_longitude,
            "device_info": record.device_info,
            "notes": record.notes
        }
        
        # Add overtime information if available
        try:
            overtime_record = Overtime.objects.get(clock_logFK=record, is_deleted=False)
            history_record["overtime"] = {
                "id": overtime_record.id,
                "overtime_type": overtime_record.overtime_type,
                "overtime_start_time": overtime_record.overtime_start_time,
                "overtime_end_time": overtime_record.overtime_end_time,
                "total_overtime_hours": float(overtime_record.total_overtime_hours),
                "reason": overtime_record.reason
            }
            # Add to totals
            total_overtime_hours += float(overtime_record.total_overtime_hours)
            overtime_count += 1
        except Overtime.DoesNotExist:
            history_record["overtime"] = None
        
        history_records.append(history_record)
    
    # Calculate pagination metadata
    total_pages = (total_records + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": f"Clock history for {staff.username} retrieved successfully",
        "staff_info": {
            "staff_id": staff.id,
            "username": staff.username
        },
        "summary": {
            "total_records": total_records,
            "total_overtime_hours": round(total_overtime_hours, 2),
            "total_overtime_hours_formatted": f"{int(total_overtime_hours)}h {int((total_overtime_hours % 1) * 60)}m",
            "overtime_count": overtime_count
        },
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_records": total_records,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "clock_history": history_records
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_staff_shifts(request):
    """
    List all staff shift assignments with pagination.
    Only accessible by Admin or HR users.
    """
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    include_deleted = request.GET.get('include_deleted', 'false').lower() == 'true'
    
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:
        page_size = 10
    
    # Get staff shifts based on user's role and company
    if request.user.roleFk.role_name.lower() == 'admin':
        # Admin can see all staff shifts
        staff_shifts = StaffShift.objects.select_related(
            'staffFK', 'locationFK', 'shiftFK'
        ).all()
    else:
        # HR can only see staff shifts from their own company
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            # Get staff shifts from HR's company through staff profiles
            staff_shifts = StaffShift.objects.filter(
                staffFK__staff_profiles__departmentFK__companyFK=hr_company
            ).select_related(
                'staffFK', 'locationFK', 'shiftFK'
            ).distinct()
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Filter out deleted shifts unless explicitly requested
    if not include_deleted:
        staff_shifts = staff_shifts.filter(is_deleted=False)
    
    total_assignments = staff_shifts.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    paginated_shifts = staff_shifts[start_index:end_index]
    
    # Format the data
    shifts_data = []
    for staff_shift in paginated_shifts:
        shift_data = {
            'assignment_id': staff_shift.id,
            'staff_username': staff_shift.staffFK.username,
            'location_name': staff_shift.locationFK.location_name,
            'shift_name': staff_shift.shiftFK.shift_name,
            'shift_start_hour': staff_shift.shiftFK.start_hour,
            'shift_end_hour': staff_shift.shiftFK.end_hour,
            'start_date': staff_shift.start_date,
            'end_date': staff_shift.end_date,
            'notes': staff_shift.notes
        }
        shifts_data.append(shift_data)
    
    total_pages = (total_assignments + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    return Response({
        "success": True,
        "message": "Staff shifts retrieved successfully",
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_assignments": total_assignments,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "staff_shifts": shifts_data
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def update_staff_shift(request, assignment_id):
    """
    Update a staff shift assignment.
    Only accessible by Admin or HR users.
    """
    try:
        staff_shift = StaffShift.objects.get(id=assignment_id)
    except StaffShift.DoesNotExist:
        return Response({
            "success": False,
            "error": "Shift assignment not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Update fields
    updateable_fields = ['end_date', 'notes', 'is_deleted']
    updated = False
    
    for field in updateable_fields:
        if field in request.data:
            setattr(staff_shift, field, request.data[field])
            updated = True
    
    if updated:
        staff_shift.save()
        return Response({
            "success": True,
            "message": "Shift assignment updated successfully"
        }, status=status.HTTP_200_OK)
    
    return Response({
        "success": False,
        "error": "No valid fields to update"
    }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def delete_staff_shift(request, assignment_id):
    """
    Soft delete a staff shift assignment.
    Only accessible by Admin or HR users.
    """
    try:
        staff_shift = StaffShift.objects.get(id=assignment_id)
        staff_shift.is_deleted = True
        staff_shift.save()
        return Response({
            "success": True,
            "message": "Shift assignment deleted successfully"
        }, status=status.HTTP_200_OK)
    except StaffShift.DoesNotExist:
        return Response({
            "success": False,
            "error": "Shift assignment not found"
        }, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([AllowAny])
def refresh_token_view(request):
    """
    Refresh the access token using a valid refresh token
    """
    refresh_token = request.data.get('refresh')
    
    if not refresh_token:
        return Response(
            {"error": "Refresh token is required"}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        # Create refresh token object from the provided token
        token = CustomRefreshToken(refresh_token)
        
        # Get user from token
        user_id = token.get('user_id')
        if not user_id:
            return Response(
                {"error": "Invalid refresh token"}, 
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        # Verify user still exists
        try:
            user = Staff.objects.get(id=user_id)
        except Staff.DoesNotExist:
            return Response(
                {"error": "User not found"}, 
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        # Check if user is still active
        if not user.is_active:
            return Response(
                {"error": "User account is disabled"}, 
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        # Generate new access token
        new_access_token = token.access_token
        
        return Response({
            "access": str(new_access_token),
            "message": "Token refreshed successfully"
        }, status=status.HTTP_200_OK)
        
    except TokenError as e:
        return Response(
            {"error": "Invalid or expired refresh token"}, 
            status=status.HTTP_401_UNAUTHORIZED
        )
    except Exception as e:
        return Response(
            {"error": "Token refresh failed"}, 
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def get_clock_logs_by_month_year(request):
    """
    Get clock logs filtered by month, year, and optionally by staff_id.
    Accessible by all authenticated users:
    - Admin: Can see all logs
    - HR: Can see logs from their company
    - Staff: Can see only their own logs
    Uses POST method for secure parameter transmission.
    """
    # Get parameters from request body
    month = request.data.get('month')
    year = request.data.get('year')
    staff_id = request.data.get('staff_id')
    
    # Validate required parameters
    if not month or not year:
        return Response({
            "success": False,
            "error": "Month and year are required parameters"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        month = int(month)
        year = int(year)
        
        # Validate month and year ranges
        if month < 1 or month > 12:
            return Response({
                "success": False,
                "error": "Month must be between 1 and 12"
            }, status=status.HTTP_400_BAD_REQUEST)
        
        if year < 2000 or year > 2100:
            return Response({
                "success": False,
                "error": "Year must be between 2000 and 2100"
            }, status=status.HTTP_400_BAD_REQUEST)
            
    except ValueError:
        return Response({
            "success": False,
            "error": "Month and year must be valid integers"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Get pagination parameters
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:
        page_size = 10
    
    # Build the base queryset
    clock_logs = ClockLog.objects.all()
    
    # Filter by month and year
    from datetime import datetime
    start_date = datetime(year, month, 1).date()
    
    # Calculate end date (last day of the month)
    if month == 12:
        end_date = datetime(year + 1, 1, 1).date()
    else:
        end_date = datetime(year, month + 1, 1).date()
    
    clock_logs = clock_logs.filter(
        clock_in_time__date__gte=start_date,
        clock_in_time__date__lt=end_date
    )
    
    # Filter by staff_id if provided
    if staff_id:
        try:
            staff_id = int(staff_id)
            clock_logs = clock_logs.filter(staffFk__id=staff_id)
        except ValueError:
            return Response({
                "success": False,
                "error": "Staff ID must be a valid integer"
            }, status=status.HTTP_400_BAD_REQUEST)
    
    # Apply permission-based filtering
    user_role = getattr(request.user, 'roleFk', None)
    
    # For regular staff, validate they can only access their own logs
    if user_role and user_role.role_name.lower() not in ['admin', 'hr']:
        if staff_id and int(staff_id) != request.user.id:
            return Response({
                "success": False,
                "error": "Access denied. You can only view your own clock logs."
            }, status=status.HTTP_403_FORBIDDEN)
    
    # Admin can see all logs
    if user_role and user_role.role_name.lower() == 'admin':
        pass  # No additional filtering needed
    
    # HR can only see logs from their company
    elif user_role and user_role.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            # Filter by company through staff profiles
            clock_logs = clock_logs.filter(
                staffFk__staff_profiles__departmentFK__companyFK=hr_company
            ).distinct()
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Regular staff can only see their own logs
    else:
        # Filter to only show logs for the current user
        clock_logs = clock_logs.filter(staffFk=request.user)
    
    # Order by clock in time (newest first)
    clock_logs = clock_logs.select_related(
        'staffFk', 'staff_shiftFk__locationFK', 'staff_shiftFk'
    ).order_by('-clock_in_time')
    
    total_logs = clock_logs.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    paginated_logs = clock_logs[start_index:end_index]
    
    # Format the logs
    logs_data = []
    total_late_hours = timedelta()
    total_overtime_hours = 0.0
    overtime_count = 0
    
    for log in paginated_logs:
        location_id = log.staff_shiftFk.locationFK.id if log.staff_shiftFk else None
        location_name = log.staff_shiftFk.locationFK.location_name if log.staff_shiftFk else "Unknown Location"
        
        # Get profile information (full name)
        try:
            profile = Profile.objects.get(staffFK=log.staffFk)
            full_name = profile.full_name
            department_name = profile.departmentFK.department_name
            company_name = profile.departmentFK.companyFK.company_name
        except Profile.DoesNotExist:
            full_name = None
            department_name = "N/A"
            company_name = "N/A"
        
        log_data = {
            "id": log.id,
            "staff_id": log.staffFk.id,
            "staff_name": log.staffFk.username,
            "full_name": full_name,
            "department": department_name,
            "company": company_name,
            "location_id": location_id,
            "location_name": location_name,
            "clock_in_time": log.clock_in_time,
            "clock_out_time": log.clock_out_time,
            "status": log.status,
            "total_hours": str(log.clock_out_time - log.clock_in_time) if log.clock_out_time else None,
            "clock_in_latitude": log.clockin_latitude,
            "clock_in_longitude": log.clockin_longitude,
            "clock_out_latitude": log.clockout_latitude,
            "clock_out_longitude": log.clockout_longitude,
            "device_info": log.device_info,
            "notes": log.notes
        }
        
        # Add shift information if available
        if log.staff_shiftFk:
            log_data["shift_info"] = {
                "shift_id": log.staff_shiftFk.id,
                "shift_name": log.staff_shiftFk.shiftFK.shift_name,
                "start_time": log.staff_shiftFk.shiftFK.start_hour,
                "end_time": log.staff_shiftFk.shiftFK.end_hour,
                "grace_period_minutes": log.staff_shiftFk.shiftFK.grace_period_minutes
            }
            
            # Calculate late hours for this log entry
            if log.staff_shiftFk.shiftFK.start_hour:
                shift_start_time = log.staff_shiftFk.shiftFK.start_hour
                clock_in_date = log.clock_in_time.date()
                
                # Combine the date with the shift start time
                scheduled_start = timezone.make_aware(datetime.combine(clock_in_date, shift_start_time))
                
                # Get grace period from shift
                grace_period_minutes = log.staff_shiftFk.shiftFK.grace_period_minutes
                late_threshold = scheduled_start + timedelta(minutes=grace_period_minutes)
                
                # Calculate how late they were (considering grace period)
                if log.clock_in_time > late_threshold:
                    late_duration = log.clock_in_time - late_threshold
                    total_late_hours += late_duration
                    log_data["late_hours"] = str(late_duration)
                    log_data["is_late"] = True
                else:
                    log_data["late_hours"] = "0:00:00"
                    log_data["is_late"] = False
            else:
                log_data["late_hours"] = "0:00:00"
                log_data["is_late"] = False
        else:
            log_data["late_hours"] = "0:00:00"
            log_data["is_late"] = False
        
        # Add overtime information if available
        try:
            overtime_record = Overtime.objects.get(clock_logFK=log, is_deleted=False)
            log_data["overtime"] = {
                "id": overtime_record.id,
                "overtime_type": overtime_record.overtime_type,
                "overtime_start_time": overtime_record.overtime_start_time,
                "overtime_end_time": overtime_record.overtime_end_time,
                "total_overtime_hours": float(overtime_record.total_overtime_hours),
                "reason": overtime_record.reason
            }
            # Add to totals
            total_overtime_hours += float(overtime_record.total_overtime_hours)
            overtime_count += 1
        except Overtime.DoesNotExist:
            log_data["overtime"] = None
        
        logs_data.append(log_data)
    
    # Calculate pagination metadata
    total_pages = (total_logs + page_size - 1) // page_size
    has_next = page < total_pages
    has_previous = page > 1
    
    # Prepare summary statistics
    summary_stats = {
        "total_logs": total_logs,
        "total_late_hours": str(total_late_hours),
        "total_late_hours_formatted": f"{int(total_late_hours.total_seconds() // 3600)}h {int((total_late_hours.total_seconds() % 3600) // 60)}m",
        "total_overtime_hours": round(total_overtime_hours, 2),
        "total_overtime_hours_formatted": f"{int(total_overtime_hours)}h {int((total_overtime_hours % 1) * 60)}m",
        "overtime_count": overtime_count,
        "month": month,
        "year": year,
        "period": f"{month}/{year}"
    }
    
    # Add staff filter info if provided
    if staff_id:
        try:
            staff = Staff.objects.get(id=staff_id)
            summary_stats["staff_filter"] = {
                "staff_id": staff.id,
                "username": staff.username
            }
        except Staff.DoesNotExist:
            summary_stats["staff_filter"] = None
    
    return Response({
        "success": True,
        "message": f"Clock logs for {month}/{year} retrieved successfully",
        "summary": summary_stats,
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_logs": total_logs,
            "total_pages": total_pages,
            "has_next": has_next,
            "has_previous": has_previous,
            "next_page": page + 1 if has_next else None,
            "previous_page": page - 1 if has_previous else None
        },
        "clock_logs": logs_data
    }, status=status.HTTP_200_OK)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def staff_dashboard(request):

    staff = request.user
    today = timezone.now().date()
    current_time = timezone.now()
    
    # Get current clock status
    current_clock_status = "not_clocked_in"
    current_location = None
    current_shift = None
    
    today_clocks = ClockLog.objects.filter(
        staffFk=staff,
        clock_in_time__date=today
    ).order_by('-clock_in_time')
    
    if today_clocks.exists():
        latest_record = today_clocks.first()
        if latest_record.clock_out_time is None:
            current_clock_status = "clocked_in"
            current_location = latest_record.staff_shiftFk.locationFK.location_name if latest_record.staff_shiftFk else "Unknown Location"
            current_shift = latest_record.staff_shiftFk
        else:
            current_clock_status = "clocked_out"
    
    # Get today's shift information (same rules as clock in/out)
    today_shift = get_active_staff_shift_for_date(staff, today)
    
    # Get upcoming shifts (next 7 days)
    upcoming_shifts = StaffShift.objects.filter(
        staffFK=staff,
        start_date__gte=today,
        start_date__lte=today + timedelta(days=7),
        is_deleted=False,
        shiftFK__is_active=True
    ).select_related("locationFK", "shiftFK").order_by('start_date', 'shiftFK__start_hour')
    
    # Get recent clock activities (last 5 days)
    recent_activities = ClockLog.objects.filter(
        staffFk=staff,
        clock_in_time__date__gte=today - timedelta(days=5)
    ).select_related('staff_shiftFk__locationFK').order_by('-clock_in_time')[:5]
    
    # Get staff profile for department and company info
    try:
        staff_profile = Profile.objects.select_related('departmentFK__companyFK').get(staffFK=staff)
        department_name = staff_profile.departmentFK.department_name
        company_name = staff_profile.departmentFK.companyFK.company_name
    except Profile.DoesNotExist:
        department_name = "N/A"
        company_name = "N/A"
    
    # Calculate total late hours (all time) based on clock in after shift time + grace period
    total_late_hours = timedelta()
    all_clocks = ClockLog.objects.filter(staffFk=staff).select_related('staff_shiftFk__shiftFK')
    
    for clock in all_clocks:
        if clock.staff_shiftFk and clock.staff_shiftFk.shiftFK:
            # Get the scheduled shift start time for that day
            shift_start_time = clock.staff_shiftFk.shiftFK.start_hour
            clock_in_date = clock.clock_in_time.date()
            
            # Combine the date with the shift start time
            scheduled_start = timezone.make_aware(datetime.combine(clock_in_date, shift_start_time))
            
            # Get grace period from shift
            grace_period_minutes = clock.staff_shiftFk.shiftFK.grace_period_minutes
            late_threshold = scheduled_start + timedelta(minutes=grace_period_minutes)
            
            # Calculate how late they were (considering grace period)
            # Only count as late if they clocked in after grace period
            if clock.clock_in_time > late_threshold:
                late_duration = clock.clock_in_time - late_threshold
                total_late_hours += late_duration
    
    # Calculate weekly hours (current week)
    week_start = today - timedelta(days=today.weekday())
    week_end = week_start + timedelta(days=6)
    
    week_clocks = ClockLog.objects.filter(
        staffFk=staff,
        clock_in_time__date__gte=week_start,
        clock_in_time__date__lte=week_end
    )
    
    weekly_hours = timedelta()
    weekly_late_hours = timedelta()
    
    for clock in week_clocks:
        # Calculate weekly hours (only for completed shifts)
        if clock.clock_out_time:
            weekly_hours += clock.clock_out_time - clock.clock_in_time
        
        # Calculate weekly late hours based on clock in after shift time + grace period
        # This works for both clocked in and clocked out users
        if clock.staff_shiftFk and clock.staff_shiftFk.shiftFK:
            # Get the scheduled shift start time for that day
            shift_start_time = clock.staff_shiftFk.shiftFK.start_hour
            clock_in_date = clock.clock_in_time.date()
            
            # Combine the date with the shift start time
            scheduled_start = timezone.make_aware(datetime.combine(clock_in_date, shift_start_time))
            
            # Get grace period from shift
            grace_period_minutes = clock.staff_shiftFk.shiftFK.grace_period_minutes
            late_threshold = scheduled_start + timedelta(minutes=grace_period_minutes)
            
            # Calculate how late they were (considering grace period)
            # Only count as late if they clocked in after grace period
            if clock.clock_in_time > late_threshold:
                late_duration = clock.clock_in_time - late_threshold
                weekly_late_hours += late_duration
    
    # Get current location if clocked in
    current_location_info = None
    if current_clock_status == "clocked_in":
        try:
            location = Location.objects.get(
                location_staff_shifts__staffFK=staff,
                location_staff_shifts__shiftFK__is_active=True
            )
            current_location_info = {
                "id": location.id,
                "name": location.location_name,
                "address": f"{location.address1}, {location.address2 or ''}".strip(),
                "latitude": location.latitude,
                "longitude": location.longitude
            }
        except Location.DoesNotExist:
            pass
    
    # Format recent activities
    activities = []
    for activity in recent_activities:
        location_name = activity.staff_shiftFk.locationFK.location_name if activity.staff_shiftFk else "Unknown Location"
        activity_data = {
            "id": activity.id,
            "date": activity.clock_in_time.date(),
            "location_name": location_name,
            "clock_in_time": activity.clock_in_time,
            "clock_out_time": activity.clock_out_time,
            "status": activity.status,
            "total_hours": str(activity.clock_out_time - activity.clock_in_time) if activity.clock_out_time else None
        }
        activities.append(activity_data)
    
    # Format upcoming shifts
    upcoming_shifts_data = []
    for shift in upcoming_shifts:
        shift_data = {
            "id": shift.id,
            "date": shift.start_date,
            "start_time": shift.shiftFK.start_hour,
            "end_time": shift.shiftFK.end_hour,
            "location_name": shift.locationFK.location_name,
            "location_latitude": shift.locationFK.latitude,
            "location_longitude": shift.locationFK.longitude,
            "location_radius": shift.locationFK.radius,
            "location_address": format_location_address(shift.locationFK),
            "shift_name": shift.shiftFK.shift_name,
        }
        upcoming_shifts_data.append(shift_data)
    
    
    return Response({
        "success": True,
        "message": "Staff dashboard data retrieved successfully",
        "staff_info": {
            "staff_id": staff.id,
            "staff_name": staff.username,
            "role": staff.roleFk.role_name if staff.roleFk else None,
            "department": department_name,
            "company": company_name
        },
        "current_status": {
            "clock_status": current_clock_status,
            "current_location": current_location,
            "current_time": current_time,
            "today_date": today
        },
        "today_shift": {
            "id": today_shift.id if today_shift else None,
            "start_time": today_shift.shiftFK.start_hour if today_shift and today_shift.shiftFK.start_hour else None,
            "end_time": today_shift.shiftFK.end_hour if today_shift and today_shift.shiftFK.end_hour else None,
            "grace_period_minutes": today_shift.shiftFK.grace_period_minutes if today_shift and today_shift.shiftFK.grace_period_minutes else None,
            "is_active": today_shift.shiftFK.is_active if today_shift else None,
            "location_name": today_shift.locationFK.location_name if today_shift else None,
            "location_latitude": today_shift.locationFK.latitude if today_shift else None,
            "location_longitude": today_shift.locationFK.longitude if today_shift else None,
            "location_radius": today_shift.locationFK.radius if today_shift and today_shift.locationFK else None,
            "location_address": format_location_address(today_shift.locationFK) if today_shift and today_shift.locationFK else None,
            "shift_name": today_shift.shiftFK.shift_name if today_shift else None
        } if today_shift else None,
        "current_location_info": current_location_info,
        "upcoming_shifts": upcoming_shifts_data,
        "recent_activities": activities,
        "work_hours": {
            "weekly_hours": str(weekly_hours),
            "weekly_hours_formatted": f"{int(weekly_hours.total_seconds() // 3600)}h {int((weekly_hours.total_seconds() % 3600) // 60)}m"
        },
        "late_hours": {
            "total_late_hours": str(total_late_hours),
            "weekly_late_hours": str(weekly_late_hours),
            "total_late_hours_formatted": f"{int(total_late_hours.total_seconds() // 3600)}h {int((total_late_hours.total_seconds() % 3600) // 60)}m",
            "weekly_late_hours_formatted": f"{int(weekly_late_hours.total_seconds() // 3600)}h {int((weekly_late_hours.total_seconds() % 3600) // 60)}m"
        }
    }, status=status.HTTP_200_OK)

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def hr_company_dashboard(request):
    """
    Get comprehensive dashboard data for HR managers of a specific company.
    Shows company overview, staff statistics, attendance data, and alerts.
    """
    user = request.user
    today = timezone.now().date()
    current_time = timezone.now()
    
    # Get HR user's company
    try:
        hr_profile = Profile.objects.get(staffFK=user)
        company = hr_profile.departmentFK.companyFK
    except Profile.DoesNotExist:
        return Response({
            "success": False,
            "error": "HR profile not found. Please create a profile first."
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Get company basic info
    company_info = get_company_info(company)
    
    # Get all departments in the company
    departments = Department.objects.filter(companyFK=company)
    department_info = []
    for dept in departments:
        dept_data = {
            "id": dept.id,
            "name": dept.department_name,
            "staff_count": Staff.objects.filter(
                staff_profiles__departmentFK=dept,
                roleFk__role_name__iexact='employee'
            ).distinct().count()
        }
        department_info.append(dept_data)
    
    # Get total staff count in company (Employee role only)
    total_staff = Staff.objects.filter(
        staff_profiles__departmentFK__companyFK=company,
        roleFk__role_name__iexact='employee'
    ).distinct().count()
    
    # Get today's attendance statistics (SQLite compatible)
    today_clocked_in_staff = ClockLog.objects.filter(
        staffFk__staff_profiles__departmentFK__companyFK=company,
        clock_in_time__date=today,
        clock_out_time__isnull=True
    ).values_list('staffFk__id', flat=True).distinct()
    
    today_clocked_out_staff = ClockLog.objects.filter(
        staffFk__staff_profiles__departmentFK__companyFK=company,
        clock_in_time__date=today,
        clock_out_time__isnull=False
    ).values_list('staffFk__id', flat=True).distinct()
    
    today_clocked_in = len(today_clocked_in_staff)
    today_clocked_out = len(today_clocked_out_staff)
    
    today_absent = total_staff - today_clocked_in - today_clocked_out
    
    # Get detailed staff information for today's attendance
    # Staff who clocked in but haven't clocked out yet (Employee role only)
    clocked_in_staff_details = []
    for staff_id in today_clocked_in_staff:
        try:
            staff = Staff.objects.get(id=staff_id)
            # Only include staff with Employee role
            if staff.roleFk and staff.roleFk.role_name.lower() == 'employee':
                profile = Profile.objects.get(staffFK=staff)
                clock_log = ClockLog.objects.filter(
                    staffFk=staff,
                    clock_in_time__date=today,
                    clock_out_time__isnull=True
                ).first()
                
                clocked_in_staff_details.append({
                    "staff_id": staff.id,
                    "username": staff.username,
                    "full_name": profile.full_name or staff.username,
                    "phone_number": profile.phone_number or "N/A",
                    "email": profile.email or "N/A",
                    "department": profile.departmentFK.department_name,
                    "department_id": profile.departmentFK.id,
                    "position": profile.position or "N/A",
                    "clock_in_time": clock_log.clock_in_time if clock_log else None,
                    "status": "clocked_in"
                })
        except (Staff.DoesNotExist, Profile.DoesNotExist):
            continue
    
    # Staff who clocked in and out today (Employee role only)
    clocked_out_staff_details = []
    for staff_id in today_clocked_out_staff:
        try:
            staff = Staff.objects.get(id=staff_id)
            # Only include staff with Employee role
            if staff.roleFk and staff.roleFk.role_name.lower() == 'employee':
                profile = Profile.objects.get(staffFK=staff)
                clock_log = ClockLog.objects.filter(
                    staffFk=staff,
                    clock_in_time__date=today,
                    clock_out_time__isnull=False
                ).first()
                
                clocked_out_staff_details.append({
                    "staff_id": staff.id,
                    "username": staff.username,
                    "full_name": profile.full_name or staff.username,
                    "phone_number": profile.phone_number or "N/A",
                    "email": profile.email or "N/A",
                    "department": profile.departmentFK.department_name,
                    "department_id": profile.departmentFK.id,
                    "position": profile.position or "N/A",
                    "clock_in_time": clock_log.clock_in_time if clock_log else None,
                    "clock_out_time": clock_log.clock_out_time if clock_log else None,
                    "total_hours": str(clock_log.clock_out_time - clock_log.clock_in_time) if clock_log and clock_log.clock_out_time else None,
                    "status": "clocked_out"
                })
        except (Staff.DoesNotExist, Profile.DoesNotExist):
            continue
    
    # Staff who haven't clocked in today (absent) - Employee role only
    all_company_staff = Staff.objects.filter(
        staff_profiles__departmentFK__companyFK=company
    ).distinct()
    
    absent_staff_details = []
    for staff in all_company_staff:
        # Only include staff with Employee role
        if staff.roleFk and staff.roleFk.role_name.lower() == 'employee':
            # Check if staff has clocked in today
            has_clocked_in = ClockLog.objects.filter(
                staffFk=staff,
                clock_in_time__date=today
            ).exists()
            
            if not has_clocked_in:
                try:
                    profile = Profile.objects.get(staffFK=staff)
                    absent_staff_details.append({
                        "staff_id": staff.id,
                        "username": staff.username,
                        "full_name": profile.full_name or staff.username,
                        "phone_number": profile.phone_number or "N/A",
                        "email": profile.email or "N/A",
                        "department": profile.departmentFK.department_name,
                        "department_id": profile.departmentFK.id,
                        "position": profile.position or "N/A",
                        "status": "absent"
                    })
                except Profile.DoesNotExist:
                    continue
    
    # Get this month's attendance overview
    month_start = today.replace(day=1)
    month_end = (month_start + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    
    month_attendance = ClockLog.objects.filter(
        staffFk__staff_profiles__departmentFK__companyFK=company,
        clock_in_time__date__gte=month_start,
        clock_in_time__date__lte=month_end
    )
    
    # Calculate monthly statistics (SQLite compatible)
    total_work_days_month = month_attendance.values('clock_in_time__date').distinct().count()
    total_work_hours_month = timedelta()
    
    # Get unique staff for the month
    month_staff_ids = month_attendance.values_list('staffFk__id', flat=True).distinct()
    
    for clock in month_attendance:
        if clock.clock_out_time:
            total_work_hours_month += clock.clock_out_time - clock.clock_in_time
    
    # Get active shifts today
    today_active_shifts = StaffShift.objects.filter(
        locationFK__companyFK=company,
        start_date__lte=today,
        end_date__gte=today,
        is_deleted=False,
        shiftFK__is_active=True
    ).select_related('staffFK', 'locationFK', 'shiftFK')
    
    # Get late arrivals today (considering grace period)
    late_arrivals = []
    for shift in today_active_shifts:
        try:
            clock_log = ClockLog.objects.get(
                staffFk=shift.staffFK,
                clock_in_time__date=today,
                clock_out_time__isnull=True
            )
            shift_start = timezone.make_aware(datetime.combine(today, shift.shiftFK.start_hour))
            grace_period_minutes = shift.shiftFK.grace_period_minutes
            late_threshold = shift_start + timedelta(minutes=grace_period_minutes)
            
            if clock_log.clock_in_time > late_threshold:
                late_duration = clock_log.clock_in_time - late_threshold
                late_arrivals.append({
                    "staff_id": shift.staffFK.id,
                    "staff_name": shift.staffFK.username,
                    "department": shift.staffFK.staff_profiles.first().departmentFK.department_name if shift.staffFK.staff_profiles.exists() else "Unknown",
                    "shift_start": shift.shiftFK.start_hour,
                    "clock_in_time": clock_log.clock_in_time,
                    "grace_period_minutes": grace_period_minutes,
                    "late_by_minutes": int(late_duration.total_seconds() / 60)
                })
        except ClockLog.DoesNotExist:
            # Staff hasn't clocked in yet
            pass
    
    # Get recent clock activities (last 24 hours)
    recent_activities = ClockLog.objects.filter(
        staffFk__staff_profiles__departmentFK__companyFK=company,
        clock_in_time__gte=current_time - timedelta(days=1)
    ).select_related('staffFk', 'staff_shiftFk__locationFK').order_by('-clock_in_time')[:20]
    
    # Format recent activities
    activities = []
    for activity in recent_activities:
        try:
            dept_name = activity.staffFk.staff_profiles.first().departmentFK.department_name
        except:
            dept_name = "Unknown"
            
        location_name = activity.staff_shiftFk.locationFK.location_name if activity.staff_shiftFk else "Unknown Location"
        activity_data = {
            "id": activity.id,
            "staff_id": activity.staffFk.id,
            "staff_name": activity.staffFk.username,
            "department": dept_name,
            "location_name": location_name,
            "clock_in_time": activity.clock_in_time,
            "clock_out_time": activity.clock_out_time,
            "status": activity.status,
            "total_hours": str(activity.clock_out_time - activity.clock_in_time) if activity.clock_out_time else None
        }
        activities.append(activity_data)
    
    # Get upcoming shifts for next 7 days
    upcoming_shifts = StaffShift.objects.filter(
        locationFK__companyFK=company,
        start_date__gte=today,
        start_date__lte=today + timedelta(days=7),
        is_deleted=False,
        shiftFK__is_active=True
    ).select_related('staffFK', 'locationFK', 'shiftFK').order_by('start_date', 'shiftFK__start_hour')
    
    upcoming_shifts_data = []
    for shift in upcoming_shifts:
        try:
            dept_name = shift.staffFK.staff_profiles.first().departmentFK.department_name
        except:
            dept_name = "Unknown"
            
        shift_data = {
            "id": shift.id,
            "staff_id": shift.staffFK.id,
            "staff_name": shift.staffFK.username,
            "department": dept_name,
            "date": shift.start_date,
            "start_time": shift.shiftFK.start_hour,
            "end_time": shift.shiftFK.end_hour,
            "location_name": shift.locationFK.location_name,
            "location_latitude": shift.locationFK.latitude,
            "location_longitude": shift.locationFK.longitude,
            "shift_name": shift.shiftFK.shift_name
        }
        upcoming_shifts_data.append(shift_data)
    
    # Get notifications/alerts
    notifications = []
    
    # Check for staff without profiles
    staff_without_profiles = Staff.objects.filter(
        staff_profiles__isnull=True
    ).count()
    if staff_without_profiles > 0:
        notifications.append({
            "type": "warning",
            "message": f"{staff_without_profiles} staff members don't have profiles created",
            "timestamp": current_time
        })
    
    # Check for late arrivals
    if late_arrivals:
        notifications.append({
            "type": "warning",
            "message": f"{len(late_arrivals)} staff members arrived late today",
            "timestamp": current_time
        })
    
    # Check for high absenteeism
    if today_absent > (total_staff * 0.1):  # More than 10% absent
        notifications.append({
            "type": "warning",
            "message": f"High absenteeism today: {today_absent} out of {total_staff} staff absent",
            "timestamp": current_time
        })
    
    # Check for upcoming shifts
    if upcoming_shifts_data:
        notifications.append({
            "type": "info",
            "message": f"{len(upcoming_shifts_data)} shifts scheduled for next 7 days",
            "timestamp": current_time
        })
    
    # Get top performing departments (by attendance) - SQLite compatible
    dept_performance = []
    for dept in departments:
        dept_staff_count = Profile.objects.filter(departmentFK=dept).count()
        if dept_staff_count > 0:
            dept_attendance_staff = ClockLog.objects.filter(
                staffFk__staff_profiles__departmentFK=dept,
                clock_in_time__date__gte=month_start,
                clock_in_time__date__lte=month_end
            ).values_list('staffFk__id', flat=True).distinct()
            
            dept_attendance_count = len(dept_attendance_staff)
            attendance_rate = (dept_attendance_count / dept_staff_count) * 100
            dept_performance.append({
                "department_id": dept.id,
                "department_name": dept.department_name,
                "staff_count": dept_staff_count,
                "attendance_rate": round(attendance_rate, 2)
            })
    
    # Sort departments by attendance rate (descending)
    dept_performance.sort(key=lambda x: x['attendance_rate'], reverse=True)
    
    return Response({
        "success": True,
        "message": f"HR dashboard for {company.company_name} retrieved successfully",
        "company_info": company_info,
        "hr_user_info": {
            "user_id": user.id,
            "username": user.username,
            "role": user.roleFk.role_name if user.roleFk else None
        },
        "overview": {
            "total_staff": total_staff,
            "total_departments": len(departments),
            "current_date": today,
            "current_time": current_time
        },
        "departments": department_info,
        "today_attendance": {
            "clocked_in": today_clocked_in,
            "clocked_out": today_clocked_out,
            "absent": today_absent,
            "total": total_staff,
            "staff_details": {
                "clocked_in_staff": clocked_in_staff_details,
                "clocked_out_staff": clocked_out_staff_details,
                "absent_staff": absent_staff_details
            }
        },
        "monthly_statistics": {
            "total_work_days": total_work_days_month,
            "total_work_hours": str(total_work_hours_month),
            "average_attendance_rate": round(((today_clocked_in + today_clocked_out) / total_staff * 100) if total_staff > 0 else 0, 2)
        },
        "active_shifts_today": {
            "count": today_active_shifts.count(),
            "shifts": [
                {
                    "staff_name": shift.staffFK.username,
                    "location": shift.locationFK.location_name,
                    "location_latitude": shift.locationFK.latitude,
                    "location_longitude": shift.locationFK.longitude,
                    "shift_time": f"{shift.shiftFK.start_hour} - {shift.shiftFK.end_hour}"
                } for shift in today_active_shifts
            ]
        },
        "late_arrivals": {
            "count": len(late_arrivals),
            "details": late_arrivals
        },
        "recent_activities": {
            "count": len(activities),
            "activities": activities
        },
        "upcoming_shifts": {
            "count": len(upcoming_shifts_data),
            "shifts": upcoming_shifts_data
        },
        "department_performance": dept_performance,
        "notifications": notifications,
        "quick_actions": {
            "can_view_staff_list": True,
            "can_view_attendance_reports": True,
            "can_manage_shifts": True,
            "can_view_analytics": True
        }
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def hr_company_attendance_trends(request):
    """
    Get attendance trends for HR company dashboard.
    Shows attendance data for 1 month, 3 months, and 6 months periods.
    """
    user = request.user
    today = timezone.now().date()
    
    # Get HR user's company
    try:
        hr_profile = Profile.objects.get(staffFK=user)
        company = hr_profile.departmentFK.companyFK
    except Profile.DoesNotExist:
        return Response({
            "success": False,
            "error": "HR profile not found. Please create a profile first."
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Get company basic info
    company_info = get_company_info(company)
    
    # Calculate date ranges
    one_month_ago = today - timedelta(days=30)
    three_months_ago = today - timedelta(days=90)
    six_months_ago = today - timedelta(days=180)
    
    # Get total staff count in company
    total_staff = Profile.objects.filter(departmentFK__companyFK=company).count()
    
    def calculate_attendance_trend(start_date, end_date, period_name):
        """Helper function to calculate attendance trend for a given period"""
        
        # Get all clock logs in the period
        period_logs = ClockLog.objects.filter(
            staffFk__staff_profiles__departmentFK__companyFK=company,
            clock_in_time__date__gte=start_date,
            clock_in_time__date__lte=end_date
        ).select_related('staffFk', 'staff_shiftFk__shiftFK')
        
        # Calculate daily attendance
        daily_attendance = {}
        total_work_hours = timedelta()
        total_late_hours = timedelta()
        late_count = 0
        total_clock_ins = 0
        
        for log in period_logs:
            date_key = log.clock_in_time.date()
            if date_key not in daily_attendance:
                daily_attendance[date_key] = {
                    'date': date_key,
                    'clocked_in': 0,
                    'clocked_out': 0,
                    'absent': 0,
                    'late_arrivals': 0,
                    'total_hours': timedelta(),
                    'late_hours': timedelta()
                }
            
            daily_attendance[date_key]['clocked_in'] += 1
            total_clock_ins += 1
            
            if log.clock_out_time:
                daily_attendance[date_key]['clocked_out'] += 1
                work_duration = log.clock_out_time - log.clock_in_time
                daily_attendance[date_key]['total_hours'] += work_duration
                total_work_hours += work_duration
            
            # Check for late arrival
            if log.staff_shiftFk and log.staff_shiftFk.shiftFK:
                shift_start = timezone.make_aware(
                    datetime.combine(log.clock_in_time.date(), log.staff_shiftFk.shiftFK.start_hour)
                )
                grace_period_minutes = log.staff_shiftFk.shiftFK.grace_period_minutes
                late_threshold = shift_start + timedelta(minutes=grace_period_minutes)
                
                if log.clock_in_time > late_threshold:
                    late_duration = log.clock_in_time - late_threshold
                    daily_attendance[date_key]['late_arrivals'] += 1
                    daily_attendance[date_key]['late_hours'] += late_duration
                    total_late_hours += late_duration
                    late_count += 1
        
        # Calculate absent staff for each day
        for date_key in daily_attendance:
            daily_attendance[date_key]['absent'] = total_staff - daily_attendance[date_key]['clocked_in']
        
        # Convert daily attendance to list and sort by date
        daily_list = list(daily_attendance.values())
        daily_list.sort(key=lambda x: x['date'])
        
        # Calculate summary statistics
        total_days = len(daily_list)
        avg_attendance_rate = (total_clock_ins / (total_staff * total_days) * 100) if total_days > 0 and total_staff > 0 else 0
        avg_late_rate = (late_count / total_clock_ins * 100) if total_clock_ins > 0 else 0
        
        return {
            'period_name': period_name,
            'start_date': start_date,
            'end_date': end_date,
            'total_days': total_days,
            'total_staff': total_staff,
            'summary': {
                'total_clock_ins': total_clock_ins,
                'total_work_hours': str(total_work_hours),
                'total_work_hours_formatted': f"{int(total_work_hours.total_seconds() // 3600)}h {int((total_work_hours.total_seconds() % 3600) // 60)}m",
                'total_late_hours': str(total_late_hours),
                'total_late_hours_formatted': f"{int(total_late_hours.total_seconds() // 3600)}h {int((total_late_hours.total_seconds() % 3600) // 60)}m",
                'late_count': late_count,
                'average_attendance_rate': round(avg_attendance_rate, 2),
                'average_late_rate': round(avg_late_rate, 2)
            },
            'daily_attendance': daily_list
        }
    
    # Calculate trends for all periods
    one_month_trend = calculate_attendance_trend(one_month_ago, today, "1 Month")
    three_months_trend = calculate_attendance_trend(three_months_ago, today, "3 Months")
    six_months_trend = calculate_attendance_trend(six_months_ago, today, "6 Months")
    
    # Calculate department-wise trends for the last month
    departments = Department.objects.filter(companyFK=company)
    department_trends = []
    
    for dept in departments:
        dept_staff_count = Profile.objects.filter(departmentFK=dept).count()
        if dept_staff_count > 0:
            dept_logs = ClockLog.objects.filter(
                staffFk__staff_profiles__departmentFK=dept,
                clock_in_time__date__gte=one_month_ago,
                clock_in_time__date__lte=today
            )
            
            dept_clock_ins = dept_logs.count()
            dept_late_count = 0
            dept_total_hours = timedelta()
            
            for log in dept_logs:
                if log.clock_out_time:
                    dept_total_hours += log.clock_out_time - log.clock_in_time
                
                # Check for late arrival
                if log.staff_shiftFk and log.staff_shiftFk.shiftFK:
                    shift_start = timezone.make_aware(
                        datetime.combine(log.clock_in_time.date(), log.staff_shiftFk.shiftFK.start_hour)
                    )
                    grace_period_minutes = log.staff_shiftFk.shiftFK.grace_period_minutes
                    late_threshold = shift_start + timedelta(minutes=grace_period_minutes)
                    
                    if log.clock_in_time > late_threshold:
                        dept_late_count += 1
            
            dept_attendance_rate = (dept_clock_ins / (dept_staff_count * 30) * 100) if dept_staff_count > 0 else 0
            dept_late_rate = (dept_late_count / dept_clock_ins * 100) if dept_clock_ins > 0 else 0
            
            department_trends.append({
                'department_id': dept.id,
                'department_name': dept.department_name,
                'staff_count': dept_staff_count,
                'attendance_rate': round(dept_attendance_rate, 2),
                'late_rate': round(dept_late_rate, 2),
                'total_work_hours': str(dept_total_hours),
                'total_work_hours_formatted': f"{int(dept_total_hours.total_seconds() // 3600)}h {int((dept_total_hours.total_seconds() % 3600) // 60)}m"
            })
    
    # Sort departments by attendance rate
    department_trends.sort(key=lambda x: x['attendance_rate'], reverse=True)
    
    return Response({
        "success": True,
        "message": f"Attendance trends for {company.company_name} retrieved successfully",
        "company_info": company_info,
        "hr_user_info": {
            "user_id": user.id,
            "username": user.username,
            "role": user.roleFk.role_name if user.roleFk else None
        },
        "trends": {
            "one_month": one_month_trend,
            "three_months": three_months_trend,
            "six_months": six_months_trend
        },
        "department_trends": department_trends,
        "comparison": {
            "attendance_rates": {
                "1_month": one_month_trend['summary']['average_attendance_rate'],
                "3_months": three_months_trend['summary']['average_attendance_rate'],
                "6_months": six_months_trend['summary']['average_attendance_rate']
            },
            "late_rates": {
                "1_month": one_month_trend['summary']['average_late_rate'],
                "3_months": three_months_trend['summary']['average_late_rate'],
                "6_months": six_months_trend['summary']['average_late_rate']
            }
        },
        "insights": {
            "best_performing_period": max(
                [("1_month", one_month_trend['summary']['average_attendance_rate']),
                 ("3_months", three_months_trend['summary']['average_attendance_rate']),
                 ("6_months", six_months_trend['summary']['average_attendance_rate'])],
                key=lambda x: x[1]
            )[0],
            "worst_performing_period": min(
                [("1_month", one_month_trend['summary']['average_attendance_rate']),
                 ("3_months", three_months_trend['summary']['average_attendance_rate']),
                 ("6_months", six_months_trend['summary']['average_attendance_rate'])],
                key=lambda x: x[1]
            )[0],
            "trend_direction": "improving" if one_month_trend['summary']['average_attendance_rate'] > six_months_trend['summary']['average_attendance_rate'] else "declining"
        }
    }, status=status.HTTP_200_OK)




# -------------------------------
# Admin Dashboard Views
# -------------------------------
@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdmin])
def admin_dashboard(request):
    """
    Admin Dashboard - System overview and management controls
    Only accessible by admin users
    """
    try:
        # Get current user info
        user = request.user
        
        # Calculate dashboard statistics
        total_users = Staff.objects.count()
        total_companies = Company.objects.count()
        total_departments = Department.objects.count()
        total_locations = Location.objects.count()
        active_shifts = Shift.objects.filter(is_active=True, is_deleted=False).count()
        total_admins = Staff.objects.filter(roleFk__role_name__iexact='admin').count()
        
        # Today's clock-ins count
        today = timezone.now().date()
        today_clock_ins = ClockLog.objects.filter(
            clock_in_time__date=today
        ).count()
        

        
        # Recent activities (last 10 clock logs)
        recent_activities = ClockLog.objects.select_related(
            'staffFk', 'staff_shiftFk__locationFK'
        ).order_by('-clock_in_time')[:10]
        
        recent_activities_data = []
        for activity in recent_activities:
            location_name = activity.staff_shiftFk.locationFK.location_name if activity.staff_shiftFk else "Unknown Location"
            activity_data = {
                'staff_name': activity.staffFk.username,
                'location_name': location_name,
                'clock_in_time': activity.clock_in_time.strftime('%I:%M:%S %p'),
                'clock_out_time': activity.clock_out_time.strftime('%I:%M:%S %p') if activity.clock_out_time else None,
                'status': 'clock_in' if not activity.clock_out_time else 'clock_out',
                'date': activity.clock_in_time.strftime('%Y-%m-%d')
            }
            recent_activities_data.append(activity_data)
        
        # Company overview with staff, departments, and locations count
        companies = Company.objects.all()
        company_overview = []
        
        for company in companies:
            # Count staff in this company
            staff_count = Profile.objects.filter(
                departmentFK__companyFK=company
            ).count()
            
            # Count departments in this company
            departments_count = Department.objects.filter(
                companyFK=company
            ).count()
            
            # Count locations in this company
            locations_count = Location.objects.filter(
                companyFK=company
            ).count()
            
            company_data = {
                'company_name': company.company_name,
                'staff_count': staff_count,
                'departments_count': departments_count,
                'locations_count': locations_count
            }
            company_overview.append(company_data)
        
        # Dashboard response data
        dashboard_data = {
            'key_metrics': {
                'total_users': total_users,
                'total_admins': total_admins,
                'active_companies': total_companies,
                'total_departments': total_departments,
                'total_locations': total_locations,
                'active_shifts': active_shifts,
                'today_clock_ins': today_clock_ins
            },
            'recent_activities': recent_activities_data,
            'company_overview': company_overview
        }
        
        return Response({
            'success': True,
            'data': dashboard_data,
            'message': 'Admin dashboard data retrieved successfully'
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response({
            'success': False,
            'error': f'Failed to retrieve dashboard data: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ================================
# OVERTIME MANAGEMENT ENDPOINTS
# ================================

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_overtime_records(request):
    """
    List all overtime records with pagination.
    Only accessible by Admin or HR users.
    """
    page = int(request.GET.get('page', 1))
    page_size = int(request.GET.get('page_size', 10))
    include_deleted = request.GET.get('include_deleted', 'false').lower() == 'true'
    
    if page < 1:
        page = 1
    if page_size < 1 or page_size > 100:
        page_size = 10
    
    # Get overtime records based on user's role and company
    if request.user.roleFk.role_name.lower() == 'admin':
        # Admin can see all overtime records
        overtime_records = Overtime.objects.select_related(
            'clock_logFK__staffFk', 'clock_logFK__staff_shiftFk__shiftFK'
        ).all()
    else:
        # HR can only see overtime records from their own company
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            # Get overtime records from HR's company through clock logs
            overtime_records = Overtime.objects.filter(
                clock_logFK__staffFk__staff_profiles__departmentFK__companyFK=hr_company
            ).select_related(
                'clock_logFK__staffFk', 'clock_logFK__staff_shiftFk__shiftFK'
            ).distinct()
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Filter out deleted records unless explicitly requested
    if not include_deleted:
        overtime_records = overtime_records.filter(is_deleted=False)
    
    total_records = overtime_records.count()
    
    # Calculate pagination
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    paginated_records = overtime_records[start_index:end_index]
    
    # Serialize the data
    serializer = OvertimeSerializer(paginated_records, many=True)
    
    return Response({
        "success": True,
        "message": "Overtime records retrieved successfully",
        "pagination": {
            "current_page": page,
            "page_size": page_size,
            "total_records": total_records,
            "total_pages": (total_records + page_size - 1) // page_size,
            "has_next": end_index < total_records,
            "has_previous": page > 1,
            "next_page": page + 1 if end_index < total_records else None,
            "previous_page": page - 1 if page > 1 else None
        },
        "overtime_records": serializer.data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_staff_overtime_records(request, staff_id):
    """
    Get overtime records for a specific staff member.
    Staff can only view their own records, HR can view company staff records, Admin can view all.
    """
    try:
        staff = Staff.objects.get(id=staff_id)
    except Staff.DoesNotExist:
        return Response({
            "success": False,
            "error": "Staff member not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Check permissions
    role = getattr(request.user, 'roleFk', None)
    if staff != request.user and (not role or role.role_name.lower() not in ['admin', 'hr']):
        return Response({
            "success": False,
            "error": "You do not have permission to view this staff member's overtime records."
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Additional check for HR users - they can only access staff from their own company
    if role and role.role_name.lower() == 'hr' and staff != request.user:
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            staff_profile = Profile.objects.get(staffFK=staff)
            staff_company = staff_profile.departmentFK.companyFK
            
            if hr_company != staff_company:
                return Response({
                    "success": False,
                    "error": "You can only view overtime records for staff in your company."
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "Profile not found"
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Get overtime records for the staff member
    overtime_records = Overtime.objects.filter(
        clock_logFK__staffFk=staff,
        is_deleted=False
    ).select_related(
        'clock_logFK__staffFk', 'clock_logFK__staff_shiftFk__shiftFK'
    ).order_by('-clock_logFK__clock_out_time')
    
    serializer = OvertimeSerializer(overtime_records, many=True)
    
    return Response({
        "success": True,
        "message": f"Overtime records for {staff.username} retrieved successfully",
        "staff_info": {
            "id": staff.id,
            "username": staff.username
        },
        "overtime_records": serializer.data,
        "total_records": overtime_records.count()
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def update_overtime_record(request, overtime_id):
    """
    Update an overtime record.
    Only accessible by Admin or HR users.
    """
    try:
        overtime_record = Overtime.objects.get(id=overtime_id)
    except Overtime.DoesNotExist:
        return Response({
            "success": False,
            "error": "Overtime record not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Update fields
    updateable_fields = ['overtime_type', 'reason', 'is_deleted']
    updated = False
    
    for field in updateable_fields:
        if field in request.data:
            setattr(overtime_record, field, request.data[field])
            updated = True
    
    if updated:
        overtime_record.save()
        return Response({
            "success": True,
            "message": "Overtime record updated successfully"
        }, status=status.HTTP_200_OK)
    else:
        return Response({
            "success": False,
            "error": "No valid fields to update"
        }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def delete_overtime_record(request, overtime_id):
    """
    Soft delete an overtime record.
    Only accessible by Admin or HR users.
    """
    try:
        overtime_record = Overtime.objects.get(id=overtime_id)
        overtime_record.is_deleted = True
        overtime_record.save()
        return Response({
            "success": True,
            "message": "Overtime record deleted successfully"
        }, status=status.HTTP_200_OK)
    except Overtime.DoesNotExist:
        return Response({
            "success": False,
            "error": "Overtime record not found"
        }, status=status.HTTP_404_NOT_FOUND)


# -------------------------------
# Leave Application Views
# -------------------------------


@api_view(['POST'])
def apply_leave_request(request, staff_id):
    try:
        # Validate staff exists
        try:
            staff = Staff.objects.get(pk=staff_id)
        except Staff.DoesNotExist:
            return Response({"error": "Staff not found."}, status=status.HTTP_404_NOT_FOUND)

        # Get profile for the staff member
        try:
            profile = Profile.objects.get(staffFK=staff)
        except Profile.DoesNotExist:
            return Response({"error": "Profile not found for this staff member. Please create a profile first."}, status=status.HTTP_404_NOT_FOUND)

        # Pass request.data into serializer
        serializer = LeaveRequestSerializer(data=request.data)

        if serializer.is_valid():
            # Save the leave request first
            leave_request = serializer.save()
            record_signature_audit(
                leave_request,
                LeaveSignatureAuditAction.REQUEST_SUBMITTED,
                actor=staff,
                metadata={
                    "created_via": "digital_form",
                    "signature_status": leave_request.signature_status
                }
            )
            
            # Emergency Leave Detection Logic (Backdated + last-minute Annual Leave)
            # Policy:
            # - Backdated (start_date <= server_today) => Emergency Leave (EL)
            # - Existing rule retained: Annual Leave applied < 2 days before start_date => Emergency Leave (EL)
            # Note: emergency_count is incremented/decremented at APPROVAL time (not submission) to avoid drift.
            from datetime import date

            server_today = date.today()
            is_backdated = leave_request.start_date <= server_today

            # Get Annual Leave type (prefer historical ID=2, fallback to name)
            annual_leave_type = None
            try:
                annual_leave_type = Leave_Type.objects.get(leave_type_id=2)
            except Leave_Type.DoesNotExist:
                annual_leave_type = Leave_Type.objects.filter(leave_name__iexact="Annual Leave").order_by("leave_type_id").first()

            is_last_minute_annual = False
            if annual_leave_type and leave_request.leave_type_id == annual_leave_type:
                days_before = (leave_request.start_date - leave_request.created_at).days
                is_last_minute_annual = days_before < 2

            if is_backdated or is_last_minute_annual:
                # Ensure Emergency Leave type exists (system-assigned only)
                emergency_leave_type = Leave_Type.objects.filter(leave_name__iexact="Emergency Leave").order_by("leave_type_id").first()
                if not emergency_leave_type:
                    emergency_leave_type = Leave_Type.objects.create(leave_name="Emergency Leave")

                if not leave_request.original_leave_type_id:
                    leave_request.original_leave_type_id = leave_request.leave_type_id

                leave_request.is_emergency = True
                leave_request.leave_type_id = emergency_leave_type
                leave_request.save(update_fields=["is_emergency", "original_leave_type_id", "leave_type_id"])

            # Return the updated leave request
            response_data = LeaveRequestSerializer(leave_request).data
            
            # Add additional message if it was converted to emergency
            message = "Leave request submitted successfully."
            if leave_request.is_emergency:
                if leave_request.start_date <= date.today():
                    message += " Note: Your leave has been classified as Emergency Leave because it starts today or earlier. It will be deducted from your Annual Leave balance upon approval."
                else:
                    message += " Note: Your leave has been classified as Emergency Leave because it was applied less than 2 days before the start date. It will still be deducted from your Annual Leave balance upon approval."

            return Response({
                "message": message,
                "leave_request": response_data,
                "is_emergency": leave_request.is_emergency,
            }, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['DELETE'])
def delete_leave_request(request, request_id):
    """
    Soft delete a leave application (only if status is Pending or Rejected)
    This will hide the record from Manage Leave Request but keep it in Admin Leave History
    for audit purposes.
    """
    try:
        # Get the leave request
        try:
            leave_request = Leave_Request.objects.get(request_id=request_id)
        except Leave_Request.DoesNotExist:
            return Response({"error": "Leave request not found."}, status=status.HTTP_404_NOT_FOUND)
        
        # Check if leave is already approved
        if leave_request.status == 'Approved':
            return Response(
                {"error": "Cannot delete approved leave applications."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check if already soft deleted
        if leave_request.is_deleted:
            return Response(
                {"error": "Leave request is already deleted."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Store info for response
        leave_type = leave_request.leave_type_id.leave_name if leave_request.leave_type_id else "Leave"
        status_before_delete = leave_request.status
        
        # Soft delete the leave request
        leave_request.is_deleted = True
        leave_request.save()
        
        return Response({
            "message": f"{leave_type} leave request deleted successfully.",
            "deleted_status": status_before_delete
        }, status=status.HTTP_200_OK)
    
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_leave_printed(request, request_id):
    try:
        leave_request = Leave_Request.objects.get(request_id=request_id)
        if not _can_user_access_leave_request(request.user, leave_request):
            return Response({"error": "You do not have permission to mark this leave request."}, status=status.HTTP_403_FORBIDDEN)
        if leave_request.printed_form_at:
            return Response({"message": "Print step already recorded."}, status=status.HTTP_200_OK)

        leave_request.printed_form_at = timezone.now()
        leave_request.save(update_fields=['printed_form_at'])

        record_signature_audit(
            leave_request,
            LeaveSignatureAuditAction.FORM_DOWNLOADED,
            actor=request.user if request.user.is_authenticated else None,
            metadata={"request_id": leave_request.request_id}
        )

        return Response({"message": "Print step recorded."}, status=status.HTTP_200_OK)

    except Leave_Request.DoesNotExist:
        return Response({"error": "Leave request not found."}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
def update_leave_request(request, request_id):
    """
    Update a leave application (only if status is Pending or Rejected)
    """
    try:
        # Get the leave request
        try:
            leave_request = Leave_Request.objects.get(request_id=request_id)
        except Leave_Request.DoesNotExist:
            return Response({"error": "Leave request not found."}, status=status.HTTP_404_NOT_FOUND)
        
        # Check if leave is already approved
        if leave_request.status == 'Approved':
            return Response(
                {"error": "Cannot update approved leave applications."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Update the leave request
        serializer = LeaveRequestSerializer(leave_request, data=request.data, partial=True)
        
        if serializer.is_valid():
            updated_leave = serializer.save()
            return Response({
                "message": "Leave request updated successfully.",
                "leave_request": LeaveRequestSerializer(updated_leave).data
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def update_leave_status(request, request_id):
    try:
        leave_request = Leave_Request.objects.get(request_id=request_id)
        new_status = request.data.get('status')
        approved_by_id = request.data.get('approved_by')
        old_status = leave_request.status
        waive_signature_flag = str(request.data.get('waive_signature', '')).lower() in ['true', '1', 'yes']

        if new_status == old_status:
            return Response({"message": f"Leave request already {new_status}."}, status=200)

        days = Decimal(leave_request.total_days)

        # Get profile from leave request
        profile = leave_request.profileFK

        # Annual Leave type (for emergency/backdated deductions)
        annual_leave_type = None
        try:
            annual_leave_type = Leave_Type.objects.get(leave_type_id=2)
        except Leave_Type.DoesNotExist:
            annual_leave_type = Leave_Type.objects.filter(leave_name__iexact="Annual Leave").order_by("leave_type_id").first()

        # Approve logic
        if new_status == 'Approved':
            if not leave_request.signed_form_key and not waive_signature_flag:
                return Response({"error": "Signed form must be uploaded before approval or explicitly waived."}, status=400)

            # [MODIFIED] -> Check if this is Unpaid Leave - skip balance validation
            is_unpaid_leave = leave_request.leave_type_id.leave_name == "Unpaid Leave"
            
            if not is_unpaid_leave:
                deduction_leave_type = leave_request.leave_type_id
                if leave_request.is_emergency:
                    # Backdated/EL policy: always deduct emergency leaves from Annual Leave
                    if not annual_leave_type:
                        return Response({"error": "Annual Leave type not configured."}, status=400)
                    deduction_leave_type = annual_leave_type
                
                try:
                    balance = Leave_Balance.objects.get(
                        profileFK=profile,
                        leave_type_id=deduction_leave_type,
                        year=leave_request.start_date.year
                    )
                    total_entitlement = balance.carry_forward_days + balance.entitled_days
                    remaining_days = total_entitlement - balance.used_days

                    if remaining_days < days:
                        return Response({"error": "Insufficient leave balance."}, status=400)
                except Leave_Balance.DoesNotExist:
                    return Response({"error": "Leave balance record not found for this leave type."}, status=400)

            # [MODIFIED] -> Skip balance deduction for Unpaid Leave
            if old_status != 'Approved' and not is_unpaid_leave:
                with transaction.atomic():
                    balance = Leave_Balance.objects.select_for_update().get(
                        profileFK=profile,
                        leave_type_id=deduction_leave_type,
                        year=leave_request.start_date.year
                    )
                    # Deduction logic: carry_forward_days are deducted FIRST, then entitled_days
                    # This is tracked implicitly via used_days:
                    # - If carry_forward_days >= (used_days + requested_days), all comes from carry_forward
                    # - Otherwise, excess comes from entitled_days
                    # Compute how much usage comes from carry forward vs entitlement (for response/debug)
                    used_before = balance.used_days
                    cf_available = max(balance.carry_forward_days - used_before, 0)
                    use_from_cf = min(days, cf_available)
                    use_from_entitled = max(days - use_from_cf, 0)

                    # Increase used_days - this implicitly deducts from carry_forward first, then entitled_days
                    balance.used_days = used_before + days
                    if leave_request.is_emergency:
                        # Track emergency usage on Annual Leave balance (aligned with used_days lifecycle)
                        balance.emergency_count += int(days)
                    balance.save()

            # Update signature status to reflect verification/waiver
            if waive_signature_flag:
                leave_request.signature_status = LeaveSignatureStatus.WAIVED
            elif leave_request.signature_status != LeaveSignatureStatus.VERIFIED:
                leave_request.signature_status = LeaveSignatureStatus.VERIFIED

            if not leave_request.status_finalized_at:
                leave_request.status_finalized_at = timezone.now()

        # Reject logic: restore balance if previously approved
        if new_status == 'Rejected' and old_status == 'Approved':
            # [MODIFIED] -> Check if this is Unpaid Leave - skip balance restoration
            is_unpaid_leave_reject = leave_request.leave_type_id.leave_name == "Unpaid Leave"
            
            if not is_unpaid_leave_reject:
                deduction_leave_type = leave_request.leave_type_id
                if leave_request.is_emergency:
                    if not annual_leave_type:
                        return Response({"error": "Annual Leave type not configured."}, status=400)
                    deduction_leave_type = annual_leave_type
                
                try:
                    balance = Leave_Balance.objects.get(
                        profileFK=profile,
                        leave_type_id=deduction_leave_type,
                        year=leave_request.start_date.year
                    )
                    balance.used_days -= days
                    
                    # If rejecting an emergency leave, also decrement emergency count BY TOTAL DAYS
                    if leave_request.is_emergency:
                        balance.emergency_count = max(0, balance.emergency_count - int(days))
                    
                    balance.save()
                except Leave_Balance.DoesNotExist:
                    pass  # No balance to restore

            if leave_request.signed_form_key:
                record_signature_audit(
                    leave_request,
                    LeaveSignatureAuditAction.SIGNED_FORM_REJECTED,
                    actor=request.user if request.user.is_authenticated else None,
                    description="Signed form rejected alongside leave decision.",
                    metadata={"status": new_status}
                )

        if new_status == 'Rejected':
            if leave_request.signature_status != LeaveSignatureStatus.AWAITING_UPLOAD:
                leave_request.signature_status = LeaveSignatureStatus.AWAITING_UPLOAD

            if not leave_request.status_finalized_at:
                leave_request.status_finalized_at = timezone.now()

        # Update leave request
        leave_request.status = new_status
        if approved_by_id:
            approver = Staff.objects.get(pk=approved_by_id)
            leave_request.approved_by = approver
        
        # Save remarks if provided
        remarks = request.data.get('remarks')
        if remarks is not None:
            leave_request.remarks = remarks
            
        leave_request.save()

        record_signature_audit(
            leave_request,
            LeaveSignatureAuditAction.DECISION_RECORDED,
            actor=request.user if request.user.is_authenticated else None,
            metadata={
                "status": new_status,
                "remarks": leave_request.remarks,
                "signature_status": leave_request.signature_status
            }
        )

        # Enrich response with deduction breakdown if approved
        if new_status == 'Approved':
            # [MODIFIED] -> Check if this is Unpaid Leave
            is_unpaid_for_response = leave_request.leave_type_id.leave_name == "Unpaid Leave"
            
            if not is_unpaid_for_response:
                deduction_leave_type = leave_request.leave_type_id
                if leave_request.is_emergency:
                    if not annual_leave_type:
                        return Response({"error": "Annual Leave type not configured."}, status=400)
                    deduction_leave_type = annual_leave_type
                
                try:
                    b = Leave_Balance.objects.get(
                        profileFK=profile,
                        leave_type_id=deduction_leave_type,
                        year=leave_request.start_date.year
                    )
                    used_from_cf = float(min(b.used_days, b.carry_forward_days))
                    used_from_entitled = float(max(b.used_days - b.carry_forward_days, 0))
                    
                    response_msg = f"Leave status updated to {new_status}."
                    if leave_request.is_emergency:
                        response_msg += " (Emergency Leave - deducted from Annual Leave balance)"
                    
                    return Response({
                        "message": response_msg,
                        "deduction": {
                            "used_from_carry_forward_total": used_from_cf,
                            "used_from_entitled_total": used_from_entitled,
                            "carry_forward_days": float(b.carry_forward_days),
                            "entitled_days": float(b.entitled_days),
                            "used_days_total": float(b.used_days),
                            "emergency_count": b.emergency_count if hasattr(b, 'emergency_count') else 0
                        }
                    }, status=200)
                except Leave_Balance.DoesNotExist:
                    pass  # Continue to generic response below
            
            # Response for Unpaid Leave or if balance not found
            response_msg = f"Leave status updated to {new_status}."
            if is_unpaid_for_response:
                response_msg += " (Unpaid Leave - no balance deducted)"
            elif leave_request.is_emergency:
                response_msg += " (Emergency Leave - deducted from Annual Leave balance)"
            
            return Response({"message": response_msg}, status=200)

        return Response({"message": f"Leave status updated to {new_status}."}, status=200)

    except Leave_Request.DoesNotExist:
        return Response({"error": "Leave request not found."}, status=404)
    except Leave_Balance.DoesNotExist:
        return Response({"error": "Leave balance not found."}, status=404)
    except Staff.DoesNotExist:
        return Response({"error": "Approver not found."}, status=404)
    except Exception as e:
        return Response({"error": str(e)}, status=500)

@api_view(["GET"])
def get_leave_balance(request, staff_id):
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found."}, status=status.HTTP_404_NOT_FOUND)

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found for this staff member."}, status=status.HTTP_404_NOT_FOUND)

    balances = Leave_Balance.objects.filter(profileFK=profile)
    serializer = LeaveBalanceSerializer(balances, many=True)

    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(['GET'])
def leave_type_list(request):
    """
    Get list of leave types. 
    If staff_id is provided, include remaining days for each leave type.
    
    Query params:
    - staff_id (optional): Staff ID to get remaining days
    - year (optional): Year for balance calculation (defaults to current year)
    """
    staff_id = request.GET.get('staff_id')
    year = request.GET.get('year', date.today().year)
    
    # Exclude "Emergency Leave" from the list - it's system-assigned only
    leave_types = Leave_Type.objects.exclude(leave_name="Emergency Leave").order_by('leave_type_id')
    
    formatted = []
    
    for leave_type in leave_types:
        leave_data = {
            "value": leave_type.leave_type_id,
            "label": leave_type.leave_name,
            "leave_name": leave_type.leave_name
        }
        
        # If staff_id is provided, calculate remaining days
        if staff_id:
            try:
                staff = Staff.objects.get(pk=staff_id)
                profile = Profile.objects.get(staffFK=staff)
                
                # Check if this is "Unpaid Leave" - no balance tracking needed
                if leave_type.leave_name == "Unpaid Leave":
                    leave_data["remaining_days"] = "Unlimited"
                    leave_data["display_label"] = f"{leave_type.leave_name} (Unlimited)"
                else:
                    # Get leave balance for this type
                    try:
                        balance = Leave_Balance.objects.get(
                            profileFK=profile,
                            leave_type_id=leave_type,
                            year=year
                        )
                        # Calculate total remaining days
                        total_balance = float((balance.carry_forward_days + balance.entitled_days) - balance.used_days)
                        leave_data["remaining_days"] = total_balance
                        leave_data["display_label"] = f"{leave_type.leave_name} (Remaining: {total_balance} days)"
                    except Leave_Balance.DoesNotExist:
                        # No balance record - assume 0 remaining
                        leave_data["remaining_days"] = 0
                        leave_data["display_label"] = f"{leave_type.leave_name} (Remaining: 0 days)"
                        
            except (Staff.DoesNotExist, Profile.DoesNotExist):
                # If staff/profile not found, just show leave type without balance
                leave_data["remaining_days"] = None
                leave_data["display_label"] = leave_type.leave_name
        else:
            # No staff_id provided - just return basic info
            leave_data["display_label"] = leave_type.leave_name
        
        formatted.append(leave_data)
    
    return Response(formatted)


def get_position_entitlements_mapped(position):
    """
    Helper function to get all entitlements for a position and map them by leave_type_id.
    Returns a dict with leave_type_id as key and entitled_days as value.
    """
    entitlements = Position_Leave_Entitlement.objects.filter(
        position_id=position
    ).select_related('leave_type_id')
    
    # Create a mapping of leave_type_id -> entitled_days
    entitlement_map = {}
    for entitlement in entitlements:
        leave_type_id = entitlement.leave_type_id.leave_type_id
        entitlement_map[leave_type_id] = float(entitlement.entitled_days)
    
    return entitlement_map


def get_leave_type_ids():
    """
    Helper function to get leave type IDs for common leave types.
    Returns a dict mapping leave type names to their IDs.
    """
    leave_types = Leave_Type.objects.all()
    leave_type_map = {}
    for lt in leave_types:
        leave_type_map[lt.leave_name.lower()] = lt.leave_type_id
    return leave_type_map


@api_view(['POST'])
def create_position(request):
    position_name = request.data.get('position_name')
    entitlements = request.data.get('entitlements', [])  # optional - old format
    
    # Check for new format: annual_leave, medical_leave, compassionate_leave
    annual_leave = request.data.get('annual_leave')
    medical_leave = request.data.get('medical_leave')
    compassionate_leave = request.data.get('compassionate_leave')
    
    # If entitlements array is not provided, but individual leave fields are, convert them
    if not entitlements and (annual_leave is not None or medical_leave is not None or compassionate_leave is not None):
        # Get leave type IDs
        leave_type_map = get_leave_type_ids()
        annual_leave_id = leave_type_map.get('annual leave')
        medical_leave_id = leave_type_map.get('medical leave')
        compassionate_leave_id = leave_type_map.get('compassionate leave')
        
        # Build entitlements array from individual fields
        # Include 0 values as well, so they show up in the UI
        entitlements = []
        if annual_leave is not None and annual_leave_id is not None:
            entitlements.append({
                'leave_type_id': annual_leave_id,
                'entitled_days': float(annual_leave) if annual_leave >= 0 else 0.0
            })
        if medical_leave is not None and medical_leave_id is not None:
            entitlements.append({
                'leave_type_id': medical_leave_id,
                'entitled_days': float(medical_leave) if medical_leave >= 0 else 0.0
            })
        if compassionate_leave is not None and compassionate_leave_id is not None:
            entitlements.append({
                'leave_type_id': compassionate_leave_id,
                'entitled_days': float(compassionate_leave) if compassionate_leave >= 0 else 0.0
            })

    if not position_name:
        return Response({'error': 'Position name is required.'}, status=status.HTTP_400_BAD_REQUEST)

    # Get companyFK from request (required)
    companyFK = request.data.get('companyFK')
    if not companyFK:
        return Response({'error': 'Company ID (companyFK) is required.'}, status=status.HTTP_400_BAD_REQUEST)
    
    # Verify company exists
    try:
        company = Company.objects.get(id=companyFK)
    except Company.DoesNotExist:
        return Response({'error': 'Company not found.'}, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this company
    if request.user.roleFk and request.user.roleFk.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            if hr_company.id != companyFK:
                return Response({
                    'error': 'You can only create positions for your own company'
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                'error': 'HR profile not found. Please create a profile first.'
            }, status=status.HTTP_404_NOT_FOUND)

    # Get description field (optional)
    description = request.data.get('description', '').strip() if request.data.get('description') else None

    # Create new position with companyFK and description
    # Note: Removed duplicate check - now allowing multiple positions with same name
    position = Position.objects.create(
        position_name=position_name.strip(),
        companyFK=company,
        description=description if description else None
    )

    created_entitlements = []
    for e in entitlements:
        leave_type_id = e.get('leave_type_id')
        entitled_days = e.get('entitled_days')

        if not leave_type_id or entitled_days is None:
            continue

        try:
            leave_type = Leave_Type.objects.get(pk=leave_type_id)
            entitlement = Position_Leave_Entitlement.objects.create(
                position_id=position,
                leave_type_id=leave_type,
                entitled_days=entitled_days
            )
            created_entitlements.append({
                "leave_type": leave_type.leave_name,
                "entitled_days": entitled_days
            })
        except Leave_Type.DoesNotExist:
            continue

    # Get entitlements using leave_type_id (clean approach)
    entitlement_map = get_position_entitlements_mapped(position)
    leave_type_map = get_leave_type_ids()
    
    # Get specific leave type IDs
    annual_leave_id = leave_type_map.get('annual leave')
    medical_leave_id = leave_type_map.get('medical leave')
    compassionate_leave_id = leave_type_map.get('compassionate leave')
    
    # Get entitlement days by leave_type_id
    annual_leave = entitlement_map.get(annual_leave_id, 0.0) if annual_leave_id else 0.0
    medical_leave = entitlement_map.get(medical_leave_id, 0.0) if medical_leave_id else 0.0
    compassionate_leave = entitlement_map.get(compassionate_leave_id, 0.0) if compassionate_leave_id else 0.0
    
    return Response({
        'message': 'Position created successfully.',
        'position': {
            'id': position.position_id,
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description,
            'annual_leave': annual_leave,
            'medical_leave': medical_leave,
            'compassionate_leave': compassionate_leave,
            'companyFK': company.id,
            'created_at': position.created_at.isoformat() if position.created_at else None
        },
        'entitlements_added': created_entitlements
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
def update_position(request, position_id):
    """
    Update an existing position.
    Allows updating position_name, description, and companyFK.
    """
    try:
        position = Position.objects.get(pk=position_id)
    except Position.DoesNotExist:
        return Response({'error': 'Position not found.'}, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this position's company
    if request.user.roleFk and request.user.roleFk.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            if position.companyFK and hr_company.id != position.companyFK.id:
                return Response({
                    'error': 'You can only update positions from your own company'
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                'error': 'HR profile not found. Please create a profile first.'
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Update position_name if provided
    if 'position_name' in request.data:
        position.position_name = request.data.get('position_name').strip()
    
    # Update description if provided
    if 'description' in request.data:
        description = request.data.get('description', '').strip()
        position.description = description if description else None
    
    # Update companyFK if provided
    if 'companyFK' in request.data:
        companyFK = request.data.get('companyFK')
        if companyFK:
            try:
                company = Company.objects.get(id=companyFK)
                position.companyFK = company
            except Company.DoesNotExist:
                return Response({'error': 'Company not found.'}, status=status.HTTP_404_NOT_FOUND)
        else:
            position.companyFK = None
    
    position.save()
    
    # Get entitlements for response
    entitlement_map = get_position_entitlements_mapped(position)
    leave_type_map = get_leave_type_ids()
    
    annual_leave_id = leave_type_map.get('annual leave')
    medical_leave_id = leave_type_map.get('medical leave')
    compassionate_leave_id = leave_type_map.get('compassionate leave')
    
    annual_leave = entitlement_map.get(annual_leave_id, 0.0) if annual_leave_id else 0.0
    medical_leave = entitlement_map.get(medical_leave_id, 0.0) if medical_leave_id else 0.0
    compassionate_leave = entitlement_map.get(compassionate_leave_id, 0.0) if compassionate_leave_id else 0.0
    
    return Response({
        'message': 'Position updated successfully.',
        'position': {
            'id': position.position_id,
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description,
            'annual_leave': annual_leave,
            'medical_leave': medical_leave,
            'compassionate_leave': compassionate_leave,
            'companyFK': position.companyFK.id if position.companyFK else None,
            'created_at': position.created_at.isoformat() if position.created_at else None
        }
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def position_list(request):
    """
    List all positions with their leave entitlements.
    Returns positions with annual_leave, medical_leave, and compassionate_leave fields.
    """
    positions = Position.objects.all()
    positions_data = []
    
    # Get leave type IDs once (more efficient)
    leave_type_map = get_leave_type_ids()
    annual_leave_id = leave_type_map.get('annual leave')
    medical_leave_id = leave_type_map.get('medical leave')
    compassionate_leave_id = leave_type_map.get('compassionate leave')
    
    for position in positions:
        # Get entitlements using leave_type_id (clean approach)
        entitlement_map = get_position_entitlements_mapped(position)
        
        # Get entitlement days by leave_type_id
        annual_leave = entitlement_map.get(annual_leave_id, 0.0) if annual_leave_id else 0.0
        medical_leave = entitlement_map.get(medical_leave_id, 0.0) if medical_leave_id else 0.0
        compassionate_leave = entitlement_map.get(compassionate_leave_id, 0.0) if compassionate_leave_id else 0.0
        
        positions_data.append({
            'id': position.position_id,
            'position_id': position.position_id,
            'position_name': position.position_name,
            'annual_leave': annual_leave,
            'medical_leave': medical_leave,
            'compassionate_leave': compassionate_leave,
        })
    
    return Response(positions_data)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_positions_by_company(request, company_id):
    """
    List all positions with their leave entitlements for a specific company.
    Returns only positions that belong to the specified company.
    """
    try:
        # Verify company exists
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({
            "success": False,
            "error": "Company not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this company
    if request.user.roleFk and request.user.roleFk.role_name.lower() == 'hr':
        try:
            hr_profile = Profile.objects.get(staffFK=request.user)
            hr_company = hr_profile.departmentFK.companyFK
            
            if hr_company.id != company_id:
                return Response({
                    "success": False,
                    "error": "You can only access positions from your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "HR profile not found. Please create a profile first."
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Get positions for this specific company
    positions = Position.objects.filter(companyFK=company)
    positions_data = []
    
    # Get leave type IDs once (more efficient)
    leave_type_map = get_leave_type_ids()
    annual_leave_id = leave_type_map.get('annual leave')
    medical_leave_id = leave_type_map.get('medical leave')
    compassionate_leave_id = leave_type_map.get('compassionate leave')
    
    for position in positions:
        # Get entitlements using leave_type_id (clean approach)
        entitlement_map = get_position_entitlements_mapped(position)
        
        # Get entitlement days by leave_type_id
        annual_leave = entitlement_map.get(annual_leave_id, 0.0) if annual_leave_id else 0.0
        medical_leave = entitlement_map.get(medical_leave_id, 0.0) if medical_leave_id else 0.0
        compassionate_leave = entitlement_map.get(compassionate_leave_id, 0.0) if compassionate_leave_id else 0.0
        
        positions_data.append({
            'id': position.position_id,
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description,
            'annual_leave': annual_leave,
            'medical_leave': medical_leave,
            'compassionate_leave': compassionate_leave,
            'companyFK': position.companyFK.id if position.companyFK else company_id,
            'created_at': position.created_at.isoformat() if position.created_at else None,
        })
    
    return Response({
        "success": True,
        "message": f"Positions for company: {company.company_name}",
        "data": {
            "company": {
                "id": company.id,
                "company_name": company.company_name
            },
            "total_positions": len(positions_data),
            "positions": positions_data
        }
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
def update_position_entitlement(request, position_id, leave_type_id):
    """
    Increase or decrease entitled days for a specific position and leave type.
    Use positive values to increase, negative values to decrease.
    """
    try:
        position = Position.objects.get(pk=position_id)
    except Position.DoesNotExist:
        return Response({'error': 'Position not found.'}, status=status.HTTP_404_NOT_FOUND)

    try:
        leave_type = Leave_Type.objects.get(pk=leave_type_id)
    except Leave_Type.DoesNotExist:
        return Response({'error': 'Leave type not found.'}, status=status.HTTP_404_NOT_FOUND)

    days_change = request.data.get('days_change')
    if days_change is None:
        return Response({'error': 'days_change is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        days_change = float(days_change)
    except (ValueError, TypeError):
        return Response({'error': 'days_change must be a valid number.'}, status=status.HTTP_400_BAD_REQUEST)

    # Get or create the entitlement
    entitlement, created = Position_Leave_Entitlement.objects.get_or_create(
        position_id=position,
        leave_type_id=leave_type,
        defaults={'entitled_days': 0.0}
    )

    # Calculate new entitled days
    new_entitled_days = entitlement.entitled_days + days_change
    
    # Ensure the result is not negative
    if new_entitled_days < 0:
        new_entitled_days = 0.0

    # Update the entitlement
    entitlement.entitled_days = new_entitled_days
    entitlement.save()

    return Response({
        'message': f'Position entitlement updated successfully.',
        'position': {
            'position_id': position.position_id,
            'position_name': position.position_name
        },
        'leave_type': {
            'leave_type_id': leave_type.leave_type_id,
            'name': leave_type.leave_name
        },
        'previous_days': float(entitlement.entitled_days - days_change),
        'new_days': float(entitlement.entitled_days),
        'change': float(days_change),
        'created': created
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def position_leave_entitlements(request, position_id):
    """
    Get all leave entitlements for a specific position
    """
    try:
        entitlements = Position_Leave_Entitlement.objects.filter(
            position_id=position_id
        ).select_related('leave_type_id')
        
        data = []
        for entitlement in entitlements:
            data.append({
                'leave_type_id': entitlement.leave_type_id.leave_type_id,
                'leave_name': entitlement.leave_type_id.leave_name,
                'entitled_days': float(entitlement.entitled_days)
            })
        
        return Response({
            "success": True,
            "data": data
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response({
            "success": False,
            "error": str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

##############################################################################################################
# LEAVE BALANCE 
##############################################################################################################

@api_view(['GET'])
def get_staff_leave_balance(request, staff_id):
    """
    Get leave balance for a specific staff member
    """
    try:
        year = request.GET.get('year', date.today().year)
        staff = Staff.objects.get(pk=staff_id)
        
        # Get profile for the staff member
        try:
            profile = Profile.objects.get(staffFK=staff)
        except Profile.DoesNotExist:
            return Response({"error": "Profile not found for this staff member."}, status=status.HTTP_404_NOT_FOUND)
        
        balances = Leave_Balance.objects.filter(
            profileFK=profile, 
            year=year
        ).select_related('leave_type_id')
        
        serializer = LeaveBalanceSerializer(balances, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
        
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def rollover_leave_balances(request):
    from datetime import date
    current_year = date.today().year
    previous_year = current_year - 1

    prev_balances = Leave_Balance.objects.filter(year=previous_year)
    created_records = []

    for balance in prev_balances:
        carry_forward_days = max(0, balance.total_balance)
        leave_balance, created = Leave_Balance.objects.get_or_create(
            profileFK=balance.profileFK,
            leave_type_id=balance.leave_type_id,
            year=current_year,
            defaults={
                "carry_forward_days": carry_forward_days,
                "entitled_days": balance.entitled_days,
                "used_days": 0.0,
            }
        )
        created_records.append({
            "staff": balance.profileFK.staffFK.username if balance.profileFK.staffFK else "Unknown",
            "leave_type": balance.leave_type_id.leave_name,
            "carry_forward_days": carry_forward_days,
            "created": created
        })

    return Response({
        "message": f"Leave balances rolled over to {current_year}.",
        "created_balances": created_records
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
def set_carry_forward(request, staff_id):
    """
    Set or update carry forward days for each leave type for a staff.
    Auto-fill entitled days from Position_Leave_Entitlement.
    """
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({
            "error": "Profile not found for this staff member. Please create a profile first."
        }, status=status.HTTP_404_NOT_FOUND)

    # Check if profile has position assigned
    if not profile.position:
        return Response(
            {"error": "Staff has no position assigned."},
            status=status.HTTP_400_BAD_REQUEST
        )

    year = request.data.get("year")
    carry_forward_data = request.data.get("carry_forward_days", [])

    if not year or not carry_forward_data:
        return Response(
            {"error": "Both 'year' and 'carry_forward_days' are required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Get Position object from profile.position (which is a string)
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
                    return Response({
                        "error": f"Position '{profile.position}' not found in Position table."
                    }, status=status.HTTP_400_BAD_REQUEST)
        else:
            try:
                position = Position.objects.get(position_name=profile.position)
            except Position.DoesNotExist:
                return Response({
                    "error": f"Position '{profile.position}' not found in Position table."
                }, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response({
            "error": f"Error finding position: {str(e)}"
        }, status=status.HTTP_400_BAD_REQUEST)

    updated = []
    for entry in carry_forward_data:
        leave_type_id = entry.get("leave_type_id")
        days = entry.get("days", 0.0)
        override_entitled_days = entry.get("entitled_days", None)

        try:
            leave_type = Leave_Type.objects.get(pk=leave_type_id)
        except Leave_Type.DoesNotExist:
            continue

        # Determine entitled days: use override if provided, otherwise pull from position entitlement
        if override_entitled_days is not None:
            try:
                entitlement = float(override_entitled_days)
            except (ValueError, TypeError):
                return Response({
                    "error": f"Invalid entitled_days for leave_type_id {leave_type_id}"
                }, status=status.HTTP_400_BAD_REQUEST)
        else:
            try:
                entitlement = Position_Leave_Entitlement.objects.get(
                    position_id=position,
                    leave_type_id=leave_type
                ).entitled_days
            except Position_Leave_Entitlement.DoesNotExist:
                entitlement = 0.0

        balance, created = Leave_Balance.objects.get_or_create(
            profileFK=profile,
            leave_type_id=leave_type,
            year=year,
            defaults={
                "carry_forward_days": days,
                "entitled_days": entitlement,
                "used_days": 0.0
            }
        )

        if not created:
            balance.carry_forward_days = days
            balance.entitled_days = entitlement
            balance.save()

        updated.append({
            "leave_type": leave_type.leave_name,
            "carry_forward_days": float(balance.carry_forward_days),
            "entitled_days": float(balance.entitled_days),
            "created": created
        })

    return Response({
        "message": "Carry forward + entitlement updated successfully.",
        "staff": staff.username,
        "year": year,
        "balances": updated
    }, status=status.HTTP_200_OK)


##############################################################################################################
# Leave Applications (Staff)
##############################################################################################################

@api_view(['POST'])
def update_leave_request(request, request_id):
    """
    Update a leave application (only if status is Pending or Rejected)
    """
    try:
        # Get the leave request
        try:
            leave_request = Leave_Request.objects.get(request_id=request_id)
        except Leave_Request.DoesNotExist:
            return Response({"error": "Leave request not found."}, status=status.HTTP_404_NOT_FOUND)
        
        # Check if leave is already approved
        if leave_request.status == 'Approved':
            return Response(
                {"error": "Cannot update approved leave applications."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Update the leave request
        serializer = LeaveRequestSerializer(leave_request, data=request.data, partial=True)
        
        if serializer.is_valid():
            updated_leave = serializer.save()
            return Response({
                "message": "Leave request updated successfully.",
                "leave_request": LeaveRequestSerializer(updated_leave).data
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_own_pending_leave_request(request, request_id):
    """
    Permanently delete a pending leave request owned by the authenticated staff.
    """
    try:
        try:
            leave_request = Leave_Request.objects.select_related('profileFK__staffFK').get(request_id=request_id)
        except Leave_Request.DoesNotExist:
            return Response({"error": "Leave request not found."}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        if not isinstance(user, Staff):
            return Response({"error": "Authentication required as staff."}, status=status.HTTP_403_FORBIDDEN)

        if leave_request.profileFK.staffFK_id != user.id:
            return Response({"error": "You do not have permission to delete this leave request."}, status=status.HTTP_403_FORBIDDEN)

        if leave_request.status.lower() != "pending":
            return Response({"error": "Only pending leave requests can be deleted."}, status=status.HTTP_400_BAD_REQUEST)

        leave_request.delete()

        return Response({"message": "Leave request deleted successfully."}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["GET"])
def staff_leave_dashboard(request, staff_id):
    year = date.today().year

    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)

    print(f"\n=== STAFF LEAVE DASHBOARD CALLED ===")
    print(f"Staff ID: {staff_id}")
    print(f"Year: {year}")

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found for this staff member."}, status=status.HTTP_404_NOT_FOUND)

    # Get leave balances for the current year
    # NOTE: Dashboard is a READ operation - it should NOT sync/update balances.
    # Balances are created/updated only when position is assigned/changed (in create_profile, update_profile, assign_position).
    balances = Leave_Balance.objects.filter(profileFK=profile, year=year)
    print(f"Found {balances.count()} balance records for year {year}")

    # Recalculate used_days per leave type
    for balance in balances:
        total_approved = Leave_Request.objects.filter(
            profileFK=profile,
            leave_type_id=balance.leave_type_id,
            status='Approved',
            start_date__year=year
        ).aggregate(total=Sum('total_days'))['total'] or 0

        balance.used_days = total_approved
        balance.save()
        print(f"Updated used_days for {balance.leave_type_id.leave_name}: {balance.used_days}")

    # Totals across all leave types
    totals = balances.aggregate(
        carry=Sum("carry_forward_days"),
        entitled=Sum("entitled_days"),
        used=Sum("used_days")
    )
    carry_forward_days = totals["carry"] or 0
    leave_entitled = totals["entitled"] or 0
    used_days = totals["used"] or 0

    total_entitlement = carry_forward_days + leave_entitled
    current_balance = leave_entitled - used_days
    total_balance = total_entitlement - used_days

    print(f"Totals - Carry: {carry_forward_days}, Entitled: {leave_entitled}, Used: {used_days}")
    print(f"Calculated - Total Entitlement: {total_entitlement}, Current Balance: {current_balance}, Total Balance: {total_balance}")

    # Build balance_by_type dictionary
    balance_by_type = {}
    remaining_carry_forward_total = 0  # Track total remaining carry forward

    for b in balances:
        used = float(b.used_days)
        total_available = b.carry_forward_days + b.entitled_days
        remaining = float(total_available - b.used_days)
        
        # Calculate remaining carry forward for this leave type
        remaining_cf = float(max(b.carry_forward_days - b.used_days, 0))
        remaining_carry_forward_total += remaining_cf

        balance_payload = {
            "used": used,
            "remaining": remaining,
            "remaining_carry_forward": remaining_cf,  # <-- new field
        }
        if b.leave_type_id.leave_name == "Annual Leave":
            balance_payload["emergency_count"] = (
                b.emergency_count if hasattr(b, 'emergency_count') else 0
            )

        balance_by_type[b.leave_type_id.leave_name] = balance_payload
        print(
            f"Balance Type: {b.leave_type_id.leave_name} - Used: {used}, Remaining: {remaining}, Remaining CF: {remaining_cf}, Emergency: {balance_payload.get('emergency_count', 'N/A')}"
        )

    # Pending days applied
    days_applied = Leave_Request.objects.filter(
        profileFK=profile,
        status="Pending",
        start_date__year=year
    ).aggregate(total=Sum("total_days"))["total"] or 0

    # Used unpaid leave (approved only)
    unpaid_used_days = Leave_Request.objects.filter(
        profileFK=profile,
        status="Approved",
        leave_type_id__leave_name__iexact="Unpaid Leave",
        start_date__year=year
    ).aggregate(total=Sum("total_days"))["total"] or 0

    # Latest leave requests submitted today
    current_date = timezone.localdate()
    start_of_day = timezone.make_aware(datetime.combine(current_date, datetime.min.time()))
    end_of_day = timezone.make_aware(datetime.combine(current_date, datetime.max.time()))

    latest_requests = Leave_Request.objects.filter(
        profileFK=profile,
        created_at__gte=start_of_day,
        created_at__lte=end_of_day
    ).order_by("-created_at")
    
    latest_serialized = LeaveRequestSerializer(latest_requests, many=True).data

    # Debug info
    debug_info = {
        "profile_position": profile.position if profile.position else None,
        "has_position": bool(profile.position),
        "balance_count": balances.count(),
        "company": profile.departmentFK.companyFK.company_name if profile.departmentFK and profile.departmentFK.companyFK else None,
    }
    
    # If position exists, check if it has entitlements
    if profile.position:
        try:
            company = profile.departmentFK.companyFK if profile.departmentFK else None
            position = None
            if company:
                try:
                    position = Position.objects.get(position_name=profile.position, companyFK=company)
                except Position.DoesNotExist:
                    try:
                        position = Position.objects.get(position_name=profile.position)
                    except Position.DoesNotExist:
                        pass
            
            if position:
                entitlements_count = Position_Leave_Entitlement.objects.filter(position_id=position).count()
                debug_info["position_found"] = True
                debug_info["position_name"] = position.position_name
                debug_info["entitlements_count"] = entitlements_count
            else:
                debug_info["position_found"] = False
        except Exception as e:
            debug_info["position_check_error"] = str(e)

    data = {
        "staff_id": staff.id,
        "year": year,
        # Return remaining carry forward (after deductions) to reflect CF-first consumption
        "carry_forward_days": float(remaining_carry_forward_total),
        "leave_entitled": float(leave_entitled),
        "total_entitlement": float(total_entitlement),
        "used_days": float(used_days),
        "current_balance": float(current_balance),
        "days_applied": float(days_applied),
        "total_balance": float(total_balance),
        "used_unpaid_leave": float(unpaid_used_days),
        "balance_by_type": balance_by_type,
        "latestRequests": latest_serialized,
        "debug": debug_info,  # Add debug info to help diagnose issues
    }

    return Response(data, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def staff_leave_history(request, staff_id):
    try:
        # Ensure staff exists
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)

    if request.user.id != staff_id:
        return Response({"error": "Access denied."}, status=status.HTTP_403_FORBIDDEN)

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found for this staff member."}, status=status.HTTP_404_NOT_FOUND)

    # Get all leave requests for this staff
    # /* [ORIGINAL - DO NOT DELETE YET]
    # leave_requests = Leave_Request.objects.filter(profileFK=profile).order_by("-created_at")
    # */
    # [MODIFIED] -> Support status filtering and enforce explicit ordering
    leave_requests = Leave_Request.objects.filter(profileFK=profile)

    status_filter_raw = request.query_params.get('status')
    if status_filter_raw:
        allowed = {"approved", "rejected", "pending"}
        requested = [s.strip().lower() for s in status_filter_raw.split(",") if s.strip()]
        requested = [s for s in requested if s in allowed]
        if requested:
            normalized = [s.capitalize() for s in requested]
            leave_requests = leave_requests.filter(status__in=normalized)

    # /* [ORIGINAL - DO NOT DELETE YET]
    # leave_requests = leave_requests.order_by("-created_at")
    # */
    # [MODIFIED] -> Optional year/month filters on created_at for staff history
    year_param = request.query_params.get('year')
    month_param = request.query_params.get('month')
    year_value = None
    month_value = None

    if year_param:
        try:
            year_value = int(year_param)
        except (TypeError, ValueError):
            year_value = None

    if month_param:
        try:
            month_value = int(month_param)
        except (TypeError, ValueError):
            month_value = None

    if year_value:
        leave_requests = leave_requests.filter(created_at__year=year_value)
    if month_value and 1 <= month_value <= 12:
        leave_requests = leave_requests.filter(created_at__month=month_value)

    leave_requests = leave_requests.order_by("-created_at")

    # /* [ORIGINAL - DO NOT DELETE YET]
    # serializer = LeaveRequestSerializer(leave_requests, many=True)
    # */
    # [MODIFIED] -> Include request context for absolute document URLs
    serializer = LeaveRequestSerializer(leave_requests, many=True, context={'request': request})

    return Response({
        "staffId": staff_id,
        "staffName": profile.full_name if profile.full_name else staff.username,
        "leaveHistory": serializer.data,
        "total": leave_requests.count()
    }, status=status.HTTP_200_OK)


##############################################################################################################
# Leave Management (Admin)
##############################################################################################################

@api_view(['GET'])
def admin_leave_dashboard(request, staff_id):
    try:
        # Staff who submitted leave requests today OR start their leave today (no limit)
        current_date = timezone.localdate()
        
        # Get requests submitted today
        submitted_today = Leave_Request.objects.filter(created_at=current_date)
        
        # Get requests where staff start their leave today
        starting_leave_today = Leave_Request.objects.filter(
            start_date=current_date
        )
        
        # Combine both querysets and remove duplicates
        latest_requests = (submitted_today | starting_leave_today).distinct().order_by('-created_at')
        latest_serialized = AdminDashboardSerializer(latest_requests, many=True).data

        # Totals
        total_requests = Leave_Request.objects.count()
        total_pending = Leave_Request.objects.filter(status='Pending').count()
        total_approved = Leave_Request.objects.filter(status='Approved').count()
        total_rejected = Leave_Request.objects.filter(status='Rejected').count()

        # Current date
        current = timezone.localdate()

        # Who is on leave today
        on_leave_today = Leave_Request.objects.filter(
            status="Approved",
            start_date__lte=current,
            end_date__gte=current
        )
        on_leave_serialized = OnLeaveTodaySerializer(on_leave_today, many=True).data

        return Response({
            "staffId": staff_id,
            "latestRequests": latest_serialized,
            "totalRequests": total_requests,
            "totalPending": total_pending,
            "totalApproved": total_approved,
            "totalRejected": total_rejected,
            "onLeaveTodayCount": on_leave_today.count(),
            "onLeaveTodayNames": on_leave_serialized,
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
def on_leave_today(request, staff_id):
    try:
        current = timezone.localdate()

        on_leave_today = Leave_Request.objects.filter(
            status="Approved",
            start_date__lte=current,
            end_date__gte=current
        )

        serialized = OnLeaveTodaySerializer(on_leave_today, many=True).data

        names = [r.profileFK.full_name if r.profileFK.full_name else r.profileFK.staffFK.username for r in on_leave_today]

        return Response({
            "staffId": staff_id,
            "date": str(current),
            "onLeaveTodayCount": on_leave_today.count(),
            "onLeaveTodayNames": names,
            "onLeaveToday": serialized
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def _get_leave_request_queryset_for_user(user, company_id=None):
    """
    Helper to build the leave request queryset respecting user role.
    Admins can optionally filter by company_id, HR users are locked to their company.
    """
    base_queryset = Leave_Request.objects.filter(is_deleted=False)
    role = (getattr(getattr(user, "roleFk", None), "role_name", "") or "").lower()

    if role == "admin":
        if company_id is not None:
            base_queryset = base_queryset.filter(profileFK__departmentFK__companyFK_id=company_id)
        return base_queryset

    if role == "hr":
        try:
            hr_profile = Profile.objects.select_related("departmentFK__companyFK").get(staffFK=user)
        except Profile.DoesNotExist:
            return None
        hr_company = hr_profile.departmentFK.companyFK
        return base_queryset.filter(profileFK__departmentFK__companyFK=hr_company)

    return None


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def manage_leave_request(request):
    try:
        status_filter = request.query_params.get('status', None)
        company_filter_raw = request.query_params.get('company_id')
        company_id = None
        if company_filter_raw:
            try:
                company_id = int(company_filter_raw)
            except (TypeError, ValueError):
                return Response({"error": "Invalid company_id provided."}, status=status.HTTP_400_BAD_REQUEST)

        leave_requests_qs = _get_leave_request_queryset_for_user(request.user, company_id)

        if leave_requests_qs is None:
            return Response({"error": "Profile not found or access denied for this role."}, status=status.HTTP_404_NOT_FOUND)

        # [ORIGINAL - DO NOT DELETE YET]
        # leave_requests_qs = Leave_Request.objects.filter(
        #     status__iexact=status_filter,
        #     is_deleted=False
        # ).order_by('-created_at')

        # [MODIFIED] -> Apply role-aware filtering while honoring optional status filter
        if status_filter and status_filter.lower() in ['pending', 'approved', 'rejected']:
            leave_requests_qs = leave_requests_qs.filter(status__iexact=status_filter)

        leave_requests_qs = leave_requests_qs.order_by('-created_at')

        serializer = LeaveRequestSerializer(leave_requests_qs, many=True, context={'request': request})

        return Response({
            "leaveRequests": serializer.data,
            "total": leave_requests_qs.count(),
            "statusFilter": status_filter if status_filter else "all"
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def leave_request_counters(request):
    """
    Return pending/approved/rejected counters scoped to the authenticated Admin/HR user.
    """
    company_filter_raw = request.query_params.get('company_id')
    company_id = None
    if company_filter_raw:
        try:
            company_id = int(company_filter_raw)
        except (TypeError, ValueError):
            return Response({"error": "Invalid company_id provided."}, status=status.HTTP_400_BAD_REQUEST)

    queryset = _get_leave_request_queryset_for_user(request.user, company_id)

    if queryset is None:
        return Response({"error": "Profile not found or access denied for this role."}, status=status.HTTP_404_NOT_FOUND)

    pending_count = queryset.filter(status__iexact='pending').count()
    approved_count = queryset.filter(status__iexact='approved').count()
    rejected_count = queryset.filter(status__iexact='rejected').count()

    role = (getattr(getattr(request.user, "roleFk", None), "role_name", "") or "").lower()

    return Response({
        "pending": pending_count,
        "approved": approved_count,
        "rejected": rejected_count,
        "scope": {
            "role": role,
            "company_id": company_id if role == 'admin' else None
        }
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def today_leave_requests(request):
    """
    Return leave requests submitted today, scoped to Admin/HR role rules.
    """
    company_filter_raw = request.query_params.get('company_id')
    company_id = None
    if company_filter_raw:
        try:
            company_id = int(company_filter_raw)
        except (TypeError, ValueError):
            return Response({"error": "Invalid company_id provided."}, status=status.HTTP_400_BAD_REQUEST)

    queryset = _get_leave_request_queryset_for_user(request.user, company_id)

    if queryset is None:
        return Response({"error": "Profile not found or access denied for this role."}, status=status.HTTP_404_NOT_FOUND)

    today = timezone.localdate()
    today_requests = queryset.filter(created_at=today).select_related(
        'profileFK__staffFK',
        'profileFK__departmentFK__companyFK',
        'leave_type_id'
    )

    serializer = LeaveRequestSerializer(today_requests, many=True, context={'request': request})

    return Response({
        "date": str(today),
        "count": today_requests.count(),
        "leaveRequests": serializer.data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def view_leave_requestform(request, request_id):
    try:
        leave_request = Leave_Request.objects.select_related("profileFK__staffFK", "leave_type_id").get(request_id=request_id)
        serializer = LeaveRequestSerializer(leave_request, context={'request': request})
        return Response(serializer.data, status=200)

    except Leave_Request.DoesNotExist:
        return Response({"error": "Leave request not found."}, status=404)

@api_view(['GET'])
def admin_leave_history(request, staff_id):
    try:
        # Get all leave requests including soft-deleted ones for complete audit history
        leave_requests = Leave_Request.objects.all().order_by('-created_at')
        serializer = LeaveRequestSerializer(leave_requests, many=True)

        return Response({
            "leaveHistory": serializer.data,
            "total": leave_requests.count()
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


##############################################################################################################
# File Management
##############################################################################################################

@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def upload_signed_form(request, request_id):
    leave_request = get_object_or_404(Leave_Request, request_id=request_id)

    if not _can_user_access_leave_request(request.user, leave_request):
        return Response({"error": "You do not have permission to upload for this request."}, status=status.HTTP_403_FORBIDDEN)

    uploaded_file = request.FILES.get('signed_form') or request.FILES.get('file')
    try:
        result = _save_signed_form(leave_request, uploaded_file, actor=request.user)
    except ValidationError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    return Response({
        "success": True,
        "message": "Signed form uploaded successfully",
        **result
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def upload_scanned_form(request):
    """Legacy endpoint retained for backward compatibility."""
    request_id = request.data.get('request_id') or request.POST.get('request_id')
    if not request_id:
        return Response({'error': 'Missing request_id'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        request_id = int(request_id)
    except ValueError:
        return Response({'error': 'Invalid request_id provided'}, status=status.HTTP_400_BAD_REQUEST)

    uploaded_file = request.FILES.get('scanned_form') or request.FILES.get('signed_form') or request.FILES.get('file')

    leave_request = get_object_or_404(Leave_Request, request_id=request_id)
    if not _can_user_access_leave_request(request.user, leave_request):
        return Response({"error": "You do not have permission to upload for this request."}, status=status.HTTP_403_FORBIDDEN)

    try:
        result = _save_signed_form(leave_request, uploaded_file, actor=request.user)
    except ValidationError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    return Response({
        "success": True,
        "message": "Signed form uploaded successfully",
        **result
    }, status=status.HTTP_200_OK)

@api_view(['GET'])
def get_scanned_form(request, request_id):
    """Get scanned form file info"""
    leave_request = get_object_or_404(Leave_Request, request_id=request_id)

    if request.user.is_authenticated and not _can_user_access_leave_request(request.user, leave_request):
        return JsonResponse({'error': 'You do not have permission to view this file.'}, status=403)

    if leave_request.signed_form_key or leave_request.scanned_form:
        return JsonResponse({
            'success': True,
            'file_url': _current_signed_form_url(leave_request),
            'file_name': leave_request.signed_form_key or (leave_request.scanned_form.name if leave_request.scanned_form else None),
            'signature_status': leave_request.signature_status,
            'uploaded_at': leave_request.signature_uploaded_at
        })

    return JsonResponse({
        'success': False,
        'message': 'No signed form found for this request'
    }, status=404)

@api_view(['DELETE'])
def delete_scanned_form(request, request_id):
    """Delete the scanned form for a specific leave request"""
    leave_request = get_object_or_404(Leave_Request, request_id=request_id)

    if request.user.is_authenticated and not _can_user_access_leave_request(request.user, leave_request):
        return JsonResponse({'error': 'You do not have permission to delete this file.'}, status=403)

    if not leave_request.scanned_form:
        return JsonResponse({'error': 'No signed form found to delete'}, status=404)

    leave_request.scanned_form.delete(save=False)
    leave_request.scanned_form = None
    leave_request.signed_form_key = None
    leave_request.signature_status = LeaveSignatureStatus.AWAITING_UPLOAD
    leave_request.signature_uploaded_at = None
    leave_request.save(update_fields=[
        "scanned_form",
        "signed_form_key",
        "signature_status",
        "signature_uploaded_at"
    ])

    record_signature_audit(
        leave_request,
        LeaveSignatureAuditAction.SIGNED_FORM_REJECTED,
        actor=request.user if request.user.is_authenticated else None,
        description="Signed form cleared from leave request."
    )

    return JsonResponse({'success': True, 'message': 'Signed form deleted successfully'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def leave_signature_audit_log(request, request_id):
    leave_request = get_object_or_404(Leave_Request, request_id=request_id)

    if not _can_user_access_leave_request(request.user, leave_request):
        return Response({"error": "You do not have permission to view this audit log."}, status=status.HTTP_403_FORBIDDEN)

    audits = leave_request.signature_audits.all()
    data = [{
        "id": audit.id,
        "action": audit.action,
        "description": audit.description,
        "metadata": audit.metadata,
        "actor": audit.actor.username if audit.actor else None,
        "created_at": audit.created_at
    } for audit in audits]

    return Response({
        "request_id": leave_request.request_id,
        "signature_status": leave_request.signature_status,
        "events": data
    }, status=status.HTTP_200_OK)

@api_view(['POST'])
def assign_position(request, staff_id):
    """
    Assign a position to a staff member and auto-generate leave balances
    based on Position_Leave_Entitlement for the current year.
    """
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({'error': 'Staff not found.'}, status=status.HTTP_404_NOT_FOUND)

    position_id = request.data.get('position_id')
    if not position_id:
        return Response({'error': 'position_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        position = Position.objects.get(pk=position_id)
    except Position.DoesNotExist:
        return Response({'error': 'Invalid position_id.'}, status=status.HTTP_400_BAD_REQUEST)

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({
            'error': 'Profile not found for this staff member. Please create a profile first.'
        }, status=status.HTTP_404_NOT_FOUND)

    # Update profile position - set both position name (CharField) and positionFK (ForeignKey)
    profile.position = position.position_name
    profile.positionFK = position
    profile.save()

    # Sync leave balances from Position_Leave_Entitlement
    # Force update entitled_days because this is a position assignment
    year = date.today().year
    created_balances = sync_leave_balances_from_position(profile, position, year, force_update_entitled_days=True)

    return Response({
        'message': f'Position {position.position_name} assigned.',
        'staff_id': staff.id,
        'position': {
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description,
        },
        'leave_balances': created_balances
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def update_staff_leave_entitlements(request, staff_id):
    """
    Update leave entitlements for a specific staff member.
    Allows overriding position defaults for individual leave types.
    
    Request body:
    {
        "leave_entitlements": [
            {"leave_type_id": 1, "entitled_days": 20},  # Override
            {"leave_type_id": 2, "entitled_days": 10}   # Override
        ]
    }
    
    Only provided leave types are updated. Others keep position default.
    """
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({'error': 'Staff not found.'}, status=status.HTTP_404_NOT_FOUND)
    
    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({
            'error': 'Profile not found for this staff member. Please create a profile first.'
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Get leave entitlements from request
    leave_entitlements = request.data.get('leave_entitlements', [])
    
    if not leave_entitlements:
        return Response({
            'error': 'leave_entitlements array is required.'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Get current year
    year = date.today().year
    
    updated_entitlements = []
    errors = []
    
    for entitlement_data in leave_entitlements:
        leave_type_id = entitlement_data.get('leave_type_id')
        entitled_days = entitlement_data.get('entitled_days')
        
        if leave_type_id is None:
            errors.append('leave_type_id is required for each entitlement')
            continue
        
        if entitled_days is None:
            errors.append(f'entitled_days is required for leave_type_id {leave_type_id}')
            continue
        
        # Validate entitled_days >= 0
        try:
            entitled_days = float(entitled_days)
            if entitled_days < 0:
                errors.append(f'entitled_days must be >= 0 for leave_type_id {leave_type_id}')
                continue
        except (ValueError, TypeError):
            errors.append(f'entitled_days must be a valid number for leave_type_id {leave_type_id}')
            continue
        
        # Validate leave_type_id exists
        try:
            leave_type = Leave_Type.objects.get(pk=leave_type_id)
        except Leave_Type.DoesNotExist:
            errors.append(f'Leave type with ID {leave_type_id} not found')
            continue
        
        # Get or create leave balance for this staff, leave type, and year
        leave_balance, created = Leave_Balance.objects.get_or_create(
            profileFK=profile,
            leave_type_id=leave_type,
            year=year,
            defaults={
                "carry_forward_days": 0.0,
                "entitled_days": entitled_days,
                "used_days": 0.0,
            },
        )
        
        # Update entitled_days (override position default)
        if not created:
            leave_balance.entitled_days = entitled_days
            leave_balance.save()
        
        updated_entitlements.append({
            "leave_type_id": leave_type_id,
            "leave_name": leave_type.leave_name,
            "entitled_days": float(leave_balance.entitled_days),
            "created": created,
            "updated": not created
        })
    
    if errors:
        return Response({
            'error': 'Validation errors occurred',
            'details': errors,
            'updated_entitlements': updated_entitlements
        }, status=status.HTTP_400_BAD_REQUEST)
    
    return Response({
        'message': 'Staff leave entitlements updated successfully.',
        'staff_id': staff.id,
        'year': year,
        'updated_entitlements': updated_entitlements
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def get_staff_leave_entitlements(request, staff_id):
    """
    Get current leave entitlements for staff, showing:
    - Position default entitlements
    - Staff-specific overrides (if any)
    - Which entitlements are overridden vs using defaults
    """
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({'error': 'Staff not found.'}, status=status.HTTP_404_NOT_FOUND)
    
    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({
            'error': 'Profile not found for this staff member. Please create a profile first.'
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Get current year
    year = date.today().year
    
    # Get position information
    position = None
    position_info = None
    
    if profile.positionFK:
        position = profile.positionFK
        position_info = {
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description
        }
    elif profile.position:
        # Fallback: try to find position by name
        try:
            company = profile.departmentFK.companyFK if profile.departmentFK else None
            if company:
                position = Position.objects.filter(
                    position_name=profile.position,
                    companyFK=company
                ).first()
            else:
                position = Position.objects.filter(position_name=profile.position).first()
            
            if position:
                position_info = {
                    'position_id': position.position_id,
                    'position_name': position.position_name,
                    'description': position.description
                }
        except Exception:
            pass
    
    # Get all leave types
    all_leave_types = Leave_Type.objects.all()
    
    # Get position default entitlements (if position exists)
    position_entitlements = {}
    if position:
        position_entitlement_objs = Position_Leave_Entitlement.objects.filter(position_id=position)
        for pe in position_entitlement_objs:
            position_entitlements[pe.leave_type_id.leave_type_id] = float(pe.entitled_days)
    
    # Get staff leave balances for current year
    staff_balances = Leave_Balance.objects.filter(profileFK=profile, year=year)
    staff_entitlements = {}
    for balance in staff_balances:
        staff_entitlements[balance.leave_type_id.leave_type_id] = float(balance.entitled_days)
    
    # Build entitlements list
    entitlements = []
    for leave_type in all_leave_types:
        leave_type_id = leave_type.leave_type_id
        position_default = position_entitlements.get(leave_type_id, 0.0)
        staff_entitled_days = staff_entitlements.get(leave_type_id, position_default)
        
        # Check if staff entitlement is overridden (different from position default)
        is_overridden = leave_type_id in staff_entitlements and staff_entitled_days != position_default
        
        entitlements.append({
            'leave_type_id': leave_type_id,
            'leave_name': leave_type.leave_name,
            'position_default': position_default,
            'staff_entitled_days': staff_entitled_days,
            'is_overridden': is_overridden
        })
    
    return Response({
        'position': position_info,
        'year': year,
        'entitlements': entitlements
    }, status=status.HTTP_200_OK)


