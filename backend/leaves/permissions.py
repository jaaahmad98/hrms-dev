"""
Permission classes for the leaves app.

Design philosophy
-----------------
Permission classes are a *first line of defence*. They reject obvious bad actors
at the framework boundary (returning a clean 403) so the service layer never
sees them. They do NOT replace the authoritative checks in
`LeaveApplicationService.can_act()` — that's still the source of truth for
"can this specific user act on THIS application at its current stage". The
two layers run together: `has_permission` first, then `has_object_permission`,
then the service.

Role mapping (matches HRMS_App.Role.ROLE_TYPES):
    'Hr'        -> HR pool (any HR member can act at the HR_REVIEW stage)
    'admin'     -> superuser-equivalent for staff management (read-all)
    'Employee'  -> default; their approval rights are derived from
                   LeaveApprovalRoute (being someone's manager/c-level)
"""
from __future__ import annotations

from django.utils import timezone
from rest_framework.permissions import BasePermission, IsAuthenticated

from HRMS_App.models import Profile

from .models import (
    ApprovalRole,
    LeaveApprovalRoute,
    LeaveDelegation,
    LeaveStage,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _has_role(user, role_name: str) -> bool:
    return bool(
        getattr(user, "roleFk", None)
        and user.roleFk.role_name == role_name
    )


def _is_hr(user) -> bool:
    return _has_role(user, "Hr")


def _is_admin(user) -> bool:
    return _has_role(user, "admin")


def _profile_ids_for(user) -> list[int]:
    return list(
        Profile.objects.filter(staffFK=user).values_list("pk", flat=True)
    )


def _active_delegators_for(user) -> list[int]:
    """Staff IDs whose responsibilities the user currently holds via delegation."""
    now = timezone.now()
    return list(
        LeaveDelegation.objects
        .filter(delegate=user, is_active=True,
                start_at__lte=now, end_at__gte=now)
        .values_list("delegator_id", flat=True)
    )


# ---------------------------------------------------------------------------
# Reusable permission classes
# ---------------------------------------------------------------------------

class IsHRStaff(IsAuthenticated):
    """User must be authenticated and carry the 'Hr' role."""

    message = "Only HR staff can perform this action."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and _is_hr(request.user)


class HasApplicantProfile(IsAuthenticated):
    """User must have at least one Profile to submit a leave."""

    message = "No profile is linked to this user."

    def has_permission(self, request, view):
        return (
            super().has_permission(request, view)
            and Profile.objects.filter(staffFK=request.user).exists()
        )


class IsApplicantOnly(IsAuthenticated):
    """Object-level: only the applicant of THIS leave may proceed."""

    message = "Only the applicant may perform this action."

    def has_object_permission(self, request, view, obj):
        # Profile.staffFK is a single FK -> one Staff per Profile.
        return request.user.pk == obj.applicant.staffFK_id


class CanActOnLeaveStage(IsAuthenticated):
    """
    Object-level guard for /approve/ and /reject/.

    Strategy:
      - Stage HR_REVIEW       -> user must be HR-roled.
      - Stage MANAGER_REVIEW  -> user must be the route's manager or an active
                                 delegate of that manager.
      - Stage CLEVEL_REVIEW   -> user must be the route's c-level or an active
                                 delegate of that c-level.

    The service layer's `can_act()` re-validates with `select_for_update`
    semantics; this class just rejects the obvious cases early with 403.
    """

    message = "You are not authorized to act on this application."

    _ROLE_FOR_STAGE = {
        LeaveStage.MANAGER_REVIEW: ApprovalRole.MANAGER,
        LeaveStage.CLEVEL_REVIEW:  ApprovalRole.CLEVEL,
        LeaveStage.HR_REVIEW:      ApprovalRole.HR,
    }

    def has_object_permission(self, request, view, obj):
        role = self._ROLE_FOR_STAGE.get(obj.current_stage)
        if role is None:
            return False

        user = request.user

        if role == ApprovalRole.HR:
            return _is_hr(user)

        route = (
            LeaveApprovalRoute.objects
            .filter(profile=obj.applicant)
            .first()
        )
        if route is None:
            return False

        original = route.manager if role == ApprovalRole.MANAGER else route.clevel
        if original is None:
            return False

        if user.pk == original.pk:
            return True

        # Delegated approver
        return original.pk in _active_delegators_for(user)


class CanViewLeave(IsAuthenticated):
    """
    Object-level read permission.

    Visible to:
      - the applicant
      - any HR or admin user
      - the manager / c-level on the route (or their active delegate)
    """

    message = "You do not have access to this application."

    def has_object_permission(self, request, view, obj):
        user = request.user

        if _is_hr(user) or _is_admin(user):
            return True

        if user.pk == obj.applicant.staffFK_id:
            return True

        route = (
            LeaveApprovalRoute.objects
            .filter(profile=obj.applicant)
            .first()
        )
        if route is None:
            return False

        delegators = set(_active_delegators_for(user))
        for original in (route.manager_id, route.clevel_id):
            if original is None:
                continue
            if user.pk == original or original in delegators:
                return True
        return False
