"""
Tests for the leave-application multi-level approval flow.

Covers:
  - Service layer: submit/approve/reject/cancel/escalation (TestCase)
  - API layer: per-action permissions and queryset filtering (APITestCase)
"""
from datetime import date, timedelta
from decimal import Decimal

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status as http_status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.test import APIClient, APITestCase

from HRMS_App.models import (
    Company, Department, Profile, Role, Staff,
)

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
from .services import LeaveApplicationService
from .tasks import escalate_application


# ---------------------------------------------------------------------------
# Test fixtures helper
# ---------------------------------------------------------------------------

def _make_staff(username, role_name=None):
    role = None
    if role_name:
        role, _ = Role.objects.get_or_create(role_name=role_name)
    s = Staff(username=username, roleFk=role)
    s.set_password("pw")
    s.save()
    return s


class LeaveServiceTestCase(TestCase):
    """Common fixtures for the service tests."""

    def setUp(self):
        # Org
        self.company = Company.objects.create(
            company_name="Acme",
            company_address1="A1", company_address2="A2", company_address3="A3",
            company_phone="123", company_email="a@a.com",
        )
        self.department = Department.objects.create(
            department_name="Eng", department_location="HQ",
            companyFK=self.company,
        )

        # Users
        self.staff_user = _make_staff("alice", role_name="Employee")
        self.manager_user = _make_staff("manager_bob")
        self.delegate_user = _make_staff("delegate_dan")
        self.clevel_user = _make_staff("clevel_carol")
        self.hr_user = _make_staff("hr_helen", role_name="Hr")

        # Profile for the applicant (other roles don't need profiles for these tests)
        self.applicant_profile = Profile.objects.create(
            staffFK=self.staff_user, departmentFK=self.department,
            full_name="Alice",
        )

        # Approval route
        LeaveApprovalRoute.objects.create(
            profile=self.applicant_profile,
            manager=self.manager_user,
            clevel=self.clevel_user,
        )

        # Catalog + balance
        self.leave_type = LeaveType.objects.create(
            name="Annual", code="AL", max_days_per_year=Decimal("14"),
        )
        self.balance = LeaveBalance.objects.create(
            profile=self.applicant_profile,
            leave_type=self.leave_type,
            year=date.today().year,
            entitled_days=Decimal("10"),
            carry_forward_days=Decimal("0"),
            used_days=Decimal("0"),
            held_days=Decimal("0"),
        )

    # ---- helpers ----
    def _submit(self, days=Decimal("3")):
        return LeaveApplicationService.submit(
            applicant=self.applicant_profile,
            leave_type=self.leave_type,
            start_date=date.today(),
            end_date=date.today() + timedelta(days=int(days) - 1),
            total_days=days,
            reason="Vacation",
            actor_staff=self.staff_user,
        )


# ---------------------------------------------------------------------------
# 1. Insufficient balance blocks submission
# ---------------------------------------------------------------------------

class TestInsufficientBalance(LeaveServiceTestCase):

    def test_submit_with_insufficient_balance_raises(self):
        with self.assertRaises(ValidationError):
            self._submit(days=Decimal("11"))

        # Nothing was created
        self.assertEqual(LeaveApplication.objects.count(), 0)
        self.balance.refresh_from_db()
        self.assertEqual(self.balance.held_days, Decimal("0"))

    def test_submit_concurrent_holds_respect_each_other(self):
        """Successive submissions must consume from available, not from raw entitled."""
        self._submit(days=Decimal("6"))
        with self.assertRaises(ValidationError):
            self._submit(days=Decimal("5"))

        self.balance.refresh_from_db()
        self.assertEqual(self.balance.held_days, Decimal("6.0"))
        self.assertEqual(self.balance.available_days, Decimal("4.0"))


# ---------------------------------------------------------------------------
# 2. Happy path Manager -> C-Level -> HR
# ---------------------------------------------------------------------------

