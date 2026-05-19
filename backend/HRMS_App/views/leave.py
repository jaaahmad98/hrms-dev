from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser
from django.utils import timezone
from datetime import datetime, date
from decimal import Decimal
from django.db import transaction
from django.db.models import Sum
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.core.exceptions import ValidationError

from ..models import (
    Staff, Profile, Leave_Request, Leave_Type, Leave_Balance, Position,
    LeaveSignatureStatus, LeaveSignatureAudit, LeaveSignatureAuditAction,
    Position_Leave_Entitlement
)

# Try importing specific serializers, fallback to wildcard if they are dynamically injected
try:
    from ..serializers import (
        LeaveRequestSerializer, LeaveBalanceSerializer,
        AdminDashboardSerializer, OnLeaveTodaySerializer
    )
except ImportError:
    from ..serializers import *

from ..permission import IsAdminOrHR
from .utils import (
    _can_user_access_leave_request,
    record_signature_audit,
    _save_signed_form,
    _current_signed_form_url,
    _get_leave_request_queryset_for_user
)


# -------------------------------
# Leave Application Views
# -------------------------------

@api_view(['POST'])
def apply_leave_request(request, staff_id):
    try:
        # Validate staff exists
        try:
            staff = Staff.objects.get(pk=staff_id)
        except Staff.DoesNotExist:
            return Response({"error": "Staff not found."}, status=status.HTTP_404_NOT_FOUND)

        # Get profile for the staff member
        try:
            profile = Profile.objects.get(staffFK=staff)
        except Profile.DoesNotExist:
            return Response({"error": "Profile not found for this staff member. Please create a profile first."}, status=status.HTTP_404_NOT_FOUND)

        # Pass request.data into serializer
        serializer = LeaveRequestSerializer(data=request.data)

        if serializer.is_valid():
            # Save the leave request first
            leave_request = serializer.save()
            record_signature_audit(
                leave_request,
                LeaveSignatureAuditAction.REQUEST_SUBMITTED,
                actor=staff,
                metadata={
                    "created_via": "digital_form",
                    "signature_status": leave_request.signature_status
                }
            )
            
            # Emergency Leave Detection Logic (Backdated + last-minute Annual Leave)
            # Policy:
            # - Backdated (start_date <= server_today) => Emergency Leave (EL)
            # - Existing rule retained: Annual Leave applied < 2 days before start_date => Emergency Leave (EL)
            # Note: emergency_count is incremented/decremented at APPROVAL time (not submission) to avoid drift.
            from datetime import date

            server_today = date.today()
            is_backdated = leave_request.start_date <= server_today

            # Get Annual Leave type (prefer historical ID=2, fallback to name)
            annual_leave_type = None
            try:
                annual_leave_type = Leave_Type.objects.get(leave_type_id=2)
            except Leave_Type.DoesNotExist:
                annual_leave_type = Leave_Type.objects.filter(leave_name__iexact="Annual Leave").order_by("leave_type_id").first()

            is_last_minute_annual = False
            if annual_leave_type and leave_request.leave_type_id == annual_leave_type:
                days_before = (leave_request.start_date - leave_request.created_at).days
                is_last_minute_annual = days_before < 2

            if is_backdated or is_last_minute_annual:
                # Ensure Emergency Leave type exists (system-assigned only)
                emergency_leave_type = Leave_Type.objects.filter(leave_name__iexact="Emergency Leave").order_by("leave_type_id").first()
                if not emergency_leave_type:
                    emergency_leave_type = Leave_Type.objects.create(leave_name="Emergency Leave")

                if not leave_request.original_leave_type_id:
                    leave_request.original_leave_type_id = leave_request.leave_type_id

                leave_request.is_emergency = True
                leave_request.leave_type_id = emergency_leave_type
                leave_request.save(update_fields=["is_emergency", "original_leave_type_id", "leave_type_id"])

            # Return the updated leave request
            response_data = LeaveRequestSerializer(leave_request).data
            
            # Add additional message if it was converted to emergency
            message = "Leave request submitted successfully."
            if leave_request.is_emergency:
                if leave_request.start_date <= date.today():
                    message += " Note: Your leave has been classified as Emergency Leave because it starts today or earlier. It will be deducted from your Annual Leave balance upon approval."
                else:
                    message += " Note: Your leave has been classified as Emergency Leave because it was applied less than 2 days before the start date. It will still be deducted from your Annual Leave balance upon approval."

            return Response({
                "message": message,
                "leave_request": response_data,
                "is_emergency": leave_request.is_emergency,
            }, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['DELETE'])
