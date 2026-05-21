from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from django.db import transaction

from ..models import Location, Company, StaffShift, Shift, Profile
from ..serializers import LocationSerializer, ShiftSerializer, CreateStaffShiftSerializer
from ..permission import IsAdmin, IsAdminOrCompanyHR, IsAdminOrHR
from .utils import CustomPagination, get_hr_company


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
    
    with transaction.atomic():
        cleared = StaffShift.objects.filter(
            locationFK=location, is_deleted=False
        ).update(is_deleted=True)
        
        location.is_deleted = True
        location.save(update_fields=["is_deleted"])
        
    msg = "Location deleted successfully"
    if cleared:
        msg += f" ({cleared} staff assignment(s) ended)."

    return Response({"message": msg}, status=status.HTTP_200_OK)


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
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        if hr_company != location.companyFK:
            return Response({
                "success": False,
                "error": "You can only access locations in your own company"
            }, status=status.HTTP_403_FORBIDDEN)
    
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
            hr_company, error_resp = get_hr_company(request.user)
            if error_resp:
                return error_resp
                
            if hr_company != company:
                return Response({
                    'success': False,
                    'error': 'You can only view locations in your own company'
                }, status=status.HTTP_403_FORBIDDEN)
        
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
        user_role = getattr(user, 'roleFk', None)
        role_name = user_role.role_name.lower() if user_role and user_role.role_name else ""

        if role_name == "admin":
            pass
        elif role_name == "hr":
            user_profile = Profile.objects.get(staffFK=user)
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
    # Get shifts based on user's role and company
    user_role = getattr(request.user, 'roleFk', None)
    if user_role and user_role.role_name.lower() == 'admin':
        # Admin can see all shifts
        shifts = Shift.objects.filter(is_deleted=False).select_related('companyFK').all()
    else:
        # HR can only see shifts from their own company
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        # Get shifts from HR's company
        shifts = Shift.objects.filter(companyFK=hr_company, is_deleted=False).select_related('companyFK').all()
    
    paginator = CustomPagination()
    paginated_shifts = paginator.paginate_queryset(shifts, request)
    
    serializer = ShiftSerializer(paginated_shifts, many=True)
    
    return paginator.get_paginated_response_custom(
        data=serializer.data,
        data_key="shifts",
        total_key="total_shifts",
        extra_data={"message": "Shifts retrieved successfully"}
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_shifts_by_company(request, company_id):
    """
    List shifts for a specific company with pagination.
    Only accessible by Admin or HR users.
    """
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({
            "success": False,
            "error": "Company not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this company
    user_role = getattr(request.user, 'roleFk', None)
    if user_role and user_role.role_name.lower() == 'hr':
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        if hr_company != company:
            return Response({
                "success": False,
                "error": "You can only access shifts from your own company"
            }, status=status.HTTP_403_FORBIDDEN)
    
    # Get shifts for the specific company
    shifts = Shift.objects.filter(companyFK=company, is_deleted=False).select_related('companyFK').all()
    
    paginator = CustomPagination()
    paginated_shifts = paginator.paginate_queryset(shifts, request)
    
    serializer = ShiftSerializer(paginated_shifts, many=True)
    
    return paginator.get_paginated_response_custom(
        data=serializer.data,
        data_key="shifts",
        total_key="total_shifts",
        extra_data={
            "message": f"Shifts for company '{company.company_name}' retrieved successfully",
            "company_info": {
                "company_id": company.id,
                "company_name": company.company_name
            }
        }
    )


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


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_staff_shifts(request):
    """
    List all staff shift assignments with pagination.
    Only accessible by Admin or HR users.
    """
    include_deleted = request.GET.get('include_deleted', 'false').lower() == 'true'
    
    # Get staff shifts based on user's role and company
    user_role = getattr(request.user, 'roleFk', None)
    if user_role and user_role.role_name.lower() == 'admin':
        # Admin can see all staff shifts
        staff_shifts = StaffShift.objects.select_related(
            'staffFK', 'locationFK', 'shiftFK'
        ).all()
    else:
        # HR can only see staff shifts from their own company
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        # Get staff shifts from HR's company through staff profiles
        staff_shifts = StaffShift.objects.filter(
            staffFK__staff_profiles__departmentFK__companyFK=hr_company
        ).select_related(
            'staffFK', 'locationFK', 'shiftFK'
        ).distinct()
    
    # Filter out deleted shifts unless explicitly requested
    if not include_deleted:
        staff_shifts = staff_shifts.filter(is_deleted=False)
    
    paginator = CustomPagination()
    paginated_shifts = paginator.paginate_queryset(staff_shifts, request)
    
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
    
    return paginator.get_paginated_response_custom(
        data=shifts_data,
        data_key="staff_shifts",
        total_key="total_assignments",
        extra_data={"message": "Staff shifts retrieved successfully"}
    )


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