class TestHappyPath(LeaveServiceTestCase):

    def test_full_approval_flow_updates_balances_and_logs(self):
        app = self._submit(days=Decimal("3"))
        self.assertEqual(app.current_stage, LeaveStage.MANAGER_REVIEW)
        self.balance.refresh_from_db()
        self.assertEqual(self.balance.held_days, Decimal("3.0"))
        self.assertEqual(self.balance.used_days, Decimal("0"))

        # Manager approves
        app = LeaveApplicationService.approve(app.pk, self.manager_user, "ok")
        self.assertEqual(app.current_stage, LeaveStage.CLEVEL_REVIEW)

        # C-Level approves
        app = LeaveApplicationService.approve(app.pk, self.clevel_user, "ok")
        self.assertEqual(app.current_stage, LeaveStage.HR_REVIEW)

        # HR approves -> finalize
        app = LeaveApplicationService.approve(app.pk, self.hr_user, "ok")
        self.assertEqual(app.status, LeaveStatus.APPROVED)
        self.assertEqual(app.current_stage, LeaveStage.APPROVED)
        self.assertIsNotNone(app.finalized_at)

        self.balance.refresh_from_db()
        self.assertEqual(self.balance.held_days, Decimal("0.0"))
        self.assertEqual(self.balance.used_days, Decimal("3.0"))

        # Audit trail: SUBMIT + 3 approvals
        actions = list(
            app.approval_logs.values_list("action", flat=True)
        )
        self.assertEqual(actions, [
            ApprovalAction.SUBMIT,
            ApprovalAction.APPROVE,
            ApprovalAction.APPROVE,
            ApprovalAction.APPROVE,
        ])

    def test_unauthorized_user_cannot_approve(self):
        app = self._submit(days=Decimal("2"))
        random_user = _make_staff("intruder")
        with self.assertRaises(PermissionDenied):
            LeaveApplicationService.approve(app.pk, random_user, "")


# ---------------------------------------------------------------------------
# 3. Delegation routing
# ---------------------------------------------------------------------------

class TestDelegation(LeaveServiceTestCase):

    def _grant_delegation(self, delegator, delegate, role,
                          start_offset_min=-30, end_offset_min=30):
        now = timezone.now()
        return LeaveDelegation.objects.create(
            delegator=delegator, delegate=delegate, role_scope=role,
            start_at=now + timedelta(minutes=start_offset_min),
            end_at=now + timedelta(minutes=end_offset_min),
            is_active=True,
        )

    def test_delegate_can_approve_and_log_records_on_behalf_of(self):
        self._grant_delegation(
            self.manager_user, self.delegate_user, ApprovalRole.MANAGER,
        )
        app = self._submit(days=Decimal("2"))

        # Original manager is no longer the effective approver
        with self.assertRaises(PermissionDenied):
            LeaveApplicationService.approve(app.pk, self.manager_user, "")

        # Delegate may act
        app = LeaveApplicationService.approve(app.pk, self.delegate_user, "ok")
        self.assertEqual(app.current_stage, LeaveStage.CLEVEL_REVIEW)

        log = (LeaveApprovalLog.objects
               .filter(application=app, stage=LeaveStage.MANAGER_REVIEW)
               .latest("created_at"))
        self.assertEqual(log.action, ApprovalAction.DELEGATE)
        self.assertEqual(log.acted_by_id, self.delegate_user.pk)
        self.assertEqual(log.on_behalf_of_id, self.manager_user.pk)

    def test_expired_delegation_falls_back_to_original(self):
        self._grant_delegation(
            self.manager_user, self.delegate_user, ApprovalRole.MANAGER,
            start_offset_min=-120, end_offset_min=-60,  # expired
        )
        app = self._submit(days=Decimal("2"))

        with self.assertRaises(PermissionDenied):
            LeaveApplicationService.approve(app.pk, self.delegate_user, "")

        app = LeaveApplicationService.approve(app.pk, self.manager_user, "ok")
        self.assertEqual(app.current_stage, LeaveStage.CLEVEL_REVIEW)


# ---------------------------------------------------------------------------
# 4. Rejection refunds balance and terminates the flow
# ---------------------------------------------------------------------------

