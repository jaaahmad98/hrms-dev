"""DRF serializers for the leaves app."""
from rest_framework import serializers

from .models import (
    LeaveApplication,
    LeaveApprovalLog,
    LeaveApprovalRoute,
    LeaveBalance,
    LeaveDelegation,
    LeaveType,
)


class LeaveTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeaveType
        fields = [
            "id", "name", "code", "requires_attachment",
            "max_days_per_year", "is_active",
        ]


class LeaveBalanceSerializer(serializers.ModelSerializer):
    available_days = serializers.DecimalField(
        max_digits=5, decimal_places=1, read_only=True,
    )
    leave_type = LeaveTypeSerializer(read_only=True)

    class Meta:
        model = LeaveBalance
        fields = [
            "id", "profile", "leave_type", "year",
            "entitled_days", "carry_forward_days",
            "used_days", "held_days", "available_days",
        ]


class LeaveDelegationSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeaveDelegation
        fields = [
            "id", "delegator", "delegate", "role_scope",
            "start_at", "end_at", "reason", "is_active", "created_at",
        ]
        read_only_fields = ["created_at"]


class LeaveApprovalRouteSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeaveApprovalRoute
        fields = ["id", "profile", "manager", "clevel"]


class LeaveApprovalLogSerializer(serializers.ModelSerializer):
    acted_by_username = serializers.SerializerMethodField()
    on_behalf_of_username = serializers.SerializerMethodField()

    class Meta:
        model = LeaveApprovalLog
        fields = [
            "id", "stage", "role", "action",
            "acted_by", "acted_by_username",
            "on_behalf_of", "on_behalf_of_username",
            "comment", "is_system", "created_at",
        ]

    def get_acted_by_username(self, obj):
        return obj.acted_by.username if obj.acted_by else None

    def get_on_behalf_of_username(self, obj):
        return obj.on_behalf_of.username if obj.on_behalf_of else None


class LeaveApplicationDetailSerializer(serializers.ModelSerializer):
    leave_type = LeaveTypeSerializer(read_only=True)
    approval_logs = LeaveApprovalLogSerializer(many=True, read_only=True)

    class Meta:
        model = LeaveApplication
        fields = [
            "id", "applicant", "leave_type",
            "start_date", "end_date", "total_days", "reason",
            "attachment", "current_stage", "status",
            "submitted_at", "stage_entered_at", "finalized_at",
            "rejection_reason", "escalated",
            "approval_logs",
        ]
        read_only_fields = [
            "applicant", "current_stage", "status",
            "submitted_at", "stage_entered_at", "finalized_at",
            "rejection_reason", "escalated",
        ]


class LeaveSubmitSerializer(serializers.Serializer):
    """Used for the create endpoint; service layer does the heavy lifting."""
    leave_type_id = serializers.IntegerField()
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    total_days = serializers.DecimalField(max_digits=5, decimal_places=1)
    reason = serializers.CharField()
    attachment = serializers.FileField(required=False, allow_null=True)

    def validate(self, attrs):
        if attrs["end_date"] < attrs["start_date"]:
            raise serializers.ValidationError(
                "end_date cannot be before start_date"
            )
        if attrs["total_days"] <= 0:
            raise serializers.ValidationError("total_days must be > 0")
        return attrs


class LeaveActionSerializer(serializers.Serializer):
    """Body for /approve/ and /reject/."""
    comment = serializers.CharField(required=False, allow_blank=True)
    rejection_reason = serializers.CharField(required=False, allow_blank=True)
