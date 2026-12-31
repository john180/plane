# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# Python imports
import hmac

# Django imports
from django.conf import settings
from django.utils import timezone
from django.db.models import Q

# Third party imports
from rest_framework import authentication
from rest_framework.exceptions import AuthenticationFailed

# Module imports
from plane.db.models import APIToken
from plane.utils.exception_logger import log_exception


def build_api_token_log_identifier(token: str) -> str:
    # Derive a stable, non-reversible correlation identifier for activity logs
    # from an already-authenticated, high-entropy random API token (not used
    # for password storage or verification). Keyed HMAC-SHA256 prevents
    # precomputing digests from a known token value without persisting the raw key.
    return hmac.digest(settings.SECRET_KEY.encode(), token.encode(), "sha256").hex()


class APIKeyAuthentication(authentication.BaseAuthentication):
    """
    Authentication with an API Key
    """

    www_authenticate_realm = "api"
    media_type = "application/json"
    auth_header_name = "X-Api-Key"

    def get_api_token(self, request):
        return request.headers.get(self.auth_header_name)

    def validate_api_token(self, token):
        try:
            api_token = APIToken.objects.get(
                Q(Q(expired_at__gt=timezone.now()) | Q(expired_at__isnull=True)),
                token=token,
                is_active=True,
                user__is_active=True,
            )
        except APIToken.DoesNotExist:
            raise AuthenticationFailed("Given API token is not valid")

        # save api token last used
        api_token.last_used = timezone.now()
        api_token.save(update_fields=["last_used"])
        return (api_token.user, api_token.token)

    def authenticate(self, request):
        token = self.get_api_token(request=request)
        if not token:
            return None

        # Validate the API token
        user, token = self.validate_api_token(token)

        # Mark the underlying Django request, which is the one APITokenLogMiddleware sees
        underlying_request = getattr(request, "_request", request)
        underlying_request.api_key_authenticated = True
        try:
            underlying_request.api_token_log_identifier = build_api_token_log_identifier(token)
        except Exception as e:
            log_exception(e)
        return user, token
