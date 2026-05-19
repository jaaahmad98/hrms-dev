from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from ..models import Overtime, Staff, Profile
from ..serializers import OvertimeSerializer
from ..permission import IsAdminOrCompanyHR, IsAdminOrHR
from .utils import CustomPagination, get_hr_company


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
    include_deleted = request.GET.get('include_deleted', 'false').lower() == 'true'
    
    # Get overtime records based on user's role and company
    if request.user.roleFk.role_name.lower() == 'admin':
        # Admin can see all overtime records
        overtime_records = Overtime.objects.select_related(
            'clock_logFK__staffFk', 'clock_logFK__staff_shiftFk__shiftFK'
        ).all()
    else:
        # HR can only see overtime records from their own company
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        # Get overtime records from HR's company through clock logs
        overtime_records = Overtime.objects.filter(
            clock_logFK__staffFk__staff_profiles__departmentFK__companyFK=hr_company
        ).select_related(
            'clock_logFK__staffFk', 'clock_logFK__staff_shiftFk__shiftFK'
        ).distinct()
    
    # Filter out deleted records unless explicitly requested
    if not include_deleted:
        overtime_records = overtime_records.filter(is_deleted=False)
    
    paginator = CustomPagination()
    paginated_records = paginator.paginate_queryset(overtime_records, request)
    
    # Serialize the data
    serializer = OvertimeSerializer(paginated_records, many=True)
    
    return paginator.get_paginated_response_custom(
        data=serializer.data,
        data_key="overtime_records",
        total_key="total_records",
        extra_data={"message": "Overtime records retrieved successfully"}
    )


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
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        try:
            staff_profile = Profile.objects.get(staffFK=staff)
            if hr_company != staff_profile.departmentFK.companyFK:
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