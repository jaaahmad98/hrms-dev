from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.exceptions import TokenError

from ..models import Staff, Profile
from ..authentication import CustomRefreshToken


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_own_password(request):
    """
    Allow users to update their own password.
    Requires current password for verification.
    """
    current_password = request.data.get('current_password')
    new_password = request.data.get('new_password')
    
    if not current_password or not new_password:
        return Response({
            "error": "Both current_password and new_password are required"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Validate new password strength
    if len(new_password) < 6:
        return Response({
            "error": "New password must be at least 6 characters long"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Verify current password
    if not request.user.check_password(current_password):
        return Response({
            "error": "Current password is incorrect"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Update password
    request.user.set_password(new_password)
    request.user.save()
    
    return Response({
        "success": True,
        "message": "Password updated successfully"
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    username = request.data.get("username")
    password = request.data.get("password")
    device_info = request.data.get("device_info")

    if not username or not password or not device_info:
        return Response({"error": "Missing fields"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = Staff.objects.get(username=username)
    except Staff.DoesNotExist:
        return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)

    if not user.check_password(password):
        return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)

    if user.roleFk and user.roleFk.role_name.lower() == "employee":
        if user.device_info and user.device_info != device_info:
            return Response({"error": "Employee can login only from registered device"},
                            status=status.HTTP_403_FORBIDDEN)
        elif not user.device_info:
            user.device_info = device_info
            user.save()

    profile_info = None
    try:
        profile = Profile.objects.select_related('departmentFK__companyFK').get(staffFK=user)
        profile_info = {
            "full_name": profile.full_name,
            "departmentFK": profile.departmentFK.id,
            "companyFK": profile.departmentFK.companyFK.id
        }
    except Profile.DoesNotExist:
        profile_info = {
            "full_name": None,
            "departmentFK": None,
            "companyFK": None
        }

    refresh = CustomRefreshToken.for_user(user)
    return Response({
        "message": "Login successful",
        "staff_id": user.id,
        "username": user.username,
        "role": user.roleFk.role_name if user.roleFk else None,
        "profile": profile_info,
        "refresh": str(refresh),
        "access": str(refresh.access_token),
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
def refresh_token_view(request):
    refresh_token = request.data.get('refresh')
    if not refresh_token:
        return Response({"error": "Refresh token is required"}, status=status.HTTP_400_BAD_REQUEST)
    try:
        token = CustomRefreshToken(refresh_token)
        new_access_token = token.access_token
        return Response({"access": str(new_access_token)}, status=status.HTTP_200_OK)
    except TokenError:
        return Response({"error": "Invalid or expired refresh token"}, status=status.HTTP_401_UNAUTHORIZED)