class TestRejection(LeaveServiceTestCase):

    def test_reject_at_manager_stage_refunds_balance(self):
        app = self._submit(days=Decimal("4"))
        self.balance.refresh_from_db()
        self.assertEqual(self.balance.held_days, Decimal("4.0"))

        app = LeaveApplicationService.reject(
            app.pk, self.manager_user, "Workload",
        )
        self.assertEqual(app.status, LeaveStatus.REJECTED)
        self.assertEqual(app.current_stage, LeaveStage.REJECTED)
        self.assertEqual(app.rejection_reason, "Workload")

        self.balance.refresh_from_db()
        self.assertEqual(self.balance.held_days, Decimal("0.0"))
        self.assertEqual(self.balance.used_days, Decimal("0.0"))

    def test_reject_at_clevel_stage_refunds_balance(self):
        app = self._submit(days=Decimal("2"))
        LeaveApplicationService.approve(app.pk, self.manager_user, "")
        app = LeaveApplicationService.reject(
            app.pk, self.clevel_user, "Bad timing",
        )
        self.assertEqual(app.status, LeaveStatus.REJECTED)
        self.balance.refresh_from_db()
        self.assertEqual(self.balance.held_days, Decimal("0.0"))

    def test_reject_at_hr_stage_refunds_balance(self):
        app = self._submit(days=Decimal("2"))
        LeaveApplicationService.approve(app.pk, self.manager_user, "")
        LeaveApplicationService.approve(app.pk, self.clevel_user, "")
        app = LeaveApplicationService.reject(
            app.pk, self.hr_user, "Policy",
        )
        self.assertEqual(app.status, LeaveStatus.REJECTED)
        self.balance.refresh_from_db()
        self.assertEqual(self.balance.held_days, Decimal("0.0"))
        self.assertEqual(self.balance.used_days, Decimal("0.0"))

    def test_reject_requires_reason(self):
        app = self._submit(days=Decimal("1"))
        with self.assertRaises(ValidationError):
            LeaveApplicationService.reject(app.pk, self.manager_user, "")

    def test_cannot_act_on_rejected_application(self):
        app = self._submit(days=Decimal("1"))
        LeaveApplicationService.reject(app.pk, self.manager_user, "no")
        with self.assertRaises(ValidationError):
            LeaveApplicationService.approve(app.pk, self.clevel_user, "")


# ---------------------------------------------------------------------------
# 5. 48-hour auto-escalation bypasses the manager
# ---------------------------------------------------------------------------

class TestAutoEscalation(LeaveServiceTestCase):

    def test_application_younger_than_threshold_is_not_escalated(self):
        app = self._submit(days=Decimal("1"))
        result = LeaveApplicationService.auto_escalate_if_stuck(
            app.pk, threshold_hours=48,
        )
        self.assertFalse(result)
        app.refresh_from_db()
        self.assertEqual(app.current_stage, LeaveStage.MANAGER_REVIEW)
        self.assertFalse(app.escalated)

    def test_stale_application_is_escalated_with_system_log(self):
        app = self._submit(days=Decimal("1"))
        # Backdate the stage entry to 49h ago.
        LeaveApplication.objects.filter(pk=app.pk).update(
            stage_entered_at=timezone.now() - timedelta(hours=49)
        )

        result = LeaveApplicationService.auto_escalate_if_stuck(
            app.pk, threshold_hours=48,
        )
        self.assertTrue(result)

        app.refresh_from_db()
        self.assertEqual(app.current_stage, LeaveStage.CLEVEL_REVIEW)
        self.assertTrue(app.escalated)

        log = app.approval_logs.filter(
            action=ApprovalAction.ESCALATE,
        ).first()
        self.assertIsNotNone(log)
        self.assertTrue(log.is_system)
        self.assertIsNone(log.acted_by)

        # After escalation, manager can no longer act on it.
        with self.assertRaises(PermissionDenied):
            LeaveApplicationService.approve(app.pk, self.manager_user, "")

        # C-Level can take it from here.
        app = LeaveApplicationService.approve(
            app.pk, self.clevel_user, "post-escalation"
        )
        self.assertEqual(app.current_stage, LeaveStage.HR_REVIEW)

    def test_escalate_application_celery_task_runs_eagerly(self):
        """The Celery task wraps the service; prove it runs end-to-end in eager mode."""
        from django.test import override_settings

        app = self._submit(days=Decimal("1"))
        LeaveApplication.objects.filter(pk=app.pk).update(
            stage_entered_at=timezone.now() - timedelta(hours=72)
        )

        with override_settings(
            CELERY_TASK_ALWAYS_EAGER=True,
            CELERY_TASK_EAGER_PROPAGATES=True,
        ):
            result = escalate_application.apply(args=(app.pk,)).get()

        self.assertTrue(result)
        app.refresh_from_db()
        self.assertEqual(app.current_stage, LeaveStage.CLEVEL_REVIEW)


