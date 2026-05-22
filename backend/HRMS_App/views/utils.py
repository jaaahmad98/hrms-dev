from rest_framework.response import Response
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from django.utils import timezone
from datetime import datetime, timedelta, date
from decimal import Decimal
from django.db.models import Q
from django.conf import settings
from django.core.exceptions import ValidationError
import math
import uuid
import boto3

from ..models import (
    Company, Location, StaffShift, Staff, Profile, Department,
    Leave_Balance, Position, Position_Leave_Entitlement, Leave_Type,
    Leave_Request, LeaveSignatureStatus, LeaveSignatureAudit, LeaveSignatureAuditAction
)


class CustomPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response_custom(self, data, data_key="data", total_key="total_records", extra_data=None):
        pagination_data = {
            "current_page": self.page.number,
            "page_size": self.page.paginator.per_page,
            total_key: self.page.paginator.count,
            "total_pages": self.page.paginator.num_pages,
            "has_next": self.page.has_next(),
            "has_previous": self.page.has_previous(),
            "next_page": self.page.next_page_number() if self.page.has_next() else None,
            "previous_page": self.page.previous_page_number() if self.page.has_previous() else None
        }
        
        response_data = {
            "success": True,
            "pagination": pagination_data
        }
        
        if extra_data:
            response_data.update(extra_data)
            
        response_data[data_key] = data
        return Response(response_data, status=status.HTTP_200_OK)


def format_company_address(company):
    """
    Helper function to format company address by combining address fields
    """
    address_parts = []
    if company.company_address1:
        address_parts.append(company.company_address1)
    if company.company_address2:
        address_parts.append(company.company_address2)
    if company.company_address3:
        address_parts.append(company.company_address3)
    
    return ", ".join(address_parts) if address_parts else "No address provided"


def format_location_address(location):
    """Combine Location address lines for API payloads."""
    if not location:
        return ""
    parts = []
    for field in (location.address1, location.address2, location.address3):
        if field:
            parts.append(str(field).strip())
    return ", ".join(parts) if parts else ""


def get_active_staff_shift_for_date(staff, on_date):
    """
    StaffShift that applies on a calendar date: started on/before date,
    not deleted, active shift template, and either no end (ongoing) or end >= date.
    """
    if on_date is None:
        on_date = timezone.now().date()
    return (
        StaffShift.objects.filter(
            staffFK=staff,
            start_date__lte=on_date,
            is_deleted=False,
            shiftFK__is_active=True,
        )
        .filter(Q(end_date__gte=on_date) | Q(end_date__isnull=True))
        .select_related("shiftFK", "locationFK")
        .order_by("-start_date", "-id")
        .first()
    )


def haversine_distance_meters(lat1, lon1, lat2, lon2):
    """Great-circle distance in meters."""
    R = 6371000.0
    phi1 = math.radians(float(lat1))
    phi2 = math.radians(float(lat2))
    dphi = math.radians(float(lat2) - float(lat1))
    dlambda = math.radians(float(lon2) - float(lon1))
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    a = min(1.0, max(0.0, a))
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


def validate_clock_geo_for_location(latitude, longitude, location):
    """
    Returns (True, None) if within radius, else (False, error_message).
    """
    if location is None:
        return False, "Work location is not configured for your shift. Please contact HR."
    try:
        lat_f = float(latitude)
        lon_f = float(longitude)
    except (TypeError, ValueError):
        return False, "Invalid coordinates submitted."
    dist = haversine_distance_meters(
        lat_f, lon_f, float(location.latitude), float(location.longitude)
    )
    radius_m = int(location.radius) if location.radius is not None else 0
    if dist > radius_m:
        return False, (
            f"You are approximately {int(dist)}m from {location.location_name}; "
            f"must be within {radius_m}m to clock in or out."
        )
    return True, None


def sync_leave_balances_from_position(profile, position, year=None, force_update_entitled_days=False):
    """
    Helper function to sync leave balances from Position_Leave_Entitlement to Leave_Balance.
    """
    from datetime import date
    
    if year is None:
        year = date.today().year
    
    if isinstance(position, int):
        try:
            position_obj = Position.objects.get(pk=position)
        except Position.DoesNotExist:
            return []
    elif isinstance(position, str):
        try:
            company = profile.departmentFK.companyFK if profile.departmentFK else None
            position_obj = Position.objects.get(position_name=position, companyFK=company)
        except Position.DoesNotExist:
            try:
                position_obj = Position.objects.get(position_name=position)
            except Position.DoesNotExist:
                return []
    else:
        position_obj = position
    
    entitlements = Position_Leave_Entitlement.objects.filter(position_id=position_obj)
    
    created_balances = []
    for entitlement in entitlements:
        leave_balance, created = Leave_Balance.objects.get_or_create(
            profileFK=profile,
            leave_type_id=entitlement.leave_type_id,
            year=year,
            defaults={
                "carry_forward_days": 0.0,
                "entitled_days": entitlement.entitled_days,
                "used_days": 0.0,
            },
        )
        
        if not created and force_update_entitled_days:
            if leave_balance.entitled_days != entitlement.entitled_days:
                leave_balance.entitled_days = entitlement.entitled_days
                leave_balance.save()
        
        created_balances.append({
            "leave_type": entitlement.leave_type_id.leave_name,
            "entitled_days": entitlement.entitled_days,
            "created": created,
            "updated": not created and force_update_entitled_days
        })
    
    return created_balances


