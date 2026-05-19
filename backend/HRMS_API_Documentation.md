# HRMS API Documentation

## 🔗 Base URL
```
http://127.0.0.1:8000/api/
```

## 🔐 Authentication
All protected endpoints require a valid JWT token in the Authorization header:
```
Authorization: Bearer <access_token>
```

## 📋 Table of Contents
1. [Authentication](#authentication)
2. [User Management](#user-management)
3. [Profile Management](#profile-management)
4. [Company Management](#company-management)
5. [Department Management](#department-management)
6. [Location Management](#location-management)
7. [StaffLocation Management](#stafflocation-management)
8. [Shift Management](#shift-management)
9. [Clock Management](#clock-management)
10. [Dashboard](#dashboard)
11. [Related Data Management](#related-data-management)
12. [Error Responses](#error-responses)

---

## 🔐 Authentication

### Login
**POST** `/api/login/`

**Request Body:**
```json
{
    "username": "string",
    "password": "string",
    "device_info": "string"
}
```

**Response (200):**
```json
{
    "message": "Login successful",
    "staff_id": 1,
    "username": "john.doe",
    "role": "admin",
    "profile": {
        "full_name": "John Doe",
        "departmentFK": 1,
        "companyFK": 1
    },
    "refresh": "refresh_token_string",
    "access": "access_token_string"
}
```

**Error Responses:**
- `400`: Missing fields
  ```json
  {
      "error": "Missing fields"
  }
  ```
- `401`: Invalid credentials
```json
{
    "error": "Invalid credentials"
}
```
- `403`: Employee device restriction
  ```json
  {
      "error": "Employee can login only from registered device"
  }
  ```

### Refresh Token
**POST** `/api/refresh-token/`

**Request Body:**
```json
{
    "refresh": "refresh_token_string"
}
```

---

## 👥 User Management

### Create User
**POST** `/api/create-user/`

**Request Body:**
```json
{
    "username": "string",
    "password": "string",
    "roleFk": 1,
    "device_info": "string"
}
```

**Response (201):**
```json
{
    "message": "User successfully created",
    "user": {
        "id": 1,
        "username": "string",
        "role_name": "admin",
        "role_id": 1,
        "device_info": "string"
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "username": ["This field is required."],
      "password": ["This field is required."],
      "roleFk": ["This field is required."]
  }
  ```
- `400`: Username already exists
  ```json
  {
      "error": "Staff with this username already exists."
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```

### Update User
**POST** `/api/update-user/{staff_id}/`

**Request Body:**
```json
{
    "username": "string",
    "password": "string (optional - leave blank to keep current password)",
    "roleFk": 1,
    "device_info": "string (optional)"
}
```

**Example Request Body (with password update):**
```json
{
    "username": "john.doe",
    "password": "newpassword123",
    "roleFk": 2,
    "device_info": "iPhone 15"
}
```

**Example Request Body (without password update):**
```json
{
    "username": "john.doe",
    "roleFk": 2,
    "device_info": "iPhone 15"
}
```

**Response (200) - Password Updated:**
```json
{
    "message": "User successfully updated (password updated)",
    "password_updated": true,
    "user": {
        "id": 1,
        "username": "john.doe",
        "role_name": "hr",
        "role_id": 2,
        "device_info": "iPhone 15"
    }
}
```

**Response (200) - Password Unchanged:**
```json
{
    "message": "User successfully updated (password unchanged)",
    "password_updated": false,
    "user": {
        "id": 1,
        "username": "john.doe",
        "role_name": "hr",
        "role_id": 2,
        "device_info": "iPhone 15"
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "username": ["This field is required."]
  }
  ```
- `400`: Username already exists
  ```json
  {
      "error": "Staff with this username already exists."
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: User not found
  ```json
  {
      "error": "User not found"
  }
  ```

### Delete User
**POST** `/api/delete-user/{staff_id}/`

**Response (204):**
```json
{
    "message": "User successfully deleted"
}
```

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: User not found
  ```json
  {
      "error": "User not found"
  }
  ```

### Reset Device Info
**POST** `/api/reset-device-info/{staff_id}/`

**Description:** Reset device info for a staff member, allowing them to login from a new device. Only Admin and HR (from the same company) can use this function.

**Permissions:** Admin (can reset any staff) or HR (can only reset staff from their company)

**Response (200):**
```json
{
    "success": true,
    "message": "Device info successfully reset",
    "staff_info": {
        "id": 123,
        "username": "john.doe",
        "role_name": "Employee",
        "department": "IT Department",
        "company": "Acme Corp",
        "old_device_info": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)...",
        "new_device_info": null
    }
}
```

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (HR trying to reset staff from different company)
  ```json
  {
      "error": "You can only reset device info for staff in your company"
  }
  ```
- `404`: Staff not found
  ```json
  {
      "error": "Staff not found"
  }
  ```
- `404`: Profile not found
  ```json
  {
      "error": "Profile not found for staff member"
  }
  ```

### Update Own Password
**POST** `/api/update-own-password/`

**Description:** Allow users to update their own password. Requires current password for verification.

**Permissions:** Any authenticated user (can only update their own password)

**Request Body:**
```json
{
    "current_password": "string",
    "new_password": "string"
}
```

**Response (200):**
```json
{
    "success": true,
    "message": "Password updated successfully"
}
```

**Error Responses:**
- `400`: Missing fields
  ```json
  {
      "error": "Both current_password and new_password are required"
  }
  ```
- `400`: Password too short
  ```json
  {
      "error": "New password must be at least 6 characters long"
  }
  ```
- `400`: Incorrect current password
  ```json
  {
      "error": "Current password is incorrect"
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```

### List Users
**GET** `/api/list-users/`

**Query Parameters:**
- `page`: Page number (default: 1)
- `page_size`: Number of users per page (default: 10, max: 100)

**Response (200):**
```json
{
    "success": true,
    "message": "Users retrieved successfully",
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_users": 50,
        "total_pages": 5,
        "has_next": true,
        "has_previous": false,
        "next_page": 2,
        "previous_page": null
    },
    "users": [
        {
            "id": 1,
            "username": "admin.user",
            "role_name": "admin",
            "role_id": 1,
            "device_info": "Desktop PC"
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```



### Get Users by Company (Detailed)
**GET** `/api/get-users-by-company/{company_id}/`

**Description:** Get detailed information for all users in a specific company including username, role, device info, shifts, locations, and department.

**Query Parameters:**
- `page`: Page number (default: 1)
- `page_size`: Number of users per page (default: 10, max: 100)

**Response (200):**
```json
{
    "success": true,
    "message": "Users from company 'Tech Solutions Ltd' retrieved successfully",
    "company_info": {
        "company_id": 1,
        "company_name": "Tech Solutions Ltd"
    },
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_users": 5,
        "total_pages": 1,
        "has_next": false,
        "has_previous": false,
        "next_page": null,
        "previous_page": null
    },
    "users": [
        {
            "staff": {
                "id": 1,
                "username": "john.doe",
                "role_name": "employee",
                "role_id": 3,
                "device_info": "iPhone 15"
            },
            "department": {
                "id": 1,
                "name": "IT Department",
                "location": "Level 2, Building A"
            },
            "location_assignments": [
                {
                    "id": 1,
                    "location_name": "Main Office",
                    "location_type": "Headquarters",
                    "assigned_date": "2024-01-15"
                }
            ],
            "shift_assignments": [
                {
                    "id": 1,
                    "location_name": "Main Office",
                    "shift_name": "Morning Shift",
                    "shift_type": "morning",
                    "start_hour": "08:00:00",
                    "end_hour": "17:00:00",
                    "start_date": "2025-01-01",
                    "end_date": "2025-12-31",
                    "is_active": true
                }
            ]
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (HR can only access their own company)
- `404`: Company not found

### List Users by Department
**GET** `/api/list-users/department/{department_id}/`

**Query Parameters:**
- `page`: Page number (default: 1)
- `page_size`: Number of users per page (default: 10, max: 100)

**Response (200):**
```json
{
    "success": true,
    "message": "Users from department 'HR Department' from company 'Company Name' retrieved successfully",
    "department_info": {
        "department_id": 1,
        "department_name": "HR Department",
        "department_location": "Level 1, Building A",
        "company_id": 1,
        "company_name": "Company Name"
    },
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_users": 5,
        "total_pages": 1,
        "has_next": false,
        "has_previous": false,
        "next_page": null,
        "previous_page": null
    },
    "users": [
        {
            "id": 2,
            "username": "jane.smith",
            "role_name": "hr",
            "role_id": 2,
            "device_info": "Samsung Galaxy S24"
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin only)
- `404`: Department not found

### List Admin Users
**GET** `/api/list-admin-users/`

**Query Parameters:**
- `page`: Page number (default: 1)
- `page_size`: Number of users per page (default: 10, max: 100)

**Response (200):**
```json
{
    "success": true,
    "message": "Admin users retrieved successfully",
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_users": 2,
        "total_pages": 1,
        "has_next": false,
        "has_previous": false,
        "next_page": null,
        "previous_page": null
    },
    "admin_users": [
        {
            "id": 1,
            "username": "admin1",
            "role_name": "admin",
            "role_id": 1,
            "device_info": "Windows PC"
        },
        {
            "id": 3,
            "username": "admin2",
            "role_name": "admin",
            "role_id": 1,
            "device_info": "MacBook Pro"
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin only)
- `404`: Admin role not found

### List Users by Company ID
**GET** `/api/list-users-by-company/{company_id}/`

**Query Parameters:**
- `page`: Page number (default: 1)
- `page_size`: Number of users per page (default: 10, max: 100)

**Response (200):**
```json
{
    "success": true,
    "message": "Users from company 'Example Corp' retrieved successfully",
    "company_info": {
        "company_id": 1,
        "company_name": "Example Corp",
        "company_address": "123 Main Street, Level 1, Business District, 50000",
        "company_phone": "+60123456789",
        "company_email": "info@example.com"
    },
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_users": 5,
        "total_pages": 1,
        "has_next": false,
        "has_previous": false,
        "next_page": null,
        "previous_page": null
    },
    "users": [
        {
            "id": 2,
            "username": "jane.smith",
            "role_name": "hr",
            "role_id": 2,
            "device_info": "Samsung Galaxy S24"
        },
        {
            "id": 4,
            "username": "john.doe",
            "role_name": "employee",
            "role_id": 3,
            "device_info": "iPhone 15"
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (HR can only access their own company)
- `404`: Company not found



---

## 👤 Profile Management

### Create Profile
**POST** `/api/create-profile/`

**Required Fields Only:**
```json
{
    "staffFK": 1,
    "departmentFK": 1,
    "full_name": "John Doe"
}
```

**Optional Fields (can be added later via update):**
```json
{
    "staffFK": 1,
    "departmentFK": 1,
    "full_name": "John Doe",
    "gender": "Male",
    "position": "Software Developer",
    "email": "john.doe@company.com",
    "phone_number": "+60123456789",
    "current_address1": "123 Main Street",
    "current_address2": "Apt 4B",
    "current_address3": "Kuala Lumpur, 50000",
    "mailing_address1": "123 Main Street",
    "mailing_address2": "Apt 4B", 
    "mailing_address3": "Kuala Lumpur, 50000",
    "home_phone": "+60123456789",
    "race": "Malay",
    "marital_status": "Single",
    "date_of_birth": "1990-05-15",
    "place_of_birth": "Kuala Lumpur",
    "nationality": "Malaysian",
    "religion": "Islam",
    "ic_number": "900515-01-1234",
    "kwsp_number": "1234567890",
    "socso_number": "1234567890",
    "father_name": "Ahmad Doe",
    "father_occupation": "Engineer",
    "health_status": "Good",
    "health_description": "No health issues",
    "date_of_joining": "2020-01-15",
    "bank_name": "Maybank",
    "bank_account_number": "1234567890"
}
```

**Note**: Only `staffFK`, `departmentFK`, and `full_name` are required. All other fields are optional and can be updated later. The company is automatically determined through the department's company relationship.

**Response (201):**
```json
{
    "message": "Profile successfully created",
    "profile": {
        "id": 1,
        "staffFK": 1,
        "departmentFK": 1,
        "full_name": "John Doe",
        "gender": null,
        "position": null,
        "email": null,
        "phone_number": null
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "staffFK": ["This field is required."],
      "departmentFK": ["This field is required."],
      "full_name": ["This field is required."]
  }
  ```
- `400`: Email validation error (if provided)
  ```json
  {
      "email": ["Enter a valid email address."]
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```

### Get Profile Details
**GET** `/api/get-profile/{profile_id}/`

**Response (200):**
```json
{
    "success": true,
    "profile": {
        "id": 1,
        "staffFK": 1,
        "departmentFK": 1,
        "full_name": "string",
        "gender": "string",
        "position": "string",
        "current_address1": "string",
        "current_address2": "string",
        "current_address3": "string",
        "mailing_address1": "string",
        "mailing_address2": "string",
        "mailing_address3": "string",
        "home_phone": "string",
        "phone_number": "string",
        "email": "string",
        "race": "string",
        "marital_status": "string",
        "date_of_birth": "YYYY-MM-DD",
        "place_of_birth": "string",
        "nationality": "string",
        "religion": "string",
        "ic_number": "string",
        "kwsp_number": "string",
        "socso_number": "string",
        "father_name": "string",
        "father_occupation": "string",
        "health_status": "string",
        "health_description": "string",
        "date_of_joining": "YYYY-MM-DD",
        "bank_name": "string",
        "bank_account_number": "string"
    }
}
```

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: Profile not found
  ```json
  {
      "success": false,
      "error": "Profile not found"
  }
  ```

### Get Profile by Staff ID
**GET** `/api/get-profile-by-staff/{staff_id}/`

**Description:** Get detailed profile information by staff ID instead of profile ID. This endpoint is useful when you have a staff ID and need to retrieve their profile information.

**Response (200):**
```json
{
    "success": true,
    "message": "Profile details for John Doe retrieved successfully",
    "data": {
        "id": 1,
        "staff_id": 1,
        "staff_username": "john.doe",
        "full_name": "John Doe",
        "gender": "Male",
        "position": "Software Developer",
        "current_address1": "123 Main Street",
        "current_address2": "Apt 4B",
        "current_address3": "Kuala Lumpur, 50000",
        "mailing_address1": "123 Main Street",
        "mailing_address2": "Apt 4B",
        "mailing_address3": "Kuala Lumpur, 50000",
        "home_phone": "+60123456789",
        "phone_number": "+60123456789",
        "email": "john.doe@company.com",
        "race": "Malay",
        "marital_status": "Single",
        "date_of_birth": "1990-05-15",
        "place_of_birth": "Kuala Lumpur",
        "nationality": "Malaysian",
        "religion": "Islam",
        "ic_number": "900515-01-1234",
        "kwsp_number": "1234567890",
        "socso_number": "1234567890",
        "father_name": "Ahmad Doe",
        "father_occupation": "Engineer",
        "health_status": "Good",
        "health_description": "No health issues",
        "date_of_joining": "2020-01-15",
        "bank_name": "Maybank",
        "bank_account_number": "1234567890",
        "department_info": {
            "department_id": 1,
            "department_name": "IT Department",
            "department_location": "Kuala Lumpur Office",
            "company_id": 1,
            "company_name": "Tech Solutions Sdn Bhd"
        },
        "spouse_info": [],
        "emergency_contacts": [],
        "children_info": [],
        "education_info": [],
        "work_experience": [],
        "cocurricular_activities": []
    }
}
```

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
  ```json
  {
      "success": false,
      "error": "You do not have permission to view this profile."
  }
  ```
- `404`: Profile not found for this staff member
  ```json
  {
      "success": false,
      "error": "Profile not found for this staff member"
  }
  ```

### Update Profile
**POST** `/api/update-profile/{profile_id}/`

**Request Body:** Same as Create Profile (partial updates supported)

**Example Request Body (Partial Update):**
```json
{
    "full_name": "John Doe Updated",
    "phone_number": "+60123456789",
    "email": "john.doe.updated@company.com",
    "position": "Senior Developer"
}
```

**Example Request Body (Full Update):**
```json
{
    "staffFK": 1,
    "departmentFK": 1,
    "full_name": "John Doe Updated",
        "gender": "Male",
    "position": "Senior Developer",
    "current_address1": "123 Updated Street",
    "current_address2": "Suite 456",
    "current_address3": "Updated City",
    "mailing_address1": "123 Updated Street",
    "mailing_address2": "Suite 456",
    "mailing_address3": "Updated City",
    "home_phone": "+60123456789",
        "phone_number": "+60123456789",
    "email": "john.doe.updated@company.com",
        "race": "Malay",
        "marital_status": "Married",
    "date_of_birth": "1990-05-15",
        "place_of_birth": "Kuala Lumpur",
        "nationality": "Malaysian",
        "religion": "Islam",
    "ic_number": "900515-01-1234",
    "kwsp_number": "1234567890",
    "socso_number": "1234567890",
    "father_name": "Ahmad Doe",
    "father_occupation": "Engineer",
        "health_status": "Good",
    "health_description": "No health issues",
        "date_of_joining": "2020-01-15",
        "bank_name": "Maybank",
    "bank_account_number": "1234567890"
}
```

**Response (200):**
```json
{
    "message": "Profile successfully updated",
    "profile": {
                "id": 1,
        "staffFK": 1,
        "departmentFK": 1,
        "full_name": "John Doe Updated",
        "gender": "Male",
        "position": "Senior Developer",
        "phone_number": "+60123456789",
        "email": "john.doe.updated@company.com"
    }
}
```

**Error Responses:**
- `400`: Validation errors
- `401`: Unauthorized
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
- `404`: Profile not found

### Delete Profile
**POST** `/api/delete-profile/{profile_id}/`

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
- `404`: Profile not found

---

## 🏢 Company Management

### List Companies
**GET** `/api/list-companies/`

**Query Parameters:**
- `page`: Page number (default: 1)
- `page_size`: Number of companies per page (default: 10, max: 100)

**Response (200):**
```json
{
    "success": true,
    "message": "Companies retrieved successfully",
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_companies": 5,
        "total_pages": 1,
        "has_next": false,
        "has_previous": false,
        "next_page": null,
        "previous_page": null
    },
    "companies": [
        {
            "id": 1,
            "company_name": "Tech Solutions Ltd",
            "company_address1": "123 Business Park",
            "company_address2": "Level 5",
            "company_address3": "Kuala Lumpur, 50000",
            "company_phone": "+603-1234-5678",
            "company_email": "info@techsolutions.com",
            "full_address": "123 Business Park, Level 5, Kuala Lumpur, 50000",
            "statistics": {
                "total_departments": 3,
                "total_locations": 2,
                "total_staff": 25,
                "total_shifts": 5
            }
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```

### Create Company
**POST** `/api/create-company/`

**Request Body:**
```json
{
    "company_name": "string",
    "company_address1": "string",
    "company_address2": "string",
    "company_address3": "string",
    "company_phone": "string",
    "company_email": "string"
}
```

**Response (201):**
```json
{
    "message": "Company successfully created",
    "company": {
        "id": 1,
        "company_name": "string",
        "company_address1": "string",
        "company_address2": "string",
        "company_address3": "string",
        "company_phone": "string",
        "company_email": "string"
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "company_name": ["This field is required."],
      "company_email": ["Enter a valid email address."]
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```

### Get Company Details
**GET** `/api/get-company/{company_id}/`

**Response (200):**
```json
{
    "success": true,
    "message": "Company details for 'Company Name' retrieved successfully",
    "data": {
        "company": {
            "id": 1,
            "name": "Company Name",
            "address": "123 Main Street, Suite 100, Business District, 50000",
            "phone": "+1-555-0123",
            "email": "info@company.com",
            "address1": "123 Main Street",
            "address2": "Suite 100",
            "address3": "Business District, 50000"
        },
        "statistics": {
            "total_departments": 5,
            "total_locations": 3,
            "total_shifts": 8,
            "total_staff": 25
        },
        "departments": [
            {
                "id": 1,
                "department_name": "Human Resources"
            }
        ],
        "locations": [
            {
                "id": 1,
                "location_name": "Main Office"
            }
        ],
        "shifts": [
            {
                "id": 1,
                "shift_name": "Morning Shift"
            }
        ]
    }
}
```

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin or Company HR only, HR can only access their own company)
  ```json
  {
      "success": false,
      "error": "You can only access details for your own company"
  }
  ```
- `404`: Company not found
  ```json
  {
      "success": false,
      "error": "Company not found"
  }
  ```
- `500`: Internal server error
  ```json
  {
      "success": false,
      "error": "HR profile not found. Please create a profile first."
  }
  ```

### Update Company
**POST** `/api/update-company/{company_id}/`

**Request Body:**
```json
{
    "company_name": "string",
    "company_address1": "string",
    "company_address2": "string",
    "company_address3": "string",
    "company_phone": "string",
    "company_email": "string"
}
```

**Example Request Body (Partial Update):**
```json
{
    "company_phone": "+603-1234-5678",
    "company_email": "info.updated@company.com"
}
```

**Example Request Body (Full Update):**
```json
{
    "company_name": "Updated Company Name",
    "company_address1": "456 Updated Business Park",
    "company_address2": "Level 10",
    "company_address3": "Updated City, 50000",
    "company_phone": "+603-1234-5678",
    "company_email": "info.updated@company.com"
}
```

**Response (200):**
```json
{
    "message": "Company successfully updated",
    "company": {
        "id": 1,
        "company_name": "Updated Company Name",
        "company_address1": "456 Updated Business Park",
        "company_address2": "Level 10",
        "company_address3": "Updated City, 50000",
        "company_phone": "+603-1234-5678",
        "company_email": "info.updated@company.com"
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "company_name": ["This field is required."],
      "company_address1": ["This field is required."],
      "company_phone": ["This field is required."],
      "company_email": ["Enter a valid email address."]
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: Company not found
  ```json
  {
      "error": "Company not found"
  }
  ```

### Delete Company
**POST** `/api/delete-company/{company_id}/`

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: Company not found
  ```json
  {
      "error": "Company not found"
  }
  ```



## 🏢 Department Management

### Create Department
**POST** `/api/create-department/`

**Request Body:**
```json
{
    "department_name": "string",
    "department_location": "string",
    "companyFK": 1
}
```

**Response (201):**
```json
{
    "message": "Department successfully created",
    "department": {
        "id": 4,
        "department_name": "HR",
        "department_location": "Plaza Azalea",
        "companyFK": 5
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "department_name": ["This field is required."],
      "department_location": ["This field is required."],
      "companyFK": ["This field is required."]
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```

### Get Department Details
**GET** `/api/get-department/{department_id}/`

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin or Company HR only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: Department not found
  ```json
  {
      "success": false,
      "error": "Department not found"
  }
  ```

### Update Department
**POST** `/api/update-department/{department_id}/`

**Request Body:**
```json
{
    "department_name": "string",
    "department_location": "string",
    "companyFK": 1
}
```

**Example Request Body (Partial Update):**
```json
{
    "department_location": "Level 5, Building B"
}
```

**Example Request Body (Full Update):**
```json
{
    "department_name": "Updated IT Department",
    "department_location": "Level 5, Building B",
    "companyFK": 1
}
```

**Response (200):**
```json
{
    "message": "Department successfully updated",
        "department": {
            "id": 1,
        "department_name": "Updated IT Department",
        "department_location": "Level 5, Building B",
        "companyFK": 1
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "department_name": ["This field is required."],
      "companyFK": ["This field is required."]
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: Department not found
  ```json
  {
      "error": "Department not found"
  }
  ```

### Delete Department
**POST** `/api/delete-department/{department_id}/`

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: Department not found
  ```json
  {
      "error": "Department not found"
  }
  ```

### List Departments by Company
**GET** `/api/list-departments/company/{company_id}/`

**Response (200):**
```json
{
    "success": true,
    "message": "Departments for company 'Company Name' retrieved successfully",
    "data": {
        "company": {
            "id": 1,
            "company_name": "Company Name"
        },
        "total_departments": 3,
        "departments": [
            {
            "id": 1,
                "department_name": "Human Resources",
                "department_location": "Level 1, Building A",
                "total_staff": 5
            },
            {
                "id": 2,
                "department_name": "Information Technology",
                "department_location": "Level 2, Building A",
                "total_staff": 12
            },
            {
                "id": 3,
                "department_name": "Finance",
                "department_location": "Level 3, Building A",
                "total_staff": 8
            }
        ]
    }
}
```

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: Company not found
  ```json
  {
      "success": false,
      "error": "Company not found"
  }
  ```

---

## 📍 Location Management

### Create Location
**POST** `/api/create-location/`

**Request Body:**
```json
{
    "location_name": "string",
    "location_type": "string",
    "latitude": 0.0,
    "longitude": 0.0,
    "radius": 0,
    "address1": "string",
    "address2": "string",
    "address3": "string",
    "companyFK": 1
}
```

**Response (201):**
```json
{
    "message": "Location successfully created",
    "location": {
        "id": 1,
        "location_name": "string",
        "location_type": "string",
        "latitude": 0.0,
        "longitude": 0.0,
        "radius": 0,
        "address1": "string",
        "address2": "string",
        "address3": "string",
        "companyFK": 1,
        "is_deleted": false
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "location_name": ["This field is required."],
      "latitude": ["This field is required."],
      "longitude": ["This field is required."],
      "companyFK": ["This field is required."]
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin or Company HR only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```

### Get Location Details
**GET** `/api/get-location/{location_id}/`

**Response (200):**
```json
{
    "success": true,
    "message": "Location details for 'location_name' retrieved successfully",
    "data": {
        "id": 1,
        "location_name": "string",
        "location_type": "string",
        "latitude": 0.0,
        "longitude": 0.0,
        "radius": 0,
        "address1": "string",
        "address2": "string",
        "address3": "string",
        "company_id": 1,
        "company_name": "string"
    }
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)
- `404`: Location not found

### Update Location
**POST** `/api/update-location/{location_id}/`

**Request Body:**
```json
{
    "location_name": "string",
    "location_type": "string",
    "latitude": 0.0,
    "longitude": 0.0,
    "radius": 0,
    "address1": "string",
    "address2": "string",
    "address3": "string",
    "companyFK": 1
}
```

**Example Request Body (Partial Update):**
```json
{
    "radius": 150,
    "address1": "789 Updated Business Center"
}
```

**Example Request Body (Full Update):**
```json
{
    "location_name": "Updated Branch Office",
    "location_type": "Branch",
        "latitude": 3.1390,
        "longitude": 101.6869,
    "radius": 150,
    "address1": "789 Updated Business Center",
    "address2": "Level 3",
    "address3": "Updated District, 50100",
    "companyFK": 1
}
```

**Response (200):**
```json
{
    "message": "Location successfully updated",
    "location": {
        "id": 1,
        "location_name": "Updated Branch Office",
        "location_type": "Branch",
        "latitude": 3.1390,
        "longitude": 101.6869,
        "radius": 150,
        "address1": "789 Updated Business Center",
        "address2": "Level 3",
        "address3": "Updated District, 50100",
        "companyFK": 1,
        "is_deleted": false
    }
}
```

**Error Responses:**
- `400`: Validation errors
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)
- `404`: Location not found

### Delete Location
**POST** `/api/delete-location/{location_id}/`

**Response (200):**
```json
{
    "message": "Location deleted"
}
```

**Note:** This endpoint performs a soft delete. The location is marked as deleted (`is_deleted: true`) but remains in the database to preserve historical clock log references.

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)
- `404`: Location not found

### List Locations by Company
**GET** `/api/list-locations/company/<int:company_id>/`

**Response (200):**
```json
{
    "success": true,
    "message": "Locations for company: Example Corp",
    "company_id": 1,
    "company_name": "Example Corp",
    "count": 2,
    "locations": [
        {
        "id": 1,
        "location_name": "Main Office",
            "location_type": "Headquarters",
        "latitude": 3.1390,
        "longitude": 101.6869,
        "radius": 100,
            "address1": "123 Main Street",
            "address2": "Level 1",
            "address3": "Business District, 50000",
            "companyFK": 1
        },
        {
            "id": 2,
            "location_name": "Branch Office",
            "location_type": "Branch",
            "latitude": 3.1500,
            "longitude": 101.7000,
            "radius": 150,
            "address1": "456 Branch Avenue",
            "address2": "Level 2",
            "address3": "Commercial Area, 50100",
            "companyFK": 1
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Insufficient permissions or not HR in the same company)
- `404`: Company not found
- `500`: Internal server error

### List Staff Locations by Staff
**GET** `/api/list-staff-locations/staff/{staff_id}/`

**Description:** Get location assignments for a specific staff member. This endpoint returns the locations that have been specifically assigned to the staff member through the StaffLocation system. Users can only view their own assignments, HR can view assignments for staff in their company, and Admin can view any assignments.

**Response (200):**
```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "staffFK": 1,
            "staff_username": "john.doe",
            "staff_email": "john@example.com",
            "locationFK": 1,
            "location_name": "Main Office",
            "location_address": "123 Main Street",
            "location_latitude": 3.1390,
            "location_longitude": 101.6869,
            "location_radius": 100,
            "company_name": "Example Corp",
            "assigned_date": "2024-01-15"
        },
        {
            "id": 2,
            "staffFK": 1,
            "staff_username": "john.doe",
            "staff_email": "john@example.com",
            "locationFK": 2,
            "location_name": "Branch Office",
            "location_address": "456 Branch Avenue",
            "location_latitude": 3.1500,
            "location_longitude": 101.7000,
            "location_radius": 150,
            "company_name": "Example Corp",
            "assigned_date": "2024-01-20"
        }
    ],
    "count": 2
}
```

**Key Fields for Clock In/Out:**
- `locationFK` → Use as `location_id` in clock-in/out API
- `location_latitude` → Use as `latitude` in clock-in/out API
- `location_longitude` → Use as `longitude` in clock-in/out API
- `location_radius` → Use for geofencing validation

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Can only view own assignments or company staff)
  ```json
  {
      "success": false,
      "error": "You can only view your own location assignments"
  }
  ```
- `404`: Profile not found
  ```json
  {
      "success": false,
      "error": "User profile not found"
  }
  ```

---

## StaffLocation Management

### Create Staff Location Assignment
**POST** `/api/create-staff-location/`

**Request Body:**
```json
{
    "staffFK": 2,
    "locationFK": 1
}
```

**Response (201):**
```json
{
    "success": true,
    "message": "Staff location assignment created successfully",
    "data": {
        "id": 1,
        "staffFK": 2,
        "staff_username": "john_doe",
        "staff_email": "john@example.com",
        "locationFK": 1,
        "location_name": "Main Office",
        "location_address": "123 Main Street",
        "location_latitude": 3.1390,
        "location_longitude": 101.6869,
        "company_name": "Example Corp",
        "assigned_date": "2024-01-15"
    }
}
```

**Error Responses:**
- `400`: Validation errors
- `403`: Forbidden (Admin or Company HR only)
- `500`: Internal server error

### Get Staff Location Details
**GET** `/api/get-staff-location/<int:stafflocation_id>/`

**Response (200):**
```json
{
    "success": true,
    "data": {
        "id": 1,
        "staffFK": 2,
        "staff_username": "john_doe",
        "staff_email": "john@example.com",
        "locationFK": 1,
        "location_name": "Main Office",
        "location_address": "123 Main Street",
        "location_latitude": 3.1390,
        "location_longitude": 101.6869,
        "company_name": "Example Corp",
        "assigned_date": "2024-01-15"
    }
}
```

**Error Responses:**
- `404`: Assignment not found
- `403`: Forbidden (Insufficient permissions or not HR in the same company)

### Update Staff Location Assignment
**PUT** `/api/update-staff-location/<int:stafflocation_id>/`

**Request Body:**
```json
{
    "staffFK": 3,
    "locationFK": 2
}
```

**Response (200):**
```json
{
    "success": true,
    "message": "Staff location assignment updated successfully",
    "data": {
        "id": 1,
        "staffFK": 3,
        "staff_username": "jane_smith",
        "staff_email": "jane@example.com",
        "locationFK": 2,
        "location_name": "Branch Office",
        "location_address": "456 Branch Ave",
        "location_latitude": 3.1390,
        "location_longitude": 101.6869,
        "company_name": "Example Corp",
        "assigned_date": "2024-01-15"
    }
}
```

**Error Responses:**
- `400`: Validation errors or no valid fields provided
- `404`: Assignment not found
- `403`: Forbidden (Admin or HR role required, or not HR in the same company)

### Delete Staff Location Assignment
**DELETE** `/api/delete-staff-location/<int:stafflocation_id>/`

**Response (200):**
```json
{
    "success": true,
    "message": "Staff location assignment removed: jane_smith from Branch Office"
}
```

**Error Responses:**
- `404`: Assignment not found
- `403`: Forbidden (Admin or HR role required, or not HR in the same company)

### List Staff Locations
**GET** `/api/list-staff-locations/`

**Response (200):**
```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "staffFK": 2,
            "staff_username": "john_doe",
            "staff_email": "john@example.com",
            "locationFK": 1,
            "location_name": "Main Office",
            "location_address": "123 Main Street",
            "location_latitude": 3.1390,
            "location_longitude": 101.6869,
            "location_radius": 100,
            "company_name": "Example Corp",
            "assigned_date": "2024-01-15"
        }
    ],
    "count": 1
}
```

### List Staff Locations by Company
**GET** `/api/list-staff-locations/company/<int:company_id>/`

**Response (200):**
```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "staffFK": 2,
            "staff_username": "john_doe",
            "staff_email": "john@example.com",
            "locationFK": 1,
            "location_name": "Main Office",
            "location_address": "123 Main Street",
            "location_latitude": 3.1390,
            "location_longitude": 101.6869,
            "location_radius": 100,
            "company_name": "Example Corp",
            "assigned_date": "2024-01-15"
        }
    ],
    "count": 1
}
```

**Error Responses:**
- `403`: Forbidden (Insufficient permissions)

### Manage Staff Locations
**POST** `/api/manage-staff-locations/`

**Description:** Unified endpoint for managing staff location assignments. Supports add, remove, and replace operations in one flexible endpoint.

**Request Body:**
```json
{
    "staffFK": 1,
    "action": "add",  // "add", "remove", or "replace"
    "location_ids": [2, 3, 4, 5]
}
```

**Actions:**
- **`"add"`**: Add new locations (fails if already assigned)
- **`"remove"`**: Remove specific locations (fails if not assigned)  
- **`"replace"`**: Replace all assignments with new ones

**Response Examples:**

**Add Action (201):**
```json
{
    "success": true,
    "message": "Staff successfully assigned to 3 new locations",
    "data": [
        {
            "id": 1,
            "staffFK": 1,
            "staff_username": "john.doe",
            "staff_email": "john@example.com",
            "locationFK": 2,
            "location_name": "Branch Office",
            "location_address": "456 Branch Avenue",
            "location_latitude": 3.1500,
            "location_longitude": 101.7000,
            "location_radius": 150,
            "company_name": "Example Corp",
            "assigned_date": "2024-01-15"
        }
    ],
    "count": 3,
    "action": "add"
}
```

**Remove Action (200):**
```json
{
    "success": true,
    "message": "Staff successfully removed from 2 locations",
    "removed_locations": ["Branch Office", "Warehouse"],
    "count": 2,
    "action": "remove"
}
```

**Replace Action (200):**
```json
{
    "success": true,
    "message": "Staff locations replaced successfully. Added 3 new assignments, removed 2 old assignments",
    "data": [
        {
            "id": 1,
            "staffFK": 1,
            "staff_username": "john.doe",
            "staff_email": "john@example.com",
            "locationFK": 4,
            "location_name": "New Office",
            "location_address": "123 New Street",
            "location_latitude": 3.1700,
            "location_longitude": 101.7200,
            "location_radius": 100,
            "company_name": "Example Corp",
            "assigned_date": "2024-01-15"
        }
    ],
    "count": 3,
    "added_count": 3,
    "removed_count": 2,
    "action": "replace"
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "success": false,
      "error": "action must be \"add\", \"remove\", or \"replace\""
  }
  ```
- `400`: Existing assignments (add action)
  ```json
  {
      "success": false,
      "error": "Staff is already assigned to these locations: Branch Office, Warehouse",
      "existing_assignments": [2, 3]
  }
  ```
- `404`: No matching assignments (remove action)
  ```json
  {
      "success": false,
      "error": "No matching location assignments found to remove"
  }
  ```
- `403`: Forbidden (HR can only manage within their company)
  ```json
  {
      "success": false,
      "error": "Location \"Branch Office\" does not belong to your company"
  }
  ```
- `404`: Staff or locations not found
  ```json
  {
      "success": false,
      "error": "Staff not found"
  }
  ```

**Key Features:**
- **Unified Interface**: One endpoint for all location management operations
- **Flexible Actions**: Choose the right operation for your use case
- **Smart Logic**: Only performs necessary database operations
- **Clear Responses**: Each action returns appropriate data structure
- **Permission Control**: HR can only manage staff in their company
- **Comprehensive Validation**: Ensures all locations exist before making changes


## ⏰ Shift Management

### Create Shift
**POST** `/api/create-shift/`

**Request Body:**
```json
{
    "shift_name": "string",
    "shift_type": "morning|afternoon|night|custom",
    "start_hour": "09:00:00",
    "end_hour": "17:00:00",
    "grace_period_minutes": 15,
    "companyFK": 1,
    "is_active": true,
    "is_deleted": false,
    "description": "string"
}
```

**Response (201):**
```json
{
    "success": true,
    "message": "Shift created successfully",
    "shift": {
        "id": 1,
        "shift_name": "Morning Shift",
        "shift_type": "morning",
        "start_hour": "09:00:00",
        "end_hour": "17:00:00",
        "grace_period_minutes": 15,
        "companyFK": 1,
        "is_active": true,
        "is_deleted": false,
        "description": "Standard morning shift"
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "success": false,
      "error": "Shift name \"Morning Shift\" already exists in this company"
  }
  ```
- `400`: Field validation errors
  ```json
  {
      "shift_name": ["Shift name \"Morning Shift\" already exists in this company."]
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin or Company HR only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `500`: Internal server error
  ```json
  {
      "success": false,
      "error": "Error message"
  }
  ```

### Delete Shift
**POST** `/api/delete-shift/{shift_id}/`

**Response (200):**
```json
{
    "success": true,
    "message": "Shift \"Morning Shift\" from Company Name successfully deleted"
}
```

If the shift still had active staff assignments, those are soft-deleted in the same request and the message may include a count, for example:  
`"... successfully deleted (3 staff assignment(s) ended)."`

**Note:** This endpoint performs a soft delete. The shift is marked as deleted (`is_deleted: true`) but remains in the database to preserve historical clock log references. Any **non-deleted** `StaffShift` rows pointing at this shift are also soft-deleted first (`is_deleted: true`), so HR does not need to remove assignments manually; existing clock logs keep their links to historical assignment records.

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (HR from different company or insufficient permissions)
  ```json
  {
      "success": false,
      "error": "You can only delete shifts from your own company"
  }
  ```
  ```json
  {
      "success": false,
      "error": "Only Admin and HR users can delete shifts"
  }
  ```
- `404`: Shift not found (invalid id, or shift already soft-deleted)
  ```json
  {
      "success": false,
      "error": "Shift not found"
  }
  ```
- `404`: User profile not found
  ```json
  {
      "success": false,
      "error": "User profile not found"
  }
  ```
- `500`: Internal server error
  ```json
  {
      "success": false,
      "error": "Error message"
  }
  ```

### List Shifts
**GET** `/api/list-shifts/`

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)

### List Shifts by Company
**GET** `/api/list-shifts/company/{company_id}/`

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)
- `404`: Company not found

### Update Shift
**POST** `/api/update-shift/{shift_id}/`

**Request Body:**
```json
{
    "shift_name": "string",
    "shift_type": "morning|afternoon|night|custom",
    "companyFK": 1,
    "is_active": true,
    "description": "string"
}
```

**Example Request Body (Partial Update):**
```json
{
    "shift_name": "Updated Morning Shift",
    "description": "Updated description for morning shift"
}
```

**Example Request Body (Full Update):**
```json
{
    "shift_name": "Updated Morning Shift",
    "shift_type": "morning",
    "companyFK": 1,
    "is_active": true,
    "description": "Updated description for morning shift"
}
```

**Response (200):**
```json
{
    "message": "Shift successfully updated",
    "shift": {
        "id": 1,
        "shift_name": "Updated Morning Shift",
        "shift_type": "morning",
        "companyFK": 1,
        "is_active": true,
        "description": "Updated description for morning shift"
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "success": false,
      "error": "Shift name \"Updated Morning Shift\" already exists in this company"
  }
  ```
- `400`: Field validation errors
  ```json
  {
      "shift_name": ["Shift name \"Updated Morning Shift\" already exists in this company."]
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin or Company HR only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```
- `404`: Shift not found
  ```json
  {
      "success": false,
      "error": "Shift not found"
  }
  ```
- `500`: Internal server error
  ```json
  {
      "success": false,
      "error": "Error message"
  }
  ```

### Assign Staff Shift
**POST** `/api/assign-staff-shift/`

**Request Body:**
```json
{
    "staffFK": 1,
    "locationFK": 1,
    "shiftFK": 1,
    "start_date": "YYYY-MM-DD",
    "end_date": "YYYY-MM-DD",
    "notes": "string",
    "is_deleted": false
}
```

**Response (201):**
```json
{
    "success": true,
    "message": "Shift assigned successfully to john.doe",
    "assignment": {
        "id": 1,
        "staff_username": "john.doe",
        "location_name": "Main Office",
        "shift_name": "Morning Shift",
        "shift_start_hour": "09:00:00",
        "shift_end_hour": "17:00:00",
        "start_date": "2025-01-01"
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "staffFK": ["This field is required."],
      "locationFK": ["This field is required."],
      "shiftFK": ["This field is required."],
      "start_time": ["This field is required."],
      "end_time": ["This field is required."]
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Admin or Company HR only)
  ```json
  {
      "detail": "You do not have permission to perform this action."
  }
  ```

### List Staff Shifts
**GET** `/api/list-staff-shifts/`

**Query Parameters:**
- `page`: Page number (default: 1)
- `page_size`: Number of shifts per page (default: 10, max: 100)
- `include_deleted`: Include soft-deleted shifts (default: false)

**Response (200):**
```json
{
    "success": true,
    "message": "Staff shifts retrieved successfully",
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_assignments": 25,
        "total_pages": 3,
        "has_next": true,
        "has_previous": false,
        "next_page": 2,
        "previous_page": null
    },
    "staff_shifts": [
        {
            "id": 1,
            "staffFK": 1,
            "staff_username": "john.doe",
            "locationFK": 1,
            "location_name": "Main Office",
            "shiftFK": 1,
            "shift_name": "Morning Shift",
            "start_date": "2025-01-01",
            "end_date": "2025-12-31",
            "notes": "Regular shift assignment",
            "company_name": "Tech Solutions Ltd",
            "is_deleted": false
        }
    ]
}
```

### Update Staff Shift
**POST** `/api/update-staff-shift/{assignment_id}/`

**Request Body:**
```json
{
    "end_date": "YYYY-MM-DD",
    "notes": "string",
    "is_deleted": false
}
```

**Example Request Body (Partial Update):**
```json
{
    "end_date": "2025-06-30",
    "notes": "Updated shift end date"
}
```

**Example Request Body (Soft Delete):**
```json
{
    "is_deleted": true
}
```

**Response (200):**
```json
{
    "success": true,
    "message": "Shift assignment updated successfully"
}
```

**Error Responses:**
- `400`: Validation errors
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)
- `404`: Staff shift assignment not found

### Delete Staff Shift
**POST** `/api/delete-staff-shift/{assignment_id}/`

**Response (200):**
```json
{
    "success": true,
    "message": "Shift assignment deleted successfully"
}
```

**Note:** This endpoint performs a soft delete. The staff shift assignment is marked as deleted (`is_deleted: true`) but remains in the database to preserve historical clock log references.

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)
- `404`: Staff shift assignment not found

---

## 🕐 Clock Management

### Clock In
**POST** `/api/clock-in/`

**Request Body:**
```json
{
    "latitude": 0.0,
    "longitude": 0.0,
    "device_info": "string",
    "notes": "string"
}
```

**Response (201):**
```json
{
    "success": true,
    "message": "Successfully clocked in",
    "clock_log": {
        "id": 1,
        "clock_in_time": "2025-01-01T10:00:00Z",
        "location_name": "string",
        "status": "on_time|late",
        "time_difference": "0:00:00",
        "shift_start_time": "09:00",
        "is_late": false,
        "notes": "string"
    }
}
```

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "success": false,
      "error": "latitude, longitude, and device_info are required"
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `404`: Location not found
  ```json
  {
      "success": false,
      "error": "Location not found"
  }
  ```
- `400`: Already clocked in
  ```json
  {
      "success": false,
      "error": "You are already clocked in today"
  }
  ```
- `400`: No active shift assigned
  ```json
  {
      "success": false,
      "error": "No active shift assigned for you at location 'Main Office' for today. Please contact HR to assign a shift."
  }
  ```

### Clock Out
**POST** `/api/clock-out/`

**Request Body:**
```json
{
    "latitude": 0.0,
    "longitude": 0.0,
    "notes": "string",
    "reason": "string (optional - reason for overtime if applicable)"
}
```

**Response (200) - Normal Clock Out:**
```json
{
    "success": true,
    "message": "Successfully clocked out",
    "clock_log": {
        "id": 1,
        "clock_in_time": "2025-01-01T10:00:00Z",
        "clock_out_time": "2025-01-01T18:00:00Z",
        "total_hours": "8:00:00",
        "location_name": "string",
        "status": "late|on_time",
        "time_difference_clock_out": "0:00:00",
        "shift_end_time": "18:00",
        "is_late": false,
        "left_early": false,
        "worked_overtime": false,
        "notes": "string"
    }
}
```

**Response (200) - Clock Out with Overtime:**
```json
{
    "success": true,
    "message": "Successfully clocked out with overtime recorded",
    "clock_log": {
        "id": 1,
        "clock_in_time": "2025-01-01T10:00:00Z",
        "clock_out_time": "2025-01-01T20:00:00Z",
        "total_hours": "10:00:00",
        "location_name": "string",
        "status": "late|on_time",
        "time_difference_clock_out": "2:00:00",
        "shift_end_time": "18:00",
        "is_late": false,
        "left_early": false,
        "worked_overtime": true,
        "notes": "string"
    },
    "overtime": {
        "id": 1,
        "overtime_type": "regular",
        "overtime_start_time": "2025-01-01T19:00:00Z",
        "overtime_end_time": "2025-01-01T20:00:00Z",
        "total_overtime_hours": 1.0,
        "reason": "Project deadline approaching"
    }
}
```

**Overtime Detection Logic:**
- System automatically detects overtime when clock-out time is more than 1 hour after shift end time
- Overtime start time is automatically set to (shift_end_time + 1 hour) to enforce break requirement
- Overtime record is created automatically with the provided reason
- If no reason is provided, defaults to "Overtime work"

**Error Responses:**
- `400`: Validation errors
  ```json
  {
      "success": false,
      "error": "latitude and longitude are required"
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `400`: No active clock in record
  ```json
  {
      "success": false,
      "error": "No active clock in record found for today"
  }
  ```

### Get Clock Status
**GET** `/api/clock-status/{staff_id}/`

**Description:** Get clock status for a specific staff member by staff_id. Accessible by staff owner, Admin, or HR users.

**Response (200):**
```json
{
    "success": true,
    "message": "Currently clocked in at Main Office",
    "status": "clocked_in|clocked_out|not_clocked_in",
    "staff_id": 1,
    "staff_name": "john.doe",
    "current_location": "Main Office",
    "today_records": [
        {
            "id": 1,
            "staff_id": 1,
            "staff_name": "john.doe",
            "location_name": "Main Office",
            "clock_in_time": "2025-01-01T10:00:00Z",
            "clock_out_time": "2025-01-01T18:00:00Z",
            "status": "on_time",
            "total_hours": "8:00:00"
        }
    ]
}
```

**Note:** The `current_location` field shows the location of the most recent clock record (either clock in or clock out) for the day. It will be `null` only when there are no clock records for today.

**Error Responses:**
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Forbidden (Staff owner, Admin, or Company HR only)
  ```json
  {
      "success": false,
      "error": "You do not have permission to view this staff member's clock status."
  }
  ```
- `404`: Staff member not found
  ```json
  {
      "success": false,
      "error": "Staff member not found"
  }
  ```

### Get Clock History
**GET** `/api/clock-history/`

**Response (200):**
```json
{
    "success": true,
    "message": "Clock history retrieved successfully",
    "staff_id": 1,
    "staff_name": "john.doe",
    "summary": {
        "total_records": 25,
        "total_overtime_hours": 12.5,
        "total_overtime_hours_formatted": "12h 30m",
        "overtime_count": 6
    },
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_records": 25,
        "total_pages": 3,
        "has_next": true,
        "has_previous": false,
        "next_page": 2,
        "previous_page": null
    },
    "clock_history": [
        {
            "id": 1,
            "staff_id": 1,
            "staff_name": "john.doe",
            "date": "2025-01-01",
            "location_name": "Main Office",
            "clock_in_time": "2025-01-01T10:00:00Z",
            "clock_out_time": "2025-01-01T20:00:00Z",
            "status": "on_time",
            "total_hours": "10:00:00",
            "clock_in_latitude": 40.7128,
            "clock_in_longitude": -74.0060,
            "clock_out_latitude": 40.7128,
            "clock_out_longitude": -74.0060,
            "device_info": "iPhone 15",
            "notes": "Working on project",
            "overtime": {
                "id": 1,
                "overtime_type": "regular",
                "overtime_start_time": "2025-01-01T19:00:00Z",
                "overtime_end_time": "2025-01-01T20:00:00Z",
                "total_overtime_hours": 1.0,
                "reason": "Project deadline approaching"
            }
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
- `500`: Internal server error

### Get Clock Logs by Month/Year
**POST** `/api/clock-logs-by-month-year/`

**Description:** Get clock logs filtered by month, year, and optionally by staff_id. Accessible by all authenticated users with different permission levels:
- **Admin**: Can see all logs
- **HR**: Can see logs from their company
- **Staff**: Can see only their own logs

**Request Body:**
```json
{
    "month": 1,
    "year": 2024,
    "staff_id": 1
}
```

**Query Parameters:**
- `page`: Page number (default: 1)
- `page_size`: Number of logs per page (default: 10, max: 100)

**Response (200):**
```json
{
    "success": true,
    "message": "Clock logs for 1/2024 retrieved successfully",
    "summary": {
        "total_logs": 25,
        "total_late_hours": "2:15:30",
        "total_late_hours_formatted": "2h 15m",
        "total_overtime_hours": 15.5,
        "total_overtime_hours_formatted": "15h 30m",
        "overtime_count": 8,
        "month": 1,
        "year": 2024,
        "period": "1/2024",
        "staff_filter": {
            "staff_id": 1,
            "username": "john.doe"
        }
    },
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_logs": 25,
        "total_pages": 3,
        "has_next": true,
        "has_previous": false,
        "next_page": 2,
        "previous_page": null
    },
    "clock_logs": [
        {
            "id": 1,
            "staff_id": 1,
            "staff_name": "john.doe",
            "full_name": "John Doe",
            "department": "IT Department",
            "company": "Acme Corp",
            "location_id": 1,
            "location_name": "Main Office",
            "clock_in_time": "2024-01-15T09:00:00Z",
            "clock_out_time": "2024-01-15T17:00:00Z",
            "status": "on_time",
            "total_hours": "8:00:00",
            "late_hours": "0:00:00",
            "is_late": false,
            "clock_in_latitude": 3.1390,
            "clock_in_longitude": 101.6869,
            "clock_out_latitude": 3.1390,
            "clock_out_longitude": 101.6869,
            "device_info": "iPhone 15",
            "notes": "Regular work day",
            "shift_info": {
                "shift_id": 1,
                "shift_name": "Morning Shift",
                "start_time": "09:00:00",
                "end_time": "17:00:00",
                "grace_period_minutes": 15
            },
            "overtime": {
                "id": 1,
                "overtime_type": "regular",
                "overtime_start_time": "2024-01-15T18:00:00Z",
                "overtime_end_time": "2024-01-15T20:00:00Z",
                "total_overtime_hours": 2.0,
                "reason": "Project deadline approaching"
            }
        },
        {
            "id": 2,
            "staff_id": 2,
            "staff_name": "jane.smith",
            "full_name": "Jane Smith",
            "department": "HR Department",
            "company": "Acme Corp",
            "location_id": 1,
            "location_name": "Main Office",
            "clock_in_time": "2024-01-15T09:20:00Z",
            "clock_out_time": "2024-01-15T17:00:00Z",
            "status": "late",
            "total_hours": "7:40:00",
            "late_hours": "0:05:00",
            "is_late": true,
            "clock_in_latitude": 3.1390,
            "clock_in_longitude": 101.6869,
            "clock_out_latitude": 3.1390,
            "clock_out_longitude": 101.6869,
            "device_info": "Samsung Galaxy S24",
            "notes": "Traffic delay",
            "shift_info": {
                "shift_id": 1,
                "shift_name": "Morning Shift",
                "start_time": "09:00:00",
                "end_time": "17:00:00",
                "grace_period_minutes": 15
            }
        }
    ]
}
```

**Error Responses:**
- `400`: Invalid parameters
  ```json
  {
      "success": false,
      "error": "Month and year are required parameters"
  }
  ```
- `400`: Invalid month/year range
  ```json
  {
      "success": false,
      "error": "Month must be between 1 and 12"
  }
  ```
- `400`: Invalid staff_id
  ```json
  {
      "success": false,
      "error": "Staff ID must be a valid integer"
  }
  ```
- `401`: Unauthorized
  ```json
  {
      "detail": "Authentication credentials were not provided."
  }
  ```
- `403`: Access denied (regular staff trying to access other staff logs)
  ```json
  {
      "success": false,
      "error": "Access denied. You can only view your own clock logs."
  }
  ```
- `404`: HR profile not found
  ```json
  {
      "success": false,
      "error": "HR profile not found. Please create a profile first."
  }
  ```

### Get Staff Clock History
**GET** `/api/staff-clock-history/{staff_id}/`

**Response (200):**
```json
{
    "success": true,
    "message": "Clock history for john.doe retrieved successfully",
    "staff_info": {
        "staff_id": 1,
        "username": "john.doe"
    },
    "summary": {
        "total_records": 25,
        "total_overtime_hours": 18.5,
        "total_overtime_hours_formatted": "18h 30m",
        "overtime_count": 9
    },
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_records": 25,
        "total_pages": 3,
        "has_next": true,
        "has_previous": false,
        "next_page": 2,
        "previous_page": null
    },
    "clock_history": [
        {
            "id": 1,
            "staff_id": 1,
            "staff_name": "john.doe",
            "date": "2025-01-01",
            "location_name": "Main Office",
            "clock_in_time": "2025-01-01T10:00:00Z",
            "clock_out_time": "2025-01-01T20:00:00Z",
            "status": "on_time",
            "total_hours": "10:00:00",
            "clock_in_latitude": 40.7128,
            "clock_in_longitude": -74.0060,
            "clock_out_latitude": 40.7128,
            "clock_out_longitude": -74.0060,
            "device_info": "iPhone 15",
            "notes": "Working on project",
            "overtime": {
                "id": 1,
                "overtime_type": "regular",
                "overtime_start_time": "2025-01-01T19:00:00Z",
                "overtime_end_time": "2025-01-01T20:00:00Z",
                "total_overtime_hours": 1.0,
                "reason": "Project deadline approaching"
            }
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)
- `404`: Staff not found

---

## ⏰ Overtime Management

### List Overtime Records
**GET** `/api/list-overtime-records/`

**Query Parameters:**
- `page`: Page number (default: 1)
- `page_size`: Number of records per page (default: 10, max: 100)
- `include_deleted`: Include soft-deleted records (default: false)

**Response (200):**
```json
{
    "success": true,
    "message": "Overtime records retrieved successfully",
    "pagination": {
        "current_page": 1,
        "page_size": 10,
        "total_records": 25,
        "total_pages": 3,
        "has_next": true,
        "has_previous": false,
        "next_page": 2,
        "previous_page": null
    },
    "overtime_records": [
        {
            "id": 1,
            "clock_logFK": 1,
            "staff_username": "john.doe",
            "clock_in_time": "2025-01-01T10:00:00Z",
            "clock_out_time": "2025-01-01T20:00:00Z",
            "overtime_type": "regular",
            "overtime_start_time": "2025-01-01T19:00:00Z",
            "overtime_end_time": "2025-01-01T20:00:00Z",
            "total_overtime_hours": 1.0,
            "reason": "Project deadline approaching",
            "is_deleted": false
        }
    ]
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)

### Get Staff Overtime Records
**GET** `/api/get-staff-overtime-records/{staff_id}/`

**Response (200):**
```json
{
    "success": true,
    "message": "Overtime records for john.doe retrieved successfully",
    "staff_info": {
        "id": 1,
        "username": "john.doe"
    },
    "overtime_records": [
        {
            "id": 1,
            "clock_logFK": 1,
            "staff_username": "john.doe",
            "clock_in_time": "2025-01-01T10:00:00Z",
            "clock_out_time": "2025-01-01T20:00:00Z",
            "overtime_type": "regular",
            "overtime_start_time": "2025-01-01T19:00:00Z",
            "overtime_end_time": "2025-01-01T20:00:00Z",
            "total_overtime_hours": 1.0,
            "reason": "Project deadline approaching",
            "is_deleted": false
        }
    ],
    "total_records": 1
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Staff can only view own records, HR can view company staff)
- `404`: Staff member not found

### Update Overtime Record
**POST** `/api/update-overtime-record/{overtime_id}/`

**Request Body:**
```json
{
    "overtime_type": "regular|holiday|weekend",
    "reason": "string",
    "is_deleted": false
}
```

**Example Request Body:**
```json
{
    "overtime_type": "holiday",
    "reason": "Updated reason for holiday overtime"
}
```

**Response (200):**
```json
{
    "success": true,
    "message": "Overtime record updated successfully"
}
```

**Error Responses:**
- `400`: No valid fields to update
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)
- `404`: Overtime record not found

### Delete Overtime Record
**POST** `/api/delete-overtime-record/{overtime_id}/`

**Response (200):**
```json
{
    "success": true,
    "message": "Overtime record deleted successfully"
}
```

**Note:** This endpoint performs a soft delete. The overtime record is marked as deleted (`is_deleted: true`) but remains in the database to preserve historical data.

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (Admin or Company HR only)
- `404`: Overtime record not found

---

## 📊 Dashboard

### Staff Dashboard
**GET** `/api/staff-dashboard/`

**Description:** Get comprehensive dashboard data for the authenticated staff member.
Shows current status, recent activities (last 5 records), upcoming shifts, and statistics.

**Late Hours Calculation:** Late hours are calculated based on clocking in after the scheduled shift start time (no grace period). This includes both completed shifts (clocked out) and ongoing shifts (still clocked in).

**Response (200):**
```json
{
    "success": true,
    "message": "Staff dashboard data retrieved successfully",
    "staff_info": {
        "staff_id": 1,
        "staff_name": "john.doe",
        "role": "Employee",
        "department": "IT Department",
        "company": "Infinicore"
    },
    "current_status": {
        "clock_status": "clocked_in|clocked_out|not_clocked_in",
        "current_location": "Main Office",
        "current_time": "2025-01-01T10:25:02Z",
        "today_date": "2025-01-01"
    },
    "today_shift": {
        "id": 1,
        "start_time": "09:00:00",
        "end_time": "18:00:00",
        "grace_period_minutes": 15,
        "is_active": true,
        "location_name": "Main Office",
        "location_latitude": 3.1390,
        "location_longitude": 101.6869,
        "shift_name": "Day Shift"
    },
    "current_location_info": {
        "id": 1,
        "name": "Main Office",
        "address": "123 Main Street, Kuala Lumpur",
        "latitude": 3.1390,
        "longitude": 101.6869
    },
    "upcoming_shifts": [
        {
            "id": 1,
            "date": "2025-01-02",
            "start_time": "09:00:00",
            "end_time": "18:00:00",
            "location_name": "Main Office",
            "location_latitude": 3.1390,
            "location_longitude": 101.6869,
            "shift_name": "Day Shift"
        }
    ],
    "recent_activities": [
        {
            "id": 1,
            "date": "2025-01-01",
            "location_name": "Main Office",
            "clock_in_time": "2025-01-01T09:00:00Z",
            "clock_out_time": "2025-01-01T18:00:00Z",
            "status": "on_time",
            "total_hours": "9:00:00"
        }
    ],
    "work_hours": {
        "weekly_hours": "40:00:00",
        "weekly_hours_formatted": "40h 0m"
    },
    "late_hours": {
        "total_late_hours": "2:30:00",
        "weekly_late_hours": "0:45:00",
        "total_late_hours_formatted": "2h 30m",
        "weekly_late_hours_formatted": "0h 45m"
    }
}
```

**Error Responses:**
- `401`: Unauthorized
- `500`: Internal server error

### HR Company Dashboard
**GET** `/api/hr-company-dashboard/`

**Description:** Get comprehensive dashboard data for HR managers of a specific company. Shows company overview, staff statistics, attendance data, detailed staff information, and alerts.

**Response (200):**
```json
{
    "success": true,
    "message": "HR dashboard for Infinicore Sdn Bhd retrieved successfully",
    "company_info": {
        "id": 1,
        "name": "Infinicore Sdn Bhd",
        "address": "123 Business Street, Kuala Lumpur, 50000, Malaysia",
        "phone": "+60123456789",
        "email": "info@infinicore.com",
        "address1": "123 Business Street",
        "address2": "Kuala Lumpur",
        "address3": "50000, Malaysia"
    },
    "hr_user_info": {
        "user_id": 65,
        "username": "asyiqinazmi",
        "role": "Hr"
    },
    "overview": {
        "total_staff": 25,
        "total_departments": 4,
        "current_date": "2025-02-10",
        "current_time": "2025-02-10T14:30:00.000000Z"
    },
    "departments": [
        {
            "id": 1,
            "name": "IT",
            "staff_count": 8
        },
        {
            "id": 2,
            "name": "HR",
            "staff_count": 3
        },
        {
            "id": 3,
            "name": "Finance",
            "staff_count": 6
        },
        {
            "id": 4,
            "name": "Operations",
            "staff_count": 8
        }
    ],
    "today_attendance": {
        "clocked_in": 18,
        "clocked_out": 5,
        "absent": 2,
        "total": 25,
        "staff_details": {
            "clocked_in_staff": [
                {
                    "staff_id": 65,
                    "username": "asyiqinazmi",
                    "full_name": "Asyiqin Azmi",
                    "phone_number": "+60123456789",
                    "email": "asyiqin@infinicore.com",
                    "department": "IT",
                    "department_id": 1,
                    "position": "Software Developer",
                    "clock_in_time": "2025-02-10T10:28:18.164134Z",
                    "status": "clocked_in"
                },
                {
                    "staff_id": 67,
                    "username": "ahmad_ali",
                    "full_name": "Ahmad Ali",
                    "phone_number": "+60123456790",
                    "email": "ahmad@infinicore.com",
                    "department": "Operations",
                    "department_id": 4,
                    "position": "Operations Manager",
                    "clock_in_time": "2025-02-10T08:25:00.000000Z",
                    "status": "clocked_in"
                }
            ],
            "clocked_out_staff": [
                {
                    "staff_id": 68,
                    "username": "john_doe",
                    "full_name": "John Doe",
                    "phone_number": "+60123456791",
                    "email": "john@infinicore.com",
                    "department": "IT",
                    "department_id": 1,
                    "position": "Senior Developer",
                    "clock_in_time": "2025-02-10T08:55:00.000000Z",
                    "clock_out_time": "2025-02-10T17:05:00.000000Z",
                    "total_hours": "8:10:00",
                    "status": "clocked_out"
                },
                {
                    "staff_id": 70,
                    "username": "jane_smith",
                    "full_name": "Jane Smith",
                    "phone_number": "+60123456792",
                    "email": "jane@infinicore.com",
                    "department": "HR",
                    "department_id": 2,
                    "position": "HR Specialist",
                    "clock_in_time": "2025-02-10T08:45:00.000000Z",
                    "clock_out_time": "2025-02-10T16:45:00.000000Z",
                    "total_hours": "8:00:00",
                    "status": "clocked_out"
                }
            ],
            "absent_staff": [
                {
                    "staff_id": 72,
                    "username": "mike_chen",
                    "full_name": "Mike Chen",
                    "phone_number": "+60123456793",
                    "email": "mike@infinicore.com",
                    "department": "Finance",
                    "department_id": 3,
                    "position": "Accountant",
                    "status": "absent"
                },
                {
                    "staff_id": 73,
                    "username": "sarah_wong",
                    "full_name": "Sarah Wong",
                    "phone_number": "+60123456794",
                    "email": "sarah@infinicore.com",
                    "department": "Operations",
                    "department_id": 4,
                    "position": "Operations Assistant",
                    "status": "absent"
                }
            ]
        }
    },
    "monthly_statistics": {
        "total_work_days": 22,
        "total_work_hours": "1 day, 8:30:00",
        "average_attendance_rate": 92.0
    },
    "active_shifts_today": {
        "count": 15,
        "shifts": [
            {
                "staff_name": "john_doe",
                "location": "Infinicore",
                "location_latitude": 3.070836053612813,
                "location_longitude": 101.5244311619402,
                "shift_time": "09:00:00 - 17:00:00"
            }
        ]
    },
    "late_arrivals": {
        "count": 3,
        "details": [
            {
                "staff_id": 65,
                "staff_name": "asyiqinazmi",
                "department": "IT",
                "shift_start": "09:00:00",
                "clock_in_time": "2025-02-10T10:28:18.164134Z",
                "grace_period_minutes": 40,
                "late_by_minutes": 48
            }
        ]
    },
    "recent_activities": {
        "count": 20,
        "activities": [
            {
                "id": 83,
                "staff_id": 65,
                "staff_name": "asyiqinazmi",
                "department": "IT",
                "location_name": "Infinicore",
                "clock_in_time": "2025-02-10T10:28:18.164134Z",
                "clock_out_time": null,
                "status": "late",
                "total_hours": null
            }
        ]
    },
    "upcoming_shifts": {
        "count": 12,
        "shifts": [
            {
                "id": 45,
                "staff_id": 68,
                "staff_name": "sarah_wong",
                "department": "Finance",
                "date": "2025-02-11",
                "start_time": "09:00:00",
                "end_time": "17:00:00",
                "location_name": "Infinicore",
                "location_latitude": 3.070836053612813,
                "location_longitude": 101.5244311619402,
                "shift_name": "Shift A"
            }
        ]
    },
    "department_performance": [
        {
            "department_id": 1,
            "department_name": "IT",
            "staff_count": 8,
            "attendance_rate": 95.5
        }
    ],
    "notifications": [
        {
            "type": "warning",
            "message": "3 staff members arrived late today",
            "timestamp": "2025-02-10T14:30:00.000000Z"
        }
    ],
    "quick_actions": {
        "can_view_staff_list": true,
        "can_view_attendance_reports": true,
        "can_manage_shifts": true,
        "can_view_analytics": true
    }
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (HR or Admin only)
- `500`: Internal server error

### HR Company Attendance Trends
**GET** `/api/hr-company-attendance-trends/`

**Description:** Get comprehensive attendance trends for HR company dashboard. Shows attendance data for 1 month, 3 months, and 6 months periods with detailed analytics, department-wise trends, and insights.

**Response (200):**
```json
{
    "success": true,
    "message": "Attendance trends for Infinicore Sdn Bhd retrieved successfully",
    "company_info": {
        "id": 1,
        "name": "Infinicore Sdn Bhd",
        "address": "123 Business Street, Kuala Lumpur, 50000, Malaysia",
        "phone": "+60123456789",
        "email": "info@infinicore.com",
        "address1": "123 Business Street",
        "address2": "Kuala Lumpur",
        "address3": "50000, Malaysia"
    },
    "hr_user_info": {
        "user_id": 65,
        "username": "asyiqinazmi",
        "role": "Hr"
    },
    "trends": {
        "one_month": {
            "period_name": "1 Month",
            "start_date": "2025-01-11",
            "end_date": "2025-02-10",
            "total_days": 30,
            "total_staff": 25,
            "summary": {
                "total_clock_ins": 450,
                "total_work_hours": "1 day, 8:30:00",
                "total_work_hours_formatted": "32h 30m",
                "total_late_hours": "0:45:00",
                "total_late_hours_formatted": "0h 45m",
                "late_count": 15,
                "average_attendance_rate": 92.5,
                "average_late_rate": 3.33
            },
            "daily_attendance": [
                {
                    "date": "2025-01-11",
                    "clocked_in": 22,
                    "clocked_out": 20,
                    "absent": 3,
                    "late_arrivals": 2,
                    "total_hours": "0:08:30:00",
                    "late_hours": "0:00:15:00"
                }
            ]
        },
        "three_months": {
            "period_name": "3 Months",
            "start_date": "2024-11-12",
            "end_date": "2025-02-10",
            "total_days": 90,
            "total_staff": 25,
            "summary": {
                "total_clock_ins": 1350,
                "total_work_hours": "4 days, 2:15:00",
                "total_work_hours_formatted": "98h 15m",
                "total_late_hours": "2:30:00",
                "total_late_hours_formatted": "2h 30m",
                "late_count": 45,
                "average_attendance_rate": 91.2,
                "average_late_rate": 3.33
            },
            "daily_attendance": []
        },
        "six_months": {
            "period_name": "6 Months",
            "start_date": "2024-08-13",
            "end_date": "2025-02-10",
            "total_days": 180,
            "total_staff": 25,
            "summary": {
                "total_clock_ins": 2700,
                "total_work_hours": "8 days, 4:30:00",
                "total_work_hours_formatted": "196h 30m",
                "total_late_hours": "5:00:00",
                "total_late_hours_formatted": "5h 0m",
                "late_count": 90,
                "average_attendance_rate": 89.8,
                "average_late_rate": 3.33
            },
            "daily_attendance": []
        }
    },
    "department_trends": [
        {
            "department_id": 1,
            "department_name": "IT",
            "staff_count": 8,
            "attendance_rate": 95.5,
            "late_rate": 2.1,
            "total_work_hours": "0:08:30:00",
            "total_work_hours_formatted": "8h 30m"
        },
        {
            "department_id": 4,
            "department_name": "Operations",
            "staff_count": 8,
            "attendance_rate": 92.3,
            "late_rate": 4.2,
            "total_work_hours": "0:08:15:00",
            "total_work_hours_formatted": "8h 15m"
        }
    ],
    "comparison": {
        "attendance_rates": {
            "1_month": 92.5,
            "3_months": 91.2,
            "6_months": 89.8
        },
        "late_rates": {
            "1_month": 3.33,
            "3_months": 3.33,
            "6_months": 3.33
        }
    },
    "insights": {
        "best_performing_period": "1_month",
        "worst_performing_period": "6_months",
        "trend_direction": "improving"
    }
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden (HR or Admin only)
- `404`: HR profile not found
- `500`: Internal server error

### Admin Dashboard
**GET** `/api/admin-dashboard/`

**Description:** System overview and management controls for admin users only. Provides comprehensive statistics from all models including user counts, company overview, recent activities, and system health metrics.

**Response (200):**
```json
{
    "success": true,
    "data": {
        "key_metrics": {
            "total_users": 13,
            "total_admins": 2,
            "active_companies": 3,
            "total_departments": 1,
            "total_locations": 4,
            "active_shifts": 1,
            "today_clock_ins": 10
        },
        "recent_activities": [
            {
                "staff_name": "John Doe",
                "location_name": "Main Office",
                "clock_in_time": "4:04:14 PM",
                "clock_out_time": null,
                "status": "clock_in",
                "date": "2025-01-01"
            },
            {
                "staff_name": "Jane Smith",
                "location_name": "Branch Office",
                "clock_in_time": "3:49:14 PM",
                "clock_out_time": "3:49:14 PM",
                "status": "clock_out",
                "date": "2025-01-01"
            }
        ],
        "company_overview": [
            {
                "company_name": "Infinicorefdfdddddddghjh",
                "staff_count": 2,
                "departments_count": 1,
                "locations_count": 4
            },
            {
                "company_name": "Tech Solutions Sdn Bhd.",
                "staff_count": 0,
                "departments_count": 0,
                "locations_count": 0
            }
        ]
    },
    "message": "Admin dashboard data retrieved successfully"
}
```

**Key Metrics Explanation:**
- `total_users`: Total number of staff users in the system
- `total_admins`: Total number of admin users in the system
- `active_companies`: Number of registered companies
- `total_departments`: Total departments across all companies
- `total_locations`: Total work locations across all companies
- `active_shifts`: Number of active shifts in the system
- `today_clock_ins`: Number of clock-ins today

**Recent Activities:**
- Shows the last 10 clock-in/out activities across all users
- Includes staff name, location, time, and status
- Status can be "clock_in" (still clocked in) or "clock_out" (completed shift)

**Company Overview:**
- Lists all companies with their associated counts
- Shows staff count, departments count, and locations count per company
- Helps admin understand company distribution and activity

**Error Responses:**
- `401`: Unauthorized (missing or invalid token)
- `403`: Forbidden (Admin access required)
- `500`: Internal server error

---

## 🔗 Related Data Management

### Spouse Info
**POST** `/api/create-spouse/`
**POST** `/api/update-spouse/{spouse_id}/`
**POST** `/api/delete-spouse/{spouse_id}/`

**Request Body:**
```json
{
    "profileFK": 1,
    "spouse_name": "string",
    "spouse_ic_number": "string",
    "spouse_income": 0.00
}
```

**Example Request Body for Update:**
```json
{
    "spouse_name": "Sarah Doe",
    "spouse_ic_number": "880101-01-5678",
    "spouse_income": 4500.00
}
```

**Response (200):**
```json
{
    "message": "Spouse information successfully updated",
    "spouse": {
        "id": 1,
        "profileFK": 1,
        "spouse_name": "Sarah Doe",
        "spouse_ic_number": "880101-01-5678",
        "spouse_income": 4500.00
    }
}
```

**Error Responses:**
- `400`: Validation errors
- `401`: Unauthorized
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
- `404`: Profile/Spouse not found

### Emergency Contact
**POST** `/api/create-emergency-contact/`
**POST** `/api/update-emergency-contact/{contact_id}/`
**POST** `/api/delete-emergency-contact/{contact_id}/`

**Request Body:**
```json
{
    "profileFK": 1,
    "contact_name": "string",
    "contact_relationship": "string",
    "contact_phone": "string",
    "contact_address1": "string",
    "contact_address2": "string",
    "contact_address3": "string"
}
```

**Example Request Body for Update:**
```json
{
    "contact_name": "Ahmad Doe",
    "contact_relationship": "Father",
    "contact_phone": "+60123456789",
    "contact_address1": "789 Emergency Street",
    "contact_address2": "Apt 101",
    "contact_address3": "Emergency City, 60000"
}
```

**Response (200):**
```json
{
    "message": "Emergency contact successfully updated",
    "emergency_contact": {
        "id": 1,
        "profileFK": 1,
        "contact_name": "Ahmad Doe",
        "contact_relationship": "Father",
        "contact_phone": "+60123456789",
        "contact_address1": "789 Emergency Street",
        "contact_address2": "Apt 101",
        "contact_address3": "Emergency City, 60000"
    }
}
```

**Error Responses:**
- `400`: Validation errors
- `401`: Unauthorized
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
- `404`: Profile/Emergency contact not found

### Child Info
**POST** `/api/create-child/`
**POST** `/api/update-child/{child_id}/`
**POST** `/api/delete-child/{child_id}/`

**Request Body:**
```json
{
    "profileFK": 1,
    "child_name": "string",
    "child_birth_date": "YYYY-MM-DD"
}
```

**Example Request Body for Update:**
```json
{
    "child_name": "Aisha Doe",
    "child_birth_date": "2015-08-20"
}
```

**Response (200):**
```json
{
    "message": "Child information successfully updated",
    "child": {
        "id": 1,
        "profileFK": 1,
        "child_name": "Aisha Doe",
        "child_birth_date": "2015-08-20"
    }
}
```

**Error Responses:**
- `400`: Validation errors
- `401`: Unauthorized
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
- `404`: Profile/Child not found

### Education Info
**POST** `/api/create-education/`
**POST** `/api/update-education/{education_id}/`
**POST** `/api/delete-education/{education_id}/`

**Request Body:**
```json
{
    "profileFK": 1,
    "institution_name": "string",
    "qualification": "string",
    "start_date": "YYYY-MM-DD",
    "end_date": "YYYY-MM-DD"
}
```

**Example Request Body for Update:**
```json
{
    "institution_name": "Updated University of Technology",
    "qualification": "Master of Computer Science",
    "start_date": "2018-09-01",
    "end_date": "2020-05-30"
}
```

**Response (200):**
```json
{
    "message": "Education information successfully updated",
    "education": {
        "id": 1,
        "profileFK": 1,
        "institution_name": "Updated University of Technology",
        "qualification": "Master of Computer Science",
        "start_date": "2018-09-01",
        "end_date": "2020-05-30"
    }
}
```

**Error Responses:**
- `400`: Validation errors
- `401`: Unauthorized
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
- `404`: Profile/Education not found

### Work Experience
**POST** `/api/create-work-experience/`
**POST** `/api/update-work-experience/{experience_id}/`
**POST** `/api/delete-work-experience/{experience_id}/`

**Request Body:**
```json
{
    "profileFK": 1,
    "company_name": "string",
    "position": "string",
    "start_date": "YYYY-MM-DD",
    "end_date": "YYYY-MM-DD",
    "resign_reason": "string"
}
```

**Example Request Body for Update:**
```json
{
    "company_name": "Updated Tech Solutions Ltd",
    "position": "Senior Software Engineer",
    "start_date": "2019-03-01",
    "end_date": "2022-12-31",
    "resign_reason": "Career advancement opportunity"
}
```

**Response (200):**
```json
{
    "message": "Work experience successfully updated",
    "work_experience": {
        "id": 1,
        "profileFK": 1,
        "company_name": "Updated Tech Solutions Ltd",
        "position": "Senior Software Engineer",
        "start_date": "2019-03-01",
        "end_date": "2022-12-31",
        "resign_reason": "Career advancement opportunity"
    }
}
```

**Error Responses:**
- `400`: Validation errors
- `401`: Unauthorized
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
- `404`: Profile/Work experience not found

### Cocurricular Activity
**POST** `/api/create-cocurricular/`
**POST** `/api/update-cocurricular/{activity_id}/`
**POST** `/api/delete-cocurricular/{activity_id}/`

**Request Body:**
```json
{
    "profileFK": 1,
    "institution_name": "string",
    "qualification": "string",
    "start_date": "YYYY-MM-DD",
    "end_date": "YYYY-MM-DD"
}
```

**Example Request Body for Update:**
```json
{
    "institution_name": "Updated Sports Academy",
    "qualification": "Advanced Swimming Certificate",
    "start_date": "2020-01-15",
    "end_date": "2020-06-30"
}
```

**Response (200):**
```json
{
    "message": "Cocurricular activity successfully updated",
    "cocurricular_activity": {
        "id": 1,
        "profileFK": 1,
        "institution_name": "Updated Sports Academy",
        "qualification": "Advanced Swimming Certificate",
        "start_date": "2020-01-15",
        "end_date": "2020-06-30"
    }
}
```

**Error Responses:**
- `400`: Validation errors
- `401`: Unauthorized
- `403`: Forbidden (Profile owner, Admin, or Company HR only)
- `404`: Profile/Activity not found

---

## ❌ Error Responses

### Standard Error Format
```json
{
    "success": false,
    "error": "Error message description"
}
```

**Django REST Framework Error Format:**
```json
{
    "detail": "Error message description"
}
```

**Field Validation Error Format:**
```json
{
    "field_name": ["This field is required."],
    "another_field": ["Enter a valid email address."]
}
```

### Common HTTP Status Codes
- `200`: Success
- `201`: Created
- `204`: No Content (Deleted)
- `400`: Bad Request (Validation errors)
- `401`: Unauthorized (Missing/invalid token)
- `403`: Forbidden (Insufficient permissions)
- `404`: Not Found
- `409`: Conflict (Already exists/Already clocked in)
- `500`: Internal Server Error

### Validation Error Example
```json
{
    "success": false,
    "error": "location_id, latitude, longitude, and device_info are required"
}
```

### Permission Error Example
```json
{
    "detail": "You do not have permission to perform this action."
}
```

### Field Validation Error Example
```json
{
    "username": ["This field is required."],
    "email": ["Enter a valid email address."],
    "phone_number": ["This field is required."]
}
```

### Business Logic Error Example
```json
{
    "success": false,
    "error": "You are already clocked in"
}
```

---

## 🔐 Permission Requirements

### Public Endpoints (No Authentication)
- `POST /api/login/`

### Admin Only
- Company management (list, create, update, delete)
- Department management (create, update, delete)
- User management (create, update, delete)
- Admin dashboard access

### Admin or Company HR
- Location management
- Shift management (create, update, delete, list)
- Staff location management (assign, remove, bulk operations, update)
- Company dashboard access
- Profile management
- Related data management (spouse, emergency contact, etc.)

### Authenticated Users
- Clock in/out
- View own profile
- Staff dashboard
- View own clock logs by month/year

---

## 📝 Notes

1. **Date Format**: All dates use ISO format `YYYY-MM-DD`
2. **Time Format**: All times use 24-hour format `HH:MM:SS`
3. **Coordinates**: Latitude and longitude are decimal degrees
4. **Device Info**: Required for employee login restrictions
5. **Company Isolation**: HR users can only access data from their own company
6. **Location Validation**: Users can only clock in/out at assigned locations
7. **Shift Assignment Requirement**: Staff must have an active shift assigned to clock in (no clock-in without shifts)
8. **Clock Status Values**: Only "late" and "on_time" statuses are used (no "clocked_in" or "clocked_out")
9. **Status Persistence**: Clock-out preserves the original status from clock-in
10. **Unified Location Management**: Use the single `manage-staff-locations` endpoint with different actions for all location assignment operations
11. **Location Assignment Actions**: 
    - **`"add"`**: Add new locations (fails if already assigned)
    - **`"remove"`**: Remove specific locations (fails if not assigned)
    - **`"replace"`**: Replace all assignments with new ones (recommended for complete changes)
12. **Simplified API**: Individual create, update, and delete endpoints have been removed in favor of the unified management endpoint

---

## 🚀 Getting Started

1. **Install Dependencies**: `npm install`
2. **Start Backend**: `python manage.py runserver`
3. **Start Frontend**: `npm start`
4. **Access API**: `http://127.0.0.1:8000/api/`
5. **Access Frontend**: `http://localhost:3000`

---

## 🆕 Recent Updates

- **Simplified Profile Creation**: Profile creation now requires only 3 mandatory fields (`staffFK`, `departmentFK`, `full_name`) with all other fields optional
- **Profile Company Assignment**: Company is now automatically determined through the department's company relationship (removed direct companyFK field from Profile model)
- **List Companies Endpoint**: Added `GET /api/list-companies/` endpoint for admin-only access with pagination and statistics
- **Improved Error Handling**: Username conflicts now show user-friendly error messages instead of array format
- **Enhanced User Data Structure**: User responses now include `role_name` and `role_id` fields
- **Unique Shift Names**: Shift names are now unique within each company
- **Update Shift Endpoint**: Added `POST /api/update-shift/{shift_id}/` endpoint
- **Delete Shift Endpoint**: Added `POST /api/delete-shift/{shift_id}/` endpoint with company-based permissions
- **Enhanced Validation**: Better error handling for duplicate shift names
- **Comprehensive Error Responses**: Added detailed error examples for all endpoints
- **Clock-in Validation**: Staff must have an active shift assigned to clock in (no more clocking in without shifts)
- **Clock Status Simplification**: Clock-in status is now only "late" or "on_time" (removed "clocked_in" status)
- **Clock-out Status Preservation**: Clock-out preserves the original status from clock-in (removed "clocked_out" status)
- **Shift Assignment Requirement**: Clock-in now requires an active shift assignment for the specific location and date
- **Simplified Shift Structure**: Shift times are now centralized in the Shift model with `start_hour` and `end_hour` fields, removing individual `start_time` and `end_time` from StaffShift assignments
- **Consistent Shift Times**: All staff assigned to the same shift now have consistent start and end times
- **Easier Shift Management**: Changes to shift times only need to be made in one place (the Shift model)
- **Cleaner Data Model**: Removed redundant time fields from StaffShift model for better data consistency
- **Enhanced List Users by Company**: Updated `GET /api/get-users-by-company/{company_id}/` endpoint to include detailed user information (username, role, device info, shifts, locations, department) for all users in a company
- **Simplified User Data**: User details provide essential information only, removing unnecessary coordinates and complex nested data
- **Removed Days of Week Field**: Removed `days_of_week` field from StaffShift model and all related API responses for simplified shift management
- **Individual Staff Location CRUD**: Replaced list functions with individual create, update, and delete endpoints for better granular control
- **Simplified Staff Location Management**: Removed complex list endpoints and unified management endpoint in favor of standard REST operations
- **Enhanced Location Management**: Individual CRUD operations provide better error handling and permission control for staff location assignments
- **Extended Clock Logs Access**: Updated `POST /api/clock-logs-by-month-year/` endpoint to allow regular staff to access their own clock logs with role-based filtering (Admin: all logs, HR: company logs, Staff: own logs only)
- **Grace Period Support**: Added `grace_period_minutes` field to Shift model with default 15-minute grace period for clock-in timing. Employees are only marked as "late" if they clock in beyond the grace period after their scheduled shift start time. This provides flexibility for real-world delays while maintaining accountability.
- **Soft Delete Implementation**: Added `is_deleted` field to Location, Shift, and StaffShift models to prevent data loss when deleting records. Deleted locations, shifts, and staff shift assignments are marked as deleted but remain in the database to preserve historical clock log references. All queries automatically filter out deleted records.
- **StaffShift Soft Delete**: Added `is_deleted` field to StaffShift model for soft delete functionality. Staff shift assignments can now be soft deleted while preserving historical data. The `list-staff-shifts` endpoint includes an `include_deleted` parameter to optionally show deleted assignments.
- **Delete Shift Cascade**: `POST /api/delete-shift/{shift_id}/` now soft-deletes all active staff assignments for that shift template in the same transaction before soft-deleting the shift; the `400` error for “assigned to staff” is no longer returned. Role checks use case-insensitive admin/hr matching.
- **Overtime Management System**: Implemented comprehensive overtime tracking with automatic detection. When employees clock out more than 1 hour after their shift end time, the system automatically creates overtime records with enforced 1-hour break requirement. Features include overtime type classification (regular, holiday, weekend), automatic time calculations, and full CRUD operations for overtime management.

---

*This API documentation covers all endpoints and data structures for the HRMS system. For additional support or questions, please refer to the backend code or contact the development team.*
