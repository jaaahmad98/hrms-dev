"""
cPanel Passenger entry point.
In cPanel → Setup Python App, set "Application startup file" to passenger_wsgi.py
and "Application root" to this backend folder.
"""
import os
import sys

# Application root = directory containing this file
APP_ROOT = os.path.dirname(os.path.abspath(__file__))
if APP_ROOT not in sys.path:
    sys.path.insert(0, APP_ROOT)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'HRMS.settings')

from django.core.wsgi import get_wsgi_application

application = get_wsgi_application()
