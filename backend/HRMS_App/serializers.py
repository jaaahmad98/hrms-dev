from rest_framework import serializers
from decimal import Decimal
from datetime import date
from .models import *



class StaffSerializer(serializers.ModelSerializer):
    class Meta:
        model = Staff
        fields = ['id', 'username', 'password', 'roleFk', 'device_info']
        extra_kwargs = {
            'password': {'write_only': True},
            'device_info': {'required': False, 'allow_null': True, 'allow_blank': True}
        }

    def create(self, validated_data):
        staff = Staff(**validated_data)
        staff.set_password(validated_data['password'])
        staff.save()
        return staff

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)  # Remove password if present
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)  # Hash the new password
        instance.save()
        return instance

class CompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = '__all__'


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = '__all__'


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = '__all__'
        extra_kwargs = {
            'staffFK': {'required': True},
            'departmentFK': {'required': True},
            'full_name': {'required': True},
            # All other fields are optional by default due to null=True, blank=True in model
        }


class SpouseInfoSerializer(serializers.ModelSerializer):
    class Meta:
        model = SpouseInfo
        fields = '__all__'


class EmergencyContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmergencyContact
        fields = '__all__'


class ChildInfoSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChildInfo
        fields = '__all__'


class EducationInfoSerializer(serializers.ModelSerializer):
    class Meta:
        model = EducationInfo
        fields = '__all__'


class WorkExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = WorkExperience
        fields = '__all__'


class CocurricularActivitySerializer(serializers.ModelSerializer):
    class Meta:
        model = cocurricularActivity
        fields = '__all__'


