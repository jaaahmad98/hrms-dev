"""
Create a Django admin superuser
This uses Django's default User model (different from Staff model)
Run: python manage.py shell < create_admin_user.py
Or: python manage.py shell -c "exec(open('create_admin_user.py').read())"
"""
import os
import django

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'HRMS.settings')
django.setup()

from django.contrib.auth.models import User

# Create superuser if it doesn't exist
username = 'admin_user'
email = 'admin@test.com'
password = 'admin123'

if User.objects.filter(username=username).exists():
    print(f"User '{username}' already exists. Skipping creation.")
    admin_user = User.objects.get(username=username)
else:
    admin_user = User.objects.create_superuser(
        username=username,
        email=email,
        password=password
    )
    print(f"✓ Created Django admin superuser: {username}")

print("\n" + "="*50)
print("DJANGO ADMIN LOGIN CREDENTIALS")
print("="*50)
print(f"Username: {username}")
print(f"Password: {password}")
print(f"Email: {email}")
print("\nUse these to login at: http://127.0.0.1:8000/admin/")
print("\nNOTE: This is separate from Staff accounts.")
print("Staff accounts use the API endpoint: /api/login/")

