from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from ..models import Company, Department, Profile, Location, Staff, Shift
from ..serializers import CompanySerializer, DepartmentSerializer
from ..permission import IsAdmin, IsAdminOrCompanyHR, IsAdminOrHR
from .utils import CustomPagination, format_company_address, get_company_info, get_hr_company


# -------------------------------
# Company Management
# -------------------------------

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdmin]) 
def create_company(request):
    serializer = CompanySerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Company successfully created",
            "company": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdmin])
def list_companies(request):
    """
    List all companies in the system.
    Only accessible by Admin users.
    Supports pagination with page and page_size query parameters.
    """
    # Get all companies
    companies = Company.objects.all().order_by('id')
    
    paginator = CustomPagination()
    paginated_companies = paginator.paginate_queryset(companies, request)
    
    # Create company data with statistics
    companies_data = []
    for company in paginated_companies:
        # Get company statistics
        total_departments = Department.objects.filter(companyFK=company).count()
        total_locations = Location.objects.filter(companyFK=company, is_deleted=False).count()
        # Count staff through Profile -> Department -> Company relationship
        total_staff = Staff.objects.filter(staff_profiles__departmentFK__companyFK=company).distinct().count()
        total_shifts = Shift.objects.filter(companyFK=company, is_deleted=False).count()
        
        company_data = {
            'id': company.id,
            'company_name': company.company_name,
            'company_address1': company.company_address1,
            'company_address2': company.company_address2,
            'company_address3': company.company_address3,
            'company_phone': company.company_phone,
            'company_email': company.company_email,
            'full_address': format_company_address(company),
            'statistics': {
                'total_departments': total_departments,
                'total_locations': total_locations,
                'total_staff': total_staff,
                'total_shifts': total_shifts
            }
        }
        companies_data.append(company_data)
    
    return paginator.get_paginated_response_custom(
        data=companies_data,
        data_key="companies",
        total_key="total_companies",
        extra_data={"message": "Companies retrieved successfully"}
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])   
def update_company(request, company_id):
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({"error": "Company not found"}, status=status.HTTP_404_NOT_FOUND)

    serializer = CompanySerializer(company, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Company successfully updated",
            "company": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdmin])
def delete_company(request, company_id):
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({"error": "Company not found"}, status=status.HTTP_404_NOT_FOUND)

    company.delete()
    return Response(
        {"message": "Company successfully deleted"},
        status=status.HTTP_204_NO_CONTENT
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def get_company_details(request, company_id):
    """
    Get detailed company information by company_id.
    Accessible by Admin or HR users (HR can only access their own company).
    """
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({
            "success": False,
            "error": "Company not found"
        }, status=status.HTTP_404_NOT_FOUND)

    # Check if HR user can access this company
    if request.user.roleFk.role_name.lower() == 'hr':
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        if hr_company != company:
            return Response({
                "success": False,
                "error": "You can only access details for your own company"
            }, status=status.HTTP_403_FORBIDDEN)

    # Get related departments for this company
    departments = Department.objects.filter(companyFK=company)
    total_departments = departments.count()
    
    # Get related locations for this company
    locations = Location.objects.filter(companyFK=company, is_deleted=False)
    total_locations = locations.count()
    
    # Get related shifts for this company
    shifts = Shift.objects.filter(companyFK=company, is_deleted=False)
    total_shifts = shifts.count()
    
    # Get total staff count for this company through profiles
    total_staff = Staff.objects.filter(
        staff_profiles__departmentFK__companyFK=company
    ).distinct().count()

    # Prepare comprehensive company data
    company_data = {
        "company": {
            **get_company_info(company),

        },
        "statistics": {
            "total_departments": total_departments,
            "total_locations": total_locations,
            "total_shifts": total_shifts,
            "total_staff": total_staff
        },
        "departments": [
            {
                "id": dept.id,
                "department_name": dept.department_name
            } for dept in departments
        ],
        "locations": [
            {
                "id": loc.id,
                "location_name": loc.location_name
            } for loc in locations
        ],
        "shifts": [
            {
                "id": shift.id,
                "shift_name": shift.shift_name
            } for shift in shifts
        ]
    }

    return Response({
        "success": True,
        "message": f"Company details for '{company.company_name}' retrieved successfully",
        "data": company_data
    }, status=status.HTTP_200_OK)


# -------------------------------
# Department Management
# -------------------------------

@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def create_department(request):
    serializer = DepartmentSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Department successfully created",
            "department": serializer.data
        }, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def update_department(request, department_id):
    try:
        department = Department.objects.get(id=department_id)
    except Department.DoesNotExist:
        return Response({"error": "Department not found"}, status=status.HTTP_404_NOT_FOUND)

    serializer = DepartmentSerializer(department, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            "message": "Department successfully updated",
            "department": serializer.data
        }, status=status.HTTP_200_OK)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminOrHR])