# -------------------------------
# Comprehensive Profile Serializers
# -------------------------------
class ProfileDetailSerializer(serializers.ModelSerializer):
    """Comprehensive profile serializer with all related information"""
    
    # Staff information
    staff_id = serializers.IntegerField(source='staffFK.id', read_only=True)
    staff_username = serializers.CharField(source='staffFK.username', read_only=True)
    
    # Department and company information
    department_info = serializers.SerializerMethodField()
    position_info = serializers.SerializerMethodField()
    
    # Related information
    spouse_info = serializers.SerializerMethodField()
    emergency_contacts = serializers.SerializerMethodField()
    children_info = serializers.SerializerMethodField()
    education_info = serializers.SerializerMethodField()
    work_experience = serializers.SerializerMethodField()
    cocurricular_activities = serializers.SerializerMethodField()
    
    class Meta:
        model = Profile
        fields = [
            'id', 'staff_id', 'staff_username', 'full_name', 'gender', 'position',
            'current_address1', 'current_address2', 'current_address3',
            'mailing_address1', 'mailing_address2', 'mailing_address3',
            'home_phone', 'phone_number', 'email', 'race', 'marital_status',
            'date_of_birth', 'place_of_birth', 'nationality', 'religion',
            'ic_number', 'kwsp_number', 'socso_number', 'father_name',
            'father_occupation', 'health_status', 'health_description',
            'date_of_joining', 'bank_name', 'bank_account_number',
            'department_info', 'position_info', 'spouse_info', 'emergency_contacts',
            'children_info', 'education_info', 'work_experience',
            'cocurricular_activities'
        ]
    
    def get_department_info(self, obj):
        """Get department and company information"""
        if obj.departmentFK:
            return {
                "department_id": obj.departmentFK.id,
                "department_name": obj.departmentFK.department_name,
                "department_location": obj.departmentFK.department_location,
                "company_id": obj.departmentFK.companyFK.id if obj.departmentFK.companyFK else None,
                "company_name": obj.departmentFK.companyFK.company_name if obj.departmentFK.companyFK else None
            }
        return None
    
    def get_position_info(self, obj):
        """Get position information with leave types and entitlement days"""
    
        if not obj.position and not obj.positionFK:
            return None

        try:
            company = obj.departmentFK.companyFK if obj.departmentFK else None
            position = obj.positionFK

            if not position and obj.position:
                position_query = Position.objects.filter(position_name=obj.position)
                if company:
                    position_query = position_query.filter(companyFK=company)
                position = position_query.first()

            if not position:
                return None

            year = date.today().year
            staff_balances = Leave_Balance.objects.filter(
                profileFK=obj,
                year=year
            ).select_related('leave_type_id')
            staff_entitlements = {
                balance.leave_type_id.leave_type_id: float(balance.entitled_days)
                for balance in staff_balances
            }

            entitlements = Position_Leave_Entitlement.objects.filter(
                position_id=position
            ).select_related('leave_type_id')

            leave_types = []
            included_leave_type_ids = set()

            for entitlement in entitlements:
                leave_type_id = entitlement.leave_type_id.leave_type_id
                position_default = float(entitlement.entitled_days)
                staff_value = staff_entitlements.get(leave_type_id)
                effective_days = staff_value if staff_value is not None else position_default

                leave_types.append({
                    "leave_type_id": leave_type_id,
                    "leave_name": entitlement.leave_type_id.leave_name,
                    "entitled_days": effective_days,
                    "position_default": position_default,
                    "staff_entitled_days": staff_value if staff_value is not None else position_default,
                    "effective_entitled_days": effective_days,
                    "is_overridden": staff_value is not None and staff_value != position_default,
                })
                included_leave_type_ids.add(leave_type_id)

            # Include staff-only entitlements (e.g., legacy custom leave types)
            for balance in staff_balances:
                leave_type_id = balance.leave_type_id.leave_type_id
                if leave_type_id in included_leave_type_ids:
                    continue

                staff_value = float(balance.entitled_days)
                leave_types.append({
                    "leave_type_id": leave_type_id,
                    "leave_name": balance.leave_type_id.leave_name,
                    "entitled_days": staff_value,
                    "position_default": 0.0,
                    "staff_entitled_days": staff_value,
                    "effective_entitled_days": staff_value,
                    "is_overridden": True,
                })

            return {
                "position_id": position.position_id,
                "position_name": position.position_name,
                "leave_types": leave_types
            }
        except Exception:
            # If any error occurs, return None
            return None
    
    def get_spouse_info(self, obj):
        """Get spouse information"""
        try:
            spouses = SpouseInfo.objects.filter(profileFK=obj)
            return SpouseInfoSerializer(spouses, many=True).data
        except:
            return []
    
    def get_emergency_contacts(self, obj):
        """Get emergency contacts"""
        try:
            contacts = EmergencyContact.objects.filter(profileFK=obj)
            return EmergencyContactSerializer(contacts, many=True).data
        except:
            return []
    
    def get_children_info(self, obj):
        """Get children information"""
        try:
            children = ChildInfo.objects.filter(profileFK=obj)
            return ChildInfoSerializer(children, many=True).data
        except:
            return []
    
    def get_education_info(self, obj):
        """Get education information"""
        try:
            education = EducationInfo.objects.filter(profileFK=obj)
            return EducationInfoSerializer(education, many=True).data
        except:
            return []
    
    def get_work_experience(self, obj):
        """Get work experience"""
        try:
            experience = WorkExperience.objects.filter(profileFK=obj)
            return WorkExperienceSerializer(experience, many=True).data
        except:
            return []
    
    def get_cocurricular_activities(self, obj):
        """Get cocurricular activities"""
        try:
            activities = cocurricularActivity.objects.filter(profileFK=obj)
            return CocurricularActivitySerializer(activities, many=True).data
        except:
            return []


class LocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = '__all__'




class ClockLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClockLog
        fields = '__all__'

class ShiftSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source='companyFK.company_name', read_only=True, allow_null=True)
    
    class Meta:
        model = Shift
        fields = ['id', 'shift_name', 'shift_type', 'start_hour', 'end_hour', 'grace_period_minutes', 'companyFK', 'company_name', 'is_active', 'is_deleted', 'description']

class StaffShiftSerializer(serializers.ModelSerializer):
    staff_username = serializers.CharField(source='staffFK.username', read_only=True)
    location_name = serializers.CharField(source='locationFK.location_name', read_only=True)
    shift_name = serializers.CharField(source='shiftFK.shift_name', read_only=True)
    company_name = serializers.CharField(source='locationFK.companyFK.company_name', read_only=True)
    
    class Meta:
        model = StaffShift
        fields = [
            'id', 'staffFK', 'staff_username', 'locationFK', 'location_name', 
            'shiftFK', 'shift_name', 'start_date', 
            'end_date', 'notes', 'company_name', 'is_deleted'
        ]


