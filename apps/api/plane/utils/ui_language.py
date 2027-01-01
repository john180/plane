# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Bilingual UI language resolution helpers restricted to English (en) and Simplified Chinese (zh-CN)."""

import re

from django.core.exceptions import ObjectDoesNotExist
from django.db import DatabaseError

SUPPORTED_UI_LANGUAGES = ("en", "zh-CN")
DEFAULT_UI_LANGUAGE = "en"

_SIMPLIFIED_CHINESE_REGIONS = frozenset({"CN", "SG"})
_LANGUAGE_TAG_RE = re.compile(r"^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$")
_QVALUE_RE = re.compile(r"^(?:0(?:\.\d{1,3})?|1(?:\.0{1,3})?)$")


def normalize_stored_ui_language(language: object) -> str | None:
    """Return a supported stored UI language ('en' or 'zh-CN'), or None if invalid/unsupported."""
    if isinstance(language, str) and language in SUPPORTED_UI_LANGUAGES:
        return language
    return None


def _is_script_subtag(subtag: str) -> bool:
    return len(subtag) == 4 and subtag.isalpha()


def _is_region_subtag(subtag: str) -> bool:
    return (len(subtag) == 2 and subtag.isalpha()) or (len(subtag) == 3 and subtag.isdigit())


def _is_variant_subtag(subtag: str) -> bool:
    return (5 <= len(subtag) <= 8) or (len(subtag) == 4 and subtag[0].isdigit())


def match_supported_ui_language(tag: object) -> str | None:
    """
    Map a valid BCP 47 language tag to a supported UI language ('en' or 'zh-CN').

    Validates the entire subtag sequence (language, optional script, optional region,
    variants, extensions, and privateuse) and returns None for malformed tags,
    Traditional Chinese variants (e.g. zh-TW, zh-HK, zh-Hant), and all unsupported languages.
    """
    if not isinstance(tag, str):
        return None

    normalized = tag.strip().replace("_", "-")
    if not normalized or not _LANGUAGE_TAG_RE.fullmatch(normalized):
        return None

    subtags = normalized.split("-")
    primary = subtags[0].lower()
    if primary not in ("en", "zh"):
        return None

    script: str | None = None
    region: str | None = None
    idx = 1
    total = len(subtags)

    if idx < total and _is_script_subtag(subtags[idx]):
        script = subtags[idx].title()
        idx += 1

    if idx < total and _is_region_subtag(subtags[idx]):
        region = subtags[idx].upper()
        idx += 1

    seen_variants: set[str] = set()
    while idx < total and _is_variant_subtag(subtags[idx]):
        variant = subtags[idx].lower()
        if variant in seen_variants:
            return None
        seen_variants.add(variant)
        idx += 1

    seen_extensions: set[str] = set()
    while idx < total and len(subtags[idx]) == 1 and subtags[idx].lower() != "x":
        singleton = subtags[idx].lower()
        if singleton in seen_extensions:
            return None
        seen_extensions.add(singleton)
        idx += 1

        ext_subtags = 0
        while idx < total and len(subtags[idx]) >= 2:
            ext_subtags += 1
            idx += 1
        if ext_subtags == 0:
            return None

    if idx < total and subtags[idx].lower() == "x":
        idx += 1
        if idx == total:
            return None
        idx = total

    if idx != total:
        return None

    if primary == "en":
        return "en"

    if script is not None and script != "Hans":
        return None
    if region is not None and region not in _SIMPLIFIED_CHINESE_REGIONS:
        return None
    return "zh-CN"


def _parse_accept_language_entry(entry: str) -> tuple[str, float] | None:
    """Parse a single Accept-Language item into (matched_language, qvalue), or None if ignored."""
    parts = [part.strip() for part in entry.split(";")]
    raw_tag = parts[0]
    if not raw_tag or len(parts) > 2:
        return None

    quality = 1.0
    if len(parts) == 2:
        param = parts[1]
        if "=" not in param:
            return None
        key, raw_q = param.split("=", 1)
        if key.strip().lower() != "q":
            return None
        raw_q = raw_q.strip()
        if not _QVALUE_RE.fullmatch(raw_q):
            return None
        quality = float(raw_q)

    if quality <= 0.0:
        return None

    matched = match_supported_ui_language(raw_tag)
    if matched is None:
        return None

    return matched, quality


def resolve_language_from_accept_language(header_value: object) -> str:
    """
    Resolve 'en' or 'zh-CN' from an HTTP Accept-Language header.

    Entries are ranked by descending q-value, breaking ties by header order.
    Malformed items, zero-weight (q=0) items, and unsupported languages are ignored.
    Falls back to 'en' when no supported language matches.
    """
    if not isinstance(header_value, str) or not header_value.strip():
        return DEFAULT_UI_LANGUAGE

    best_language: str | None = None
    best_quality = -1.0

    for entry in header_value.split(","):
        parsed = _parse_accept_language_entry(entry)
        if parsed is None:
            continue
        language, quality = parsed
        if quality > best_quality:
            best_language = language
            best_quality = quality

    return best_language or DEFAULT_UI_LANGUAGE


def _get_authenticated_user_language(request) -> str | None:
    """Safely read an authenticated user's stored UI language preference without raising."""
    user = getattr(request, "user", None)
    if user is None or not getattr(user, "is_authenticated", False):
        return None

    try:
        profile = getattr(user, "profile", None)
    except (ObjectDoesNotExist, AttributeError, DatabaseError):
        return None

    if profile is None:
        return None

    return normalize_stored_ui_language(getattr(profile, "language", None))


def resolve_request_ui_language(request) -> str:
    """
    Resolve the UI language ('en' or 'zh-CN') for an incoming Django request.

    Priority:
    1. Valid stored language preference ('en' or 'zh-CN') on the authenticated user's profile.
    2. Browser Accept-Language header matching 'en' or 'zh-CN' with quality-value ranking.
    3. Final fallback to 'en'.
    """
    user_language = _get_authenticated_user_language(request)
    if user_language is not None:
        return user_language

    meta = getattr(request, "META", None)
    accept_language = meta.get("HTTP_ACCEPT_LANGUAGE", "") if isinstance(meta, dict) else ""
    return resolve_language_from_accept_language(accept_language)
