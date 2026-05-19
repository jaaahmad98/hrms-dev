"""
Legacy backfill utilities.

Maps `HRMS_App.Leave_Type / Leave_Balance / Leave_Request` rows into the new
multi-stage workflow models (`leaves.LeaveType / LeaveBalance /
LeaveApplication / LeaveApprovalLog`).

The function below is invoked from:
  * the data migration `leaves.0003_backfill_legacy_leaves`
  * unit tests, where it's called with the *live* model classes
  * (optionally) a management command for ad-hoc re-runs

Idempotency:
  - LeaveType is keyed by `code` (slugified `leave_name`); upsert.
  - LeaveBalance is keyed by `(profile, leave_type, year)`; upsert.
  - LeaveApplication is keyed by `legacy_request_id` (the source row's pk).

Only legacy requests with status in (Approved, Rejected, Cancelled) are
imported as historical records. Pending legacy rows are intentionally left
behind; users should resubmit those through the new workflow.
"""
from __future__ import annotations

import re
from datetime import datetime, time
from decimal import Decimal

from django.conf import settings
from django.utils import timezone as dj_timezone


# ---------------------------------------------------------------------------
# Status mapping (legacy -> new). Anything else is skipped.
# ---------------------------------------------------------------------------

_STATUS_MAP = {
    "approved":  ("APPROVED",  "APPROVED"),   # status, current_stage
    "rejected":  ("REJECTED",  "REJECTED"),
    "cancelled": ("CANCELLED", "CANCELLED"),
    "canceled":  ("CANCELLED", "CANCELLED"),  # tolerate either spelling
}


def _slugify_code(name: str) -> str:
    """Stable, deterministic code used for LeaveType.code."""
    s = re.sub(r"[^A-Za-z0-9]+", "_", (name or "").strip()).strip("_").upper()
    return (s or "LEAVE")[:20]


def _to_datetime(d):
    """Legacy created_at is a DateField; widen to datetime at midnight,
    making it timezone-aware when USE_TZ is on."""
    if d is None:
        return None
    if isinstance(d, datetime):
        dt = d
    else:
        dt = datetime.combine(d, time.min)
    if getattr(settings, "USE_TZ", False) and dj_timezone.is_naive(dt):
        return dj_timezone.make_aware(dt, dj_timezone.get_current_timezone())
    return dt


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------

def backfill_from_legacy(
    *,
    # Source (HRMS_App)
    LegacyLeaveType,
    LegacyLeaveBalance,
    LegacyLeaveRequest,
    # Target (leaves)
    LeaveType,
    LeaveBalance,
    LeaveApplication,
    LeaveApprovalLog,
    # Optional: where the auditor reads enums from. In a migration we can't
    # import the live enum classes, so the caller passes the string values.
    stage_submitted: str = "SUBMITTED",
    stage_hr_review: str = "HR_REVIEW",
    role_hr: str = "HR",
    action_submit: str = "SUBMIT",
    action_approve: str = "APPROVE",
    action_reject: str = "REJECT",
    action_cancel: str = "CANCEL",
    dry_run: bool = False,
) -> dict:
    """
    Returns a stats dict:
      {
        "leave_types": int, "balances": int,
        "applications_created": int, "applications_skipped": int,
        "logs_created": int,
      }
    """
    stats = {
        "leave_types": 0,
        "balances": 0,
        "applications_created": 0,
        "applications_skipped": 0,
        "logs_created": 0,
    }

    # -------- LeaveType upsert --------
    legacy_type_to_new_code = {}  # legacy_pk -> new LeaveType.code
    for ltype in LegacyLeaveType.objects.all():
        name = ltype.leave_name or f"Leave_{ltype.pk}"
        code = _slugify_code(name)
        if dry_run:
            stats["leave_types"] += 1
            legacy_type_to_new_code[ltype.pk] = code
            continue
        new_type, created = LeaveType.objects.get_or_create(
            code=code,
            defaults={"name": name, "is_active": True},
        )
        if created:
            stats["leave_types"] += 1
        legacy_type_to_new_code[ltype.pk] = new_type.code

    if dry_run:
        return stats

    new_type_by_code = {lt.code: lt for lt in LeaveType.objects.all()}

    def _resolve_new_type(legacy_type_pk):
        code = legacy_type_to_new_code.get(legacy_type_pk)
        if code is None:
            return None
        return new_type_by_code.get(code)

    # -------- LeaveBalance upsert --------
    for lb in LegacyLeaveBalance.objects.all():
        new_type = _resolve_new_type(lb.leave_type_id_id)
        if new_type is None:
            continue
        bal, created = LeaveBalance.objects.update_or_create(
            profile_id=lb.profileFK_id,
            leave_type=new_type,
            year=lb.year,
            defaults={
                "entitled_days": lb.entitled_days or Decimal("0"),
                "carry_forward_days": lb.carry_forward_days or Decimal("0"),
                "used_days": lb.used_days or Decimal("0"),
                "held_days": Decimal("0"),
            },
        )
        if created:
            stats["balances"] += 1

    # -------- LeaveApplication backfill (terminal statuses only) --------
    for req in LegacyLeaveRequest.objects.all():
        if getattr(req, "is_deleted", False):
            stats["applications_skipped"] += 1
            continue

        status_key = (req.status or "").strip().lower()
        if status_key not in _STATUS_MAP:
            stats["applications_skipped"] += 1
            continue

        if LeaveApplication.objects.filter(legacy_request_id=req.pk).exists():
            stats["applications_skipped"] += 1
            continue

        new_type = _resolve_new_type(req.leave_type_id_id)
        if new_type is None:
            stats["applications_skipped"] += 1
            continue

        new_status, new_stage = _STATUS_MAP[status_key]
        submitted_at = _to_datetime(req.created_at)
        finalized_at = (
            getattr(req, "status_finalized_at", None) or submitted_at
        )

        application = LeaveApplication.objects.create(
            legacy_request_id=req.pk,
            applicant_id=req.profileFK_id,
            leave_type=new_type,
            start_date=req.start_date,
            end_date=req.end_date,
            total_days=req.total_days or Decimal("0"),
            reason=(req.reason or "(migrated from legacy record)"),
            current_stage=new_stage,
            status=new_status,
            submitted_at=submitted_at,
            stage_entered_at=submitted_at,
            finalized_at=finalized_at,
            rejection_reason=(req.remarks if status_key == "rejected" else None),
        )
        stats["applications_created"] += 1

        # Synthetic submit log so every application has a "SUBMIT" entry.
        LeaveApprovalLog.objects.create(
            application=application,
            stage=stage_submitted,
            action=action_submit,
            comment="Migrated from legacy Leave_Request",
            is_system=True,
        )
        stats["logs_created"] += 1

        # Decision log at HR stage with the actor (if known) preserved.
        if status_key == "approved":
            decision_action = action_approve
        elif status_key == "rejected":
            decision_action = action_reject
        else:
            decision_action = action_cancel

        LeaveApprovalLog.objects.create(
            application=application,
            stage=stage_hr_review,
            role=role_hr if status_key in ("approved", "rejected") else None,
            action=decision_action,
            acted_by_id=getattr(req, "approved_by_id", None),
            comment=(req.remarks or "Migrated from legacy Leave_Request"),
            is_system=True,
        )
        stats["logs_created"] += 1

    return stats