# ===========================================================================
# API-level permission tests
# ===========================================================================
#
# These cover the *framework-level* enforcement added by the permission
# classes in `permissions.py`:
#   - cancel:  applicant only (403 otherwise)
#   - approve: stage-aware (HR_REVIEW requires Hr role; manager/c-level
#              stages require route membership or active delegation)
#   - list:    queryset filtered to apps the viewer is entitled to see
# ===========================================================================


class LeaveAPITestCaseBase(LeaveServiceTestCase, APITestCase):
    """Builds a service-layer fixture and an authenticated APIClient."""

    def _client_for(self, staff: Staff) -> APIClient:
        client = APIClient()
        client.force_authenticate(user=staff)
        return client

    def _list_url(self):
        return reverse("leave-application-list")

    def _detail_url(self, pk):
        return reverse("leave-application-detail", args=[pk])

    def _action_url(self, pk, name):
        return reverse(f"leave-application-{name}", args=[pk])


class TestCancelPermission(LeaveAPITestCaseBase):

    def test_applicant_can_cancel_own_pending_application(self):
        app = self._submit(days=Decimal("1"))
        client = self._client_for(self.staff_user)

        resp = client.post(self._action_url(app.pk, "cancel"))
        self.assertEqual(resp.status_code, http_status.HTTP_200_OK,
                         msg=resp.content)
        self.assertEqual(resp.data["status"], LeaveStatus.CANCELLED)

    def test_manager_cannot_cancel_someone_elses_application(self):
        app = self._submit(days=Decimal("1"))
        client = self._client_for(self.manager_user)
        resp = client.post(self._action_url(app.pk, "cancel"))
        self.assertEqual(resp.status_code, http_status.HTTP_403_FORBIDDEN)

    def test_hr_cannot_cancel_someone_elses_application(self):
        app = self._submit(days=Decimal("1"))
        client = self._client_for(self.hr_user)
        resp = client.post(self._action_url(app.pk, "cancel"))
        self.assertEqual(resp.status_code, http_status.HTTP_403_FORBIDDEN)


