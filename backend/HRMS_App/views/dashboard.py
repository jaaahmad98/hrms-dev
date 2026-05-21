from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from datetime import datetime, timedelta, date

from ..models import Staff, Profile, ClockLog, StaffShift, Location, Department, Company, Shift
from ..permission import IsAdmin, IsAdminOrCompanyHR
from .utils import (
    get_active_staff_shift_for_date,
    format_location_address,
    get_hr_company,
    get_company_info
)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def staff_dashboard(request):

    staff = request.user
    today = timezone.localdate()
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
        full_name = staff_profile.full_name
    except Profile.DoesNotExist:
        department_name = "N/A"
        company_name = "N/A"
        full_name = None
    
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
            "full_name": full_name,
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
    today = timezone.localdate()
    current_time = timezone.now()
    
    # Get HR user's company
    hr_company, error_resp = get_hr_company(user)
    if error_resp:
        return error_resp
    company = hr_company
    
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
    
    # Get today's attendance statistics with optimized queries
    today_clock_logs = ClockLog.objects.filter(
        staffFk__staff_profiles__departmentFK__companyFK=company,
        clock_in_time__date=today,
        staffFk__roleFk__role_name__iexact='employee'
    ).select_related(
        'staffFk', 'staffFk__roleFk'
    ).prefetch_related(
        'staffFk__staff_profiles__departmentFK'
    ).order_by('-clock_in_time')
    
    clocked_in_staff_details = []
    clocked_out_staff_details = []
    seen_clocked_in = set()
    seen_clocked_out = set()
    
    for clock_log in today_clock_logs:
        staff = clock_log.staffFk
        profiles = staff.staff_profiles.all()
        profile = profiles[0] if profiles else None
        if not profile: continue
        
        if clock_log.clock_out_time is None:
            if staff.id not in seen_clocked_in:
                seen_clocked_in.add(staff.id)
                clocked_in_staff_details.append({
                    "staff_id": staff.id,
                    "username": staff.username,
                    "full_name": profile.full_name or staff.username,
                    "phone_number": profile.phone_number or "N/A",
                    "email": profile.email or "N/A",
                    "department": profile.departmentFK.department_name,
                    "department_id": profile.departmentFK.id,
                    "position": profile.position or "N/A",
                    "clock_in_time": clock_log.clock_in_time,
                    "status": "clocked_in"
                })
        else:
            if staff.id not in seen_clocked_out and staff.id not in seen_clocked_in:
                seen_clocked_out.add(staff.id)
                clocked_out_staff_details.append({
                    "staff_id": staff.id,
                    "username": staff.username,
                    "full_name": profile.full_name or staff.username,
                    "phone_number": profile.phone_number or "N/A",
                    "email": profile.email or "N/A",
                    "department": profile.departmentFK.department_name,
                    "department_id": profile.departmentFK.id,
                    "position": profile.position or "N/A",
                    "clock_in_time": clock_log.clock_in_time,
                    "clock_out_time": clock_log.clock_out_time,
                    "total_hours": str(clock_log.clock_out_time - clock_log.clock_in_time),
                    "status": "clocked_out"
                })

    today_clocked_in = len(clocked_in_staff_details)
    today_clocked_out = len(clocked_out_staff_details)
    today_clocked_staff_ids = seen_clocked_in.union(seen_clocked_out)
    
    all_company_staff = Staff.objects.filter(
        staff_profiles__departmentFK__companyFK=company,
        roleFk__role_name__iexact='employee'
    ).select_related('roleFk').prefetch_related('staff_profiles__departmentFK').distinct()
    
    today_absent = 0
    absent_staff_details = []
    for staff in all_company_staff:
        if staff.id not in today_clocked_staff_ids:
            profiles = staff.staff_profiles.all()
            profile = profiles[0] if profiles else None
            if not profile: continue
            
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
            today_absent += 1
    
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
    ).select_related('staffFK', 'locationFK', 'shiftFK').prefetch_related('staffFK__staff_profiles__departmentFK')
    
    active_staff_ids = [shift.staffFK_id for shift in today_active_shifts]
    
    active_clocks = ClockLog.objects.filter(
        staffFk_id__in=active_staff_ids,
        clock_in_time__date=today,
        clock_out_time__isnull=True
    )
    active_clock_map = {cl.staffFk_id: cl for cl in active_clocks}
    
    # Get late arrivals today (considering grace period)
    late_arrivals = []
    for shift in today_active_shifts:
        clock_log = active_clock_map.get(shift.staffFK_id)
        if clock_log:
            shift_start = timezone.make_aware(datetime.combine(today, shift.shiftFK.start_hour))
            grace_period_minutes = shift.shiftFK.grace_period_minutes
            late_threshold = shift_start + timedelta(minutes=grace_period_minutes)
            
            if clock_log.clock_in_time > late_threshold:
                late_duration = clock_log.clock_in_time - late_threshold
                profiles = shift.staffFK.staff_profiles.all()
                dept_name = profiles[0].departmentFK.department_name if profiles else "Unknown"
                
                late_arrivals.append({
                    "staff_id": shift.staffFK.id,
                    "staff_name": shift.staffFK.username,
                    "department": dept_name,
                    "shift_start": shift.shiftFK.start_hour,
                    "clock_in_time": clock_log.clock_in_time,
                    "grace_period_minutes": grace_period_minutes,
                    "late_by_minutes": int(late_duration.total_seconds() / 60)
                })
    
    # Get recent clock activities (last 24 hours)
    recent_activities = ClockLog.objects.filter(
        staffFk__staff_profiles__departmentFK__companyFK=company,
        clock_in_time__gte=current_time - timedelta(days=1)
    ).select_related('staffFk', 'staff_shiftFk__locationFK').prefetch_related('staffFk__staff_profiles__departmentFK').order_by('-clock_in_time')[:20]
    
    # Format recent activities
    activities = []
    for activity in recent_activities:
        profiles = activity.staffFk.staff_profiles.all()
        dept_name = profiles[0].departmentFK.department_name if profiles else "Unknown"
            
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
    ).select_related('staffFK', 'locationFK', 'shiftFK').prefetch_related('staffFK__staff_profiles__departmentFK').order_by('start_date', 'shiftFK__start_hour')
    
    upcoming_shifts_data = []
    for shift in upcoming_shifts:
        profiles = shift.staffFK.staff_profiles.all()
        dept_name = profiles[0].departmentFK.department_name if profiles else "Unknown"
            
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
    today = timezone.localdate()
    
    # Get HR user's company
    hr_company, error_resp = get_hr_company(user)
    if error_resp:
        return error_resp
    company = hr_company
    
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
        today = timezone.localdate()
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