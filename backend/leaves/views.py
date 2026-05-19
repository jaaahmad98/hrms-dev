"""DRF views for the leaves app."""
from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from HRMS_App.models import Profile

from .models import (
    LeaveApplication,
    LeaveApprovalRoute,
    LeaveType,
)
from .permissions import (
    CanActOnLeaveStage,
    CanViewLeave,
    HasApplicantProfile,
    IsApplicantOnly,
    _active_delegators_for,
    _is_admin,
    _is_hr,
)
from .serializers import (
    LeaveActionSerializer,
    LeaveApplicationDetailSerializer,
    LeaveSubmitSerializer,
    LeaveTypeSerializer,
)
from .services import LeaveApplicationService


class LeaveTypeViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = LeaveType.objects.filter(is_active=True)
    serializer_class = LeaveTypeSerializer
    permission_classes = [IsAuthenticated]


class LeaveApplicationViewSet(viewsets.ModelViewSet):
    """
    Permissions are wired per-action via `get_permissions`. The viewset
    relies on `LeaveApplicationService` for the authoritative state-change
    logic; the permission classes provide an early-rejection 403 layer.
    """
    serializer_class = LeaveApplicationDetailSerializer

    # ---- permissions per action ----
    def get_permissions(self):
        if self.action == "create":
            return [HasApplicantProfile()]
        if self.action == "cancel":
            return [IsAuthenticated(), IsApplicantOnly()]
        if self.action in ("approve", "reject"):
            return [IsAuthenticated(), CanActOnLeaveStage()]
        if self.action in ("retrieve",):
            return [IsAuthenticated(), CanViewLeave()]
        # list / others
        return [IsAuthenticated()]

    # ---- list visibility ----
    def get_queryset(self):
        qs = (
            LeaveApplication.objects
            .select_related("applicant", "leave_type")
            .prefetch_related("approval_logs")
            .order_by("-submitted_at")
        )

        user = getattr(self.request, "user", None)
        if user is None or not user.is_authenticated:
            return qs.none()

        # HR and admin see everything.
        if _is_hr(user) or _is_admin(user):
            return qs

        own_profile_ids = list(
            Profile.objects.filter(staffFK=user).values_list("pk", flat=True)
        )

        # Approver scope = (the user themself) + (people whose role they hold via delegation).
        approver_user_ids = [user.pk] + _active_delegators_for(user)

        manager_route_profile_ids = list(
            LeaveApprovalRoute.objects
            .filter(manager_id__in=approver_user_ids)
            .values_list("profile_id", flat=True)
        )
        clevel_route_profile_ids = list(
            LeaveApprovalRoute.objects
            .filter(clevel_id__in=approver_user_ids)
            .values_list("profile_id", flat=True)
        )

        return qs.filter(
            Q(applicant_id__in=own_profile_ids)
            | Q(applicant_id__in=manager_route_profile_ids)
            | Q(applicant_id__in=clevel_route_profile_ids)
        ).distinct()

    # ---- create / submit ----
    def create(self, request, *args, **kwargs):
        s = LeaveSubmitSerializer(data=request.data)
        s.is_valid(raise_exception=True)

        actor_staff = request.user
        applicant = Profile.objects.filter(staffFK=actor_staff).first()
        if applicant is None:
            raise NotFound("No profile linked to this user.")

        try:
            leave_type = LeaveType.objects.get(pk=s.validated_data["leave_type_id"])
        except LeaveType.DoesNotExist:
            raise ValidationError({"leave_type_id": "Unknown leave type."})

        application = LeaveApplicationService.submit(
            applicant=applicant,
            leave_type=leave_type,
            start_date=s.validated_data["start_date"],
            end_date=s.validated_data["end_date"],
            total_days=s.validated_data["total_days"],
            reason=s.validated_data["reason"],
            attachment=s.validated_data.get("attachment"),
            actor_staff=actor_staff,
        )
        return Response(
            LeaveApplicationDetailSerializer(application).data,
            status=status.HTTP_201_CREATED,
        )

    # ---- transitions ----
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        application = self.get_object()  # runs CanActOnLeaveStage on the object
        s = LeaveActionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        application = LeaveApplicationService.approve(
            application_id=application.pk,
            actor=request.user,
            comment=s.validated_data.get("comment", ""),
        )
        return Response(LeaveApplicationDetailSerializer(application).data)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        application = self.get_object()
        s = LeaveActionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        reason = s.validated_data.get("rejection_reason", "")
        if not reason.strip():
            raise ValidationError({"rejection_reason": "This field is required."})
        application = LeaveApplicationService.reject(
            application_id=application.pk,
            actor=request.user,
            reason=reason,
        )
        return Response(LeaveApplicationDetailSerializer(application).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        application = self.get_object()
        application = LeaveApplicationService.cancel(
            application_id=application.pk,
            actor_staff=request.user,
        )
        return Response(LeaveApplicationDetailSerializer(application).data)