def get_company_info(company):
    """
    Helper function to get formatted company information
    """
    return {
        "id": company.id,
        "name": company.company_name,
        "address": format_company_address(company),
        "phone": company.company_phone,
        "email": company.company_email,
        "address1": company.company_address1,
        "address2": company.company_address2,
        "address3": company.company_address3
    }


def get_hr_company(user):
    """
    Helper function to retrieve the company associated with an HR user's profile.
    """
    try:
        hr_profile = Profile.objects.get(staffFK=user)
        return hr_profile.departmentFK.companyFK, None
    except Profile.DoesNotExist:
        return None, Response({
            "success": False,
            "error": "HR profile not found. Please create a profile first."
        }, status=status.HTTP_404_NOT_FOUND)


SIGNED_FORM_MAX_BYTES = 5 * 1024 * 1024
SIGNED_FORM_ALLOWED_MIME = {
    "application/pdf",
    "image/jpeg",
    "image/png"
}


def _can_user_access_leave_request(user, leave_request):
    if not user or not getattr(user, "is_authenticated", False):
        return False
    role = getattr(getattr(user, "roleFk", None), "role_name", "")
    if role and role.lower() in ["admin", "hr"]:
        return True
    staff = getattr(leave_request.profileFK, "staffFK", None)
    return staff and staff.id == user.id


def record_signature_audit(leave_request, action, actor=None, description=None, metadata=None):
    if not leave_request:
        return
    LeaveSignatureAudit.objects.create(
        leave_request=leave_request,
        actor=actor if isinstance(actor, Staff) else None,
        action=action,
        description=description,
        metadata=metadata or {}
    )


def _generate_presigned_form_url(key):
    bucket = getattr(settings, "AWS_STORAGE_BUCKET_NAME", None)
    if not bucket or not key:
        return None
    try:
        session = boto3.session.Session()
        client = session.client(
            "s3",
            region_name=getattr(settings, "AWS_S3_REGION_NAME", None),
            config=None
        )
        return client.generate_presigned_url(
            ClientMethod="get_object",
            Params={"Bucket": bucket, "Key": key},
            ExpiresIn=getattr(settings, "SIGNED_FORM_URL_EXPIRY_SECONDS", 900)
        )
    except Exception:
        return None


def _current_signed_form_url(leave_request):
    if leave_request and leave_request.signed_form_key:
        url = _generate_presigned_form_url(leave_request.signed_form_key)
        if url:
            return url
    if leave_request and leave_request.scanned_form:
        try:
            return leave_request.scanned_form.url
        except Exception:
            return None
    return None


def _save_signed_form(leave_request, uploaded_file, actor=None):
    if not uploaded_file:
        raise ValidationError("signed_form file is required.")
    if uploaded_file.size > SIGNED_FORM_MAX_BYTES:
        raise ValidationError("Signed form must be smaller than 5 MB.")
    content_type = uploaded_file.content_type or ""
    if content_type not in SIGNED_FORM_ALLOWED_MIME:
        raise ValidationError("Only PDF, JPEG, or PNG files are allowed.")

    storage_name = f"signed_forms/{leave_request.request_id}/{uuid.uuid4().hex}_{uploaded_file.name}"
    leave_request.scanned_form.save(storage_name, uploaded_file, save=False)
    leave_request.signed_form_key = leave_request.scanned_form.name
    leave_request.signature_status = LeaveSignatureStatus.UPLOADED
    leave_request.signature_uploaded_at = timezone.now()
    if not leave_request.uploaded_proof_at:
        leave_request.uploaded_proof_at = timezone.now()
    leave_request.save(update_fields=[
        "scanned_form",
        "signed_form_key",
        "signature_status",
        "signature_uploaded_at",
        "uploaded_proof_at"
    ])

    record_signature_audit(
        leave_request,
        LeaveSignatureAuditAction.SIGNED_FORM_UPLOADED,
        actor=actor,
        metadata={
            "filename": uploaded_file.name,
            "content_type": content_type,
            "size_bytes": uploaded_file.size
        }
    )

    return {
        "file_url": _current_signed_form_url(leave_request),
        "signature_status": leave_request.signature_status,
        "signature_uploaded_at": leave_request.signature_uploaded_at
    }


