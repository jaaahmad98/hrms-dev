# 🚀 Postman Testing Guide for HRMS Backend

## 📋 Table of Contents
1. [Setup & Configuration](#setup--configuration)
2. [Authentication Examples](#authentication-examples)
3. [User Management](#user-management)
4. [Company & Department](#company--department)
5. [Profile Management](#profile-management)
6. [Leave Management](#leave-management)
7. [File Upload Examples](#file-upload-examples)
8. [Common Issues & Solutions](#common-issues--solutions)

---

## 🔧 Setup & Configuration

### Base URL
```
http://127.0.0.1:8000/api/
```

### Important Headers
For most requests, you'll need:
- **Content-Type**: `application/json`
- **Authorization**: `Bearer <access_token>` (for protected endpoints)

---

## 🔐 Authentication Examples

### 1. Login (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/login/`

**Headers:**
```
Content-Type: application/json
```

**Body (raw JSON):**
```json
{
    "username": "admin",
    "password": "admin123",
    "device_info": "Postman-Test-Device"
}
```

**Expected Response (200):**
```json
{
    "message": "Login successful",
    "staff_id": 1,
    "username": "admin",
    "role": "admin",
    "profile": {
        "full_name": "Admin User",
        "departmentFK": 1,
        "companyFK": 1
    },
    "refresh": "eyJ0eXAiOiJKV1QiLCJhbGc...",
    "access": "eyJ0eXAiOiJKV1QiLCJhbGc..."
}
```

**📝 Postman Steps:**
1. Method: `POST`
2. URL: `http://127.0.0.1:8000/api/login/`
3. Headers tab → Add `Content-Type: application/json`
4. Body tab → Select `raw` → Choose `JSON`
5. Paste the JSON body above
6. Click **Send**

**💡 Save the `access` token for other requests!**

---

### 2. Refresh Token (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/refresh-token/`

**Body:**
```json
{
    "refresh": "your_refresh_token_here"
}
```

---

## 👥 User Management

### 3.  (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/create-user/`

**Headers:**
```
Content-Type: application/json
Authorization: Bearer <your_access_token>
```

**Body:**
```json
{
    "username": "john.doe",
    "password": "password123",
    "roleFk": 3,
    "device_info": "iPhone-12"
}
```

**Note:** `roleFk` values: 1=Admin, 2=HR, 3=Employee

---

### 4. List Users (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/list-users/`

**Headers:**
```
Authorization: Bearer <your_access_token>
```

**No body needed** - Just send the request!

---

### 5. Get User by Company (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/get-users-by-company/1/`

Replace `1` with your company ID.

---

## 🏢 Company & Department

### 6. Create Company (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/create-company/`

**Headers:**
```
Content-Type: application/json
Authorization: Bearer <your_access_token>
```

**Body:**
```json
{
    "company_name": "Tech Solutions Inc",
    "company_address1": "123 Main Street",
    "company_address2": "Suite 100",
    "company_address3": "Building A",
    "company_phone": "+1234567890",
    "company_email": "contact@techsolutions.com"
}
```

---

### 7. Create Department (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/create-department/`

**Body:**
```json
{
    "department_name": "Engineering",
    "companyFK": 1
}
```

---

### 8. List Departments by Company (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/list-departments/company/1/`

---

## 👤 Profile Management

### 9. Create Profile (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/create-profile/`

**Body:**
```json
{
    "staffFK": 1,
    "departmentFK": 1,
    "full_name": "John Doe",
    "gender": "Male",
    "position": "Software Engineer",
    "email": "john.doe@example.com",
    "phone_number": "+1234567890",
    "date_of_birth": "1990-01-15",
    "ic_number": "123456789",
    "date_of_joining": "2024-01-01"
}
```

---

### 10. Get Profile Details (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/get-profile/1/`

Replace `1` with profile ID.

---

## 🏖️ Leave Management

### 11. Get Leave Types (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/api/leave-type-list/`

**Headers:**
```
Authorization: Bearer <your_access_token>
```

---

### 12. Apply Leave Request (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/api/apply-leave-request/1/`

Replace `1` with staff_id.

**Body:**
```json
{
    "profileFK": 1,
    "leave_type_id": 1,
    "start_date": "2024-12-20",
    "end_date": "2024-12-22",
    "reason": "Family vacation",
    "is_half_day": false,
    "job_taken_over_by": "Jane Smith"
}
```

---

### 13. Get Staff Leave Dashboard (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/api/staff-leave-dashboard/1/`

---

### 14. Get Leave Balance (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/api/get-leave-balance/1/`

---

### 15. Update Leave Status (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/api/manage-leave-request/1/update-status/`

Replace `1` with request_id.

**Body:**
```json
{
    "status": "Approved",
    "approved_by": 1,
    "remarks": "Approved for vacation"
}
```

**Status options:** `Pending`, `Approved`, `Rejected`

---

### 16. Assign Position (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/api/assign-position/1/`

Replace `1` with staff_id.

**Body:**
```json
{
    "position_id": 1
}
```

---

## 📁 File Upload Examples

### 17. Upload Scanned Form (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/api/upload-scanned-form/`

**Headers:**
```
Authorization: Bearer <your_access_token>
```

**⚠️ Important:** Do NOT set `Content-Type` header manually for file uploads!

**Body (form-data):**
- Key: `request_id` → Value: `1` (Text)
- Key: `scanned_form` → Value: [Select File] (File)

**📝 Postman Steps:**
1. Method: `POST`
2. URL: `http://127.0.0.1:8000/api/api/upload-scanned-form/`
3. Headers tab → Add `Authorization: Bearer <token>`
4. Body tab → Select `form-data`
5. Add key `request_id` (type: Text) → Value: `1`
6. Add key `scanned_form` (type: File) → Click "Select Files"
7. Choose a PDF/image file
8. Click **Send**

---

### 18. Get Scanned Form (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/api/get-scanned-form/1/`

Replace `1` with request_id.

---

### 19. Delete Scanned Form (DELETE)
**Endpoint:** `DELETE http://127.0.0.1:8000/api/api/delete_scanned_form/1/`

---

## ⏰ Clock Management

### 20. Clock In (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/clock-in/`

**Body:**
```json
{
    "latitude": 3.1390,
    "longitude": 101.6869,
    "device_info": "iPhone-12-Pro"
}
```

---

### 21. Clock Out (POST)
**Endpoint:** `POST http://127.0.0.1:8000/api/clock-out/`

**Body:**
```json
{
    "latitude": 3.1390,
    "longitude": 101.6869,
    "device_info": "iPhone-12-Pro"
}
```

---

### 22. Get Clock Status (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/clock-status/1/`

---

## 📊 Dashboard Examples

### 23. Staff Dashboard (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/staff-dashboard/`

---

### 24. Admin Dashboard (GET)
**Endpoint:** `GET http://127.0.0.1:8000/api/admin-dashboard/`

---

## 🎯 Postman Collection Setup Tips

### Create Environment Variables
1. Click **Environments** → **+** (Create new)
2. Name it: `HRMS Local`
3. Add variables:
   - `base_url`: `http://127.0.0.1:8000/api`
   - `access_token`: (leave empty, will be set after login)
   - `refresh_token`: (leave empty)

### Use Variables in Requests
Instead of hardcoding URLs:
- Use: `{{base_url}}/login/`
- Use: `{{access_token}}` in Authorization header

### Auto-save Token Script (Postman Tests)
Add this to your Login request's **Tests** tab:
```javascript
if (pm.response.code === 200) {
    var jsonData = pm.response.json();
    pm.environment.set("access_token", jsonData.access);
    pm.environment.set("refresh_token", jsonData.refresh);
    console.log("Tokens saved!");
}
```

Then in other requests, use:
```
Authorization: Bearer {{access_token}}
```

---

## ❌ Common Issues & Solutions

### Issue 1: 401 Unauthorized
**Problem:** Missing or invalid token
**Solution:** 
- Login again to get a new token
- Check if token is expired (use refresh token)

### Issue 2: 403 Forbidden
**Problem:** User doesn't have permission
**Solution:** 
- Check user role (Admin/HR/Employee)
- Verify the endpoint requires specific permissions

### Issue 3: 400 Bad Request
**Problem:** Invalid data format
**Solution:**
- Check JSON syntax
- Verify all required fields are present
- Check data types (dates, numbers, etc.)

### Issue 4: 404 Not Found
**Problem:** Wrong URL or ID doesn't exist
**Solution:**
- Verify the endpoint URL
- Check if the ID exists in database
- Ensure Django server is running

### Issue 5: File Upload Not Working
**Problem:** Using JSON instead of form-data
**Solution:**
- Use `form-data` in Body tab, not `raw`
- Don't set `Content-Type` header manually
- Select file type, not text

---

## 🔍 Testing Checklist

- [ ] Server is running (`python manage.py runserver`)
- [ ] Database is migrated (`python manage.py migrate`)
- [ ] Created test users in database
- [ ] Login works and token is saved
- [ ] Protected endpoints use Authorization header
- [ ] File uploads use form-data, not JSON
- [ ] All required fields are included in requests

---

## 📝 Quick Reference

| Method | Endpoint Pattern | Auth Required |
|--------|-----------------|---------------|
| POST | `/login/` | ❌ No |
| GET | `/list-users/` | ✅ Yes |
| POST | `/create-user/` | ✅ Yes |
| GET | `/get-profile/{id}/` | ✅ Yes |
| POST | `/api/apply-leave-request/{id}/` | ✅ Yes |
| DELETE | `/api/delete_scanned_form/{id}/` | ✅ Yes |

---

**Happy Testing! 🚀**



