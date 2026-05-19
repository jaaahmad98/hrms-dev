# Profile Access Control System

## 🔒 Security Model Overview

The HRMS system implements a comprehensive access control system for profiles and related data, ensuring that users can only access information they're authorized to see.

## 👥 Access Levels

### 1. **Profile Owner (Staff Member)**
- ✅ **Can access**: Their own profile and all related data
- ✅ **Can perform**: Create, read, update, delete their own profile information
- ✅ **Scope**: Limited to their own data only

### 2. **HR Users**
- ✅ **Can access**: Profiles from their own company only
- ✅ **Cannot access**: Profiles from other companies
- ✅ **Can perform**: Create, read, update, delete profiles within their company
- 🔒 **Restriction**: Company-bound access control

### 3. **Admin Users**
- ✅ **Can access**: All profiles across all companies
- ✅ **Can perform**: Full CRUD operations on any profile
- ✅ **Scope**: System-wide access

## 🏢 Company Isolation for HR Users

### How Company Restriction Works

```python
# HR users can only access profiles from their own company
if request.user.roleFk.role_name.lower() == 'hr':
    try:
        hr_profile = Profile.objects.get(staffFK=request.user)
        hr_company = hr_profile.departmentFK.companyFK
        
        # Check if target profile belongs to HR's company
        profile_company = profile.departmentFK.companyFK
        return hr_company == profile_company
    except Profile.DoesNotExist:
        return False
```

### Company-Bound Objects
HR users can only access:
- **Profiles** from their company
- **Departments** from their company
- **Staff** from their company
- **Locations** from their company
- **Shifts** from their company

## 📋 Protected Profile Data

### Main Profile Information
- Personal details (name, gender, position)
- Contact information (addresses, phone, email)
- Employment details (joining date, bank info)
- Identity information (IC, KWSP, SOCSO numbers)

### Related Profile Tables
- **SpouseInfo** - Spouse details
- **EmergencyContact** - Emergency contact information
- **ChildInfo** - Children information
- **EducationInfo** - Educational background
- **WorkExperience** - Previous work experience
- **CocurricularActivity** - Extra-curricular activities

## 🛡️ Permission Classes

### 1. `IsOwnerOrAdminOrHR`
- **Purpose**: General access control for profile-related operations
- **Access**: Owner, Admin (all), HR (company-only)

### 2. `IsAdminOrCompanyHR`
- **Purpose**: Company-wide operations
- **Access**: Admin (all), HR (company-only)

### 3. `IsProfileOwnerOrCompanyHROrAdmin`
- **Purpose**: Enhanced profile-specific access control
- **Access**: Owner, Admin (all), HR (company-only)

## 🔐 Security Features

### 1. **Object-Level Permissions**
- Each permission class implements `has_object_permission`
- Access is checked at the individual object level
- Prevents unauthorized access to specific records

### 2. **Company Boundary Enforcement**
- HR users cannot cross company boundaries
- Automatic company validation on all profile operations
- Secure data isolation between companies

### 3. **Role-Based Access Control**
- Different permission levels based on user role
- Admin: Full system access
- HR: Company-restricted access
- Employee: Self-only access

## 📱 API Endpoints with Access Control

### Profile Management
- `POST /api/create-profile/` - Create profile
- `POST /api/update-profile/{id}/` - Update profile
- `POST /api/delete-profile/{id}/` - Delete profile
- `GET /api/get-profile-details/{id}/` - View profile

### Related Data Management
- **Spouse Info**: Create, update, delete
- **Emergency Contacts**: Create, update, delete
- **Children Info**: Create, update, delete
- **Education**: Create, update, delete
- **Work Experience**: Create, update, delete

## 🚫 Access Denied Scenarios

### For HR Users
- ❌ Trying to access profiles from other companies
- ❌ Attempting to modify data outside their company
- ❌ Viewing staff information from other organizations

### For Regular Employees
- ❌ Accessing other staff profiles
- ❌ Modifying profiles they don't own
- ❌ Viewing company-wide data

## ✅ Access Granted Scenarios

### For HR Users
- ✅ Viewing all profiles within their company
- ✅ Managing staff information in their company
- ✅ Updating company-specific data
- ✅ Creating new profiles for their company

### For Profile Owners
- ✅ Full access to their own profile
- ✅ Managing their personal information
- ✅ Updating their contact details
- ✅ Adding family/education/work information

## 🔍 Implementation Details

### Permission Class Structure
```python
class IsOwnerOrAdminOrHR(BasePermission):
    def has_permission(self, request, view):
        # Check if user has role
        return request.user and hasattr(request.user, 'roleFk')
    
    def has_object_permission(self, request, view, obj):
        # Admin: Full access
        if request.user.roleFk.role_name.lower() == 'admin':
            return True
        
        # HR: Company-restricted access
        if request.user.roleFk.role_name.lower() == 'hr':
            # Company validation logic
            return self._check_company_access(request.user, obj)
        
        # Owner: Self-access
        return self._check_owner_access(request.user, obj)
```

### Company Validation
```python
def _check_company_access(self, user, obj):
    try:
        hr_profile = Profile.objects.get(staffFK=user)
        hr_company = hr_profile.departmentFK.companyFK
        
        # Check object company ownership
        if hasattr(obj, 'companyFK'):
            return obj.companyFK == hr_company
        elif hasattr(obj, 'staffFK'):
            staff_profile = Profile.objects.get(staffFK=obj.staffFK)
            return staff_profile.departmentFK.companyFK == hr_company
        
        return False
    except Profile.DoesNotExist:
        return False
```

## 🎯 Benefits

### 1. **Data Security**
- Prevents unauthorized access to sensitive information
- Ensures company data isolation
- Protects employee privacy

### 2. **Compliance**
- Meets data protection requirements
- Enforces company boundaries
- Maintains audit trails

### 3. **User Experience**
- Clear access boundaries
- Intuitive permission system
- Secure data management

## 🔧 Configuration

### Required Setup
1. **User Roles**: Must have proper role assignments
2. **Company Structure**: Departments must be linked to companies
3. **Profile Creation**: Users must have profiles with company associations

### Permission Assignment
```python
# In views.py
@permission_classes([IsOwnerOrAdminOrHR])
def profile_view(request):
    # View logic here
    pass
```

This access control system ensures that HR users can effectively manage their company's data while maintaining strict security boundaries and preventing unauthorized access to sensitive information.
