# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Unit and rendering regression tests for bilingual CSRF failure page localization."""

from types import SimpleNamespace

import pytest
from django.core.exceptions import ObjectDoesNotExist
from django.http import HttpResponse
from django.middleware.csrf import CsrfViewMiddleware
from django.test import RequestFactory

from plane.authentication.views.common import CSRF_FAILURE_COPY, csrf_failure
from plane.utils.ui_language import (
    DEFAULT_UI_LANGUAGE,
    SUPPORTED_UI_LANGUAGES,
    match_supported_ui_language,
    resolve_language_from_accept_language,
    resolve_request_ui_language,
)


def _make_authenticated_user(language=None, *, missing_profile=False):
    if missing_profile:

        class _UserWithoutProfile:
            is_authenticated = True

            @property
            def profile(self):
                raise ObjectDoesNotExist("Profile does not exist")

        return _UserWithoutProfile()

    return SimpleNamespace(
        is_authenticated=True,
        profile=SimpleNamespace(language=language),
    )


@pytest.mark.unit
class TestUiLanguageResolution:
    def test_supported_languages_are_strictly_en_and_zh_cn(self):
        assert SUPPORTED_UI_LANGUAGES == ("en", "zh-CN")
        assert DEFAULT_UI_LANGUAGE == "en"
        assert tuple(CSRF_FAILURE_COPY.keys()) == ("en", "zh-CN")
        assert set(CSRF_FAILURE_COPY["en"].keys()) == set(CSRF_FAILURE_COPY["zh-CN"].keys())

    @pytest.mark.parametrize(
        ("tag", "expected"),
        [
            ("en", "en"),
            ("en-US", "en"),
            ("en_GB", "en"),
            ("EN-AU", "en"),
            ("en-001", "en"),
            ("en-Latn", "en"),
            ("en-Latn-US", "en"),
            ("en-US-u-hc-h23", "en"),
            ("en-u-ca-gregory", "en"),
            ("en-US-x-private", "en"),
            ("en-x-a", "en"),
            ("en-scotland", "en"),
            ("en-1996", "en"),
            ("zh", "zh-CN"),
            ("zh-CN", "zh-CN"),
            ("zh-cn", "zh-CN"),
            ("zh_CN", "zh-CN"),
            ("zh-SG", "zh-CN"),
            ("zh-Hans", "zh-CN"),
            ("zh-Hans-CN", "zh-CN"),
            ("zh-hans-sg", "zh-CN"),
            ("zh-CN-u-nu-hanidec", "zh-CN"),
            ("zh-Hans-CN-u-co-pinyin", "zh-CN"),
            ("zh-Hans-CN-u-co-pinyin-x-custom", "zh-CN"),
            ("zh-CN-x-test", "zh-CN"),
            ("zh-Hans-x-a", "zh-CN"),
            ("zh-CN-1996", "zh-CN"),
            ("zh-TW", None),
            ("zh-HK", None),
            ("zh-MO", None),
            ("zh-Hant", None),
            ("zh-Hant-TW", None),
            ("zh-Hant-CN", None),
            ("zh-Hant-CN-u-co-pinyin", None),
            ("zh-TW-x-custom", None),
            ("zh-CN-TW", None),
            ("zh-CN-Hant", None),
            ("zh-Hans-CN-Latn", None),
            ("zh-abc", None),
            ("zh-cmn", None),
            ("zh-x", None),
            ("zh-Hans-x", None),
            ("zh-CN-x", None),
            ("zh-CN-123", None),
            ("zh-123", None),
            ("zh-1996-CN", None),
            ("en-a", None),
            ("en-12", None),
            ("en-abc", None),
            ("en-US-GB", None),
            ("en-u", None),
            ("en-u-a", None),
            ("en-u-ca-gregory-u-nu-latn", None),
            ("en-x", None),
            ("en-scotland-scotland", None),
            ("fr", None),
            ("ja-JP", None),
            ("*", None),
            ("", None),
            ("   ", None),
            ("zh--CN", None),
            ("zh-CN;q=1", None),
            ("123", None),
            (None, None),
        ],
    )
    def test_match_supported_ui_language(self, tag, expected):
        assert match_supported_ui_language(tag) == expected

    @pytest.mark.parametrize(
        ("header", "expected"),
        [
            ("", "en"),
            (None, "en"),
            ("en-US,en;q=0.9", "en"),
            ("zh-CN,zh;q=0.9,en;q=0.8", "zh-CN"),
            ("zh-Hans-CN,en;q=0.5", "zh-CN"),
            ("zh-Hans-CN-u-co-pinyin,en;q=0.5", "zh-CN"),
            ("zh-CN-x-custom,en;q=0.5", "zh-CN"),
            ("zh-SG;q=0.8", "zh-CN"),
            ("zh;q=0.7", "zh-CN"),
            ("en;q=0.5, zh-CN;q=0.9", "zh-CN"),
            ("zh-CN;q=0.5, en-GB;q=0.9", "en"),
            ("fr-FR,fr;q=0.9,zh-CN;q=0.8,en;q=0.7", "zh-CN"),
            ("fr-FR,de;q=0.9,ja;q=0.8", "en"),
            ("zh-TW,zh-HK;q=0.9,zh-Hant;q=0.8", "en"),
            ("en-a, zh-CN;q=0.9", "zh-CN"),
            ("zh-CN-TW, zh-CN-Hant;q=0.9, zh-abc;q=0.8, zh-x;q=0.7, zh-Hans-x;q=0.6", "en"),
            ("zh-CN-TW;q=1.0, en-US;q=0.5", "en"),
            ("en-US-GB;q=1.0, zh-Hans-CN;q=0.5", "zh-CN"),
            ("zh-Hans-x;q=1.0, en-u;q=0.9, zh-CN-u-nu-hanidec;q=0.4", "zh-CN"),
            ("zh-CN;q=0", "en"),
            ("zh-CN;q=0.000, en;q=0.1", "en"),
            ("en;q=0, zh-CN;q=0.4", "zh-CN"),
            ("zh-CN;q=0.8, en;q=0.8", "zh-CN"),
            ("en;q=0.8, zh-CN;q=0.8", "en"),
            ("zh-CN;q=invalid, fr;q=0.9", "en"),
            ("zh-CN;q=1.5", "en"),
            ("zh-CN;q=-0.5", "en"),
            ("zh-CN;q=NaN", "en"),
            ("zh-CN;q=0.8;q=0.9", "en"),
            ("zh-CN;foo=bar", "en"),
            (";;;, ,,, , zh-CN;q=abc", "en"),
            (";;;, zh-CN;q=0.7", "zh-CN"),
        ],
    )
    def test_resolve_language_from_accept_language(self, header, expected):
        assert resolve_language_from_accept_language(header) == expected

    def test_authenticated_user_preference_overrides_accept_language(self):
        rf = RequestFactory()

        req_zh = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="en-US,en;q=0.9")
        req_zh.user = _make_authenticated_user("zh-CN")
        assert resolve_request_ui_language(req_zh) == "zh-CN"

        req_en = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="zh-CN,zh;q=0.9")
        req_en.user = _make_authenticated_user("en")
        assert resolve_request_ui_language(req_en) == "en"

    @pytest.mark.parametrize("stored_language", ["", None, "fr", "zh-TW", "zh-cn", "invalid"])
    def test_invalid_or_empty_user_preference_falls_back_to_accept_language(self, stored_language):
        rf = RequestFactory()

        req_zh = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="zh-CN,zh;q=0.9")
        req_zh.user = _make_authenticated_user(stored_language)
        assert resolve_request_ui_language(req_zh) == "zh-CN"

        req_default = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="fr-FR,fr;q=0.9")
        req_default.user = _make_authenticated_user(stored_language)
        assert resolve_request_ui_language(req_default) == "en"

    def test_missing_user_profile_safely_falls_back(self):
        rf = RequestFactory()
        req = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="zh-CN")
        req.user = _make_authenticated_user(missing_profile=True)
        assert resolve_request_ui_language(req) == "zh-CN"


