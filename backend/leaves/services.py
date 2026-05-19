"""
LeaveApplicationService — the only place that mutates leave state.

Every state transition is wrapped in `transaction.atomic()` and uses
`select_for_update()` on the application + balance rows to make
hold/refund/finalize bookkeeping race-free.
"""
from __future__ import annotations

from datetime import timedelta
from decimal import Decimal
from typing import Optional, Tuple

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from HRMS_App.models import Profile, Staff

from .models import (
    ApprovalAction,
    ApprovalRole,
    LeaveApplication,
    LeaveApprovalLog,
    LeaveApprovalRoute,
    LeaveBalance,
    LeaveDelegation,
    LeaveStage,
    LeaveStatus,
    LeaveType,
)


STAGE_TO_ROLE = {
    LeaveStage.MANAGER_REVIEW: ApprovalRole.MANAGER,
    LeaveStage.CLEVEL_REVIEW:  ApprovalRole.CLEVEL,
    LeaveStage.HR_REVIEW:      ApprovalRole.HR,
}

NEXT_STAGE = {
    LeaveStage.MANAGER_REVIEW: LeaveStage.CLEVEL_REVIEW,
    LeaveStage.CLEVEL_REVIEW:  LeaveStage.HR_REVIEW,
    LeaveStage.HR_REVIEW:      LeaveStage.APPROVED,
}


