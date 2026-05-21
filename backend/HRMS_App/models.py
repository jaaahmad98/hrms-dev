from django.db import models
from django.contrib.auth.hashers import make_password, check_password
from django.utils import timezone
from datetime import timedelta

class Role(models.Model):
    ROLE_TYPES = [
        ('admin', 'Admin'),
        ('Hr', 'HR'),
        ('Employee', 'Employee'),
    ]

    role_name = models.CharField(max_length=100, choices=ROLE_TYPES, unique=True)

    def __str__(self):
        # get_role_name_display() converts 'Hr' to 'HR', 'admin' to 'Admin', etc.
        return self.get_role_name_display() or str(self.role_name)


class Company(models.Model):
    company_name = models.CharField(max_length=100, unique=True)
    company_address1 = models.CharField(max_length=255)
    company_address2 = models.CharField(max_length=255)
    company_address3 = models.CharField(max_length=255)
    company_phone = models.CharField(max_length=15)
    company_email = models.EmailField(max_length=100)
    
    def __str__(self):
        return str(self.company_name)

class Staff(models.Model):
    username = models.CharField(max_length=100, unique=True)
    password = models.CharField(max_length=255)  # hashed password
    roleFk = models.ForeignKey(Role, on_delete=models.CASCADE, null=True, blank=True, related_name='staff_roles')
    device_info = models.TextField(null=True, blank=True)

    def __str__(self):
        return str(self.username)

    def set_password(self, raw_password):
        self.password = make_password(raw_password)

    def check_password(self, raw_password):
        return check_password(raw_password, self.password)




    @property
    def is_authenticated(self):
        """
        Always return True. This is a way to tell if the user has been
        authenticated in templates.
        """
        return True
    
    @property
    def is_anonymous(self):
        """
        Always return False. This is a way to tell if the user has been
        authenticated in templates.
        """
        return False




class Department(models.Model):
    department_name = models.CharField(max_length=100)
    department_location = models.CharField(max_length=100)
    companyFK = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='company_departments')

    def __str__(self):
        return f"{self.department_name} - {self.companyFK.company_name}"


class Profile (models.Model):
    staffFK = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='staff_profiles')
    departmentFK = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='department_profiles')
    full_name = models.CharField(max_length=100 , null=True, blank=True)
    gender = models.CharField(max_length=10, null=True, blank=True)
    position = models.CharField(max_length=100, null=True, blank=True)  # Kept for backward compatibility
    positionFK = models.ForeignKey(
        'Position',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_profiles',
        help_text="Foreign key to Position model for tracking assigned position instance"
    )
    current_address1 = models.CharField(max_length=255, null=True, blank=True)
    current_address2 = models.CharField(max_length=255, null=True, blank=True)
    current_address3 = models.CharField(max_length=255, null=True, blank=True)
    mailing_address1 = models.CharField(max_length=255, null=True, blank=True)
    mailing_address2 = models.CharField(max_length=255, null=True, blank=True)
    mailing_address3 = models.CharField(max_length=255, null=True, blank=True)
    home_phone = models.CharField(max_length=15, null=True, blank=True)
    phone_number = models.CharField(max_length=15, null=True, blank=True)
    email = models.EmailField(max_length=100, null=True, blank=True)
    race = models.CharField(max_length=50, null=True, blank=True)
    marital_status = models.CharField(max_length=20, null=True, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    place_of_birth = models.CharField(max_length=100, null=True, blank=True)
    nationality = models.CharField(max_length=50, null=True, blank=True)
    religion = models.CharField(max_length=50, null=True, blank=True)
    ic_number = models.CharField(max_length=20, unique=True, null=True, blank=True)
    kwsp_number = models.CharField(max_length=20, unique=True, null=True, blank=True)
    socso_number = models.CharField(max_length=20, unique=True, null=True, blank=True)
    father_name = models.CharField(max_length=100, null=True, blank=True)
    father_occupation = models.CharField(max_length=100, null=True, blank=True)
    health_status = models.CharField(max_length=50, null=True, blank=True)
    health_description = models.TextField(null=True, blank=True)
    date_of_joining = models.DateField(null=True, blank=True)
    bank_name = models.CharField(max_length=100, null=True, blank=True)
    bank_account_number = models.CharField(max_length=50, unique=True, null=True, blank=True)
    
    def __str__(self):
        return str(self.full_name or self.staffFK.username)


class SpouseInfo(models.Model):
    profileFK = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='profile_spouses')
    spouse_name = models.CharField(max_length=100)
    spouse_ic_number = models.CharField(max_length=20, unique=True)
    spouse_income = models.DecimalField(max_digits=10, decimal_places=2)


