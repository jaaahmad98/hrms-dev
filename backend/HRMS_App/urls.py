from django.urls import path
from .views import (
    auth, user, profile, organization, scheduling, attendance, dashboard, overtime, leave, position
)

urlpatterns = [
    # API Endpoints
    # -------------------------------
    path('refresh-token/', auth.refresh_token_view),

    # -------------------------------
    # User Management
    # -------------------------------
    path('create-user/', user.register_user),
    path('update-user/<int:staff_id>/', user.update_user),
    path('delete-user/<int:staff_id>/', user.delete_user),
    path('reset-device-info/<int:staff_id>/', user.reset_device_info),
    path('update-own-password/', auth.update_own_password),
    path('list-users/', user.list_users),
    path('list-users/department/<int:department_id>/', user.list_users_by_department),
    path('list-admin-users/', user.list_admin_users),
    path('list-staff-roles/', user.list_staff_roles),
    path('get-users-by-company/<int:company_id>/', user.list_users_by_company),
    path('login/', auth.login_view),

    # -------------------------------
    # Profile Management
    # -------------------------------
    path('create-profile/', profile.create_profile),
    path('get-profile/<int:profile_id>/', profile.get_profile_details),
    path('get-profile-by-staff/<int:staff_id>/', profile.get_profile_by_staff),
    path('update-profile/<int:profile_id>/', profile.update_profile),
    path('delete-profile/<int:profile_id>/', profile.delete_profile),

    # -------------------------------
    # Company Management
    # -------------------------------
    path('create-company/', organization.create_company),
    path('list-companies/', organization.list_companies),
    path('get-company/<int:company_id>/', organization.get_company_details),
    path('update-company/<int:company_id>/', organization.update_company),
    path('delete-company/<int:company_id>/', organization.delete_company),

    # -------------------------------
    # Department Management
    # -------------------------------
    path('create-department/', organization.create_department),
    path('get-department/<int:department_id>/', organization.get_department_details),
    path('update-department/<int:department_id>/', organization.update_department),
    path('delete-department/<int:department_id>/', organization.delete_department),
    path('list-departments/company/<int:company_id>/', organization.list_departments_by_company),
    path('list-all-departments/', organization.list_all_departments),

    # -------------------------------
    # Spouse Info Management
    # -------------------------------
    path('create-spouse/', profile.create_spouse),
    path('update-spouse/<int:spouse_id>/', profile.update_spouse),
    path('delete-spouse/<int:spouse_id>/', profile.delete_spouse),

    # -------------------------------
    # Emergency Contact Management 
    # -------------------------------
    path('create-emergency-contact/', profile.create_emergency_contact),
    path('update-emergency-contact/<int:contact_id>/', profile.update_emergency_contact),
    path('delete-emergency-contact/<int:contact_id>/', profile.delete_emergency_contact),

    # -------------------------------
    # Child Info Management
    # -------------------------------
    path('create-child/', profile.create_child),
    path('update-child/<int:child_id>/', profile.update_child),
    path('delete-child/<int:child_id>/', profile.delete_child),

    # -------------------------------
    # Education Info Management
    # -------------------------------
    path('create-education/', profile.create_education),
    path('update-education/<int:education_id>/', profile.update_education),
    path('delete-education/<int:education_id>/', profile.delete_education),

    # -------------------------------
    # Work Experience Management
    # -------------------------------
    path('create-work-experience/', profile.create_work_experience),  
    path('update-work-experience/<int:experience_id>/', profile.update_work_experience),
    path('delete-work-experience/<int:experience_id>/', profile.delete_work_experience),

    # -------------------------------
    # Cocurricular Activity Management
    # -------------------------------
    path('create-cocurricular/', profile.create_cocurricular),
    path('update-cocurricular/<int:activity_id>/', profile.update_cocurricular),
    path('delete-cocurricular/<int:activity_id>/', profile.delete_cocurricular),

    # -------------------------------
    # Location Management
    # -------------------------------
    path('create-location/', scheduling.create_location),
    path('get-location/<int:location_id>/', scheduling.get_location_details),
    path('update-location/<int:location_id>/', scheduling.update_location),
    path('delete-location/<int:location_id>/', scheduling.delete_location),
    path('list-locations/', scheduling.list_locations),
    path('list-locations/company/<int:company_id>/', scheduling.list_locations_by_company),


    # -------------------------------
    # Shift Management
    # -------------------------------
    path('create-shift/', scheduling.create_shift),
    path('update-shift/<int:shift_id>/', scheduling.update_shift),
    path('delete-shift/<int:shift_id>/', scheduling.delete_shift),
    path('list-shifts/', scheduling.list_shifts),
    path('list-shifts/company/<int:company_id>/', scheduling.list_shifts_by_company),
    path('assign-staff-shift/', scheduling.assign_staff_shift),
    path('list-staff-shifts/', scheduling.list_staff_shifts),
    path('update-staff-shift/<int:assignment_id>/', scheduling.update_staff_shift),
    path('delete-staff-shift/<int:assignment_id>/', scheduling.delete_staff_shift),

    # -------------------------------
    # Clock Management
    # -------------------------------
    path('clock-in/', attendance.clock_in),
    path('clock-out/', attendance.clock_out),
    path('clock-status/<int:staff_id>/', attendance.get_clock_status),
    path('clock-history/', attendance.get_clock_history),
    path('clock-logs-by-month-year/', attendance.get_clock_logs_by_month_year),
    path('staff-clock-history/<int:staff_id>/', attendance.get_staff_clock_history),
    
    # -------------------------------
    # Staff Dashboard
    # -------------------------------
    path('staff-dashboard/', dashboard.staff_dashboard),
    
    # -------------------------------
    # HR Company Dashboard
    # -------------------------------
    path('hr-company-dashboard/', dashboard.hr_company_dashboard),
    path('hr-company-attendance-trends/', dashboard.hr_company_attendance_trends),
    
    # -------------------------------
    # Admin Dashboard
    # -------------------------------
    path('admin-dashboard/', dashboard.admin_dashboard),
    
    # -------------------------------
    # Overtime Management
    # -------------------------------
    path('list-overtime-records/', overtime.list_overtime_records),
    path('get-staff-overtime-records/<int:staff_id>/', overtime.get_staff_overtime_records),
    path('update-overtime-record/<int:overtime_id>/', overtime.update_overtime_record),
    path('delete-overtime-record/<int:overtime_id>/', overtime.delete_overtime_record),

    ### Leave Module ###

    # Admin Leave Dashboard
    path('admin-leave-dashboard/<int:staff_id>/', leave.admin_leave_dashboard, name='admin-leave-dashboard'),
    path('on-leave-today/<int:staff_id>/', leave.on_leave_today, name='on-leave-today'),

    # Admin Manage Leave Request
    path('manage-leave-request/', leave.manage_leave_request, name='manage-leave-request'),
    path('leave-request-counters/', leave.leave_request_counters, name='leave-request-counters'),
    path('today-leave-requests/', leave.today_leave_requests, name='today-leave-requests'),
    path('manage-leave-request/<int:request_id>/update-status/', leave.update_leave_status, name='update-leave-status'),
    path('manage-leave-request/<int:request_id>/view-form/', leave.view_leave_requestform, name='view-leave-requestform'),
    path('manage-leave-request/<int:request_id>/delete-form/', leave.delete_leave_request, name='delete-leave-request-alias'),

    # POSITION MANAGEMENT
    path('create-position/', position.create_position, name='create-position'),
    path('update-position/<int:position_id>/', position.update_position, name='update-position'),
    path('position-list/', position.position_list, name='position-list'),
    path('list-positions/company/<int:company_id>/', position.list_positions_by_company, name='list-positions-by-company'),
    path('assign-position/<int:staff_id>/', position.assign_position, name='assign-position'),
    path('position-leave-entitlements/<int:position_id>/', position.position_leave_entitlements, name='position-leave-entitlements'),
    path('update-position-entitlement/<int:position_id>/<int:leave_type_id>/', position.update_position_entitlement, name='update-position-entitlement'),

    # Scanned Form Management
    path('leave-requests/<int:request_id>/signed-form/', leave.upload_signed_form, name='upload-signed-form'),
    path('leave-requests/<int:request_id>/signature-audit/', leave.leave_signature_audit_log, name='leave-signature-audit'),
    path('upload-scanned-form/', leave.upload_scanned_form, name='upload_scanned_form'),
    path('get-scanned-form/<int:request_id>/', leave.get_scanned_form, name='get-scanned-form'),
    path('delete_scanned_form/<int:request_id>/', leave.delete_scanned_form, name='delete-scanned-form'),

    # Leave History
    path('admin-leave-history/<int:staff_id>/', leave.admin_leave_history, name='admin-leave-history'),
    path('staff-leave-history/<int:staff_id>/', leave.staff_leave_history, name='staff-leave-history'),

    # Staff Leave Dashboard & Applications
    path('staff-leave-dashboard/<int:staff_id>/', leave.staff_leave_dashboard, name='staff-leave-dashboard'),
    path('apply-leave-request/<int:staff_id>/', leave.apply_leave_request, name='apply-leave-request'),
    path('leave-application/<int:request_id>/update/', leave.update_leave_request, name='update-leave-request'),
    path('leave-application/<int:request_id>/delete/', leave.delete_own_pending_leave_request, name='delete-own-leave-request'),
    path('leave-application/<int:request_id>/mark-printed/', leave.mark_leave_printed, name='leave-mark-printed'),


    # Leave Balance Management
    path('leave-type-list/', leave.leave_type_list, name='leave-type-list'),
    path('rollover-leave-balances/', leave.rollover_leave_balances, name='rollover-leave-balances'),
    path('get-leave-balance/<int:staff_id>/', leave.get_leave_balance, name='get-leave-balance'),
    path('staff/<int:staff_id>/leave-balance/', leave.get_staff_leave_balance, name='get_staff_leave_balance'),

    # Carry Forward Management
    path('set-carry-forward/<int:staff_id>/', leave.set_carry_forward, name='set-carry-forward'),
    
    # Staff Leave Entitlement Management
    path('staff/<int:staff_id>/leave-entitlements/', position.get_staff_leave_entitlements, name='get_staff_leave_entitlements'),
    path('staff/<int:staff_id>/leave-entitlements/update/', position.update_staff_leave_entitlements, name='update_staff_leave_entitlements'),
]
