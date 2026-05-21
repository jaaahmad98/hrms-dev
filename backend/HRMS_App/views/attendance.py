from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from datetime import datetime, timedelta

from ..models import Staff, Profile, ClockLog, Overtime
from ..permission import IsOwnerOrCompanyHROrAdmin, IsAdminOrCompanyHR
from .utils import (
    CustomPagination,
    get_active_staff_shift_for_date,
    validate_clock_geo_for_location,
    get_hr_company
)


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
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        try:
            staff_profile = Profile.objects.get(staffFK=staff)
            if hr_company != staff_profile.departmentFK.companyFK:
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
    ).select_related('staff_shiftFk__locationFK').order_by('-clock_in_time')
    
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
    
    # Get all clock records for the user
    clock_records = ClockLog.objects.filter(
        staffFk=staff
    ).select_related('staff_shiftFk__locationFK', 'staff_shiftFk').order_by('-clock_in_time')
    
    paginator = CustomPagination()
    paginated_records = paginator.paginate_queryset(clock_records, request)
    total_records = paginator.page.paginator.count
    
    # Bulk fetch overtime to prevent N+1 Queries
    log_ids = [r.id for r in paginated_records]
    overtime_map = {o.clock_logFK.id: o for o in Overtime.objects.filter(clock_logFK__id__in=log_ids, is_deleted=False)}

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
        overtime_record = overtime_map.get(record.id)
        if overtime_record:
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
        else:
            history_record["overtime"] = None
        
        history_records.append(history_record)
    
    return paginator.get_paginated_response_custom(
        data=history_records,
        data_key="clock_history",
        total_key="total_records",
        extra_data={
            "message": "Clock history retrieved successfully",
            "staff_id": staff.id,
            "staff_name": staff.username,
            "summary": {
                "total_records": total_records,
                "total_overtime_hours": round(total_overtime_hours, 2),
                "total_overtime_hours_formatted": f"{int(total_overtime_hours)}h {int((total_overtime_hours % 1) * 60)}m",
                "overtime_count": overtime_count
            }
        }
    )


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
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        try:
            staff_profile = Profile.objects.get(staffFK=staff)
            if hr_company != staff_profile.departmentFK.companyFK:
                return Response({
                    "success": False,
                    "error": "You can only access clock history for staff in your own company"
                }, status=status.HTTP_403_FORBIDDEN)
        except Profile.DoesNotExist:
            return Response({
                "success": False,
                "error": "Staff profile not found"
            }, status=status.HTTP_404_NOT_FOUND)
    
    # Get all clock records for the specific staff
    clock_records = ClockLog.objects.filter(
        staffFk=staff
    ).select_related('staff_shiftFk__locationFK', 'staff_shiftFk').order_by('-clock_in_time')
    
    paginator = CustomPagination()
    paginated_records = paginator.paginate_queryset(clock_records, request)
    total_records = paginator.page.paginator.count
    
    # Bulk fetch overtime to prevent N+1 Queries
    log_ids = [r.id for r in paginated_records]
    overtime_map = {o.clock_logFK.id: o for o in Overtime.objects.filter(clock_logFK__id__in=log_ids, is_deleted=False)}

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
        overtime_record = overtime_map.get(record.id)
        if overtime_record:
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
        else:
            history_record["overtime"] = None
        
        history_records.append(history_record)
    
    return paginator.get_paginated_response_custom(
        data=history_records,
        data_key="clock_history",
        total_key="total_records",
        extra_data={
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
            }
        }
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
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        # Filter by company through staff profiles
        clock_logs = clock_logs.filter(
            staffFk__staff_profiles__departmentFK__companyFK=hr_company
        ).distinct()
    
    # Regular staff can only see their own logs
    else:
        # Filter to only show logs for the current user
        clock_logs = clock_logs.filter(staffFk=request.user)
    
    # Order by clock in time (newest first)
    clock_logs = clock_logs.select_related(
        'staffFk', 'staff_shiftFk__locationFK', 'staff_shiftFk'
    ).order_by('-clock_in_time')
    
    paginator = CustomPagination()
    paginated_logs = paginator.paginate_queryset(clock_logs, request)
    total_logs = paginator.page.paginator.count
    
    # Optimization: Prevent N+1 queries by fetching profiles and overtimes in bulk
    staff_ids = {log.staffFk.id for log in paginated_logs}
    profile_map = {p.staffFK.id: p for p in Profile.objects.filter(staffFK__id__in=staff_ids).select_related('departmentFK__companyFK')}
    
    log_ids = [log.id for log in paginated_logs]
    overtime_map = {o.clock_logFK.id: o for o in Overtime.objects.filter(clock_logFK__id__in=log_ids, is_deleted=False)}

    # Format the logs
    logs_data = []
    total_late_hours = timedelta()
    total_overtime_hours = 0.0
    overtime_count = 0
    
    for log in paginated_logs:
        location_id = log.staff_shiftFk.locationFK.id if log.staff_shiftFk else None
        location_name = log.staff_shiftFk.locationFK.location_name if log.staff_shiftFk else "Unknown Location"
        
        # Get profile information (full name)
        profile = profile_map.get(log.staffFk.id)
        if profile and profile.departmentFK and profile.departmentFK.companyFK:
            full_name = profile.full_name
            department_name = profile.departmentFK.department_name
            company_name = profile.departmentFK.companyFK.company_name
        else:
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
        overtime_record = overtime_map.get(log.id)
        if overtime_record:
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
        else:
            log_data["overtime"] = None
        
        logs_data.append(log_data)
    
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
    
    return paginator.get_paginated_response_custom(
        data=logs_data,
        data_key="clock_logs",
        total_key="total_logs",
        extra_data={
            "message": f"Clock logs for {month}/{year} retrieved successfully",
            "summary": summary_stats
        }
    )