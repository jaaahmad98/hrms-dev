"""
Leave management domain models.

Designed as a self-contained app so it can be developed and tested
without disturbing the legacy `HRMS_App.Leave_Request` table. Existing
data can be migrated into LeaveApplication later.
"""
from decimal import Decimal

from django.db import models
from django.utils import timezone

from HRMS_App.models import Profile, Staff


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------

class LeaveStage(models.TextChoices):
    SUBMITTED      = "SUBMITTED",      "Submitted"
    MANAGER_REVIEW = "MANAGER_REVIEW", "Manager Review"
    CLEVEL_REVIEW  = "CLEVEL_REVIEW",  "C-Level Review"
    HR_REVIEW      = "HR_REVIEW",      "HR Review"
    APPROVED       = "APPROVED",       "Approved"
    REJECTED       = "REJECTED",       "Rejected"
    CANCELLED      = "CANCELLED",      "Cancelled"


class LeaveStatus(models.TextChoices):
    PENDING   = "PENDING",   "Pending"
    APPROVED  = "APPROVED",  "Approved"
    REJECTED  = "REJECTED",  "Rejected"
    CANCELLED = "CANCELLED", "Cancelled"


class ApprovalRole(models.TextChoices):
    MANAGER = "MANAGER", "Manager"
    CLEVEL  = "CLEVEL",  "C-Level"
    HR      = "HR",      "HR"


class ApprovalAction(models.TextChoices):
    SUBMIT   = "SUBMIT",   "Submitted"
    APPROVE  = "APPROVE",  "Approved"
    REJECT   = "REJECT",   "Rejected"
    DELEGATE = "DELEGATE", "Acted via Delegation"
    ESCALATE = "ESCALATE", "Auto-Escalated (Timeout)"
    CANCEL   = "CANCEL",   "Cancelled by Applicant"


# ---------------------------------------------------------------------------
# Catalog & balance
# ---------------------------------------------------------------------------

class LeaveType(models.Model):
    name = models.CharField(max_length=100, unique=True)
    code = models.CharField(max_length=20, unique=True)
    requires_attachment = models.BooleanField(default=False)
    max_days_per_year = models.DecimalField(max_digits=5, decimal_places=1, default=0)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.name} ({self.code})"


class LeaveBalance(models.Model):
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="v2_leave_balances"
    )
    leave_type = models.ForeignKey(LeaveType, on_delete=models.CASCADE)
    year = models.PositiveIntegerField()

    entitled_days = models.DecimalField(max_digits=5, decimal_places=1, default=0)
    carry_forward_days = models.DecimalField(max_digits=5, decimal_places=1, default=0)
    used_days = models.DecimalField(max_digits=5, decimal_places=1, default=0)
    held_days = models.DecimalField(max_digits=5, decimal_places=1, default=0)

    class Meta:
        unique_together = ("profile", "leave_type", "year")
        indexes = [models.Index(fields=["profile", "year"])]

    @property
    def available_days(self) -> Decimal:
        return (self.entitled_days + self.carry_forward_days
                - self.used_days - self.held_days)

    def __str__(self):
        return f"{self.profile_id}/{self.leave_type.code}/{self.year}"


# ---------------------------------------------------------------------------
# Approval routing & delegation
# ---------------------------------------------------------------------------

class LeaveApprovalRoute(models.Model):
    """
    Per-employee approval chain. Kept separate from Profile so this app
    stays self-contained. One row per profile.
    """
    profile = models.OneToOneField(
        Profile, on_delete=models.CASCADE, related_name="approval_route"
    )
    manager = models.ForeignKey(
        Staff, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="route_as_manager",
    )
    clevel = models.ForeignKey(
        Staff, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="route_as_clevel",
    )

    def __str__(self):
        return f"Route<profile={self.profile_id}>"


class LeaveDelegation(models.Model):
    """
    A standing delegation: while it's active, leave-approval responsibilities
    of `delegator` are routed to `delegate` for the given role scope.
    """
    delegator = models.ForeignKey(
        Staff, on_delete=models.CASCADE, related_name="delegations_given"
    )
    delegate = models.ForeignKey(
        Staff, on_delete=models.CASCADE, related_name="delegations_received"
    )
    role_scope = models.CharField(max_length=10, choices=ApprovalRole.choices)
    start_at = models.DateTimeField()
    end_at = models.DateTimeField()
    reason = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["delegator", "is_active", "start_at", "end_at"]),
        ]

    def is_currently_valid(self) -> bool:
        now = timezone.now()
        return self.is_active and self.start_at <= now <= self.end_at


# ---------------------------------------------------------------------------
# Application + audit log
# ---------------------------------------------------------------------------

class LeaveApplication(models.Model):
    applicant = models.ForeignKey(
        Profile, on_delete=models.PROTECT, related_name="v2_leave_applications"
    )
    leave_type = models.ForeignKey(LeaveType, on_delete=models.PROTECT)

    start_date = models.DateField()
    end_date = models.DateField()
    total_days = models.DecimalField(max_digits=5, decimal_places=1)
    reason = models.TextField()
    attachment = models.FileField(
        upload_to="leave_attachments/", null=True, blank=True
    )

    current_stage = models.CharField(
        max_length=20, choices=LeaveStage.choices, default=LeaveStage.SUBMITTED
    )
    status = models.CharField(
        max_length=20, choices=LeaveStatus.choices, default=LeaveStatus.PENDING
    )

    submitted_at = models.DateTimeField(default=timezone.now)
    # Reset every time current_stage transitions; used by the escalation worker.
    stage_entered_at = models.DateTimeField(default=timezone.now)
    finalized_at = models.DateTimeField(null=True, blank=True)

    rejection_reason = models.TextField(null=True, blank=True)
    escalated = models.BooleanField(default=False)

    # Set by the legacy backfill migration so the importer can stay idempotent.
    legacy_request_id = models.IntegerField(
        null=True, blank=True, unique=True,
        help_text=(
            "Primary key of the original HRMS_App.Leave_Request row this "
            "application was migrated from. NULL for native records."
        ),
    )

    class Meta:
        indexes = [
            models.Index(fields=["current_stage", "stage_entered_at"]),
            models.Index(fields=["applicant", "status"]),
        ]
        ordering = ["-submitted_at"]

    def __str__(self):
        return f"LeaveApp<{self.pk} {self.applicant_id} {self.current_stage}>"


class LeaveApprovalLog(models.Model):
    application = models.ForeignKey(
        LeaveApplication, on_delete=models.CASCADE, related_name="approval_logs"
    )
    stage = models.CharField(max_length=20, choices=LeaveStage.choices)
    role = models.CharField(
        max_length=10, choices=ApprovalRole.choices, null=True, blank=True
    )
    action = models.CharField(max_length=20, choices=ApprovalAction.choices)

    # Who actually clicked the button (could be the delegate).
    acted_by = models.ForeignKey(
        Staff, on_delete=models.PROTECT, null=True, blank=True,
        related_name="leave_actions",
    )
    # The approver of record when the actor is a delegate; None otherwise.
    on_behalf_of = models.ForeignKey(
        Staff, on_delete=models.PROTECT, null=True, blank=True,
        related_name="leave_actions_delegated",
    )

    comment = models.TextField(null=True, blank=True)
    is_system = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"Log<app={self.application_id} {self.action} {self.stage}>"