class CreateStaffShiftSerializer(serializers.ModelSerializer):
    """Serializer for creating new staff shift assignments"""
    
    class Meta:
        model = StaffShift
        fields = [
            'staffFK', 'locationFK', 'shiftFK', 
            'start_date', 'end_date', 'notes', 'is_deleted'
        ]
    
    def validate(self, data):
        """Custom validation for staff shift assignments"""
        # Check if staff already has assignment for this date at this location (excluding deleted ones)
        existing = StaffShift.objects.filter(
            staffFK=data['staffFK'],
            locationFK=data['locationFK'],
            start_date=data['start_date'],
            is_deleted=False
        ).first()
        
        if existing:
            raise serializers.ValidationError(
                "Staff already has a shift assignment for this date at this location"
            )
        
        return data


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ['id', 'role_name']


class OvertimeSerializer(serializers.ModelSerializer):
    staff_username = serializers.CharField(source='clock_logFK.staffFk.username', read_only=True)
    clock_in_time = serializers.DateTimeField(source='clock_logFK.clock_in_time', read_only=True)
    clock_out_time = serializers.DateTimeField(source='clock_logFK.clock_out_time', read_only=True)
    
    class Meta:
        model = Overtime
        fields = [
            'id', 'clock_logFK', 'staff_username', 'clock_in_time', 'clock_out_time',
            'overtime_type', 'overtime_start_time', 'overtime_end_time', 
            'total_overtime_hours', 'reason', 'is_deleted'
        ]



class StaffDetailSerializer(serializers.ModelSerializer):
    roleFk = RoleSerializer()
    staff_profiles = ProfileSerializer(many=True, read_only=True)
    staff_shifts = StaffShiftSerializer(many=True, read_only=True)
    staff_clock_logs = ClockLogSerializer(many=True, read_only=True)

    class Meta:
        model = Staff
        fields = ['id', 'username', 'roleFk', 'device_info',
                  'staff_profiles', 'staff_shifts', 'staff_clock_logs']



#leave application model 

class LeaveTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Leave_Type
        fields = '__all__'  


class LeaveRequestSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source='request_id', read_only=True)
    staff_id = serializers.IntegerField(source='profileFK.staffFK.id', read_only=True, allow_null=True)
    full_name = serializers.CharField(source='profileFK.full_name', read_only=True)
    staff_name = serializers.CharField(source='profileFK.full_name', read_only=True, allow_null=True)
    staff_position = serializers.CharField(source='profileFK.position', read_only=True)
    staff_department = serializers.CharField(source='profileFK.departmentFK.department_name', read_only=True)
    leave_type = serializers.CharField(source='leave_type_id.leave_name', read_only=True)
    leave_type_name = serializers.CharField(source='leave_type_id.leave_name', read_only=True, allow_null=True)
    company_name = serializers.CharField(
        source='profileFK.departmentFK.companyFK.company_name',
        read_only=True,
        allow_null=True,
    )
    approved_by_name = serializers.CharField(source='approved_by.username', read_only=True, allow_null=True)
    attachment = serializers.FileField(required=False, allow_null=True)
    scanned_form = serializers.FileField(required=False, allow_null=True)
    original_leave_type = serializers.CharField(source='original_leave_type_id.leave_name', read_only=True, allow_null=True)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if instance.attachment:
            request = self.context.get('request')
            if request is not None:
                data['attachment'] = request.build_absolute_uri(instance.attachment.url)
            else:
                data['attachment'] = instance.attachment.url
        if instance.scanned_form:
            request = self.context.get('request')
            if request is not None:
                data['scanned_form'] = request.build_absolute_uri(instance.scanned_form.url)
            else:
                data['scanned_form'] = instance.scanned_form.url
        return data

    class Meta:
        model = Leave_Request
        fields = [
            'id',
            'request_id',
            'profileFK',
            'staff_id',
            'full_name',
            'staff_name',
            'staff_position',
            'staff_department',
            'leave_type_id',
            'leave_type',
            'leave_type_name',
            'company_name',
            'start_date',
            'end_date',
            'total_days',
            'reason',
            'is_half_day',
            'job_taken_over_by',
            'attachment',
            'scanned_form',
            'status',
            'created_at',
            'approved_by',
            'approved_by_name',
            'remarks',  # Admin remarks for approval/rejection
            'is_deleted',  # Include soft delete status
            'is_emergency',  # Emergency leave flag
            'original_leave_type_id',  # Original leave type before emergency conversion
            'original_leave_type',  # Original leave type name
            # Signature flow fields (required for approval gating + UI display)
            'signature_status',
            'signature_uploaded_at',
            'signed_form_key',
            'printed_form_at',
            'uploaded_proof_at',
            'status_finalized_at',
        ]
        read_only_fields = [
            'request_id',
            'total_days',
            'created_at',
            'is_emergency',
            'original_leave_type_id',
            # Signature flow is controlled via dedicated endpoints / HR decisions
            'signature_status',
            'signature_uploaded_at',
            'signed_form_key',
        ]

    def validate(self, attrs):
        start_date = attrs.get("start_date")
        end_date = attrs.get("end_date")

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError("End date cannot be earlier than start date.")

        return attrs

    def create(self, validated_data):
        start_date = validated_data.get("start_date")
        end_date = validated_data.get("end_date")
        is_half_day = validated_data.get("is_half_day", False)

        if start_date and end_date:
            days = (end_date - start_date).days + 1
            if is_half_day:
                # Half-day applies to ENTIRE date range: total_days = days × 0.5
                validated_data["total_days"] = Decimal(days) * Decimal("0.5")
            else:
                validated_data["total_days"] = Decimal(days)
        else:
            validated_data["total_days"] = Decimal("0")

        return super().create(validated_data)
    
    def update(self, instance, validated_data):
        
        return super().update(instance, validated_data)


