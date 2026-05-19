# authentication.py
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from django.contrib.auth.models import AnonymousUser
from .models import Staff


class CustomJWTAuthentication(JWTAuthentication):
    def get_user(self, validated_token):
        """
        Attempts to find and return a user using the given validated token.
        """
        try:
            user_id = validated_token['user_id']
        except KeyError:
            raise InvalidToken('Token contained no recognizable user identification')

        try:
            user = Staff.objects.get(id=user_id)
        except Staff.DoesNotExist:
            raise InvalidToken('User not found')

        if not user:
            raise InvalidToken('User is inactive')

        return user


# Custom token generation for Staff model
from rest_framework_simplejwt.tokens import RefreshToken

class CustomRefreshToken(RefreshToken):
    @classmethod
    def for_user(cls, user):
        """
        Returns an authorization token for the given user that will be provided
        after authenticating the user's credentials.
        """
        token = cls()
        token['user_id'] = user.id
        token['username'] = user.username
        token['role'] = user.roleFk.role_name if user.roleFk else None
        return token



        