# Leave Application Form Improvements

## Implementation Summary

This document outlines the improvements made to the Staff Leave Application Form to enhance usability and correctness.

---

## 1. Leave Type Dropdown - Show Remaining Days ✓

### Changes Made:
- **Enhanced API Endpoint**: Modified `leave_type_list()` view to accept optional `staff_id` and `year` parameters
- **Dynamic Display**: When `staff_id` is provided, the API returns remaining days for each leave type
- **Format**: `{Leave Type Name} (Remaining: {X} days)` or `Unpaid Leave (Unlimited)`

### API Endpoint:
```
GET /api/leave-type-list/?staff_id={staff_id}&year={year}
```

### Response Format:
```json
[
  {
    "value": 1,
    "label": "Annual Leave",
    "leave_name": "Annual Leave",
    "remaining_days": 8.0,
    "display_label": "Annual Leave (Remaining: 8.0 days)"
  },
  {
    "value": 3,
    "label": "Medical Leave",
    "leave_name": "Medical Leave",
    "remaining_days": 12.0,
    "display_label": "Medical Leave (Remaining: 12.0 days)"
  },
  {
    "value": 5,
    "label": "Unpaid Leave",
    "leave_name": "Unpaid Leave",
    "remaining_days": "Unlimited",
    "display_label": "Unpaid Leave (Unlimited)"
  }
]
```

### Frontend Integration:
Use the `display_label` field for dropdown display text.

---

## 2. Unpaid Leave Support ✓

### Database:
- **Leave Type ID**: 5
- **Name**: "Unpaid Leave"
- **Status**: Already exists in database

### Business Rules Implemented:

#### Application:
- ✓ Staff can apply for unpaid leave through the form
- ✓ No entitlement limit (unlimited days)
- ✓ Applied days are recorded in `Leave_Request` table
- ✓ Counted and reflected in leave history

#### Validation:
- ✓ **No balance checking** for unpaid leave during approval
- ✓ Balance validation skipped in `update_leave_status()` function
- ✓ No balance deduction when approved
- ✓ No balance restoration when rejected

#### Tracking:
- ✓ All unpaid leave requests are stored in database
- ✓ Visible in leave history and reports
- ✓ Status tracking (Pending/Approved/Rejected) works normally

### Code Changes:
**File**: `views.py` - `update_leave_status()` function
- Added check: `is_unpaid_leave = leave_request.leave_type_id.leave_name == "Unpaid Leave"`
- Skips balance validation for unpaid leave
- Skips balance deduction/restoration for unpaid leave
- Special response message: "(Unpaid Leave - no balance deducted)"

---

## 3. One-Day Leave Support (Date Selection Fix) ✓

### Issue:
Previously, the system may have blocked same-day start and end dates.

### Fix Applied:
**File**: `serializers.py` - `LeaveRequestSerializer.validate()`

#### Validation Logic:
```python
if start_date and end_date and end_date < start_date:
    raise serializers.ValidationError("End date cannot be earlier than start date.")
```

**Key**: The condition checks `end_date < start_date`, which means `start_date == end_date` is **ALLOWED**.

### Calculation Logic:
**File**: `serializers.py` - `LeaveRequestSerializer.create()`

```python
days = (end_date - start_date).days + 1

if is_half_day:
    validated_data["total_days"] = Decimal(days) * Decimal("0.5")
else:
    validated_data["total_days"] = Decimal(days)
```

### Examples:
| Start Date | End Date   | Half Day | Total Days |
|------------|------------|----------|------------|
| 2026-01-15 | 2026-01-15 | No       | 1.0        |
| 2026-01-15 | 2026-01-15 | Yes      | 0.5        |
| 2026-01-15 | 2026-01-17 | No       | 3.0        |
| 2026-01-15 | 2026-01-17 | Yes      | 1.5        |

### Frontend Requirements:
- Date picker must allow selecting the same date for start and end
- Remove any `minDate` constraint on end date that blocks same-day selection
- Validation should only prevent end date before start date

---

## 4. Emergency Leave Protection ✓

### Existing Logic Preserved:
- Emergency leave detection remains intact
- Applied when Annual Leave is requested < 2 days before start date
- Emergency count tracking maintained
- Balance deduction still occurs correctly