def delete_leave_request(request, request_id):
    """
    Soft delete a leave application (only if status is Pending or Rejected)
    This will hide the record from Manage Leave Request but keep it in Admin Leave History
    for audit purposes.
    """
    try:
        # Get the leave request
        try:
            leave_request = Leave_Request.objects.get(request_id=request_id)
        except Leave_Request.DoesNotExist:
            return Response({"error": "Leave request not found."}, status=status.HTTP_404_NOT_FOUND)
        
        # Check if leave is already approved
        if leave_request.status == 'Approved':
            return Response(
                {"error": "Cannot delete approved leave applications."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check if already soft deleted
        if leave_request.is_deleted:
            return Response(
                {"error": "Leave request is already deleted."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Store info for response
        leave_type = leave_request.leave_type_id.leave_name if leave_request.leave_type_id else "Leave"
        status_before_delete = leave_request.status
        
        # Soft delete the leave request
        leave_request.is_deleted = True
        leave_request.save()
        
        return Response({
            "message": f"{leave_type} leave request deleted successfully.",
            "deleted_status": status_before_delete
        }, status=status.HTTP_200_OK)
    
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_leave_printed(request, request_id):
    try:
        leave_request = Leave_Request.objects.get(request_id=request_id)
        if not _can_user_access_leave_request(request.user, leave_request):
            return Response({"error": "You do not have permission to mark this leave request."}, status=status.HTTP_403_FORBIDDEN)
        if leave_request.printed_form_at:
            return Response({"message": "Print step already recorded."}, status=status.HTTP_200_OK)

        leave_request.printed_form_at = timezone.now()
        leave_request.save(update_fields=['printed_form_at'])

        record_signature_audit(
            leave_request,
            LeaveSignatureAuditAction.FORM_DOWNLOADED,
            actor=request.user if request.user.is_authenticated else None,
            metadata={"request_id": leave_request.request_id}
        )

        return Response({"message": "Print step recorded."}, status=status.HTTP_200_OK)

    except Leave_Request.DoesNotExist:
        return Response({"error": "Leave request not found."}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def update_leave_request(request, request_id):
    """
    Update a leave application (only if status is Pending or Rejected)
    """
    try:
        # Get the leave request
        try:
            leave_request = Leave_Request.objects.get(request_id=request_id)
        except Leave_Request.DoesNotExist:
            return Response({"error": "Leave request not found."}, status=status.HTTP_404_NOT_FOUND)
        
        # Check if leave is already approved
        if leave_request.status == 'Approved':
            return Response(
                {"error": "Cannot update approved leave applications."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Update the leave request
        serializer = LeaveRequestSerializer(leave_request, data=request.data, partial=True)
        
        if serializer.is_valid():
            updated_leave = serializer.save()
            return Response({
                "message": "Leave request updated successfully.",
                "leave_request": LeaveRequestSerializer(updated_leave).data
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def update_leave_status(request, request_id):
    try:
        leave_request = Leave_Request.objects.get(request_id=request_id)
        new_status = request.data.get('status')
        approved_by_id = request.data.get('approved_by')
        old_status = leave_request.status
        waive_signature_flag = str(request.data.get('waive_signature', '')).lower() in ['true', '1', 'yes']

        if new_status == old_status:
            return Response({"message": f"Leave request already {new_status}."}, status=200)

        days = Decimal(leave_request.total_days)

        # Get profile from leave request
        profile = leave_request.profileFK

        # Annual Leave type (for emergency/backdated deductions)
        annual_leave_type = None
        try:
            annual_leave_type = Leave_Type.objects.get(leave_type_id=2)
        except Leave_Type.DoesNotExist:
            annual_leave_type = Leave_Type.objects.filter(leave_name__iexact="Annual Leave").order_by("leave_type_id").first()

        # Approve logic
        if new_status == 'Approved':
            if not leave_request.signed_form_key and not waive_signature_flag:
                return Response({"error": "Signed form must be uploaded before approval or explicitly waived."}, status=400)

            # Check if this is Unpaid Leave - skip balance validation
            is_unpaid_leave = leave_request.leave_type_id.leave_name == "Unpaid Leave"
            
            if not is_unpaid_leave:
                deduction_leave_type = leave_request.leave_type_id
                if leave_request.is_emergency:
                    # Backdated/EL policy: always deduct emergency leaves from Annual Leave
                    if not annual_leave_type:
                        return Response({"error": "Annual Leave type not configured."}, status=400)
                    deduction_leave_type = annual_leave_type
                
                try:
                    balance = Leave_Balance.objects.get(
                        profileFK=profile,
                        leave_type_id=deduction_leave_type,
                        year=leave_request.start_date.year
                    )
                    total_entitlement = balance.carry_forward_days + balance.entitled_days
                    remaining_days = total_entitlement - balance.used_days

                    if remaining_days < days:
                        return Response({"error": "Insufficient leave balance."}, status=400)
                except Leave_Balance.DoesNotExist:
                    return Response({"error": "Leave balance record not found for this leave type."}, status=400)

            # Skip balance deduction for Unpaid Leave
            if old_status != 'Approved' and not is_unpaid_leave:
                with transaction.atomic():
                    balance = Leave_Balance.objects.select_for_update().get(
                        profileFK=profile,
                        leave_type_id=deduction_leave_type,
                        year=leave_request.start_date.year
                    )
                    # Deduction logic: carry_forward_days are deducted FIRST, then entitled_days
                    # This is tracked implicitly via used_days:
                    # - If carry_forward_days >= (used_days + requested_days), all comes from carry_forward
                    # - Otherwise, excess comes from entitled_days
                    used_before = balance.used_days
                    cf_available = max(balance.carry_forward_days - used_before, 0)
                    use_from_cf = min(days, cf_available)
                    use_from_entitled = max(days - use_from_cf, 0)

                    # Increase used_days - this implicitly deducts from carry_forward first, then entitled_days
                    balance.used_days = used_before + days
                    if leave_request.is_emergency:
                        # Track emergency usage on Annual Leave balance (aligned with used_days lifecycle)
                        balance.emergency_count += int(days)
                    balance.save()

            # Update signature status to reflect verification/waiver
            if waive_signature_flag:
                leave_request.signature_status = LeaveSignatureStatus.WAIVED
            elif leave_request.signature_status != LeaveSignatureStatus.VERIFIED:
                leave_request.signature_status = LeaveSignatureStatus.VERIFIED

            if not leave_request.status_finalized_at:
                leave_request.status_finalized_at = timezone.now()

        # Reject logic: restore balance if previously approved
        if new_status == 'Rejected' and old_status == 'Approved':
            # Check if this is Unpaid Leave - skip balance restoration
            is_unpaid_leave_reject = leave_request.leave_type_id.leave_name == "Unpaid Leave"
            
            if not is_unpaid_leave_reject:
                deduction_leave_type = leave_request.leave_type_id
                if leave_request.is_emergency:
                    if not annual_leave_type:
                        return Response({"error": "Annual Leave type not configured."}, status=400)
                    deduction_leave_type = annual_leave_type
                
                try:
                    balance = Leave_Balance.objects.get(
                        profileFK=profile,
                        leave_type_id=deduction_leave_type,
                        year=leave_request.start_date.year
                    )
                    balance.used_days -= days
                    
                    # If rejecting an emergency leave, also decrement emergency count BY TOTAL DAYS
                    if leave_request.is_emergency:
                        balance.emergency_count = max(0, balance.emergency_count - int(days))
                    
                    balance.save()
                except Leave_Balance.DoesNotExist:
                    pass  # No balance to restore

            if leave_request.signed_form_key:
                record_signature_audit(
                    leave_request,
                    LeaveSignatureAuditAction.SIGNED_FORM_REJECTED,
                    actor=request.user if request.user.is_authenticated else None,
                    description="Signed form rejected alongside leave decision.",
                    metadata={"status": new_status}
                )

        if new_status == 'Rejected':
            if leave_request.signature_status != LeaveSignatureStatus.AWAITING_UPLOAD:
                leave_request.signature_status = LeaveSignatureStatus.AWAITING_UPLOAD

            if not leave_request.status_finalized_at:
                leave_request.status_finalized_at = timezone.now()

        # Update leave request
        leave_request.status = new_status
        if approved_by_id:
            approver = Staff.objects.get(pk=approved_by_id)
            leave_request.approved_by = approver
        
        # Save remarks if provided
        remarks = request.data.get('remarks')
        if remarks is not None:
            leave_request.remarks = remarks
            
        leave_request.save()

        record_signature_audit(
            leave_request,
            LeaveSignatureAuditAction.DECISION_RECORDED,
            actor=request.user if request.user.is_authenticated else None,
            metadata={
                "status": new_status,
                "remarks": leave_request.remarks,
                "signature_status": leave_request.signature_status
            }
        )

        # Enrich response with deduction breakdown if approved
        if new_status == 'Approved':
            # Check if this is Unpaid Leave
            is_unpaid_for_response = leave_request.leave_type_id.leave_name == "Unpaid Leave"
            
            if not is_unpaid_for_response:
                deduction_leave_type = leave_request.leave_type_id
                if leave_request.is_emergency:
                    if not annual_leave_type:
                        return Response({"error": "Annual Leave type not configured."}, status=400)
                    deduction_leave_type = annual_leave_type
                
                try:
                    b = Leave_Balance.objects.get(
                        profileFK=profile,
                        leave_type_id=deduction_leave_type,
                        year=leave_request.start_date.year
                    )
                    used_from_cf = float(min(b.used_days, b.carry_forward_days))
                    used_from_entitled = float(max(b.used_days - b.carry_forward_days, 0))
                    
                    response_msg = f"Leave status updated to {new_status}."
                    if leave_request.is_emergency:
                        response_msg += " (Emergency Leave - deducted from Annual Leave balance)"
                    
                    return Response({
                        "message": response_msg,
                        "deduction": {
                            "used_from_carry_forward_total": used_from_cf,
                            "used_from_entitled_total": used_from_entitled,
                            "carry_forward_days": float(b.carry_forward_days),
                            "entitled_days": float(b.entitled_days),
                            "used_days_total": float(b.used_days),
                            "emergency_count": b.emergency_count if hasattr(b, 'emergency_count') else 0
                        }
                    }, status=200)
                except Leave_Balance.DoesNotExist:
                    pass  # Continue to generic response below
            
            # Response for Unpaid Leave or if balance not found
            response_msg = f"Leave status updated to {new_status}."
            if is_unpaid_for_response:
                response_msg += " (Unpaid Leave - no balance deducted)"
            elif leave_request.is_emergency:
                response_msg += " (Emergency Leave - deducted from Annual Leave balance)"
            
            return Response({"message": response_msg}, status=200)

        return Response({"message": f"Leave status updated to {new_status}."}, status=200)

    except Leave_Request.DoesNotExist:
        return Response({"error": "Leave request not found."}, status=404)
    except Leave_Balance.DoesNotExist:
        return Response({"error": "Leave balance not found."}, status=404)
    except Staff.DoesNotExist:
        return Response({"error": "Approver not found."}, status=404)
    except Exception as e:
        return Response({"error": str(e)}, status=500)


@api_view(["GET"])
def get_leave_balance(request, staff_id):
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found."}, status=status.HTTP_404_NOT_FOUND)

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found for this staff member."}, status=status.HTTP_404_NOT_FOUND)

    balances = Leave_Balance.objects.filter(profileFK=profile)
    serializer = LeaveBalanceSerializer(balances, many=True)

    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(['GET'])
def leave_type_list(request):
    """
    Get list of leave types. 
    If staff_id is provided, include remaining days for each leave type.
    
    Query params:
    - staff_id (optional): Staff ID to get remaining days
    - year (optional): Year for balance calculation (defaults to current year)
    """
    staff_id = request.GET.get('staff_id')
    year = request.GET.get('year', date.today().year)
    
    # Exclude "Emergency Leave" from the list - it's system-assigned only
    leave_types = Leave_Type.objects.exclude(leave_name="Emergency Leave").order_by('leave_type_id')
    
    formatted = []
    
    for leave_type in leave_types:
        leave_data = {
            "value": leave_type.leave_type_id,
            "label": leave_type.leave_name,
            "leave_name": leave_type.leave_name
        }
        
        # If staff_id is provided, calculate remaining days
        if staff_id:
            try:
                staff = Staff.objects.get(pk=staff_id)
                profile = Profile.objects.get(staffFK=staff)
                
                # Check if this is "Unpaid Leave" - no balance tracking needed
                if leave_type.leave_name == "Unpaid Leave":
                    leave_data["remaining_days"] = "Unlimited"
                    leave_data["display_label"] = f"{leave_type.leave_name} (Unlimited)"
                else:
                    # Get leave balance for this type
                    try:
                        balance = Leave_Balance.objects.get(
                            profileFK=profile,
                            leave_type_id=leave_type,
                            year=year
                        )
                        # Calculate total remaining days
                        total_balance = float((balance.carry_forward_days + balance.entitled_days) - balance.used_days)
                        leave_data["remaining_days"] = total_balance
                        leave_data["display_label"] = f"{leave_type.leave_name} (Remaining: {total_balance} days)"
                    except Leave_Balance.DoesNotExist:
                        # No balance record - assume 0 remaining
                        leave_data["remaining_days"] = 0
                        leave_data["display_label"] = f"{leave_type.leave_name} (Remaining: 0 days)"
                        
            except (Staff.DoesNotExist, Profile.DoesNotExist):
                # If staff/profile not found, just show leave type without balance
                leave_data["remaining_days"] = None
                leave_data["display_label"] = leave_type.leave_name
        else:
            # No staff_id provided - just return basic info
            leave_data["display_label"] = leave_type.leave_name
        
        formatted.append(leave_data)
    
    return Response(formatted)


@api_view(['GET'])
def get_staff_leave_balance(request, staff_id):
    """
    Get leave balance for a specific staff member
    """
    try:
        year = request.GET.get('year', date.today().year)
        staff = Staff.objects.get(pk=staff_id)
        
        # Get profile for the staff member
        try:
            profile = Profile.objects.get(staffFK=staff)
        except Profile.DoesNotExist:
            return Response({"error": "Profile not found for this staff member."}, status=status.HTTP_404_NOT_FOUND)
        
        balances = Leave_Balance.objects.filter(
            profileFK=profile, 
            year=year
        ).select_related('leave_type_id')
        
        serializer = LeaveBalanceSerializer(balances, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
        
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def rollover_leave_balances(request):
    from datetime import date
    current_year = date.today().year
    previous_year = current_year - 1

    prev_balances = Leave_Balance.objects.filter(year=previous_year)
    created_records = []

    for balance in prev_balances:
        carry_forward_days = max(0, balance.total_balance)
        leave_balance, created = Leave_Balance.objects.get_or_create(
            profileFK=balance.profileFK,
            leave_type_id=balance.leave_type_id,
            year=current_year,
            defaults={
                "carry_forward_days": carry_forward_days,
                "entitled_days": balance.entitled_days,
                "used_days": 0.0,
            }
        )
        created_records.append({
            "staff": balance.profileFK.staffFK.username if balance.profileFK.staffFK else "Unknown",
            "leave_type": balance.leave_type_id.leave_name,
            "carry_forward_days": carry_forward_days,
            "created": created
        })

    return Response({
        "message": f"Leave balances rolled over to {current_year}.",
        "created_balances": created_records
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
def set_carry_forward(request, staff_id):
    """
    Set or update carry forward days for each leave type for a staff.
    Auto-fill entitled days from Position_Leave_Entitlement.
    """
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({
            "error": "Profile not found for this staff member. Please create a profile first."
        }, status=status.HTTP_404_NOT_FOUND)

    # Check if profile has position assigned
    if not profile.position:
        return Response(
            {"error": "Staff has no position assigned."},
            status=status.HTTP_400_BAD_REQUEST
        )

    year = request.data.get("year")
    carry_forward_data = request.data.get("carry_forward_days", [])

    if not year or not carry_forward_data:
        return Response(
            {"error": "Both 'year' and 'carry_forward_days' are required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Get Position object from profile.position (which is a string)
    try:
        # Try to find Position by name (matching company if possible)
        company = profile.departmentFK.companyFK if profile.departmentFK else None
        if company:
            try:
                position = Position.objects.get(position_name=profile.position, companyFK=company)
            except Position.DoesNotExist:
                # Fallback: try without company filter
                try:
                    position = Position.objects.get(position_name=profile.position)
                except Position.DoesNotExist:
                    return Response({
                        "error": f"Position '{profile.position}' not found in Position table."
                    }, status=status.HTTP_400_BAD_REQUEST)
        else:
            try:
                position = Position.objects.get(position_name=profile.position)
            except Position.DoesNotExist:
                return Response({
                    "error": f"Position '{profile.position}' not found in Position table."
                }, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response({
            "error": f"Error finding position: {str(e)}"
        }, status=status.HTTP_400_BAD_REQUEST)

    updated = []
    for entry in carry_forward_data:
        leave_type_id = entry.get("leave_type_id")
        days = entry.get("days", 0.0)
        override_entitled_days = entry.get("entitled_days", None)

        try:
            leave_type = Leave_Type.objects.get(pk=leave_type_id)
        except Leave_Type.DoesNotExist:
            continue

        # Determine entitled days: use override if provided, otherwise pull from position entitlement
        if override_entitled_days is not None:
            try:
                entitlement = float(override_entitled_days)
            except (ValueError, TypeError):
                return Response({
                    "error": f"Invalid entitled_days for leave_type_id {leave_type_id}"
                }, status=status.HTTP_400_BAD_REQUEST)
        else:
            try:
                entitlement = Position_Leave_Entitlement.objects.get(
                    position_id=position,
                    leave_type_id=leave_type
                ).entitled_days
            except Position_Leave_Entitlement.DoesNotExist:
                entitlement = 0.0

        balance, created = Leave_Balance.objects.get_or_create(
            profileFK=profile,
            leave_type_id=leave_type,
            year=year,
            defaults={
                "carry_forward_days": days,
                "entitled_days": entitlement,
                "used_days": 0.0
            }
        )

        if not created:
            balance.carry_forward_days = days
            balance.entitled_days = entitlement
            balance.save()

        updated.append({
            "leave_type": leave_type.leave_name,
            "carry_forward_days": float(balance.carry_forward_days),
            "entitled_days": float(balance.entitled_days),
            "created": created
        })

    return Response({
        "message": "Carry forward + entitlement updated successfully.",
        "staff": staff.username,
        "year": year,
        "balances": updated
    }, status=status.HTTP_200_OK)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_own_pending_leave_request(request, request_id):
    """
    Permanently delete a pending leave request owned by the authenticated staff.
    """
    try:
        try:
            leave_request = Leave_Request.objects.select_related('profileFK__staffFK').get(request_id=request_id)
        except Leave_Request.DoesNotExist:
            return Response({"error": "Leave request not found."}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        if not isinstance(user, Staff):
            return Response({"error": "Authentication required as staff."}, status=status.HTTP_403_FORBIDDEN)

        if leave_request.profileFK.staffFK_id != user.id:
            return Response({"error": "You do not have permission to delete this leave request."}, status=status.HTTP_403_FORBIDDEN)

        if leave_request.status.lower() != "pending":
            return Response({"error": "Only pending leave requests can be deleted."}, status=status.HTTP_400_BAD_REQUEST)

        leave_request.delete()

        return Response({"message": "Leave request deleted successfully."}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["GET"])
def staff_leave_dashboard(request, staff_id):
    year = date.today().year

    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found for this staff member."}, status=status.HTTP_404_NOT_FOUND)

    # Get leave balances for the current year
    balances = Leave_Balance.objects.filter(profileFK=profile, year=year)

    # Recalculate used_days per leave type
    for balance in balances:
        total_approved = Leave_Request.objects.filter(
            profileFK=profile,
            leave_type_id=balance.leave_type_id,
            status='Approved',
            start_date__year=year
        ).aggregate(total=Sum('total_days'))['total'] or 0

        balance.used_days = total_approved
        balance.save()

    # Totals across all leave types
    totals = balances.aggregate(
        carry=Sum("carry_forward_days"),
        entitled=Sum("entitled_days"),
        used=Sum("used_days")
    )
    carry_forward_days = totals["carry"] or 0
    leave_entitled = totals["entitled"] or 0
    used_days = totals["used"] or 0

    total_entitlement = carry_forward_days + leave_entitled
    current_balance = leave_entitled - used_days
    total_balance = total_entitlement - used_days

    # Build balance_by_type dictionary
    balance_by_type = {}
    remaining_carry_forward_total = 0  # Track total remaining carry forward

    for b in balances:
        used = float(b.used_days)
        total_available = b.carry_forward_days + b.entitled_days
        remaining = float(total_available - b.used_days)
        
        # Calculate remaining carry forward for this leave type
        remaining_cf = float(max(b.carry_forward_days - b.used_days, 0))
        remaining_carry_forward_total += remaining_cf

        balance_payload = {
            "used": used,
            "remaining": remaining,
            "remaining_carry_forward": remaining_cf,
        }
        if b.leave_type_id.leave_name == "Annual Leave":
            balance_payload["emergency_count"] = (
                b.emergency_count if hasattr(b, 'emergency_count') else 0
            )

        balance_by_type[b.leave_type_id.leave_name] = balance_payload

    # Pending days applied
    days_applied = Leave_Request.objects.filter(
        profileFK=profile,
        status="Pending",
        start_date__year=year
    ).aggregate(total=Sum("total_days"))["total"] or 0

    # Used unpaid leave (approved only)
    unpaid_used_days = Leave_Request.objects.filter(
        profileFK=profile,
        status="Approved",
        leave_type_id__leave_name__iexact="Unpaid Leave",
        start_date__year=year
    ).aggregate(total=Sum("total_days"))["total"] or 0

    # Latest leave requests submitted today
    current_date = timezone.localdate()
    start_of_day = timezone.make_aware(datetime.combine(current_date, datetime.min.time()))
    end_of_day = timezone.make_aware(datetime.combine(current_date, datetime.max.time()))

    latest_requests = Leave_Request.objects.filter(
        profileFK=profile,
        created_at__gte=start_of_day,
        created_at__lte=end_of_day
    ).order_by("-created_at")
    
    latest_serialized = LeaveRequestSerializer(latest_requests, many=True).data

    # Debug info
    debug_info = {
        "profile_position": profile.position if profile.position else None,
        "has_position": bool(profile.position),
        "balance_count": balances.count(),
        "company": profile.departmentFK.companyFK.company_name if profile.departmentFK and profile.departmentFK.companyFK else None,
    }
    
    # If position exists, check if it has entitlements
    if profile.position:
        try:
            company = profile.departmentFK.companyFK if profile.departmentFK else None
            position = None
            if company:
                try:
                    position = Position.objects.get(position_name=profile.position, companyFK=company)
                except Position.DoesNotExist:
                    try:
                        position = Position.objects.get(position_name=profile.position)
                    except Position.DoesNotExist:
                        pass
            
            if position:
                entitlements_count = Position_Leave_Entitlement.objects.filter(position_id=position).count()
                debug_info["position_found"] = True
                debug_info["position_name"] = position.position_name
                debug_info["entitlements_count"] = entitlements_count
            else:
                debug_info["position_found"] = False
        except Exception as e:
            debug_info["position_check_error"] = str(e)

    data = {
        "staff_id": staff.id,
        "year": year,
        "carry_forward_days": float(remaining_carry_forward_total),
        "leave_entitled": float(leave_entitled),
        "total_entitlement": float(total_entitlement),
        "used_days": float(used_days),
        "current_balance": float(current_balance),
        "days_applied": float(days_applied),
        "total_balance": float(total_balance),
        "used_unpaid_leave": float(unpaid_used_days),
        "balance_by_type": balance_by_type,
        "latestRequests": latest_serialized,
        "debug": debug_info,
    }

    return Response(data, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def staff_leave_history(request, staff_id):
    try:
        # Ensure staff exists
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({"error": "Staff not found"}, status=status.HTTP_404_NOT_FOUND)

    if request.user.id != staff_id:
        return Response({"error": "Access denied."}, status=status.HTTP_403_FORBIDDEN)

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({"error": "Profile not found for this staff member."}, status=status.HTTP_404_NOT_FOUND)

    leave_requests = Leave_Request.objects.filter(profileFK=profile)

    status_filter_raw = request.query_params.get('status')
    if status_filter_raw:
        allowed = {"approved", "rejected", "pending"}
        requested = [s.strip().lower() for s in status_filter_raw.split(",") if s.strip()]
        requested = [s for s in requested if s in allowed]
        if requested:
            normalized = [s.capitalize() for s in requested]
            leave_requests = leave_requests.filter(status__in=normalized)

    year_param = request.query_params.get('year')
    month_param = request.query_params.get('month')
    year_value = None
    month_value = None

    if year_param:
        try:
            year_value = int(year_param)
        except (TypeError, ValueError):
            year_value = None

    if month_param:
        try:
            month_value = int(month_param)
        except (TypeError, ValueError):
            month_value = None

    if year_value:
        leave_requests = leave_requests.filter(created_at__year=year_value)
    if month_value and 1 <= month_value <= 12:
        leave_requests = leave_requests.filter(created_at__month=month_value)

    leave_requests = leave_requests.order_by("-created_at")

    serializer = LeaveRequestSerializer(leave_requests, many=True, context={'request': request})

    return Response({
        "staffId": staff_id,
        "staffName": profile.full_name if profile.full_name else staff.username,
        "leaveHistory": serializer.data,
        "total": leave_requests.count()
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def admin_leave_dashboard(request, staff_id):
    try:
        current_date = timezone.localdate()
        
        submitted_today = Leave_Request.objects.filter(created_at=current_date)
        starting_leave_today = Leave_Request.objects.filter(start_date=current_date)
        
        latest_requests = (submitted_today | starting_leave_today).distinct().order_by('-created_at')
        latest_serialized = AdminDashboardSerializer(latest_requests, many=True).data

        total_requests = Leave_Request.objects.count()
        total_pending = Leave_Request.objects.filter(status='Pending').count()
        total_approved = Leave_Request.objects.filter(status='Approved').count()
        total_rejected = Leave_Request.objects.filter(status='Rejected').count()

        current = timezone.localdate()

        on_leave_today = Leave_Request.objects.filter(
            status="Approved",
            start_date__lte=current,
            end_date__gte=current
        )
        on_leave_serialized = OnLeaveTodaySerializer(on_leave_today, many=True).data

        return Response({
            "staffId": staff_id,
            "latestRequests": latest_serialized,
            "totalRequests": total_requests,
            "totalPending": total_pending,
            "totalApproved": total_approved,
            "totalRejected": total_rejected,
            "onLeaveTodayCount": on_leave_today.count(),
            "onLeaveTodayNames": on_leave_serialized,
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
def on_leave_today(request, staff_id):
    try:
        current = timezone.localdate()

        on_leave_today = Leave_Request.objects.filter(
            status="Approved",
            start_date__lte=current,
            end_date__gte=current
        )

        serialized = OnLeaveTodaySerializer(on_leave_today, many=True).data
        names = [r.profileFK.full_name if r.profileFK.full_name else r.profileFK.staffFK.username for r in on_leave_today]

        return Response({
            "staffId": staff_id,
            "date": str(current),
            "onLeaveTodayCount": on_leave_today.count(),
            "onLeaveTodayNames": names,
            "onLeaveToday": serialized
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def manage_leave_request(request):
    try:
        status_filter = request.query_params.get('status', None)
        company_filter_raw = request.query_params.get('company_id')
        company_id = None
        if company_filter_raw:
            try:
                company_id = int(company_filter_raw)
            except (TypeError, ValueError):
                return Response({"error": "Invalid company_id provided."}, status=status.HTTP_400_BAD_REQUEST)

        leave_requests_qs = _get_leave_request_queryset_for_user(request.user, company_id)

        if leave_requests_qs is None:
            return Response({"error": "Profile not found or access denied for this role."}, status=status.HTTP_404_NOT_FOUND)

        if status_filter and status_filter.lower() in ['pending', 'approved', 'rejected']:
            leave_requests_qs = leave_requests_qs.filter(status__iexact=status_filter)

        leave_requests_qs = leave_requests_qs.order_by('-created_at')
        serializer = LeaveRequestSerializer(leave_requests_qs, many=True, context={'request': request})

        return Response({
            "leaveRequests": serializer.data,
            "total": leave_requests_qs.count(),
            "statusFilter": status_filter if status_filter else "all"
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def leave_request_counters(request):
    company_filter_raw = request.query_params.get('company_id')
    company_id = None
    if company_filter_raw:
        try:
            company_id = int(company_filter_raw)
        except (TypeError, ValueError):
            return Response({"error": "Invalid company_id provided."}, status=status.HTTP_400_BAD_REQUEST)

    queryset = _get_leave_request_queryset_for_user(request.user, company_id)

    if queryset is None:
        return Response({"error": "Profile not found or access denied for this role."}, status=status.HTTP_404_NOT_FOUND)

    pending_count = queryset.filter(status__iexact='pending').count()
    approved_count = queryset.filter(status__iexact='approved').count()
    rejected_count = queryset.filter(status__iexact='rejected').count()

    role = (getattr(getattr(request.user, "roleFk", None), "role_name", "") or "").lower()

    return Response({
        "pending": pending_count,
        "approved": approved_count,
        "rejected": rejected_count,
        "scope": {
            "role": role,
            "company_id": company_id if role == 'admin' else None
        }
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def today_leave_requests(request):
    company_filter_raw = request.query_params.get('company_id')
    company_id = None
    if company_filter_raw:
        try:
            company_id = int(company_filter_raw)
        except (TypeError, ValueError):
            return Response({"error": "Invalid company_id provided."}, status=status.HTTP_400_BAD_REQUEST)

    queryset = _get_leave_request_queryset_for_user(request.user, company_id)

    if queryset is None:
        return Response({"error": "Profile not found or access denied for this role."}, status=status.HTTP_404_NOT_FOUND)

    today = timezone.localdate()
    today_requests = queryset.filter(created_at=today).select_related(
        'profileFK__staffFK',
        'profileFK__departmentFK__companyFK',
        'leave_type_id'
    )

    serializer = LeaveRequestSerializer(today_requests, many=True, context={'request': request})

    return Response({
        "date": str(today),
        "count": today_requests.count(),
        "leaveRequests": serializer.data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def view_leave_requestform(request, request_id):
    try:
        leave_request = Leave_Request.objects.select_related("profileFK__staffFK", "leave_type_id").get(request_id=request_id)
        serializer = LeaveRequestSerializer(leave_request, context={'request': request})
        return Response(serializer.data, status=200)
    except Leave_Request.DoesNotExist:
        return Response({"error": "Leave request not found."}, status=404)


@api_view(['GET'])
def admin_leave_history(request, staff_id):
    try:
        leave_requests = Leave_Request.objects.all().order_by('-created_at')
        serializer = LeaveRequestSerializer(leave_requests, many=True)
        return Response({
            "leaveHistory": serializer.data,
            "total": leave_requests.count()
        }, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def upload_signed_form(request, request_id):
    leave_request = get_object_or_404(Leave_Request, request_id=request_id)

    if not _can_user_access_leave_request(request.user, leave_request):
        return Response({"error": "You do not have permission to upload for this request."}, status=status.HTTP_403_FORBIDDEN)

    uploaded_file = request.FILES.get('signed_form') or request.FILES.get('file')
    try:
        result = _save_signed_form(leave_request, uploaded_file, actor=request.user)
    except ValidationError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    return Response({
        "success": True,
        "message": "Signed form uploaded successfully",
        **result
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def upload_scanned_form(request):
    """Legacy endpoint retained for backward compatibility."""
    request_id = request.data.get('request_id') or request.POST.get('request_id')
    if not request_id:
        return Response({'error': 'Missing request_id'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        request_id = int(request_id)
    except ValueError:
        return Response({'error': 'Invalid request_id provided'}, status=status.HTTP_400_BAD_REQUEST)

    uploaded_file = request.FILES.get('scanned_form') or request.FILES.get('signed_form') or request.FILES.get('file')

    leave_request = get_object_or_404(Leave_Request, request_id=request_id)
    if not _can_user_access_leave_request(request.user, leave_request):
        return Response({"error": "You do not have permission to upload for this request."}, status=status.HTTP_403_FORBIDDEN)

    try:
        result = _save_signed_form(leave_request, uploaded_file, actor=request.user)
    except ValidationError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    return Response({
        "success": True,
        "message": "Signed form uploaded successfully",
        **result
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def get_scanned_form(request, request_id):
    """Get scanned form file info"""
    leave_request = get_object_or_404(Leave_Request, request_id=request_id)

    if request.user.is_authenticated and not _can_user_access_leave_request(request.user, leave_request):
        return JsonResponse({'error': 'You do not have permission to view this file.'}, status=403)

    if leave_request.signed_form_key or leave_request.scanned_form:
        return JsonResponse({
            'success': True,
            'file_url': _current_signed_form_url(leave_request),
            'file_name': leave_request.signed_form_key or (leave_request.scanned_form.name if leave_request.scanned_form else None),
            'signature_status': leave_request.signature_status,
            'uploaded_at': leave_request.signature_uploaded_at
        })

    return JsonResponse({
        'success': False,
        'message': 'No signed form found for this request'
    }, status=404)


@api_view(['DELETE'])
def delete_scanned_form(request, request_id):
    """Delete the scanned form for a specific leave request"""
    leave_request = get_object_or_404(Leave_Request, request_id=request_id)

    if request.user.is_authenticated and not _can_user_access_leave_request(request.user, leave_request):
        return JsonResponse({'error': 'You do not have permission to delete this file.'}, status=403)

    if not leave_request.scanned_form:
        return JsonResponse({'error': 'No signed form found to delete'}, status=404)

    leave_request.scanned_form.delete(save=False)
    leave_request.scanned_form = None
    leave_request.signed_form_key = None
    leave_request.signature_status = LeaveSignatureStatus.AWAITING_UPLOAD
    leave_request.signature_uploaded_at = None
    leave_request.save(update_fields=[
        "scanned_form",
        "signed_form_key",
        "signature_status",
        "signature_uploaded_at"
    ])

    record_signature_audit(
        leave_request,
        LeaveSignatureAuditAction.SIGNED_FORM_REJECTED,
        actor=request.user if request.user.is_authenticated else None,
        description="Signed form cleared from leave request."
    )

    return JsonResponse({'success': True, 'message': 'Signed form deleted successfully'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def leave_signature_audit_log(request, request_id):
    leave_request = get_object_or_404(Leave_Request, request_id=request_id)

    if not _can_user_access_leave_request(request.user, leave_request):
        return Response({"error": "You do not have permission to view this audit log."}, status=status.HTTP_403_FORBIDDEN)

    audits = leave_request.signature_audits.all()
    data = [{
        "id": audit.id,
        "action": audit.action,
        "description": audit.description,
        "metadata": audit.metadata,
        "actor": audit.actor.username if audit.actor else None,
        "created_at": audit.created_at
    } for audit in audits]

    return Response({
        "request_id": leave_request.request_id,
        "signature_status": leave_request.signature_status,
        "events": data
    }, status=status.HTTP_200_OK)