class EmergencyContact(models.Model):
    profileFK = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='profile_emergency_contacts')
    contact_name = models.CharField(max_length=100)
    contact_relationship = models.CharField(max_length=50)
    contact_phone = models.CharField(max_length=15)
    contact_address1 = models.CharField(max_length=255)
    contact_address2 = models.CharField(max_length=255, null=True, blank=True)
    contact_address3 = models.CharField(max_length=255, null=True, blank=True)


class ChildInfo(models.Model):
    profileFK = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='profile_children')
    child_name = models.CharField(max_length=100)
    child_birth_date = models.DateField()


class EducationInfo(models.Model):
    profileFK = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='profile_education')
    institution_name = models.CharField(max_length=255)
    qualification = models.CharField(max_length=100)
    start_date = models.DateField()
    end_date = models.DateField()

class WorkExperience(models.Model):
    profileFK = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='profile_work_experience')
    company_name = models.CharField(max_length=255)
    position = models.CharField(max_length=100)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    resign_reason = models.TextField()



class cocurricularActivity(models.Model):
    profileFK = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='profile_cocurricular_activities')
    institution_name = models.CharField(max_length=255)
    qualification = models.CharField(max_length=100)
    start_date = models.DateField()
    end_date = models.DateField()


class Location(models.Model):
    location_name = models.CharField(max_length=100 , unique=True)
    location_type = models.CharField(max_length=50 , blank=True, null=True)  # e.g., "Office", "Warehouse"
    latitude = models.FloatField()
    longitude = models.FloatField()
    radius = models.IntegerField()
    address1 = models.CharField(max_length=255)
    address2 = models.CharField(max_length=255, null=True, blank=True)
    address3 = models.CharField(max_length=255, null=True, blank=True)
    companyFK = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='company_locations')
    is_deleted = models.BooleanField(default=False, help_text="Soft delete flag - location is marked as deleted but not removed from database")

    def __str__(self):
        return str(self.location_name)



class Shift(models.Model):
    SHIFT_TYPES = [
        ('morning', 'Morning'),
        ('afternoon', 'Afternoon'),
        ('night', 'Night'),
        ('custom', 'Custom'),
    ]
    
    shift_name = models.CharField(max_length=100 , blank=True, null=True)  # e.g., "Standard Day", "Flexible Morning"
    shift_type = models.CharField(max_length=20, choices=SHIFT_TYPES, default='custom')
    start_hour = models.TimeField(null=True, blank=True)  # Start time for the shift
    end_hour = models.TimeField(null=True, blank=True)    # End time for the shift
    grace_period_minutes = models.PositiveIntegerField(default=15, help_text="Number of minutes after shift start time before considering check-in as late (default: 15 minutes)")
    companyFK = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='company_shifts', null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_deleted = models.BooleanField(default=False, help_text="Soft delete flag - shift is marked as deleted but not removed from database")
    description = models.TextField(null=True, blank=True)

    class Meta:
        # Add unique constraint for shift_name within the same company
        unique_together = ['shift_name', 'companyFK']
  

    def clean(self):
        from django.core.exceptions import ValidationError
        
        # Check for duplicate shift names within the same company
        if self.pk:  # Update case
            if Shift.objects.filter(shift_name=self.shift_name, companyFK=self.companyFK).exclude(pk=self.pk).exists():
                raise ValidationError({
                    'shift_name': f'Shift name "{self.shift_name}" already exists in this company.'
                })
        else:  # Create case
            if Shift.objects.filter(shift_name=self.shift_name, companyFK=self.companyFK).exists():
                raise ValidationError({
                    'shift_name': f'Shift name "{self.shift_name}" already exists in this company.'
                })
    
    def save(self, *args, **kwargs):
        self.clean()
        super().save(*args, **kwargs)

    def __str__(self):
        company_name = self.companyFK.company_name if self.companyFK else "No Company"
        return f"{self.shift_name} ({company_name})"


