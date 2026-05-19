"""Celery tasks for leave management."""
import logging
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.utils import timezone

from .models import LeaveApplication, LeaveStage, LeaveStatus
from .services import LeaveApplicationService

logger = logging.getLogger(__name__)


@shared_task(name="leaves.scan_stuck_applications")
def scan_stuck_applications() -> int:
    """Periodic scanner: dispatches one escalate task per stuck application."""
    threshold_hours = getattr(settings, "LEAVE_ESCALATION_HOURS", 48)
    cutoff = timezone.now() - timedelta(hours=threshold_hours)

    stuck_ids = list(
        LeaveApplication.objects
        .filter(status=LeaveStatus.PENDING,
                current_stage=LeaveStage.MANAGER_REVIEW,
                stage_entered_at__lte=cutoff,
                escalated=False)
        .values_list("pk", flat=True)
    )
    for app_id in stuck_ids:
        escalate_application.delay(app_id)
    logger.info("Escalation scan dispatched %d application(s).", len(stuck_ids))
    return len(stuck_ids)


@shared_task(
    name="leaves.escalate_application",
    bind=True,
    max_retries=3,
    default_retry_delay=60,
    autoretry_for=(Exception,),
    retry_backoff=True,
)
def escalate_application(self, application_id: int) -> bool:
    threshold_hours = getattr(settings, "LEAVE_ESCALATION_HOURS", 48)
    escalated = LeaveApplicationService.auto_escalate_if_stuck(
        application_id=application_id,
        threshold_hours=threshold_hours,
    )
    logger.info("Application %s escalated=%s", application_id, escalated)
    return escalated
