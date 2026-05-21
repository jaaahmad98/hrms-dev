from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from django.db.models import Prefetch

from ..models import Staff, Profile, Department, Company, Role, StaffShift
from ..serializers import StaffSerializer
from ..permission import IsAdminOrHR, IsAdmin, IsAdminOrCompanyHR
from .utils import CustomPagination, get_hr_company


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
    
    if 'username' in serializer.errors and 'unique' in str(serializer.errors['username']):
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

    if 'username' in serializer.errors and 'unique' in str(serializer.errors['username']):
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
    try:
        staff = Staff.objects.get(id=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)
    
    if request.user.roleFk.role_name.lower() == 'hr':
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
        try:
            staff_profile = Profile.objects.get(staffFK=staff)
            if hr_company != staff_profile.departmentFK.companyFK:
                return Response({"error": "You can only reset device info for staff in your company"}, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({"error": "Profile not found for staff member"}, status=status.HTTP_404_NOT_FOUND)
    
    old_device_info = staff.device_info
    staff.device_info = None
    staff.save()
    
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


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_users(request):
    if request.user.roleFk.role_name.lower() == 'admin':
        users = Staff.objects.select_related('roleFk').all()
    else:
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
        users = Staff.objects.filter(staff_profiles__departmentFK__companyFK=hr_company).select_related('roleFk').distinct()
    
    paginator = CustomPagination()
    paginated_users = paginator.paginate_queryset(users, request)
    
    users_data = [{
        'id': user.id,
        'username': user.username,
        'role_name': user.roleFk.role_name if user.roleFk else None,
        'role_id': user.roleFk.id if user.roleFk else None,
        'device_info': user.device_info if user.device_info else None
    } for user in paginated_users]
    
    return paginator.get_paginated_response_custom(
        data=users_data,
        data_key="users",
        total_key="total_users",
        extra_data={"message": "Users retrieved successfully"}
    )

    
@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_users_by_company(request, company_id):
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({"success": False, "error": "Company not found"}, status=status.HTTP_404_NOT_FOUND)
    
    if request.user.roleFk.role_name.lower() == 'hr':
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
        if hr_company != company:
            return Response({"success": False, "error": "You can only access users from your own company"}, status=status.HTTP_403_FORBIDDEN)
    
    company_users = Staff.objects.filter(
        staff_profiles__departmentFK__companyFK=company
    ).select_related('roleFk').prefetch_related(
        'staff_profiles__departmentFK',
        Prefetch('staff_shifts', queryset=StaffShift.objects.filter(is_deleted=False).select_related('locationFK', 'shiftFK'), to_attr='active_shifts')
    ).distinct()
    
    paginator = CustomPagination()
    users = paginator.paginate_queryset(company_users, request)
    
    users_data = []
    for user in users:
        profiles = user.staff_profiles.all()
        profile = profiles[0] if profiles else None
        
        users_data.append({
            "staff": {
                "id": user.id,
                "username": user.username,
                "role_name": user.roleFk.role_name if user.roleFk else None,
                "role_id": user.roleFk.id if user.roleFk else None,
                "device_info": user.device_info
            },
            "department": {
                "id": profile.departmentFK.id,
                "name": profile.departmentFK.department_name,
                "location": profile.departmentFK.department_location
            } if profile else None,
            "profile": {
                "position": profile.position,
                "full_name": profile.full_name
            } if profile else None,
            "location_assignments": [{
                "id": a.id, "location_name": a.locationFK.location_name, "location_type": a.locationFK.location_type,
                "shift_name": a.shiftFK.shift_name, "start_date": a.start_date, "end_date": a.end_date
            } for a in user.active_shifts],
            "shift_assignments": [{
                "id": a.id, "location_name": a.locationFK.location_name, "shift_name": a.shiftFK.shift_name,
                "shift_type": a.shiftFK.shift_type, "start_hour": a.shiftFK.start_hour, "end_hour": a.shiftFK.end_hour,
                "start_date": a.start_date, "end_date": a.end_date
            } for a in user.active_shifts]
        })
    
    return paginator.get_paginated_response_custom(
        data=users_data,
        data_key="users",
        total_key="total_users",
        extra_data={
            "message": f"Users from company '{company.company_name}' retrieved successfully",
            "company_info": {"company_id": company.id, "company_name": company.company_name}
        }
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_users_by_department(request, department_id):
    try:
        department = Department.objects.get(id=department_id)
    except Department.DoesNotExist:
        return Response({"success": False, "error": "Department not found"}, status=status.HTTP_404_NOT_FOUND)
    
    if request.user.roleFk.role_name.lower() == 'hr':
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
        if hr_company != department.companyFK:
            return Response({"success": False, "error": "You can only access users from departments in your own company"}, status=status.HTTP_403_FORBIDDEN)
    
    department_users = Staff.objects.filter(staff_profiles__departmentFK=department).select_related('roleFk').distinct()
    
    paginator = CustomPagination()
    users = paginator.paginate_queryset(department_users, request)
    
    users_data = [{
        'id': user.id,
        'username': user.username,
        'role_name': user.roleFk.role_name if user.roleFk else None,
        'role_id': user.roleFk.id if user.roleFk else None,
        'device_info': user.device_info if user.device_info else None
    } for user in users]
    
    return paginator.get_paginated_response_custom(
        data=users_data,
        data_key="users",
        total_key="total_users",
        extra_data={
            "message": f"Users from department '{department.department_name}' from company '{department.companyFK.company_name}' retrieved successfully",
            "department_info": {
                "department_id": department.id, "department_name": department.department_name,
                "department_location": department.department_location, "company_id": department.companyFK.id,
                "company_name": department.companyFK.company_name
            }
        }
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdmin])
def list_admin_users(request):
    try:
        admin_role = Role.objects.get(role_name='admin')
    except Role.DoesNotExist:
        return Response({"success": False, "error": "Admin role not found"}, status=status.HTTP_404_NOT_FOUND)
    
    admin_users = Staff.objects.filter(roleFk=admin_role).select_related('roleFk')
    
    paginator = CustomPagination()
    paginated_users = paginator.paginate_queryset(admin_users, request)
    
    users_data = [{
        'id': user.id,
        'username': user.username,
        'role_name': user.roleFk.role_name if user.roleFk else None,
        'role_id': user.roleFk.id if user.roleFk else None,
        'device_info': user.device_info
    } for user in paginated_users]
    
    return paginator.get_paginated_response_custom(
        data=users_data,
        data_key="admin_users",
        total_key="total_users",
        extra_data={"message": "Admin users retrieved successfully"}
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def list_staff_roles(request):
    roles = Role.objects.exclude(role_name__iexact='admin').order_by('role_name')
    roles_data = [
        {
            'id': role.id,
            'role_name': role.role_name,
        }
        for role in roles
    ]
    return Response({
        'roles': roles_data,
        'message': 'Staff roles retrieved successfully',
    })