class TestApprovePermission(LeaveAPITestCaseBase):

    def test_manager_can_approve_at_manager_stage(self):
        app = self._submit(days=Decimal("1"))
        client = self._client_for(self.manager_user)
        resp = client.post(self._action_url(app.pk, "approve"),
                           {"comment": "ok"}, format="json")
        self.assertEqual(resp.status_code, http_status.HTTP_200_OK,
                         msg=resp.content)
        self.assertEqual(resp.data["current_stage"], LeaveStage.CLEVEL_REVIEW)

    def test_clevel_cannot_approve_at_manager_stage(self):
        app = self._submit(days=Decimal("1"))
        client = self._client_for(self.clevel_user)
        resp = client.post(self._action_url(app.pk, "approve"),
                           {"comment": "ok"}, format="json")
        # C-Level isn't on this app's manager route -> 404 (filtered out
        # of queryset). This is intentional: don't leak existence.
        self.assertIn(
            resp.status_code,
            (http_status.HTTP_403_FORBIDDEN, http_status.HTTP_404_NOT_FOUND),
        )

    def test_only_hr_can_approve_at_hr_stage(self):
        app = self._submit(days=Decimal("1"))
        # Walk forward to HR stage via service (out-of-band)
        LeaveApplicationService.approve(app.pk, self.manager_user, "")
        LeaveApplicationService.approve(app.pk, self.clevel_user, "")
        app.refresh_from_db()
        self.assertEqual(app.current_stage, LeaveStage.HR_REVIEW)

        # Manager attempting to approve at HR stage -> denied
        manager_client = self._client_for(self.manager_user)
        resp = manager_client.post(
            self._action_url(app.pk, "approve"),
            {"comment": "stealth"}, format="json",
        )
        self.assertEqual(resp.status_code, http_status.HTTP_403_FORBIDDEN)

        # An employee who has no role in this flow at all -> 404 (filtered)
        random_user = _make_staff("randy")
        rand_client = self._client_for(random_user)
        resp = rand_client.post(
            self._action_url(app.pk, "approve"),
            {"comment": "lol"}, format="json",
        )
        self.assertIn(
            resp.status_code,
            (http_status.HTTP_403_FORBIDDEN, http_status.HTTP_404_NOT_FOUND),
        )

        # HR-roled user succeeds
        hr_client = self._client_for(self.hr_user)
        resp = hr_client.post(
            self._action_url(app.pk, "approve"),
            {"comment": "ok"}, format="json",
        )
        self.assertEqual(resp.status_code, http_status.HTTP_200_OK,
                         msg=resp.content)
        self.assertEqual(resp.data["status"], LeaveStatus.APPROVED)

    def test_reject_requires_reason_at_api_level(self):
        app = self._submit(days=Decimal("1"))
        client = self._client_for(self.manager_user)
        resp = client.post(self._action_url(app.pk, "reject"),
                           {"rejection_reason": ""}, format="json")
        self.assertEqual(resp.status_code, http_status.HTTP_400_BAD_REQUEST)


class TestQuerysetVisibility(LeaveAPITestCaseBase):

    def test_applicant_sees_only_own_in_list(self):
        # Two applicants, two apps
        other_user = _make_staff("eve")
        other_profile = Profile.objects.create(
            staffFK=other_user, departmentFK=self.department, full_name="Eve",
        )
        LeaveApprovalRoute.objects.create(
            profile=other_profile,
            manager=self.manager_user,
            clevel=self.clevel_user,
        )
        LeaveBalance.objects.create(
            profile=other_profile, leave_type=self.leave_type,
            year=date.today().year,
            entitled_days=Decimal("5"), held_days=Decimal("0"),
        )

        my_app = self._submit(days=Decimal("1"))
        their_app = LeaveApplicationService.submit(
            applicant=other_profile, leave_type=self.leave_type,
            start_date=date.today(), end_date=date.today(),
            total_days=Decimal("1"), reason="x",
            actor_staff=other_user,
        )

        client = self._client_for(self.staff_user)
        resp = client.get(self._list_url())
        self.assertEqual(resp.status_code, http_status.HTTP_200_OK)
        ids = {row["id"] for row in self._rows(resp)}
        self.assertIn(my_app.pk, ids)
        self.assertNotIn(their_app.pk, ids)

    def test_manager_sees_their_direct_reports_apps(self):
        my_app = self._submit(days=Decimal("1"))
        client = self._client_for(self.manager_user)
        resp = client.get(self._list_url())
        ids = {row["id"] for row in self._rows(resp)}
        self.assertIn(my_app.pk, ids)

    def test_hr_sees_everything(self):
        my_app = self._submit(days=Decimal("1"))
        client = self._client_for(self.hr_user)
        resp = client.get(self._list_url())
        ids = {row["id"] for row in self._rows(resp)}
        self.assertIn(my_app.pk, ids)

    @staticmethod
    def _rows(resp):
        """Tolerate both paginated and un-paginated DRF list responses."""
        data = resp.data
        if isinstance(data, dict) and "results" in data:
            return data["results"]
        return data

    def test_unrelated_user_cannot_retrieve_application(self):
        app = self._submit(days=Decimal("1"))
        outsider = _make_staff("mallory")
        client = self._client_for(outsider)
        resp = client.get(self._detail_url(app.pk))
        self.assertEqual(resp.status_code, http_status.HTTP_404_NOT_FOUND)


