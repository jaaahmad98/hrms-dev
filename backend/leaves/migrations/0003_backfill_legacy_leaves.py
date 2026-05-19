"""Data migration: copy legacy HRMS_App.Leave_Request rows into the new
multi-stage workflow tables. Idempotent (keyed by legacy_request_id).

The actual mapping logic lives in `leaves.legacy.backfill_from_legacy` so it
can be unit-tested directly with live model classes.
"""
from django.db import migrations


def forwards(apps, schema_editor):
    from leaves.legacy import backfill_from_legacy

    backfill_from_legacy(
        LegacyLeaveType=apps.get_model("HRMS_App", "Leave_Type"),
        LegacyLeaveBalance=apps.get_model("HRMS_App", "Leave_Balance"),
        LegacyLeaveRequest=apps.get_model("HRMS_App", "Leave_Request"),
        LeaveType=apps.get_model("leaves", "LeaveType"),
        LeaveBalance=apps.get_model("leaves", "LeaveBalance"),
        LeaveApplication=apps.get_model("leaves", "LeaveApplication"),
        LeaveApprovalLog=apps.get_model("leaves", "LeaveApprovalLog"),
    )


def backwards(apps, schema_editor):
    """Remove only what the forward migration created. Native (non-legacy)
    LeaveApplication rows are left untouched."""
    LeaveApplication = apps.get_model("leaves", "LeaveApplication")
    LeaveApplication.objects.filter(legacy_request_id__isnull=False).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("leaves", "0002_leaveapplication_legacy_request_id"),
        # Pin to the most recent HRMS_App migration so Leave_Request /
        # Leave_Type / Leave_Balance schemas are guaranteed to be ready.
        ("HRMS_App", "0048_leave_request_printed_form_at_and_more"),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
    ]
