from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication


class StatusAwareJWTAuthentication(JWTAuthentication):
    """Rejects tokens of accounts that an administrator has rejected/suspended."""

    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if user.is_restricted:
            raise AuthenticationFailed(
                "Your account is currently restricted. Please contact the administrator.",
                code="account_restricted",
            )
        return user