class TestSubmitPermission(LeaveAPITestCaseBase):

    def test_user_without_profile_cannot_submit(self):
        rogue = _make_staff("nobody")  # no Profile attached
        client = self._client_for(rogue)
        resp = client.post(
            self._list_url(),
            {
                "leave_type_id": self.leave_type.pk,
                "start_date": str(date.today()),
                "end_date": str(date.today()),
                "total_days": "1",
                "reason": "test",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, http_status.HTTP_403_FORBIDDEN)

    def test_unauthenticated_request_is_rejected(self):
        client = APIClient()
        resp = client.get(self._list_url())
        self.assertEqual(resp.status_code, http_status.HTTP_401_UNAUTHORIZED)


# ===========================================================================
# Legacy backfill tests
# ===========================================================================

from HRMS_App.models import (  # noqa: E402
    Leave_Balance as LegacyLeaveBalance,
    Leave_Request as LegacyLeaveRequest,
    Leave_Type as LegacyLeaveType,
)

from .legacy import backfill_from_legacy  # noqa: E402


class TestLegacyBackfill(TestCase):
    """
    Builds a small legacy fixture (Leave_Type / Leave_Balance / Leave_Request)
    and verifies the backfill helper creates the right new-app records with
    the right state, log entries, and is idempotent on re-run.
    """

    def setUp(self):
        self.company = Company.objects.create(
            company_name="Acme",
            company_address1="A1", company_address2="A2", company_address3="A3",
            company_phone="123", company_email="a@a.com",
        )
        self.department = Department.objects.create(
            department_name="Eng", department_location="HQ",
            companyFK=self.company,
        )
        self.staff = _make_staff("legacy_alice", role_name="Employee")
        self.hr_staff = _make_staff("legacy_helen", role_name="Hr")
        self.profile = Profile.objects.create(
            staffFK=self.staff, departmentFK=self.department,
            full_name="Legacy Alice",
        )

        # Legacy catalog
        self.legacy_type = LegacyLeaveType.objects.create(leave_name="Annual Leave")

        # Legacy balance
        LegacyLeaveBalance.objects.create(
            profileFK=self.profile,
            leave_type_id=self.legacy_type,
            year=date.today().year,
            entitled_days=Decimal("12"),
            carry_forward_days=Decimal("2"),
            used_days=Decimal("3"),
        )

        # Legacy requests with mixed statuses
        self.req_approved = LegacyLeaveRequest.objects.create(
            profileFK=self.profile, leave_type_id=self.legacy_type,
            start_date=date(2026, 1, 10), end_date=date(2026, 1, 12),
            total_days=Decimal("3"), reason="Trip",
            status="Approved", approved_by=self.hr_staff, remarks="OK",
        )
        self.req_rejected = LegacyLeaveRequest.objects.create(
            profileFK=self.profile, leave_type_id=self.legacy_type,
            start_date=date(2026, 2, 1), end_date=date(2026, 2, 3),
            total_days=Decimal("3"), reason="Other",
            status="Rejected", approved_by=self.hr_staff,
            remarks="Workload conflict",
        )
        self.req_pending = LegacyLeaveRequest.objects.create(
            profileFK=self.profile, leave_type_id=self.legacy_type,
            start_date=date(2026, 3, 1), end_date=date(2026, 3, 1),
            total_days=Decimal("1"), reason="x",
            status="Pending",
        )
        self.req_deleted = LegacyLeaveRequest.objects.create(
            profileFK=self.profile, leave_type_id=self.legacy_type,
            start_date=date(2026, 4, 1), end_date=date(2026, 4, 1),
            total_days=Decimal("1"), reason="x",
            status="Approved", is_deleted=True,
        )

    def _run(self):
        return backfill_from_legacy(
            LegacyLeaveType=LegacyLeaveType,
            LegacyLeaveBalance=LegacyLeaveBalance,
            LegacyLeaveRequest=LegacyLeaveRequest,
            LeaveType=LeaveType,
            LeaveBalance=LeaveBalance,
            LeaveApplication=LeaveApplication,
            LeaveApprovalLog=LeaveApprovalLog,
        )

    def test_first_run_creates_expected_records(self):
        stats = self._run()

        # Catalog
        self.assertEqual(stats["leave_types"], 1)
        new_type = LeaveType.objects.get(name="Annual Leave")
        self.assertEqual(new_type.code, "ANNUAL_LEAVE")

        # Balance
        self.assertEqual(stats["balances"], 1)
        new_balance = LeaveBalance.objects.get(
            profile=self.profile, leave_type=new_type,
            year=date.today().year,
        )
        self.assertEqual(new_balance.entitled_days, Decimal("12.0"))
        self.assertEqual(new_balance.used_days, Decimal("3.0"))
        self.assertEqual(new_balance.held_days, Decimal("0.0"))

        # Applications: 2 imported (approved + rejected), 2 skipped (pending + deleted)
        self.assertEqual(stats["applications_created"], 2)
        self.assertEqual(stats["applications_skipped"], 2)

        approved = LeaveApplication.objects.get(
            legacy_request_id=self.req_approved.pk,
        )
        self.assertEqual(approved.status, LeaveStatus.APPROVED)
        self.assertEqual(approved.current_stage, LeaveStage.APPROVED)
        self.assertEqual(approved.total_days, Decimal("3.0"))

        rejected = LeaveApplication.objects.get(
            legacy_request_id=self.req_rejected.pk,
        )
        self.assertEqual(rejected.status, LeaveStatus.REJECTED)
        self.assertEqual(rejected.rejection_reason, "Workload conflict")

        # Each imported app gets exactly one SUBMIT and one decision log.
        self.assertEqual(stats["logs_created"], 4)

        approved_logs = list(approved.approval_logs.values_list("action", flat=True))
        self.assertEqual(approved_logs, [
            ApprovalAction.SUBMIT, ApprovalAction.APPROVE,
        ])
        rejected_logs = list(rejected.approval_logs.values_list("action", flat=True))
        self.assertEqual(rejected_logs, [
            ApprovalAction.SUBMIT, ApprovalAction.REJECT,
        ])

        # Decision log preserves the legacy approver.
        decision = approved.approval_logs.get(action=ApprovalAction.APPROVE)
        self.assertEqual(decision.acted_by_id, self.hr_staff.pk)
        self.assertTrue(decision.is_system)

    def test_backfill_is_idempotent_on_rerun(self):
        first = self._run()
        second = self._run()

        # Second run creates nothing new.
        self.assertEqual(second["leave_types"], 0)
        self.assertEqual(second["balances"], 0)
        self.assertEqual(second["applications_created"], 0)
        self.assertEqual(second["logs_created"], 0)
        self.assertEqual(
            second["applications_skipped"],
            first["applications_created"] + first["applications_skipped"],
        )

        # Database row counts are stable.
        self.assertEqual(LeaveApplication.objects.count(), 2)
        self.assertEqual(LeaveApprovalLog.objects.count(), 4)
        self.assertEqual(LeaveType.objects.count(), 1)

    def test_balance_is_updated_when_legacy_changes(self):
        self._run()

        LegacyLeaveBalance.objects.filter(
            profileFK=self.profile, leave_type_id=self.legacy_type,
        ).update(used_days=Decimal("5"), carry_forward_days=Decimal("0"))

        self._run()

        bal = LeaveBalance.objects.get(
            profile=self.profile,
            leave_type=LeaveType.objects.get(code="ANNUAL_LEAVE"),
            year=date.today().year,
        )
        self.assertEqual(bal.used_days, Decimal("5.0"))
        self.assertEqual(bal.carry_forward_days, Decimal("0.0"))
