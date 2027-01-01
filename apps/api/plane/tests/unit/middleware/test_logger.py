# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""
Unit tests for APITokenLogMiddleware.

Covers the credential-hygiene guarantees of the external API request logger:
- the raw API key is never persisted (a non-reversible hash is stored instead)
- sensitive request headers are redacted before being logged
"""

import uuid
from unittest.mock import Mock, patch

import pytest
from django.contrib.auth.models import AnonymousUser
from django.http import HttpResponse
from django.test import RequestFactory, override_settings

from plane.api.middleware.api_authentication import APIKeyAuthentication
from plane.middleware.logger import APITokenLogMiddleware, RequestLoggerMiddleware


@pytest.fixture
def request_factory():
    return RequestFactory()


@pytest.fixture
def middleware():
    return APITokenLogMiddleware(Mock(return_value=HttpResponse(b"{}")))


@pytest.mark.unit
class TestAPITokenLogMiddleware:
    API_KEY = "plane_api_supersecretvalue"
    AUTHORIZATION = "Bearer secret-bearer-token"
    COOKIE = "sessionid=secret-session-value"

    def _authenticated_request(self, request_factory):
        request = request_factory.get(
            "/api/v1/workspaces/",
            HTTP_X_API_KEY=self.API_KEY,
            HTTP_AUTHORIZATION=self.AUTHORIZATION,
            HTTP_COOKIE=self.COOKIE,
        )
        request.user = AnonymousUser()
        auth = APIKeyAuthentication()
        with patch.object(auth, "validate_api_token", return_value=(request.user, self.API_KEY)):
            auth.authenticate(request)
        return request

    def _captured_log_data(self, middleware, request_factory):
        request = self._authenticated_request(request_factory)
        response = HttpResponse(b"{}")
        with patch("plane.middleware.logger.process_logs") as process_logs:
            middleware.process_request(request, response, request_body=b"")
            assert process_logs.delay.called
            return process_logs.delay.call_args.kwargs["log_data"]

    @override_settings(SECRET_KEY="test-secret-key-for-hmac-vector")
    def test_token_identifier_is_hashed_not_plaintext(self, middleware, request_factory):
        request = self._authenticated_request(request_factory)
        response = HttpResponse(b"{}")
        with patch("plane.middleware.logger.process_logs") as process_logs:
            middleware.process_request(request, response, request_body=b"")
            assert process_logs.delay.called
            log_data = process_logs.delay.call_args.kwargs["log_data"]

        # Independent fixed HMAC-SHA256 test vector for SECRET_KEY and API_KEY
        # verifying byte-for-byte compatibility with upstream token_identifier output.
        expected_hash = "7849ccf51c1a7f310e9e02aac50039eb23c13b27d3a35546d2fa1b002fd22526"
        assert log_data["token_identifier"] == expected_hash
        assert self.API_KEY not in log_data["token_identifier"]
        assert self.API_KEY not in vars(request).values()

    def test_sensitive_headers_are_redacted(self, middleware, request_factory):
        log_data = self._captured_log_data(middleware, request_factory)

        # None of the sensitive header values may appear in the logged headers.
        assert self.API_KEY not in log_data["headers"]
        assert self.AUTHORIZATION not in log_data["headers"]
        assert self.COOKIE not in log_data["headers"]
        assert "[REDACTED]" in log_data["headers"]

    def test_no_log_without_api_key(self, middleware, request_factory):
        request = request_factory.get("/api/v1/workspaces/")
        request.user = AnonymousUser()
        with patch("plane.middleware.logger.process_logs") as process_logs:
            middleware.process_request(request, HttpResponse(b"{}"), request_body=b"")
            assert not process_logs.delay.called

    def test_no_log_when_unauthenticated_with_api_key_header(self, middleware, request_factory):
        request = request_factory.get("/api/v1/workspaces/", HTTP_X_API_KEY=self.API_KEY)
        request.user = AnonymousUser()
        with patch("plane.middleware.logger.process_logs") as process_logs:
            middleware.process_request(request, HttpResponse(b"{}"), request_body=b"")
            assert not process_logs.delay.called

    def test_authentication_succeeds_when_log_identifier_fails(self, middleware, request_factory):
        request = request_factory.get("/api/v1/workspaces/", HTTP_X_API_KEY=self.API_KEY)
        user = Mock(is_authenticated=True)
        auth = APIKeyAuthentication()
        with (
            patch.object(auth, "validate_api_token", return_value=(user, self.API_KEY)),
            patch(
                "plane.api.middleware.api_authentication.build_api_token_log_identifier",
                side_effect=RuntimeError("log identifier failure"),
            ),
            patch("plane.api.middleware.api_authentication.log_exception") as log_exception,
        ):
            authenticated_user, authenticated_token = auth.authenticate(request)

        assert authenticated_user is user
        assert authenticated_token == self.API_KEY
        assert request.api_key_authenticated is True
        assert not hasattr(request, "api_token_log_identifier")
        assert log_exception.called

        with patch("plane.middleware.logger.process_logs") as process_logs:
            middleware.process_request(request, HttpResponse(b"{}"), request_body=b"")
            assert not process_logs.delay.called


@pytest.mark.unit
def test_request_log_user_id_is_a_string(request_factory):
    # OTLP log attributes cannot hold a UUID.
    user_id = uuid.uuid4()
    request = request_factory.get("/api/users/me/")
    request.user = Mock(id=user_id, is_authenticated=True)
    with patch("plane.middleware.logger.api_logger") as api_logger:
        RequestLoggerMiddleware(Mock(return_value=HttpResponse(b"{}")))(request)
    assert api_logger.info.call_args.kwargs["extra"]["user_id"] == str(user_id)
