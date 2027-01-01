# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

from types import SimpleNamespace

import pytest

from plane.db.models.state import (
    DEFAULT_STATES,
    StateGroup,
    get_default_state_key,
    resolve_default_state_key,
)

pytestmark = pytest.mark.unit


EXPECTED_KEYS_BY_NAME = {
    "Backlog": "backlog",
    "Todo": "todo",
    "In Progress": "in_progress",
    "Done": "done",
    "Cancelled": "cancelled",
    "Triage": "triage",
}


class TestDefaultStateKeyProvenance:
    """Verify conservative provenance detection for system-initialized default states."""

    @pytest.mark.parametrize("default_state", DEFAULT_STATES, ids=[s["name"] for s in DEFAULT_STATES])
    def test_bulk_created_default_states_resolve_to_stable_keys(self, default_state):
        state = SimpleNamespace(
            name=default_state["name"],
            group=default_state["group"],
            slug="",
            description="",
            external_source=None,
            external_id=None,
        )
        assert get_default_state_key(state) == EXPECTED_KEYS_BY_NAME[default_state["name"]]

    def test_triage_state_created_via_save_still_resolves(self):
        """Lazily created system triage state has slug='triage' and is system-exclusive."""
        state = SimpleNamespace(
            name="Triage",
            group=StateGroup.TRIAGE.value,
            slug="triage",
            description="",
            external_source=None,
            external_id=None,
        )
        assert get_default_state_key(state) == "triage"

    def test_triage_conflict_suffixed_name_returns_none(self):
        state = SimpleNamespace(
            name="Triage-12345",
            group=StateGroup.TRIAGE.value,
            slug="",
            description="",
            external_source=None,
            external_id=None,
        )
        assert get_default_state_key(state) is None

    @pytest.mark.parametrize(
        ("name", "group", "slug"),
        [
            ("Backlog", StateGroup.BACKLOG.value, "backlog"),
            ("Todo", StateGroup.UNSTARTED.value, "todo"),
            ("In Progress", StateGroup.STARTED.value, "in-progress"),
            ("Done", StateGroup.COMPLETED.value, "done"),
            ("Cancelled", StateGroup.CANCELLED.value, "cancelled"),
            ("Triage", StateGroup.BACKLOG.value, "triage"),
        ],
    )
    def test_user_created_or_edited_same_name_states_are_protected(self, name, group, slug):
        """Manual creation or edit calls State.save() which populates slug via slugify."""
        state = SimpleNamespace(
            name=name,
            group=group,
            slug=slug,
            description="",
            external_source=None,
            external_id=None,
        )
        assert get_default_state_key(state) is None

    def test_mismatched_group_returns_none_even_with_empty_slug(self):
        assert (
            resolve_default_state_key(
                name="Todo",
                group=StateGroup.STARTED.value,
                slug="",
            )
            is None
        )

    @pytest.mark.parametrize("default_state", [s for s in DEFAULT_STATES if s["group"] != StateGroup.TRIAGE.value])
    def test_non_triage_none_or_missing_slug_returns_none(self, default_state):
        """Non-triage states require an explicit empty string slug; None/missing cannot prove provenance."""
        assert (
            resolve_default_state_key(
                name=default_state["name"],
                group=default_state["group"],
                slug=None,
            )
            is None
        )
        assert (
            resolve_default_state_key(
                name=default_state["name"],
                group=default_state["group"],
                slug=" ",
            )
            is None
        )
        partial_state = SimpleNamespace(
            name=default_state["name"],
            group=default_state["group"],
            description="",
            external_source=None,
            external_id=None,
        )
        assert get_default_state_key(partial_state) is None

    def test_triage_resolves_even_when_slug_is_none(self):
        assert (
            resolve_default_state_key(
                name="Triage",
                group=StateGroup.TRIAGE.value,
                slug=None,
            )
            == "triage"
        )

    def test_custom_description_disables_default_key(self):
        assert (
            resolve_default_state_key(
                name="Backlog",
                group=StateGroup.BACKLOG.value,
                slug="",
                description="Team custom backlog",
            )
            is None
        )

    @pytest.mark.parametrize(
        ("external_source", "external_id"),
        [
            ("jira", None),
            (None, "ext-1"),
            ("github", "42"),
        ],
    )
    def test_external_or_imported_states_return_none(self, external_source, external_id):
        assert (
            resolve_default_state_key(
                name="Backlog",
                group=StateGroup.BACKLOG.value,
                slug="",
                external_source=external_source,
                external_id=external_id,
            )
            is None
        )
        assert (
            resolve_default_state_key(
                name="Triage",
                group=StateGroup.TRIAGE.value,
                slug="",
                external_source=external_source,
                external_id=external_id,
            )
            is None
        )

    def test_none_state_returns_none(self):
        assert get_default_state_key(None) is None