---

## 5. Testing Checklist

### Test Scenarios:

#### Scenario 1: Leave Type Dropdown Display
- [ ] Call API: `GET /api/leave-type-list/?staff_id=1&year=2026`
- [ ] Verify remaining days shown for each leave type
- [ ] Verify "Unpaid Leave (Unlimited)" appears correctly
- [ ] Verify Emergency Leave is NOT shown (system-assigned only)

#### Scenario 2: One-Day Leave Application
- [ ] Apply leave with start_date = end_date, half_day = false
- [ ] Expected: total_days = 1.0
- [ ] Apply leave with start_date = end_date, half_day = true
- [ ] Expected: total_days = 0.5

#### Scenario 3: Unpaid Leave Application
- [ ] Apply for 10 days of unpaid leave
- [ ] Verify request is created with status "Pending"
- [ ] Approve the request
- [ ] Verify no balance deduction occurs
- [ ] Check leave history shows the unpaid leave
- [ ] Reject an approved unpaid leave
- [ ] Verify no balance restoration occurs

#### Scenario 4: Regular Leave (Annual)
- [ ] Apply for 3 days of annual leave
- [ ] Verify balance check occurs during approval
- [ ] Verify balance deduction on approval
- [ ] Verify balance restoration on rejection

#### Scenario 5: Insufficient Balance
- [ ] Staff has 2 days annual leave remaining
- [ ] Apply for 5 days annual leave
- [ ] Attempt to approve
- [ ] Expected: Error "Insufficient leave balance."

#### Scenario 6: Emergency Leave
- [ ] Apply for annual leave < 2 days before start date
- [ ] Verify conversion to emergency leave
- [ ] Verify emergency count increment
- [ ] Verify balance deducted from Annual Leave

---

## 6. API Reference

### Get Leave Types with Remaining Days
**Endpoint**: `GET /api/leave-type-list/`

**Query Parameters**:
- `staff_id` (optional): Staff ID to calculate remaining days
- `year` (optional): Year for balance calculation (defaults to current year)

**Response**: Array of leave type objects with balance information

### Apply Leave Request
**Endpoint**: `POST /api/apply-leave/{staff_id}/`

**Request Body**:
```json
{
  "profileFK": 1,
  "leave_type_id": 5,
  "start_date": "2026-01-20",
  "end_date": "2026-01-20",
  "is_half_day": false,
  "reason": "Personal matter",
  "job_taken_over_by": "John Doe"
}
```

**Response**:
```json
{
  "message": "Leave request submitted successfully.",
  "leave_request": { ... },
  "is_emergency": false,
  "form_download_url": "..."
}
```

### Update Leave Status (Approval/Rejection)
**Endpoint**: `POST /api/update-leave-status/{request_id}/`

**Request Body**:
```json
{
  "status": "Approved",
  "approved_by": 1,
  "remarks": "Approved",
  "waive_signature": false
}
```

---

## 7. Database Schema

### Leave Types in Database:
| ID | Name                | Balance Tracking | Validation       |
|----|---------------------|------------------|------------------|
| 1  | Annual Leave        | Yes              | Balance required |
| 2  | Emergency Leave     | Yes (Annual)     | System-assigned  |
| 3  | Medical Leave       | Yes              | Balance required |
| 4  | Compassionate Leave | Yes              | Balance required |
| 5  | Unpaid Leave        | No               | No limit         |

### Leave_Request Table:
All leave types (including unpaid) are stored with:
- `request_id`, `profileFK`, `leave_type_id`
- `start_date`, `end_date`, `total_days`
- `status`, `reason`, `is_half_day`
- `is_emergency`, `original_leave_type_id`
- Full audit trail

---

## 8. Notes

### Backend Validation:
- Unpaid leave bypasses balance checks completely
- Emergency leave logic only applies to Annual Leave
- Balance deduction uses carry-forward first, then entitled days

### Frontend Recommendations:
1. Use `display_label` from API for dropdown text
2. Allow `start_date == end_date` in date picker
3. Show appropriate messages for unpaid leave
4. Display remaining balance info from API

### Compatibility:
- All existing functionality preserved
- Emergency leave detection intact
- Signature flow unchanged
- Balance calculation logic maintained

---