def get_position_entitlements_mapped(position):
    """
    Helper function to get all entitlements for a position and map them by leave_type_id.
    """
    entitlements = Position_Leave_Entitlement.objects.filter(
        position_id=position
    ).select_related('leave_type_id')
    
    entitlement_map = {}
    for entitlement in entitlements:
        leave_type_id = entitlement.leave_type_id.leave_type_id
        entitlement_map[leave_type_id] = float(entitlement.entitled_days)
    
    return entitlement_map


def get_leave_type_ids():
    """
    Helper function to get leave type IDs for common leave types.
    """
    leave_types = Leave_Type.objects.all()
    leave_type_map = {}
    for lt in leave_types:
        leave_type_map[lt.leave_name.lower()] = lt.leave_type_id
    return leave_type_map


STANDARD_LEAVE_TYPE_NAMES = {
    'annual leave': 'Annual Leave',
    'medical leave': 'Medical Leave',
    'compassionate leave': 'Compassionate Leave',
}


def resolve_standard_leave_type_id(kind: str):
    """Resolve standard leave type IDs, creating missing types when needed."""
    canonical_name = STANDARD_LEAVE_TYPE_NAMES.get(kind)
    if not canonical_name:
        return None

    leave_type_map = get_leave_type_ids()
    if kind in leave_type_map:
        return leave_type_map[kind]

    leave_type = Leave_Type.objects.filter(leave_name__iexact=canonical_name).first()
    if leave_type:
        return leave_type.leave_type_id

    token = kind.split()[0]
    leave_type = (
        Leave_Type.objects.filter(leave_name__icontains=token)
        .exclude(leave_name__iexact='Emergency Leave')
        .order_by('leave_type_id')
        .first()
    )
    if leave_type:
        return leave_type.leave_type_id

    leave_type, _ = Leave_Type.objects.get_or_create(leave_name=canonical_name)
    return leave_type.leave_type_id


def get_standard_leave_type_ids():
    return {
        kind: resolve_standard_leave_type_id(kind)
        for kind in STANDARD_LEAVE_TYPE_NAMES
    }


def build_position_entitlements_from_fields(annual_leave, medical_leave, compassionate_leave):
    leave_type_map = get_standard_leave_type_ids()
    entitlements = []
    for kind, value in (
        ('annual leave', annual_leave),
        ('medical leave', medical_leave),
        ('compassionate leave', compassionate_leave),
    ):
        if value is None:
            continue
        leave_type_id = leave_type_map.get(kind)
        if leave_type_id is None:
            continue
        entitlements.append({
            'leave_type_id': leave_type_id,
            'entitled_days': float(value) if value >= 0 else 0.0,
        })
    return entitlements


def save_position_entitlements(position, entitlements):
    saved = []
    for entitlement_data in entitlements:
        leave_type_id = entitlement_data.get('leave_type_id')
        entitled_days = entitlement_data.get('entitled_days')
        if leave_type_id is None or entitled_days is None:
            continue
        try:
            leave_type = Leave_Type.objects.get(pk=leave_type_id)
        except Leave_Type.DoesNotExist:
            continue
        Position_Leave_Entitlement.objects.update_or_create(
            position_id=position,
            leave_type_id=leave_type,
            defaults={'entitled_days': entitled_days},
        )
        saved.append({
            'leave_type': leave_type.leave_name,
            'entitled_days': float(entitled_days),
        })
    return saved


def get_position_leave_summary(position):
    entitlement_map = get_position_entitlements_mapped(position)
    leave_type_map = get_standard_leave_type_ids()

    def _days(kind):
        leave_type_id = leave_type_map.get(kind)
        if not leave_type_id:
            return 0.0
        return entitlement_map.get(leave_type_id, 0.0)

    return {
        'annual_leave': _days('annual leave'),
        'medical_leave': _days('medical leave'),
        'compassionate_leave': _days('compassionate leave'),
    }


def _get_leave_request_queryset_for_user(user, company_id=None):
    """
    Helper to build the leave request queryset respecting user role.
    """
    base_queryset = Leave_Request.objects.filter(is_deleted=False)
    role = (getattr(getattr(user, "roleFk", None), "role_name", "") or "").lower()

    if role == "admin":
        if company_id is not None:
            base_queryset = base_queryset.filter(profileFK__departmentFK__companyFK_id=company_id)
        return base_queryset

    if role == "hr":
        try:
            hr_profile = Profile.objects.select_related("departmentFK__companyFK").get(staffFK=user)
        except Profile.DoesNotExist:
            return None
        hr_company = hr_profile.departmentFK.companyFK
        return base_queryset.filter(profileFK__departmentFK__companyFK=hr_company)

    return None