class LeaveBalanceSerializer(serializers.ModelSerializer):
    total_entitlement = serializers.SerializerMethodField()
    balance_this_year = serializers.SerializerMethodField()
    total_balance = serializers.SerializerMethodField()
    remaining_carry_forward = serializers.SerializerMethodField()
    remaining_entitled = serializers.SerializerMethodField()
    used_from_carry_forward = serializers.SerializerMethodField()
    used_from_entitled = serializers.SerializerMethodField()
    leave_type_name = serializers.CharField(source='leave_type_id.leave_name', read_only=True)
    profile_full_name = serializers.CharField(source='profileFK.full_name', read_only=True)

    class Meta:
        model = Leave_Balance
        fields = [
            "balance_id",
            "profileFK",
            "profile_full_name",
            "leave_type_id",
            "leave_type_name",
            "year",
            "carry_forward_days",
            "entitled_days",
            "used_days",
            "total_entitlement",     # carry_forward + entitled
            "balance_this_year",     # remaining entitled after using CF first
            "total_balance",         # (carry_forward + entitled) - used
            "remaining_carry_forward",
            "remaining_entitled",
            "used_from_carry_forward",
            "used_from_entitled",
            "emergency_count",       # Count of emergency leaves
        ]

    def get_total_entitlement(self, obj):
        return float(obj.carry_forward_days + obj.entitled_days)

    def get_balance_this_year(self, obj):
        # Remaining entitled after consuming carry-forward first
        used_from_entitled = max(obj.used_days - obj.carry_forward_days, 0)
        remaining_entitled = max(obj.entitled_days - used_from_entitled, 0)
        return float(remaining_entitled)

    def get_total_balance(self, obj):
        return float((obj.carry_forward_days + obj.entitled_days) - obj.used_days)

    def get_remaining_carry_forward(self, obj):
        return float(max(obj.carry_forward_days - obj.used_days, 0))

    def get_remaining_entitled(self, obj):
        used_from_entitled = max(obj.used_days - obj.carry_forward_days, 0)
        return float(max(obj.entitled_days - used_from_entitled, 0))

    def get_used_from_carry_forward(self, obj):
        return float(min(obj.used_days, obj.carry_forward_days))

    def get_used_from_entitled(self, obj):
        return float(max(obj.used_days - obj.carry_forward_days, 0))


class PositionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Position
        fields = '__all__'
        # Includes: position_id, position_name, description, companyFK, created_at  


class PositionLeaveEntitlementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Position_Leave_Entitlement
        fields = '__all__' 
