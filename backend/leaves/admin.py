from django.contrib import admin

from .models import (
    LeaveApplication,
    LeaveApprovalLog,
    LeaveApprovalRoute,
    LeaveBalance,
    LeaveDelegation,
    LeaveType,
)


@admin.register(LeaveType)
class LeaveTypeAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "is_active", "max_days_per_year")
    search_fields = ("name", "code")


@admin.register(LeaveBalance)
class LeaveBalanceAdmin(admin.ModelAdmin):
    list_display = (
        "profile", "leave_type", "year",
        "entitled_days", "used_days", "held_days", "available_days",
    )
    list_filter = ("year", "leave_type")


@admin.register(LeaveApplication)
class LeaveApplicationAdmin(admin.ModelAdmin):
    list_display = (
        "id", "applicant", "leave_type",
        "current_stage", "status", "total_days", "submitted_at",
    )
    list_filter = ("current_stage", "status", "leave_type")
    search_fields = ("applicant__full_name",)


@admin.register(LeaveApprovalLog)
class LeaveApprovalLogAdmin(admin.ModelAdmin):
    list_display = (
        "application", "stage", "action", "acted_by",
        "on_behalf_of", "is_system", "created_at",
    )
    list_filter = ("action", "stage", "is_system")


@admin.register(LeaveApprovalRoute)
class LeaveApprovalRouteAdmin(admin.ModelAdmin):
    list_display = ("profile", "manager", "clevel")


@admin.register(LeaveDelegation)
class LeaveDelegationAdmin(admin.ModelAdmin):
    list_display = (
        "delegator", "delegate", "role_scope",
        "start_at", "end_at", "is_active",
    )
    list_filter = ("role_scope", "is_active")
