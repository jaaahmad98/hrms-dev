"""
Quick test script for API login
Run: python test_login.py
"""
import requests
import json

# API endpoint
url = "http://127.0.0.1:8000/api/login/"

# Login data - MUST include device_info
login_data = {
    "username": "admin",
    "password": "admin123",
    "device_info": "test-device-123"  # This is required!
}

print("Testing login API...")
print(f"URL: {url}")
print(f"Data: {json.dumps(login_data, indent=2)}")
print("-" * 50)

try:
    response = requests.post(url, json=login_data)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    
    if response.status_code == 200:
        data = response.json()
        print("\n✓ Login successful!")
        print(f"Access Token: {data.get('access', 'N/A')[:50]}...")
        print(f"Refresh Token: {data.get('refresh', 'N/A')[:50]}...")
    else:
        print("\n✗ Login failed")
        print(f"Error: {response.json()}")
        
except requests.exceptions.ConnectionError:
    print("✗ Connection Error: Make sure Django server is running!")
    print("  Run: python manage.py runserver")
except Exception as e:
    print(f"✗ Error: {e}")