def delete_department(request, department_id):
    try:
        department = Department.objects.get(id=department_id)
    except Department.DoesNotExist:
        return Response({"error": "Department not found"}, status=status.HTTP_404_NOT_FOUND)

    department.delete()
    return Response(
        {"message": "Department successfully deleted"},
        status=status.HTTP_204_NO_CONTENT
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def get_department_details(request, department_id):
    """
    Get detailed department information by department_id.
    Accessible by Admin or HR users (HR can only access departments in their company).
    """
    try:
        department = Department.objects.get(id=department_id)
    except Department.DoesNotExist:
        return Response({
            "success": False,
            "error": "Department not found"
        }, status=status.HTTP_404_NOT_FOUND)

    # Check if HR user can access this department's company
    if request.user.roleFk.role_name.lower() == 'hr':
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        if hr_company != department.companyFK:
            return Response({
                "success": False,
                "error": "You can only access departments in your own company"
            }, status=status.HTTP_403_FORBIDDEN)

    # Get total staff count for this department
    total_staff_in_department = Profile.objects.filter(departmentFK=department).count()

    # Prepare focused department data
    department_data = {
        "department": {
            "id": department.id,
            "department_name": department.department_name,
            "department_location": department.department_location
        },
        "company": {
            "id": department.companyFK.id,
            "company_name": department.companyFK.company_name
        },
        "total_staff_in_department": total_staff_in_department
    }

    return Response({
        "success": True,
        "message": f"Department details for '{department.department_name}' from company '{department.companyFK.company_name}' retrieved successfully",
        "data": department_data
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdmin])
def list_all_departments(request):
    """
    List every department across every company. Admin-only — used by the
    admin Manage Departments page since admin staff are not bound to a
    single company.
    """
    departments = Department.objects.select_related('companyFK').all()
    departments_data = []
    for department in departments:
        total_staff = Profile.objects.filter(departmentFK=department).count()
        company = department.companyFK
        departments_data.append({
            "id": department.id,
            "department_name": department.department_name,
            "department_location": department.department_location,
            "total_staff": total_staff,
            "company": {
                "id": company.id,
                "company_name": company.company_name,
            },
        })

    return Response({
        "success": True,
        "message": "All departments retrieved successfully",
        "data": {
            "total_departments": len(departments_data),
            "departments": departments_data,
        },
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_departments_by_company(request, company_id):
    """
    List all departments for a specific company by company_id.
    Only accessible by Admin users for administrative purposes.
    """
    try:
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({
            "success": False,
            "error": "Company not found"
        }, status=status.HTTP_404_NOT_FOUND)

    # Get all departments for this company
    departments = Department.objects.filter(companyFK=company)
    
    # Prepare department data with staff count
    departments_data = []
    for department in departments:
        total_staff = Profile.objects.filter(departmentFK=department).count()
        department_data = {
            "id": department.id,
            "department_name": department.department_name,
            "department_location": department.department_location,
            "total_staff": total_staff
        }
        departments_data.append(department_data)

    return Response({
        "success": True,
        "message": f"Departments for company '{company.company_name}' retrieved successfully",
        "data": {
            "company": {
                "id": company.id,
                "company_name": company.company_name
            },
            "total_departments": len(departments_data),
            "departments": departments_data
        }
    }, status=status.HTTP_200_OK)