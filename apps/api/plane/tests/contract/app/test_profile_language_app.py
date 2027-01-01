# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Contract tests for bilingual UI language validation on ``users/me/profile/``."""

import pytest
from rest_framework import status

from plane.db.models import Profile

PROFILE_URL = "/api/users/me/profile/"


@pytest.fixture
def profile(create_user):
    return Profile.objects.get_or_create(user=create_user)[0]


@pytest.mark.contract
@pytest.mark.django_db
class TestProfileLanguage:
    def test_defaults_to_en(self, session_client, profile):
        response = session_client.get(PROFILE_URL)

        assert response.status_code == status.HTTP_200_OK
        assert response.data["language"] == "en"

    @pytest.mark.parametrize("language", ["en", "zh-CN"])
    def test_patch_accepts_supported_languages(self, session_client, profile, language):
        response = session_client.patch(PROFILE_URL, {"language": language}, format="json")

        assert response.status_code == status.HTTP_200_OK
        assert response.data["language"] == language
        profile.refresh_from_db()
        assert profile.language == language

    @pytest.mark.parametrize("unsupported", ["fr", "de", "zh-TW", "ua", "zh-cn", "", "invalid"])
    def test_patch_rejects_unsupported_languages(self, session_client, profile, unsupported):
        profile.language = "zh-CN"
        profile.save(update_fields=["language"])

        response = session_client.patch(PROFILE_URL, {"language": unsupported}, format="json")

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "language" in response.data
        profile.refresh_from_db()
        assert profile.language == "zh-CN"

    @pytest.mark.parametrize("legacy_language", ["fr", "zh-TW", "ua", ""])
    def test_get_normalizes_legacy_language_to_en_without_mutating_db(
        self, session_client, profile, legacy_language
    ):
        Profile.objects.filter(pk=profile.pk).update(language=legacy_language)

        response = session_client.get(PROFILE_URL)

        assert response.status_code == status.HTTP_200_OK
        assert response.data["language"] == "en"
        profile.refresh_from_db()
        assert profile.language == legacy_language

    def test_patch_other_field_succeeds_for_legacy_language_profile(self, session_client, profile):
        Profile.objects.filter(pk=profile.pk).update(language="fr")

        response = session_client.patch(PROFILE_URL, {"comment_submit_shortcut": "mod_enter"}, format="json")

        assert response.status_code == status.HTTP_200_OK
        assert response.data["comment_submit_shortcut"] == "mod_enter"
        assert response.data["language"] == "en"
        profile.refresh_from_db()
        assert profile.language == "fr"
