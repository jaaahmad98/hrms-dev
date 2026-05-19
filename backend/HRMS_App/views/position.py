from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from datetime import date

from ..models import (
    Staff, Profile, Position, Position_Leave_Entitlement, 
    Leave_Type, Leave_Balance, Company
)
from ..permission import IsAdminOrCompanyHR, IsOwnerOrCompanyHROrAdmin
from .utils import (
    sync_leave_balances_from_position,
    get_hr_company,
    get_position_entitlements_mapped,
    get_leave_type_ids
)


@api_view(['POST'])
def create_position(request):
    position_name = request.data.get('position_name')
    entitlements = request.data.get('entitlements', [])  # optional - old format
    
    # Check for new format: annual_leave, medical_leave, compassionate_leave
    annual_leave = request.data.get('annual_leave')
    medical_leave = request.data.get('medical_leave')
    compassionate_leave = request.data.get('compassionate_leave')
    
    # If entitlements array is not provided, but individual leave fields are, convert them
    if not entitlements and (annual_leave is not None or medical_leave is not None or compassionate_leave is not None):
        # Get leave type IDs
        leave_type_map = get_leave_type_ids()
        annual_leave_id = leave_type_map.get('annual leave')
        medical_leave_id = leave_type_map.get('medical leave')
        compassionate_leave_id = leave_type_map.get('compassionate leave')
        
        # Build entitlements array from individual fields
        # Include 0 values as well, so they show up in the UI
        entitlements = []
        if annual_leave is not None and annual_leave_id is not None:
            entitlements.append({
                'leave_type_id': annual_leave_id,
                'entitled_days': float(annual_leave) if annual_leave >= 0 else 0.0
            })
        if medical_leave is not None and medical_leave_id is not None:
            entitlements.append({
                'leave_type_id': medical_leave_id,
                'entitled_days': float(medical_leave) if medical_leave >= 0 else 0.0
            })
        if compassionate_leave is not None and compassionate_leave_id is not None:
            entitlements.append({
                'leave_type_id': compassionate_leave_id,
                'entitled_days': float(compassionate_leave) if compassionate_leave >= 0 else 0.0
            })

    if not position_name:
        return Response({'error': 'Position name is required.'}, status=status.HTTP_400_BAD_REQUEST)

    # Get companyFK from request (required)
    companyFK = request.data.get('companyFK')
    if not companyFK:
        return Response({'error': 'Company ID (companyFK) is required.'}, status=status.HTTP_400_BAD_REQUEST)
    
    # Verify company exists
    try:
        company = Company.objects.get(id=companyFK)
    except Company.DoesNotExist:
        return Response({'error': 'Company not found.'}, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this company
    if request.user.roleFk and request.user.roleFk.role_name.lower() == 'hr':
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        if hr_company.id != companyFK:
            return Response({
                'error': 'You can only create positions for your own company'
            }, status=status.HTTP_403_FORBIDDEN)

    # Get description field (optional)
    description = request.data.get('description', '').strip() if request.data.get('description') else None

    # Create new position with companyFK and description
    # Note: Removed duplicate check - now allowing multiple positions with same name
    position = Position.objects.create(
        position_name=position_name.strip(),
        companyFK=company,
        description=description if description else None
    )

    created_entitlements = []
    for e in entitlements:
        leave_type_id = e.get('leave_type_id')
        entitled_days = e.get('entitled_days')

        if not leave_type_id or entitled_days is None:
            continue

        try:
            leave_type = Leave_Type.objects.get(pk=leave_type_id)
            entitlement = Position_Leave_Entitlement.objects.create(
                position_id=position,
                leave_type_id=leave_type,
                entitled_days=entitled_days
            )
            created_entitlements.append({
                "leave_type": leave_type.leave_name,
                "entitled_days": entitled_days
            })
        except Leave_Type.DoesNotExist:
            continue

    # Get entitlements using leave_type_id (clean approach)
    entitlement_map = get_position_entitlements_mapped(position)
    leave_type_map = get_leave_type_ids()
    
    # Get specific leave type IDs
    annual_leave_id = leave_type_map.get('annual leave')
    medical_leave_id = leave_type_map.get('medical leave')
    compassionate_leave_id = leave_type_map.get('compassionate leave')
    
    # Get entitlement days by leave_type_id
    annual_leave = entitlement_map.get(annual_leave_id, 0.0) if annual_leave_id else 0.0
    medical_leave = entitlement_map.get(medical_leave_id, 0.0) if medical_leave_id else 0.0
    compassionate_leave = entitlement_map.get(compassionate_leave_id, 0.0) if compassionate_leave_id else 0.0
    
    return Response({
        'message': 'Position created successfully.',
        'position': {
            'id': position.position_id,
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description,
            'annual_leave': annual_leave,
            'medical_leave': medical_leave,
            'compassionate_leave': compassionate_leave,
            'companyFK': company.id,
            'created_at': position.created_at.isoformat() if position.created_at else None
        },
        'entitlements_added': created_entitlements
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
def update_position(request, position_id):
    """
    Update an existing position.
    Allows updating position_name, description, and companyFK.
    """
    try:
        position = Position.objects.get(pk=position_id)
    except Position.DoesNotExist:
        return Response({'error': 'Position not found.'}, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this position's company
    if request.user.roleFk and request.user.roleFk.role_name.lower() == 'hr':
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        if position.companyFK and hr_company.id != position.companyFK.id:
            return Response({
                'error': 'You can only update positions from your own company'
            }, status=status.HTTP_403_FORBIDDEN)
    
    # Update position_name if provided
    if 'position_name' in request.data:
        position.position_name = request.data.get('position_name').strip()
    
    # Update description if provided
    if 'description' in request.data:
        description = request.data.get('description', '').strip()
        position.description = description if description else None
    
    # Update companyFK if provided
    if 'companyFK' in request.data:
        companyFK = request.data.get('companyFK')
        if companyFK:
            try:
                company = Company.objects.get(id=companyFK)
                position.companyFK = company
            except Company.DoesNotExist:
                return Response({'error': 'Company not found.'}, status=status.HTTP_404_NOT_FOUND)
        else:
            position.companyFK = None
    
    position.save()
    
    # Get entitlements for response
    entitlement_map = get_position_entitlements_mapped(position)
    leave_type_map = get_leave_type_ids()
    
    annual_leave_id = leave_type_map.get('annual leave')
    medical_leave_id = leave_type_map.get('medical leave')
    compassionate_leave_id = leave_type_map.get('compassionate leave')
    
    annual_leave = entitlement_map.get(annual_leave_id, 0.0) if annual_leave_id else 0.0
    medical_leave = entitlement_map.get(medical_leave_id, 0.0) if medical_leave_id else 0.0
    compassionate_leave = entitlement_map.get(compassionate_leave_id, 0.0) if compassionate_leave_id else 0.0
    
    return Response({
        'message': 'Position updated successfully.',
        'position': {
            'id': position.position_id,
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description,
            'annual_leave': annual_leave,
            'medical_leave': medical_leave,
            'compassionate_leave': compassionate_leave,
            'companyFK': position.companyFK.id if position.companyFK else None,
            'created_at': position.created_at.isoformat() if position.created_at else None
        }
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def position_list(request):
    """
    List all positions with their leave entitlements.
    Returns positions with annual_leave, medical_leave, and compassionate_leave fields.
    """
    positions = Position.objects.all()
    positions_data = []
    
    # Get leave type IDs once (more efficient)
    leave_type_map = get_leave_type_ids()
    annual_leave_id = leave_type_map.get('annual leave')
    medical_leave_id = leave_type_map.get('medical leave')
    compassionate_leave_id = leave_type_map.get('compassionate leave')
    
    for position in positions:
        # Get entitlements using leave_type_id (clean approach)
        entitlement_map = get_position_entitlements_mapped(position)
        
        # Get entitlement days by leave_type_id
        annual_leave = entitlement_map.get(annual_leave_id, 0.0) if annual_leave_id else 0.0
        medical_leave = entitlement_map.get(medical_leave_id, 0.0) if medical_leave_id else 0.0
        compassionate_leave = entitlement_map.get(compassionate_leave_id, 0.0) if compassionate_leave_id else 0.0
        
        positions_data.append({
            'id': position.position_id,
            'position_id': position.position_id,
            'position_name': position.position_name,
            'annual_leave': annual_leave,
            'medical_leave': medical_leave,
            'compassionate_leave': compassionate_leave,
        })
    
    return Response(positions_data)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsAdminOrCompanyHR])
def list_positions_by_company(request, company_id):
    """
    List all positions with their leave entitlements for a specific company.
    Returns only positions that belong to the specified company.
    """
    try:
        # Verify company exists
        company = Company.objects.get(id=company_id)
    except Company.DoesNotExist:
        return Response({
            "success": False,
            "error": "Company not found"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Check if HR user can access this company
    if request.user.roleFk and request.user.roleFk.role_name.lower() == 'hr':
        hr_company, error_resp = get_hr_company(request.user)
        if error_resp:
            return error_resp
            
        if hr_company.id != company_id:
            return Response({
                "success": False,
                "error": "You can only access positions from your own company"
            }, status=status.HTTP_403_FORBIDDEN)
    
    # Get positions for this specific company
    positions = Position.objects.filter(companyFK=company)
    positions_data = []
    
    # Get leave type IDs once (more efficient)
    leave_type_map = get_leave_type_ids()
    annual_leave_id = leave_type_map.get('annual leave')
    medical_leave_id = leave_type_map.get('medical leave')
    compassionate_leave_id = leave_type_map.get('compassionate leave')
    
    for position in positions:
        # Get entitlements using leave_type_id (clean approach)
        entitlement_map = get_position_entitlements_mapped(position)
        
        # Get entitlement days by leave_type_id
        annual_leave = entitlement_map.get(annual_leave_id, 0.0) if annual_leave_id else 0.0
        medical_leave = entitlement_map.get(medical_leave_id, 0.0) if medical_leave_id else 0.0
        compassionate_leave = entitlement_map.get(compassionate_leave_id, 0.0) if compassionate_leave_id else 0.0
        
        positions_data.append({
            'id': position.position_id,
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description,
            'annual_leave': annual_leave,
            'medical_leave': medical_leave,
            'compassionate_leave': compassionate_leave,
            'companyFK': position.companyFK.id if position.companyFK else company_id,
            'created_at': position.created_at.isoformat() if position.created_at else None,
        })
    
    return Response({
        "success": True,
        "message": f"Positions for company: {company.company_name}",
        "data": {
            "company": {
                "id": company.id,
                "company_name": company.company_name
            },
            "total_positions": len(positions_data),
            "positions": positions_data
        }
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
def update_position_entitlement(request, position_id, leave_type_id):
    """
    Increase or decrease entitled days for a specific position and leave type.
    Use positive values to increase, negative values to decrease.
    """
    try:
        position = Position.objects.get(pk=position_id)
    except Position.DoesNotExist:
        return Response({'error': 'Position not found.'}, status=status.HTTP_404_NOT_FOUND)

    try:
        leave_type = Leave_Type.objects.get(pk=leave_type_id)
    except Leave_Type.DoesNotExist:
        return Response({'error': 'Leave type not found.'}, status=status.HTTP_404_NOT_FOUND)

    days_change = request.data.get('days_change')
    if days_change is None:
        return Response({'error': 'days_change is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        days_change = float(days_change)
    except (ValueError, TypeError):
        return Response({'error': 'days_change must be a valid number.'}, status=status.HTTP_400_BAD_REQUEST)

    # Get or create the entitlement
    entitlement, created = Position_Leave_Entitlement.objects.get_or_create(
        position_id=position,
        leave_type_id=leave_type,
        defaults={'entitled_days': 0.0}
    )

    # Calculate new entitled days
    new_entitled_days = entitlement.entitled_days + days_change
    
    # Ensure the result is not negative
    if new_entitled_days < 0:
        new_entitled_days = 0.0

    # Update the entitlement
    entitlement.entitled_days = new_entitled_days
    entitlement.save()

    return Response({
        'message': f'Position entitlement updated successfully.',
        'position': {
            'position_id': position.position_id,
            'position_name': position.position_name
        },
        'leave_type': {
            'leave_type_id': leave_type.leave_type_id,
            'name': leave_type.leave_name
        },
        'previous_days': float(entitlement.entitled_days - days_change),
        'new_days': float(entitlement.entitled_days),
        'change': float(days_change),
        'created': created
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def position_leave_entitlements(request, position_id):
    """
    Get all leave entitlements for a specific position
    """
    try:
        entitlements = Position_Leave_Entitlement.objects.filter(
            position_id=position_id
        ).select_related('leave_type_id')
        
        data = []
        for entitlement in entitlements:
            data.append({
                'leave_type_id': entitlement.leave_type_id.leave_type_id,
                'leave_name': entitlement.leave_type_id.leave_name,
                'entitled_days': float(entitlement.entitled_days)
            })
        
        return Response({
            "success": True,
            "data": data
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response({
            "success": False,
            "error": str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def assign_position(request, staff_id):
    """
    Assign a position to a staff member and auto-generate leave balances
    based on Position_Leave_Entitlement for the current year.
    """
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({'error': 'Staff not found.'}, status=status.HTTP_404_NOT_FOUND)

    position_id = request.data.get('position_id')
    if not position_id:
        return Response({'error': 'position_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        position = Position.objects.get(pk=position_id)
    except Position.DoesNotExist:
        return Response({'error': 'Invalid position_id.'}, status=status.HTTP_400_BAD_REQUEST)

    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({
            'error': 'Profile not found for this staff member. Please create a profile first.'
        }, status=status.HTTP_404_NOT_FOUND)

    # Update profile position - set both position name (CharField) and positionFK (ForeignKey)
    profile.position = position.position_name
    profile.positionFK = position
    profile.save()

    # Sync leave balances from Position_Leave_Entitlement
    # Force update entitled_days because this is a position assignment
    year = date.today().year
    created_balances = sync_leave_balances_from_position(profile, position, year, force_update_entitled_days=True)

    return Response({
        'message': f'Position {position.position_name} assigned.',
        'staff_id': staff.id,
        'position': {
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description,
        },
        'leave_balances': created_balances
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def update_staff_leave_entitlements(request, staff_id):
    """
    Update leave entitlements for a specific staff member.
    Allows overriding position defaults for individual leave types.
    
    Request body:
    {
        "leave_entitlements": [
            {"leave_type_id": 1, "entitled_days": 20},  # Override
            {"leave_type_id": 2, "entitled_days": 10}   # Override
        ]
    }
    
    Only provided leave types are updated. Others keep position default.
    """
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({'error': 'Staff not found.'}, status=status.HTTP_404_NOT_FOUND)
    
    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({
            'error': 'Profile not found for this staff member. Please create a profile first.'
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Get leave entitlements from request
    leave_entitlements = request.data.get('leave_entitlements', [])
    
    if not leave_entitlements:
        return Response({
            'error': 'leave_entitlements array is required.'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Get current year
    year = date.today().year
    
    updated_entitlements = []
    errors = []
    
    for entitlement_data in leave_entitlements:
        leave_type_id = entitlement_data.get('leave_type_id')
        entitled_days = entitlement_data.get('entitled_days')
        
        if leave_type_id is None:
            errors.append('leave_type_id is required for each entitlement')
            continue
        
        if entitled_days is None:
            errors.append(f'entitled_days is required for leave_type_id {leave_type_id}')
            continue
        
        # Validate entitled_days >= 0
        try:
            entitled_days = float(entitled_days)
            if entitled_days < 0:
                errors.append(f'entitled_days must be >= 0 for leave_type_id {leave_type_id}')
                continue
        except (ValueError, TypeError):
            errors.append(f'entitled_days must be a valid number for leave_type_id {leave_type_id}')
            continue
        
        # Validate leave_type_id exists
        try:
            leave_type = Leave_Type.objects.get(pk=leave_type_id)
        except Leave_Type.DoesNotExist:
            errors.append(f'Leave type with ID {leave_type_id} not found')
            continue
        
        # Get or create leave balance for this staff, leave type, and year
        leave_balance, created = Leave_Balance.objects.get_or_create(
            profileFK=profile,
            leave_type_id=leave_type,
            year=year,
            defaults={
                "carry_forward_days": 0.0,
                "entitled_days": entitled_days,
                "used_days": 0.0,
            },
        )
        
        # Update entitled_days (override position default)
        if not created:
            leave_balance.entitled_days = entitled_days
            leave_balance.save()
        
        updated_entitlements.append({
            "leave_type_id": leave_type_id,
            "leave_name": leave_type.leave_name,
            "entitled_days": float(leave_balance.entitled_days),
            "created": created,
            "updated": not created
        })
    
    if errors:
        return Response({
            'error': 'Validation errors occurred',
            'details': errors,
            'updated_entitlements': updated_entitlements
        }, status=status.HTTP_400_BAD_REQUEST)
    
    return Response({
        'message': 'Staff leave entitlements updated successfully.',
        'staff_id': staff.id,
        'year': year,
        'updated_entitlements': updated_entitlements
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsOwnerOrCompanyHROrAdmin])
def get_staff_leave_entitlements(request, staff_id):
    """
    Get current leave entitlements for staff, showing:
    - Position default entitlements
    - Staff-specific overrides (if any)
    - Which entitlements are overridden vs using defaults
    """
    try:
        staff = Staff.objects.get(pk=staff_id)
    except Staff.DoesNotExist:
        return Response({'error': 'Staff not found.'}, status=status.HTTP_404_NOT_FOUND)
    
    # Get profile for the staff member
    try:
        profile = Profile.objects.get(staffFK=staff)
    except Profile.DoesNotExist:
        return Response({
            'error': 'Profile not found for this staff member. Please create a profile first.'
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Get current year
    year = date.today().year
    
    # Get position information
    position = None
    position_info = None
    
    if profile.positionFK:
        position = profile.positionFK
        position_info = {
            'position_id': position.position_id,
            'position_name': position.position_name,
            'description': position.description
        }
    elif profile.position:
        # Fallback: try to find position by name
        try:
            company = profile.departmentFK.companyFK if profile.departmentFK else None
            if company:
                position = Position.objects.filter(
                    position_name=profile.position,
                    companyFK=company
                ).first()
            else:
                position = Position.objects.filter(position_name=profile.position).first()
            
            if position:
                position_info = {
                    'position_id': position.position_id,
                    'position_name': position.position_name,
                    'description': position.description
                }
        except Exception:
            pass
    
    # Get all leave types
    all_leave_types = Leave_Type.objects.all()
    
    # Get position default entitlements (if position exists)
    position_entitlements = {}
    if position:
        position_entitlement_objs = Position_Leave_Entitlement.objects.filter(position_id=position)
        for pe in position_entitlement_objs:
            position_entitlements[pe.leave_type_id.leave_type_id] = float(pe.entitled_days)
    
    # Get staff leave balances for current year
    staff_balances = Leave_Balance.objects.filter(profileFK=profile, year=year)
    staff_entitlements = {}
    for balance in staff_balances:
        staff_entitlements[balance.leave_type_id.leave_type_id] = float(balance.entitled_days)
    
    # Build entitlements list
    entitlements = []
    for leave_type in all_leave_types:
        leave_type_id = leave_type.leave_type_id
        position_default = position_entitlements.get(leave_type_id, 0.0)
        staff_entitled_days = staff_entitlements.get(leave_type_id, position_default)
        
        # Check if staff entitlement is overridden (different from position default)
        is_overridden = leave_type_id in staff_entitlements and staff_entitled_days != position_default
        
        entitlements.append({
            'leave_type_id': leave_type_id,
            'leave_name': leave_type.leave_name,
            'position_default': position_default,
            'staff_entitled_days': staff_entitled_days,
            'is_overridden': is_overridden
        })
    
    return Response({
        'position': position_info,
        'year': year,
        'entitlements': entitlements
    }, status=status.HTTP_200_OK)