class StaffShift(models.Model):
    staffFK = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='staff_shifts')
    locationFK = models.ForeignKey(Location, on_delete=models.CASCADE, related_name='location_staff_shifts')
    shiftFK = models.ForeignKey(Shift, on_delete=models.CASCADE, related_name='shift_staffs')
    
    # Schedule details
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)  # null means ongoing
    notes = models.TextField(null=True, blank=True)
    is_deleted = models.BooleanField(default=False, help_text="Soft delete flag - staff shift is marked as deleted but not removed from database")
    
    class Meta:
        unique_together = ['staffFK', 'locationFK', 'start_date']
    




class ClockLog(models.Model):
    staffFk = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='staff_clock_logs')
    staff_shiftFk = models.ForeignKey(StaffShift, on_delete=models.SET_NULL, null=True, blank=True, related_name='shift_clock_logs')
    clock_in_time = models.DateTimeField()
    clock_out_time = models.DateTimeField(null=True, blank=True)
    timediff_clock_in = models.DurationField(null=True, blank=True)
    timediff_clock_out = models.DurationField(null=True, blank=True)
    clockin_latitude = models.FloatField(null=True, blank=True)
    clockin_longitude = models.FloatField(null=True, blank=True)
    clockout_latitude = models.FloatField(null=True, blank=True)
    clockout_longitude = models.FloatField(null=True, blank=True)
    device_info = models.TextField()
    notes = models.TextField(null=True, blank=True)
    status = models.CharField(max_length=50)


class Overtime(models.Model):
    OT_TYPES = [
        ('regular', 'Regular Overtime'),
        ('holiday', 'Holiday Overtime'),
        ('weekend', 'Weekend Overtime'),
    ]
    
    # Core relationships
    clock_logFK = models.ForeignKey(ClockLog, on_delete=models.CASCADE, related_name='clock_overtimes')
    
    # Overtime details
    overtime_type = models.CharField(max_length=20, choices=OT_TYPES, default='regular')
    
    # Time tracking
    overtime_start_time = models.DateTimeField(null=True, blank=True, help_text="When overtime actually started")
    overtime_end_time = models.DateTimeField(null=True, blank=True, help_text="When overtime ended")
    
    # Duration calculations
    total_overtime_hours = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, help_text="Total overtime hours in decimal format")
    
    # Additional information
    reason = models.TextField(help_text="Reason for overtime work")
    
    # System fields
    is_deleted = models.BooleanField(default=False, help_text="Soft delete flag")

    def __str__(self):
        return f"{self.get_overtime_type_display()} - {self.clock_logFK.staffFk.username}"

# Leave Application Model

class Leave_Type(models.Model):
    leave_type_id = models.AutoField(primary_key=True)
    leave_name = models.CharField(max_length=100)
    
    def __str__(self):
        return str(self.leave_name)


class Leave_Balance(models.Model):
    balance_id = models.AutoField(primary_key=True)
    profileFK = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='profile_leave_balances')
    leave_type_id = models.ForeignKey('Leave_Type', on_delete=models.CASCADE)
    year = models.IntegerField()
    carry_forward_days = models.DecimalField(max_digits=5, decimal_places=1, default=0.0)
    entitled_days = models.DecimalField(max_digits=5, decimal_places=1, default=0.0)
    used_days = models.DecimalField(max_digits=5, decimal_places=1, default=0.0)
    emergency_count = models.IntegerField(default=0)  # Count of emergency leaves taken
    
    def __str__(self):
        return f"{self.profileFK.full_name} - {self.leave_type_id.leave_name} ({self.year})"
    

class LeaveSignatureStatus(models.TextChoices):
    AWAITING_UPLOAD = "AWAITING_UPLOAD", "Awaiting Signed Form"
    UPLOADED = "UPLOADED", "Uploaded - Pending Review"
    VERIFIED = "VERIFIED", "Verified"
    WAIVED = "WAIVED", "Waived"