class LeaveApplicationService:

    # ---------- Routing & delegation ----------

    @staticmethod
    def _route_for(profile: Profile) -> Optional[LeaveApprovalRoute]:
        return LeaveApprovalRoute.objects.filter(profile=profile).first()

    @staticmethod
    def resolve_approver(
        application: LeaveApplication, role: ApprovalRole,
    ) -> Tuple[Optional[Staff], Optional[Staff]]:
        """
        Returns (original_approver, effective_approver).

        - original_approver is the chain's named approver for the role
        - effective_approver is the delegate if there's an active delegation,
          otherwise equal to original_approver.
        For the HR role the original approver is None (HR is a pool, resolved
        by role membership in `can_act`).
        """
        if role == ApprovalRole.HR:
            return None, None

        route = LeaveApplicationService._route_for(application.applicant)
        if route is None:
            return None, None

        if role == ApprovalRole.MANAGER:
            original = route.manager
        elif role == ApprovalRole.CLEVEL:
            original = route.clevel
        else:
            return None, None

        if original is None:
            return None, None

        now = timezone.now()
        delegation = (
            LeaveDelegation.objects
            .filter(delegator=original, role_scope=role,
                    is_active=True, start_at__lte=now, end_at__gte=now)
            .order_by("-created_at")
            .first()
        )
        effective = delegation.delegate if delegation else original
        return original, effective

    @staticmethod
    def can_act(
        application: LeaveApplication, actor: Staff,
    ) -> Tuple[bool, Optional[Staff]]:
        """
        Returns (allowed, on_behalf_of).
        on_behalf_of is set only when actor is acting as a delegate.
        """
        stage = application.current_stage
        role = STAGE_TO_ROLE.get(stage)
        if role is None:
            return False, None

        if role == ApprovalRole.HR:
            if actor.roleFk and actor.roleFk.role_name == "Hr":
                return True, None
            return False, None

        original, effective = LeaveApplicationService.resolve_approver(
            application, role,
        )
        if effective is None:
            return False, None
        if actor.pk != effective.pk:
            return False, None

        on_behalf_of = original if effective.pk != original.pk else None
        return True, on_behalf_of

    # ---------- Submission ----------

    @staticmethod
    @transaction.atomic
    def submit(
        applicant: Profile,
        leave_type: LeaveType,
        start_date,
        end_date,
        total_days: Decimal,
        reason: str,
        attachment=None,
        actor_staff: Optional[Staff] = None,
    ) -> LeaveApplication:
        if total_days <= 0:
            raise ValidationError("total_days must be > 0")
        if end_date < start_date:
            raise ValidationError("end_date cannot be before start_date")

        balance = (
            LeaveBalance.objects
            .select_for_update()
            .filter(profile=applicant, leave_type=leave_type,
                    year=start_date.year)
            .first()
        )
        if balance is None:
            raise ValidationError(
                "No leave balance configured for this year/type."
            )

        if balance.available_days < total_days:
            raise ValidationError(
                f"Insufficient balance. Available {balance.available_days}, "
                f"requested {total_days}."
            )

        application = LeaveApplication.objects.create(
            applicant=applicant,
            leave_type=leave_type,
            start_date=start_date,
            end_date=end_date,
            total_days=total_days,
            reason=reason,
            attachment=attachment,
            current_stage=LeaveStage.MANAGER_REVIEW,
            status=LeaveStatus.PENDING,
            stage_entered_at=timezone.now(),
        )

        balance.held_days = balance.held_days + total_days
        balance.save(update_fields=["held_days"])

        LeaveApprovalLog.objects.create(
            application=application,
            stage=LeaveStage.SUBMITTED,
            action=ApprovalAction.SUBMIT,
            acted_by=actor_staff,
            comment="Application submitted",
        )
        return application

    # ---------- Approve / Reject / Cancel ----------

    @staticmethod
    @transaction.atomic
    def approve(application_id: int, actor: Staff, comment: str = "") -> LeaveApplication:
        application = (
            LeaveApplication.objects
            .select_for_update()
            .get(pk=application_id)
        )

        if application.status != LeaveStatus.PENDING:
            raise ValidationError("Application is no longer pending.")

        allowed, on_behalf_of = LeaveApplicationService.can_act(application, actor)
        if not allowed:
            raise PermissionDenied(
                "You are not authorized to approve at this stage."
            )

        current_stage = application.current_stage
        role = STAGE_TO_ROLE[current_stage]
        next_stage = NEXT_STAGE[current_stage]

        LeaveApprovalLog.objects.create(
            application=application,
            stage=current_stage,
            role=role,
            action=ApprovalAction.DELEGATE if on_behalf_of else ApprovalAction.APPROVE,
            acted_by=actor,
            on_behalf_of=on_behalf_of,
            comment=comment,
        )

        if next_stage == LeaveStage.APPROVED:
            LeaveApplicationService._finalize_approval(application)
        else:
            application.current_stage = next_stage
            application.stage_entered_at = timezone.now()
            application.save(update_fields=["current_stage", "stage_entered_at"])

        return application

    @staticmethod
    @transaction.atomic
    def reject(application_id: int, actor: Staff, reason: str) -> LeaveApplication:
        if not reason or not reason.strip():
            raise ValidationError("rejection_reason is mandatory.")

        application = (
            LeaveApplication.objects
            .select_for_update()
            .get(pk=application_id)
        )

        if application.status != LeaveStatus.PENDING:
            raise ValidationError("Application is no longer pending.")

        allowed, on_behalf_of = LeaveApplicationService.can_act(application, actor)
        if not allowed:
            raise PermissionDenied(
                "You are not authorized to reject at this stage."
            )

        LeaveApprovalLog.objects.create(
            application=application,
            stage=application.current_stage,
            role=STAGE_TO_ROLE[application.current_stage],
            action=ApprovalAction.REJECT,
            acted_by=actor,
            on_behalf_of=on_behalf_of,
            comment=reason,
        )

        LeaveApplicationService._refund_hold(application)

        application.status = LeaveStatus.REJECTED
        application.current_stage = LeaveStage.REJECTED
        application.rejection_reason = reason
        application.finalized_at = timezone.now()
        application.save(update_fields=[
            "status", "current_stage", "rejection_reason", "finalized_at",
        ])
        return application

    @staticmethod
    @transaction.atomic
    def cancel(application_id: int, actor_staff: Staff) -> LeaveApplication:
        application = (
            LeaveApplication.objects
            .select_for_update()
            .get(pk=application_id)
        )
        if application.status != LeaveStatus.PENDING:
            raise ValidationError("Only pending applications can be cancelled.")

        # Only the applicant can cancel their own pending application.
        # Profile.staffFK is a single FK to Staff (one staff per profile).
        if actor_staff.pk != application.applicant.staffFK_id:
            raise PermissionDenied(
                "Only the applicant may cancel their own application."
            )

        LeaveApprovalLog.objects.create(
            application=application,
            stage=application.current_stage,
            action=ApprovalAction.CANCEL,
            acted_by=actor_staff,
            comment="Cancelled by applicant",
        )

        LeaveApplicationService._refund_hold(application)

        application.status = LeaveStatus.CANCELLED
        application.current_stage = LeaveStage.CANCELLED
        application.finalized_at = timezone.now()
        application.save(update_fields=[
            "status", "current_stage", "finalized_at",
        ])
        return application

    # ---------- Auto-escalation (called by Celery task) ----------

    @staticmethod
    @transaction.atomic
    def auto_escalate_if_stuck(application_id: int, threshold_hours: int = 48) -> bool:
        application = (
            LeaveApplication.objects
            .select_for_update()
            .get(pk=application_id)
        )

        if (application.status != LeaveStatus.PENDING
                or application.current_stage != LeaveStage.MANAGER_REVIEW):
            return False

        elapsed = timezone.now() - application.stage_entered_at
        if elapsed < timedelta(hours=threshold_hours):
            return False

        LeaveApprovalLog.objects.create(
            application=application,
            stage=LeaveStage.MANAGER_REVIEW,
            role=ApprovalRole.MANAGER,
            action=ApprovalAction.ESCALATE,
            is_system=True,
            comment=(
                f"Auto-escalated: no manager action within {threshold_hours}h."
            ),
        )

        application.current_stage = LeaveStage.CLEVEL_REVIEW
        application.stage_entered_at = timezone.now()
        application.escalated = True
        application.save(update_fields=[
            "current_stage", "stage_entered_at", "escalated",
        ])
        return True

    # ---------- Internal helpers ----------

    @staticmethod
    def _finalize_approval(application: LeaveApplication) -> None:
        balance = (
            LeaveBalance.objects
            .select_for_update()
            .get(profile=application.applicant,
                 leave_type=application.leave_type,
                 year=application.start_date.year)
        )
        balance.held_days = balance.held_days - application.total_days
        balance.used_days = balance.used_days + application.total_days
        if balance.held_days < 0:
            balance.held_days = Decimal("0")
        balance.save(update_fields=["held_days", "used_days"])

        application.status = LeaveStatus.APPROVED
        application.current_stage = LeaveStage.APPROVED
        application.finalized_at = timezone.now()
        application.save(update_fields=[
            "status", "current_stage", "finalized_at",
        ])

    @staticmethod
    def _refund_hold(application: LeaveApplication) -> None:
        balance = (
            LeaveBalance.objects
            .select_for_update()
            .get(profile=application.applicant,
                 leave_type=application.leave_type,
                 year=application.start_date.year)
        )
        balance.held_days = max(
            Decimal("0"), balance.held_days - application.total_days,
        )
        balance.save(update_fields=["held_days"])
