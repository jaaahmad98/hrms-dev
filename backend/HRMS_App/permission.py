# permissions.py
from rest_framework.permissions import BasePermission
from HRMS_App.models import Profile

class IsAdmin(BasePermission):
    """Custom permission that allows only Admin users."""
    def has_permission(self, request, view):
        return (
            request.user and
            hasattr(request.user, 'roleFk') and 
            request.user.roleFk and
            request.user.roleFk.role_name.lower() == 'admin'
        )

class IsHR(BasePermission):
    def has_permission(self, request, view):
        return (
            request.user and 
            hasattr(request.user, 'roleFk') and 
            request.user.roleFk and
            request.user.roleFk.role_name.lower() == 'hr'
        )

class IsEmployee(BasePermission):
    def has_permission(self, request, view):
        return (
            request.user and
            hasattr(request.user, 'roleFk') and 
            request.user.roleFk and
            request.user.roleFk.role_name.lower() == 'employee'
        )

class IsAdminOrHR(BasePermission):
    """Custom permission that allows only Admin or HR."""
    def has_permission(self, request, view):
        return (
            request.user and
            hasattr(request.user, 'roleFk') and 
            request.user.roleFk and
            request.user.roleFk.role_name.lower() in ['admin', 'hr']
        )

# Main permission class for Admin and Company HR access


class IsAdminOrCompanyHR(BasePermission):
    """Allow Admin to access all data, HR to access only their company's data."""
    def has_permission(self, request, view):
        return (
            request.user and
            hasattr(request.user, 'roleFk') and 
            request.user.roleFk and
            request.user.roleFk.role_name.lower() in ['admin', 'hr']
        )
    
    def has_object_permission(self, request, view, obj):
        # Admin can access any object
        if request.user.roleFk.role_name.lower() == 'admin':
            return True
        
        # HR can only access objects from their own company
        if request.user.roleFk.role_name.lower() == 'hr':
            # Get HR user's company through their profile
            try:
                hr_profile = Profile.objects.get(staffFK=request.user)
                hr_company = hr_profile.departmentFK.companyFK
                
                # Check if object belongs to HR's company
                if hasattr(obj, 'staffFK'):
                    # For staff objects, check through their profile
                    try:
                        staff_profile = Profile.objects.get(staffFK=obj.staffFK)
                        return staff_profile.departmentFK.companyFK == hr_company
                    except Profile.DoesNotExist:
                        return False
                elif hasattr(obj, 'departmentFK'):
                    # For department objects
                    return obj.companyFK == hr_company
                elif hasattr(obj, 'companyFK'):
                    # For company objects
                    return obj == hr_company
                elif hasattr(obj, 'profileFK'):
                    # For profile-related objects
                    try:
                        staff_profile = Profile.objects.get(id=obj.profileFK.id)
                        return staff_profile.departmentFK.companyFK == hr_company
                    except Profile.DoesNotExist:
                        return False
                
                return False
            except Profile.DoesNotExist:
                return False
        
        return False


class IsOwnerOrCompanyHROrAdmin(BasePermission):
    """
    Allow users to access their own data, Admin to access all data, 
    or HR to access only their company's data.
    """
    def has_permission(self, request, view):
        return request.user and hasattr(request.user, 'roleFk')
    
    def has_object_permission(self, request, view, obj):
        # Admin can access any object
        if (request.user.roleFk and 
            request.user.roleFk.role_name.lower() == 'admin'):
            return True
        
        # HR can only access objects from their own company
        if (request.user.roleFk and 
            request.user.roleFk.role_name.lower() == 'hr'):
            try:
                hr_profile = Profile.objects.get(staffFK=request.user)
                hr_company = hr_profile.departmentFK.companyFK
                
                # Check company ownership based on object type
                if hasattr(obj, 'companyFK'):
                    return obj.companyFK == hr_company
                elif hasattr(obj, 'departmentFK'):
                    return obj.departmentFK.companyFK == hr_company
                elif hasattr(obj, 'staffFK'):
                    try:
                        staff_profile = Profile.objects.get(staffFK=obj.staffFK)
                        return staff_profile.departmentFK.companyFK == hr_company
                    except Profile.DoesNotExist:
                        return False
                elif hasattr(obj, 'profileFK'):
                    # For related objects like SpouseInfo, EmergencyContact, etc.
                    try:
                        staff_profile = Profile.objects.get(id=obj.profileFK.id)
                        return staff_profile.departmentFK.companyFK == hr_company
                    except Profile.DoesNotExist:
                        return False
                
                return False
            except Profile.DoesNotExist:
                return False
        
        # Users can access their own data
        if hasattr(obj, 'staffFK'):
            return obj.staffFK == request.user
        elif hasattr(obj, 'id'):
            return obj.id == request.user.id
        
        return False