class Leave_Request(models.Model):
    request_id = models.AutoField(primary_key=True)
    profileFK = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='profile_leave_requests')
    leave_type_id = models.ForeignKey('Leave_Type', on_delete=models.CASCADE)
    start_date = models.DateField()
    end_date = models.DateField()
    total_days = models.DecimalField(max_digits=5, decimal_places=1, default=0.0)
    reason = models.TextField(null=True, blank=True)
    is_half_day = models.BooleanField(default=False)
    job_taken_over_by = models.CharField(max_length=100, null=True, blank=True)
    attachment = models.FileField(upload_to="attachments/", null=True, blank=True)  # staff uploads
    scanned_form = models.FileField(upload_to="scanned_forms/", null=True, blank=True)  # admin uploads
    status = models.CharField(max_length=50, default="Pending")
    created_at = models.DateField(auto_now_add=True)
    approved_by = models.ForeignKey('Staff', on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_requests")
    remarks = models.TextField(null=True, blank=True)  # Admin remarks for approval/rejection
    is_deleted = models.BooleanField(default=False)  # Soft delete field
    is_emergency = models.BooleanField(default=False)  # Marks if this is an emergency leave
    original_leave_type_id = models.ForeignKey('Leave_Type', on_delete=models.SET_NULL, null=True, blank=True, related_name="original_leave_requests")  # Original leave type before emergency conversion
    signature_status = models.CharField(
        max_length=32,
        choices=LeaveSignatureStatus.choices,
        default=LeaveSignatureStatus.AWAITING_UPLOAD,
        help_text="Tracks whether the physical signed form has been uploaded and verified"
    )
    signature_uploaded_at = models.DateTimeField(null=True, blank=True)
    signed_form_key = models.CharField(
        max_length=255,
        null=True,
        blank=True,
        help_text="S3 object key for the uploaded signed form"
    )
    printed_form_at = models.DateTimeField(null=True, blank=True, help_text="Timestamp when staff printed the leave form")
    uploaded_proof_at = models.DateTimeField(null=True, blank=True, help_text="Timestamp when signed form was uploaded")
    status_finalized_at = models.DateTimeField(null=True, blank=True, help_text="Timestamp when HR approved/rejected the request")

    def __str__(self):
        return f"Leave {self.request_id} - {self.profileFK.full_name} ({self.status})"


class LeaveSignatureAuditAction(models.TextChoices):
    REQUEST_SUBMITTED = "REQUEST_SUBMITTED", "Request Submitted"
    FORM_DOWNLOADED = "FORM_DOWNLOADED", "Form Downloaded"
    SIGNED_FORM_UPLOADED = "SIGNED_FORM_UPLOADED", "Signed Form Uploaded"
    SIGNED_FORM_VERIFIED = "SIGNED_FORM_VERIFIED", "Signed Form Verified"
    SIGNED_FORM_REJECTED = "SIGNED_FORM_REJECTED", "Signed Form Rejected"
    DECISION_RECORDED = "DECISION_RECORDED", "HR Decision Recorded"


class LeaveSignatureAudit(models.Model):
    leave_request = models.ForeignKey(
        Leave_Request,
        on_delete=models.CASCADE,
        related_name="signature_audits"
    )
    actor = models.ForeignKey(
        Staff,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="signature_actions"
    )
    action = models.CharField(
        max_length=40,
        choices=LeaveSignatureAuditAction.choices
    )
    description = models.TextField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Position(models.Model):
    position_id = models.AutoField(primary_key=True)
    position_name = models.CharField(max_length=100)
    description = models.TextField(null=True, blank=True, help_text="Optional description to distinguish positions with the same name")
    companyFK = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='company_positions', null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now, help_text="Timestamp when position was created")
    
    class Meta:
        # Removed unique_together constraint to allow duplicate position names
        pass
        
    def __str__(self):
        return str(self.position_name)


class Position_Leave_Entitlement(models.Model):
    entitlement_id = models.AutoField(primary_key=True)
    position_id = models.ForeignKey('Position', on_delete=models.CASCADE)
    leave_type_id = models.ForeignKey('Leave_Type', on_delete=models.CASCADE)
    entitled_days = models.IntegerField()
    
    def __str__(self):
        return f"{self.position_id.position_name} - {self.leave_type_id.leave_name}"