@pytest.mark.unit
class TestCsrfFailureViewRendering:
    @pytest.fixture(autouse=True)
    def _configure_base_urls(self, settings):
        settings.WEB_URL = "https://plane.example.test"
        settings.APP_BASE_URL = "https://plane.example.test"

    def test_renders_english_page_and_html_lang_consistently(self):
        rf = RequestFactory()
        request = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="en-US,en;q=0.9")

        response = csrf_failure(request, reason="CSRF cookie not set.")
        html = response.content.decode("utf-8")

        assert response.status_code == 200
        assert '<html lang="en">' in html
        for text in CSRF_FAILURE_COPY["en"].values():
            assert text in html
        assert "CSRF 验证失败" not in html
        assert 'href="https://plane.example.test"' in html

    def test_renders_simplified_chinese_page_and_html_lang_consistently(self):
        rf = RequestFactory()
        request = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="zh-CN,zh;q=0.9")

        response = csrf_failure(request, reason="CSRF token missing.")
        html = response.content.decode("utf-8")

        assert response.status_code == 200
        assert '<html lang="zh-CN">' in html
        for text in CSRF_FAILURE_COPY["zh-CN"].values():
            assert text in html
        assert "CSRF Verification Failed" not in html
        assert "Go to Home Page" not in html
        assert 'href="https://plane.example.test"' in html

    def test_authenticated_user_language_preference_controls_rendered_page(self):
        rf = RequestFactory()
        request = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="en-US")
        request.user = _make_authenticated_user("zh-CN")

        response = csrf_failure(request, reason="Bad origin.")
        html = response.content.decode("utf-8")

        assert '<html lang="zh-CN">' in html
        assert "CSRF 验证失败" in html
        assert "返回首页" in html

    def test_security_boundaries_no_reason_token_request_values_cookies_or_scripts(self):
        rf = RequestFactory()
        secret_reason = "SENSITIVE_REASON_DETAIL_12345"
        secret_token = "SECRET_CSRF_TOKEN_ABCDE"
        secret_param = "SECRET_QUERY_VALUE_98765"

        request = rf.post(
            f"/auth/sign-in/?next={secret_param}",
            data={"csrfmiddlewaretoken": secret_token, "email": "alice@example.test"},
            HTTP_ACCEPT_LANGUAGE="zh-CN",
        )

        response = csrf_failure(request, reason=secret_reason)
        html = response.content.decode("utf-8")

        assert response.status_code == 200
        assert secret_reason not in html
        assert secret_token not in html
        assert secret_param not in html
        assert "alice@example.test" not in html
        assert "<script" not in html.lower()
        assert len(response.cookies) == 0

    def test_template_autoescapes_root_url(self, settings):
        settings.WEB_URL = 'https://plane.example.test/?q="><script>alert(1)</script>'
        rf = RequestFactory()
        request = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="zh-CN")

        response = csrf_failure(request, reason="CSRF failed.")
        html = response.content.decode("utf-8")

        assert "<script>alert(1)</script>" not in html
        assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html

    def test_csrf_middleware_routes_to_localized_failure_view(self):
        rf = RequestFactory()
        request = rf.post("/auth/sign-in/", HTTP_ACCEPT_LANGUAGE="zh-CN")
        middleware = CsrfViewMiddleware(lambda req: HttpResponse("ok"))

        response = middleware.process_view(request, lambda req: HttpResponse("ok"), (), {})
        html = response.content.decode("utf-8")

        assert response is not None
        assert response.status_code == 200
        assert '<html lang="zh-CN">' in html
        assert "CSRF 验证失败" in html
        assert "CSRF cookie not set" not in html
