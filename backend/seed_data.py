"""
Script to create initial test data for HRMS
Run with: python manage.py shell < seed_data.py
Or: python manage.py shell, then copy-paste this code
"""
from HRMS_App.models import Role, Company, Staff, Department

# 1. Create Roles (if they don't exist)
roles_data = [
    {'role_name': 'admin'},
    {'role_name': 'Hr'},
    {'role_name': 'Employee'},
]

print("Creating Roles...")
for role_data in roles_data:
    role, created = Role.objects.get_or_create(**role_data)
    if created:
        print(f"  ✓ Created role: {role.role_name}")
    else:
        print(f"  - Role already exists: {role.role_name}")

# 2. Create a test Company
print("\nCreating Company...")
company, created = Company.objects.get_or_create(
    company_name="Test Company Ltd",
    defaults={
        'company_address1': "123 Main Street",
        'company_address2': "Suite 100",
        'company_address3': "Kuala Lumpur",
        'company_phone': "03-12345678",
        'company_email': "info@testcompany.com"
    }
)
if created:
    print(f"  ✓ Created company: {company.company_name}")
else:
    print(f"  - Company already exists: {company.company_name}")

# 3. Create an Admin user
print("\nCreating Admin User...")
admin_role = Role.objects.get(role_name='admin')
admin_user, created = Staff.objects.get_or_create(
    username='admin',
    defaults={
        'roleFk': admin_role,
        'password': ''  # Will be set below
    }
)
if created:
    admin_user.set_password('admin123')  # Set password securely
    admin_user.save()
    print(f"  ✓ Created admin user: {admin_user.username}")
    print(f"    Password: admin123")
else:
    print(f"  - Admin user already exists: {admin_user.username}")

# 4. Create a test Department
print("\nCreating Department...")
department, created = Department.objects.get_or_create(
    department_name="IT Department",
    defaults={
        'department_location': "Building A, Floor 2",
        'companyFK': company
    }
)
if created:
    print(f"  ✓ Created department: {department.department_name}")
else:
    print(f"  - Department already exists: {department.department_name}")

# 5. Create an HR user
print("\nCreating HR User...")
hr_role = Role.objects.get(role_name='Hr')
hr_user, created = Staff.objects.get_or_create(
    username='hr_user',
    defaults={
        'roleFk': hr_role,
        'password': ''
    }
)
if created:
    hr_user.set_password('hr123')
    hr_user.save()
    print(f"  ✓ Created HR user: {hr_user.username}")
    print(f"    Password: hr123")
else:
    print(f"  - HR user already exists: {hr_user.username}")

# 6. Create a test Employee
print("\nCreating Test Employee...")
employee_role = Role.objects.get(role_name='Employee')
employee, created = Staff.objects.get_or_create(
    username='employee1',
    defaults={
        'roleFk': employee_role,
        'password': ''
    }
)
if created:
    employee.set_password('emp123')
    employee.save()
    print(f"  ✓ Created employee: {employee.username}")
    print(f"    Password: emp123")
else:
    print(f"  - Employee already exists: {employee.username}")

print("\n" + "="*50)
print("SEED DATA CREATION COMPLETE!")
print("="*50)
print("\nYou can now login with:")
print("  Admin:    username='admin'    password='admin123'")
print("  HR:       username='hr_user'  password='hr123'")
print("  Employee: username='employee1' password='emp123'")
print("\nUse these credentials to login at: http://127.0.0.1:8000/api/login/")

