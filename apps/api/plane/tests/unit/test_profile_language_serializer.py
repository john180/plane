# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Unit tests for ProfileSerializer bilingual language validation and read fallback."""

import pytest

from plane.app.serializers.user import DEFAULT_UI_LANGUAGE, SUPPORTED_UI_LANGUAGES, ProfileSerializer
from plane.db.models import Profile


@pytest.mark.unit
class TestProfileSerializerLanguage:
    def test_supported_languages_are_strictly_en_and_zh_cn(self):
        assert SUPPORTED_UI_LANGUAGES == ("en", "zh-CN")
        assert DEFAULT_UI_LANGUAGE == "en"

    @pytest.mark.parametrize("language", ["en", "zh-CN"])
    def test_validate_language_accepts_supported_languages(self, language):
        serializer = ProfileSerializer(data={"language": language}, partial=True)
        assert serializer.is_valid(), serializer.errors
        assert serializer.validated_data["language"] == language

    @pytest.mark.parametrize("unsupported", ["fr", "de", "zh-TW", "ua", "zh-cn", "", "invalid"])
    def test_validate_language_rejects_unsupported_languages(self, unsupported):
        serializer = ProfileSerializer(data={"language": unsupported}, partial=True)
        assert not serializer.is_valid()
        assert "language" in serializer.errors

    @pytest.mark.parametrize(
        ("stored_language", "expected_language"),
        [
            ("en", "en"),
            ("zh-CN", "zh-CN"),
            ("fr", "en"),
            ("zh-TW", "en"),
            ("ua", "en"),
            ("", "en"),
        ],
    )
    def test_to_representation_normalizes_legacy_languages(self, stored_language, expected_language):
        profile = Profile(language=stored_language)
        data = ProfileSerializer(profile).data
        assert data["language"] == expected_language
        assert profile.language == stored_language
