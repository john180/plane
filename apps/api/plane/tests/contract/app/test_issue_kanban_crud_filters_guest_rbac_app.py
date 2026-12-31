# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Contract regression tests for App Kanban work-item CRUD, cross-column moves,
per-user display property filters, and GUEST (role=5) RBAC enforcement.

Covers:
1. ``IssueViewSet`` (``/api/workspaces/<slug>/projects/<project_id>/issues/`` and
   ``/api/workspaces/<slug>/projects/<project_id>/issues/<pk>/``) create, list,
   retrieve, partial_update, and destroy flows, plus Kanban cross-column state
   and sort_order persistence. Note: cross-column tests validate backend API
   persistence and ordering only, and do not replace browser drag-and-drop tests.
2. ``ProjectUserDisplayPropertyEndpoint``
   (``/api/workspaces/<slug>/projects/<project_id>/user-properties/``) filter
   persistence, retrieval, clearing, and two-user isolation.
3. Read-only GUEST (role=5) RBAC rejection (HTTP 403 with database unchanged)
   contrasted against authorized MEMBER (role=15) and ADMIN (role=20) operations.
"""

from uuid import uuid4

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from plane.db.models import (
    Issue,
    Project,
    ProjectMember,
    ProjectUserProperty,
    State,
    StateGroup,
    User,
    WorkspaceMember,
)

ISSUES_URL = "/api/workspaces/{slug}/projects/{project_id}/issues/"
ISSUE_DETAIL_URL = "/api/workspaces/{slug}/projects/{project_id}/issues/{pk}/"
USER_PROPERTIES_URL = "/api/workspaces/{slug}/projects/{project_id}/user-properties/"

EXPECTED_ISSUE_CREATE_FIELDS = {
    "id",
    "name",
    "state_id",
    "sort_order",
    "completed_at",
    "estimate_point",
    "priority",
    "start_date",
    "target_date",
    "sequence_id",
    "project_id",
    "parent_id",
    "cycle_id",
    "module_ids",
    "label_ids",
    "assignee_ids",
    "sub_issues_count",
    "created_at",
    "updated_at",
    "created_by",
    "updated_by",
    "attachment_count",
    "link_count",
    "is_draft",
    "archived_at",
    "deleted_at",
}

EXPECTED_ISSUE_DETAIL_FIELDS = {
    "id",
    "name",
    "state_id",
    "sort_order",
    "completed_at",
    "estimate_point",
    "priority",
    "start_date",
    "target_date",
    "sequence_id",
    "project_id",
    "parent_id",
    "cycle_id",
    "module_ids",
    "label_ids",
    "assignee_ids",
    "sub_issues_count",
    "created_at",
    "updated_at",
    "created_by",
    "updated_by",
    "attachment_count",
    "link_count",
    "is_draft",
    "archived_at",
    "description_html",
    "is_subscribed",
}


def _make_user(prefix: str) -> User:
    unique_id = uuid4().hex[:8]
    user = User.objects.create(
        email=f"{prefix}-{unique_id}@plane.so",
        username=f"{prefix}_{unique_id}",
        first_name=prefix.capitalize(),
        last_name="User",
    )
    user.set_password("test-password")
    user.save()
    return user


def _make_authenticated_client(user: User) -> APIClient:
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def _make_issue(
    name: str,
    project: Project,
    workspace,
    author: User,
    state: State,
    *,
    priority: str = "medium",
    sort_order: float = 65535.0,
) -> Issue:
    """Create an issue with deterministic ``created_by``.

    ``BaseModel.save`` derives ``created_by`` from the request middleware user,
    so passing ``created_by_id`` to ``save()`` sets authorship explicitly in tests.
    """
    issue = Issue(
        name=name,
        project=project,
        workspace=workspace,
        state=state,
        priority=priority,
        sort_order=sort_order,
    )
    issue.save(created_by_id=author.id)
    return issue


@pytest.fixture(autouse=True)
def _ensure_web_url(settings):
    """Ensure base_host() resolves in isolated test runs without .env WEB_URL."""
    if not settings.WEB_URL and not settings.APP_BASE_URL:
        settings.WEB_URL = "http://localhost:3000"


@pytest.fixture
def project(db, workspace, create_user):
    """Project owned by ``create_user`` (ADMIN) with default ``guest_view_all_features=False``."""
    proj = Project.objects.create(
        name="Kanban Regression Project",
        identifier="KRP",
        workspace=workspace,
        created_by=create_user,
    )
    ProjectMember.objects.create(
        project=proj,
        member=create_user,
        workspace=workspace,
        role=20,
        is_active=True,
    )
    return proj


@pytest.fixture
def project_states(db, workspace, project):
    """Create Todo and In Progress states for Kanban column persistence checks."""
    todo_state = State.objects.create(
        name="Todo",
        color="#3a3a3a",
        sequence=15000,
        group=StateGroup.UNSTARTED.value,
        project=project,
        workspace=workspace,
        default=True,
    )
    in_progress_state = State.objects.create(
        name="In Progress",
        color="#f59e0b",
        sequence=25000,
        group=StateGroup.STARTED.value,
        project=project,
        workspace=workspace,
    )
    return {"todo": todo_state, "in_progress": in_progress_state}


@pytest.fixture
def member_user(db, workspace, project):
    """Active workspace & project MEMBER (role=15)."""
    user = _make_user("member")
    WorkspaceMember.objects.create(workspace=workspace, member=user, role=15, is_active=True)
    ProjectMember.objects.create(project=project, member=user, workspace=workspace, role=15, is_active=True)
    return user


@pytest.fixture
def member_client(member_user):
    return _make_authenticated_client(member_user)


@pytest.fixture
def second_member_user(db, workspace, project):
    """Second active project MEMBER (role=15) for user-property isolation tests."""
    user = _make_user("member2")
    WorkspaceMember.objects.create(workspace=workspace, member=user, role=15, is_active=True)
    ProjectMember.objects.create(project=project, member=user, workspace=workspace, role=15, is_active=True)
    return user


@pytest.fixture
def second_member_client(second_member_user):
    return _make_authenticated_client(second_member_user)


@pytest.fixture
def guest_user(db, workspace, project):
    """Active workspace & project GUEST (role=5, read-only role)."""
    user = _make_user("guest")
    WorkspaceMember.objects.create(workspace=workspace, member=user, role=5, is_active=True)
    ProjectMember.objects.create(project=project, member=user, workspace=workspace, role=5, is_active=True)
    return user


@pytest.fixture
def guest_client(guest_user):
    return _make_authenticated_client(guest_user)


@pytest.mark.contract
@pytest.mark.django_db
class TestIssueKanbanCrudAndMoveApp:
    """Verify IssueViewSet CRUD contract and Kanban cross-column state/sort_order persistence."""

    def test_authorized_member_crud_lifecycle_and_public_fields(
        self, session_client, member_client, workspace, project, project_states
    ):
        """Authorized member can create with an explicit non-default state, retrieve, list, patch,
        and authorized admin can delete the created issue."""
        list_url = ISSUES_URL.format(slug=workspace.slug, project_id=project.id)
        todo_state = project_states["todo"]
        in_progress_state = project_states["in_progress"]

        # Verify project default state is Todo and distinct from the requested In Progress state
        default_state = State.objects.get(project=project, default=True)
        assert default_state.id == todo_state.id
        assert default_state.name == "Todo"
        assert in_progress_state.default is False
        assert in_progress_state.id != default_state.id

        # 1. Create (POST) as MEMBER (role=15) specifying non-default state "In Progress"
        create_payload = {
            "name": "Kanban CRUD work item",
            "priority": "high",
            "state_id": str(in_progress_state.id),
            "sort_order": 1000.0,
            "description_html": "<p>Initial description</p>",
        }
        create_resp = member_client.post(list_url, create_payload, format="json")
        assert create_resp.status_code == status.HTTP_201_CREATED, (
            f"Expected 201, got {create_resp.status_code}: {getattr(create_resp, 'data', None)!r}"
        )
        created = create_resp.json()
        assert EXPECTED_ISSUE_CREATE_FIELDS.issubset(created.keys())
        assert created["name"] == "Kanban CRUD work item"
        assert created["priority"] == "high"
        assert str(created["state_id"]) == str(in_progress_state.id)
        assert created["sort_order"] == 1000.0
        assert str(created["project_id"]) == str(project.id)
        issue_id = created["id"]

        detail_url = ISSUE_DETAIL_URL.format(slug=workspace.slug, project_id=project.id, pk=issue_id)

        # 2. Retrieve (GET detail)
        get_resp = member_client.get(detail_url)
        assert get_resp.status_code == status.HTTP_200_OK
        detail = get_resp.json()
        assert EXPECTED_ISSUE_DETAIL_FIELDS.issubset(detail.keys())
        assert detail["id"] == issue_id
        assert detail["name"] == "Kanban CRUD work item"
        assert detail["priority"] == "high"
        assert str(detail["state_id"]) == str(in_progress_state.id)
        assert "<p>Initial description</p>" in detail["description_html"]

        # 3. List (GET collection)
        list_resp = member_client.get(list_url)
        assert list_resp.status_code == status.HTTP_200_OK
        list_data = list_resp.json()
        returned_ids = {str(item["id"]) for item in list_data["results"]}
        assert str(issue_id) in returned_ids

        # 4. Partial update (PATCH)
        patch_payload = {
            "name": "Kanban CRUD work item (edited)",
            "priority": "urgent",
        }
        patch_resp = member_client.patch(detail_url, patch_payload, format="json")
        assert patch_resp.status_code == status.HTTP_204_NO_CONTENT

        refetched_resp = member_client.get(detail_url)
        assert refetched_resp.status_code == status.HTTP_200_OK
        refetched = refetched_resp.json()
        assert refetched["name"] == "Kanban CRUD work item (edited)"
        assert refetched["priority"] == "urgent"

        # 5. Delete (DELETE) as ADMIN (session_client is project ADMIN, role=20)
        delete_resp = session_client.delete(detail_url)
        assert delete_resp.status_code == status.HTTP_204_NO_CONTENT
        assert not Issue.objects.filter(id=issue_id).exists()

        # Subsequent retrieve returns 404
        after_delete_resp = member_client.get(detail_url)
        assert after_delete_resp.status_code == status.HTTP_404_NOT_FOUND

    def test_creator_member_can_delete_own_work_item(
        self, member_client, member_user, workspace, project, project_states
    ):
        """A MEMBER (role=15) who authored an issue can delete their own issue via creator=True."""
        own_issue = _make_issue(
            "Member's own deletable issue",
            project=project,
            workspace=workspace,
            author=member_user,
            state=project_states["todo"],
        )
        detail_url = ISSUE_DETAIL_URL.format(slug=workspace.slug, project_id=project.id, pk=own_issue.id)

        delete_resp = member_client.delete(detail_url)
        assert delete_resp.status_code == status.HTTP_204_NO_CONTENT
        assert not Issue.objects.filter(id=own_issue.id).exists()

    def test_kanban_cross_column_state_and_sort_order_persistence(
        self, member_client, member_user, workspace, project, project_states
    ):
        """Verify Kanban cross-column state_id and sort_order PATCH persists on re-fetch.

        Note: This contract test validates API persistence and ordering across
        state columns only; it does not replace browser drag-and-drop UI tests.
        """
        todo_state = project_states["todo"]
        in_progress_state = project_states["in_progress"]

        # Seed two cards already in "In Progress" at sort_order 1000 and 3000,
        # and one card in "Todo" that will be moved between them (sort_order 2000).
        first_in_progress = _make_issue(
            "In Progress Card 1",
            project=project,
            workspace=workspace,
            author=member_user,
            state=in_progress_state,
            sort_order=1000.0,
        )
        last_in_progress = _make_issue(
            "In Progress Card 2",
            project=project,
            workspace=workspace,
            author=member_user,
            state=in_progress_state,
            sort_order=3000.0,
        )
        moving_card = _make_issue(
            "Todo Card Moving Cross-Column",
            project=project,
            workspace=workspace,
            author=member_user,
            state=todo_state,
            sort_order=5000.0,
        )

        detail_url = ISSUE_DETAIL_URL.format(slug=workspace.slug, project_id=project.id, pk=moving_card.id)
        patch_resp = member_client.patch(
            detail_url,
            {
                "state_id": str(in_progress_state.id),
                "sort_order": 2000.0,
            },
            format="json",
        )
        assert patch_resp.status_code == status.HTTP_204_NO_CONTENT

        # Re-fetch via detail endpoint
        detail_resp = member_client.get(detail_url)
        assert detail_resp.status_code == status.HTTP_200_OK
        detail_data = detail_resp.json()
        assert str(detail_data["state_id"]) == str(in_progress_state.id)
        assert detail_data["sort_order"] == 2000.0

        # Re-fetch via grouped Kanban list endpoint ordered by sort_order
        list_url = ISSUES_URL.format(slug=workspace.slug, project_id=project.id)
        grouped_resp = member_client.get(
            list_url,
            {"group_by": "state_id", "order_by": "sort_order"},
        )
        assert grouped_resp.status_code == status.HTTP_200_OK
        grouped_results = grouped_resp.json()["results"]

        in_progress_group = grouped_results[str(in_progress_state.id)]["results"]
        in_progress_ids = [str(item["id"]) for item in in_progress_group]
        assert in_progress_ids == [
            str(first_in_progress.id),
            str(moving_card.id),
            str(last_in_progress.id),
        ]

        # Ensure moved card is no longer in Todo column
        todo_group = grouped_results.get(str(todo_state.id), {}).get("results", [])
        todo_ids = [str(item["id"]) for item in todo_group]
        assert str(moving_card.id) not in todo_ids


@pytest.mark.contract
@pytest.mark.django_db
class TestProjectUserDisplayPropertyFiltersApp:
    """Verify ProjectUserDisplayPropertyEndpoint save, read, clear, and two-user isolation."""

    def test_save_read_and_clear_personal_filters(
        self, member_client, member_user, workspace, project, project_states
    ):
        """User can read defaults, PATCH filters/display_filters, re-read them, and clear them."""
        url = USER_PROPERTIES_URL.format(slug=workspace.slug, project_id=project.id)
        todo_state_id = str(project_states["todo"].id)

        # 1. Initial GET creates and returns default properties
        initial_resp = member_client.get(url)
        assert initial_resp.status_code == status.HTTP_200_OK
        initial_data = initial_resp.json()
        assert initial_data["filters"]["priority"] is None
        assert initial_data["filters"]["state"] is None
        assert initial_data["display_filters"]["layout"] == "list"

        # 2. PATCH to save personal filters & kanban display_filters
        saved_filters = {
            "priority": ["high", "urgent"],
            "state": [todo_state_id],
            "state_group": None,
            "assignees": [str(member_user.id)],
            "created_by": None,
            "labels": None,
            "start_date": None,
            "target_date": None,
            "subscriber": None,
        }
        saved_display_filters = {
            "group_by": "state",
            "order_by": "sort_order",
            "type": None,
            "sub_issue": True,
            "show_empty_groups": True,
            "layout": "kanban",
            "calendar_date_range": "",
        }
        patch_resp = member_client.patch(
            url,
            {
                "filters": saved_filters,
                "display_filters": saved_display_filters,
            },
            format="json",
        )
        assert patch_resp.status_code == status.HTTP_200_OK
        patched_data = patch_resp.json()
        assert patched_data["filters"] == saved_filters
        assert patched_data["display_filters"] == saved_display_filters

        # 3. Re-read via GET to confirm persistence
        reread_resp = member_client.get(url)
        assert reread_resp.status_code == status.HTTP_200_OK
        reread_data = reread_resp.json()
        assert reread_data["filters"] == saved_filters
        assert reread_data["display_filters"] == saved_display_filters

        # 4. Clear filters via PATCH and verify via GET
        cleared_filters = {
            "priority": None,
            "state": None,
            "state_group": None,
            "assignees": None,
            "created_by": None,
            "labels": None,
            "start_date": None,
            "target_date": None,
            "subscriber": None,
        }
        clear_resp = member_client.patch(url, {"filters": cleared_filters}, format="json")
        assert clear_resp.status_code == status.HTTP_200_OK
        assert clear_resp.json()["filters"] == cleared_filters

        after_clear_resp = member_client.get(url)
        assert after_clear_resp.status_code == status.HTTP_200_OK
        assert after_clear_resp.json()["filters"] == cleared_filters
        # Unmodified display_filters remain intact
        assert after_clear_resp.json()["display_filters"]["layout"] == "kanban"

    def test_filters_isolated_between_two_users(
        self,
        member_client,
        member_user,
        second_member_client,
        second_member_user,
        workspace,
        project,
        project_states,
    ):
        """Two users in the same project have completely isolated user-properties rows."""
        url = USER_PROPERTIES_URL.format(slug=workspace.slug, project_id=project.id)
        todo_id = str(project_states["todo"].id)
        in_progress_id = str(project_states["in_progress"].id)

        user_a_filters = {
            "priority": ["urgent"],
            "state": [todo_id],
            "state_group": None,
            "assignees": [str(member_user.id)],
            "created_by": None,
            "labels": None,
            "start_date": None,
            "target_date": None,
            "subscriber": None,
        }
        user_b_filters = {
            "priority": ["low"],
            "state": [in_progress_id],
            "state_group": None,
            "assignees": [str(second_member_user.id)],
            "created_by": None,
            "labels": None,
            "start_date": None,
            "target_date": None,
            "subscriber": None,
        }

        # User A saves filters
        resp_a = member_client.patch(url, {"filters": user_a_filters}, format="json")
        assert resp_a.status_code == status.HTTP_200_OK

        # User B initially still sees default (None), never User A's filters
        initial_b = second_member_client.get(url)
        assert initial_b.status_code == status.HTTP_200_OK
        assert initial_b.json()["filters"]["priority"] is None
        assert initial_b.json()["filters"]["state"] is None

        # User B saves different filters
        resp_b = second_member_client.patch(url, {"filters": user_b_filters}, format="json")
        assert resp_b.status_code == status.HTTP_200_OK

        # Re-read both users via API
        final_a = member_client.get(url)
        final_b = second_member_client.get(url)
        assert final_a.status_code == status.HTTP_200_OK
        assert final_b.status_code == status.HTTP_200_OK
        assert final_a.json()["filters"] == user_a_filters
        assert final_b.json()["filters"] == user_b_filters

        # Verify two distinct DB records exist and hold their respective filters
        prop_a = ProjectUserProperty.objects.get(project=project, user=member_user)
        prop_b = ProjectUserProperty.objects.get(project=project, user=second_member_user)
        assert prop_a.id != prop_b.id
        assert prop_a.filters == user_a_filters
        assert prop_b.filters == user_b_filters


@pytest.mark.contract
@pytest.mark.django_db
class TestIssueGuestRbacApp:
    """Verify GUEST (role=5) receives HTTP 403 on disallowed mutations with data unchanged,
    contrasted with authorized MEMBER/ADMIN operations."""

    def test_guest_cannot_create_issue_while_member_can(
        self, guest_client, member_client, workspace, project, project_states
    ):
        """POST /issues/ is restricted to ADMIN/MEMBER; GUEST gets 403 and no issue is created."""
        list_url = ISSUES_URL.format(slug=workspace.slug, project_id=project.id)
        payload = {
            "name": "Unauthorized Guest Issue",
            "state_id": str(project_states["todo"].id),
            "priority": "low",
        }

        before_count = Issue.objects.filter(project=project).count()
        guest_resp = guest_client.post(list_url, payload, format="json")

        assert guest_resp.status_code == status.HTTP_403_FORBIDDEN
        assert Issue.objects.filter(project=project).count() == before_count

        # Positive control: MEMBER can create
        member_resp = member_client.post(
            list_url,
            {
                "name": "Authorized Member Issue",
                "state_id": str(project_states["todo"].id),
                "priority": "medium",
            },
            format="json",
        )
        assert member_resp.status_code == status.HTTP_201_CREATED
        assert Issue.objects.filter(project=project).count() == before_count + 1

    def test_guest_cannot_patch_or_move_foreign_issue_while_member_can(
        self, guest_client, member_client, create_user, workspace, project, project_states
    ):
        """PATCH /issues/<pk>/ rejects GUEST on foreign issue with 403 and preserves DB state."""
        todo_state = project_states["todo"]
        in_progress_state = project_states["in_progress"]
        issue = _make_issue(
            "Protected Board Item",
            project=project,
            workspace=workspace,
            author=create_user,
            state=todo_state,
            priority="medium",
            sort_order=1500.0,
        )
        detail_url = ISSUE_DETAIL_URL.format(slug=workspace.slug, project_id=project.id, pk=issue.id)

        guest_resp = guest_client.patch(
            detail_url,
            {
                "name": "Tampered by Guest",
                "state_id": str(in_progress_state.id),
                "sort_order": 9999.0,
                "priority": "urgent",
            },
            format="json",
        )
        assert guest_resp.status_code == status.HTTP_403_FORBIDDEN

        # Verify database record is completely unchanged
        issue.refresh_from_db()
        assert issue.name == "Protected Board Item"
        assert issue.state_id == todo_state.id
        assert issue.sort_order == 1500.0
        assert issue.priority == "medium"

        # Positive control: MEMBER can patch and move the same issue
        member_resp = member_client.patch(
            detail_url,
            {
                "name": "Updated by Member",
                "state_id": str(in_progress_state.id),
                "sort_order": 2500.0,
            },
            format="json",
        )
        assert member_resp.status_code == status.HTTP_204_NO_CONTENT
        issue.refresh_from_db()
        assert issue.name == "Updated by Member"
        assert issue.state_id == in_progress_state.id
        assert issue.sort_order == 2500.0

    def test_guest_and_non_creator_member_cannot_delete_foreign_issue_while_admin_can(
        self, guest_client, member_client, session_client, create_user, workspace, project, project_states
    ):
        """DELETE /issues/<pk>/ allows ADMIN or creator only; GUEST and non-creator MEMBER get 403."""
        issue = _make_issue(
            "Admin Authored Issue",
            project=project,
            workspace=workspace,
            author=create_user,
            state=project_states["todo"],
        )
        detail_url = ISSUE_DETAIL_URL.format(slug=workspace.slug, project_id=project.id, pk=issue.id)

        # GUEST receives 403 and issue remains intact
        guest_resp = guest_client.delete(detail_url)
        assert guest_resp.status_code == status.HTTP_403_FORBIDDEN
        assert Issue.objects.filter(id=issue.id).exists()

        # Non-creator MEMBER also receives 403 (destroy requires ADMIN or creator=True)
        member_resp = member_client.delete(detail_url)
        assert member_resp.status_code == status.HTTP_403_FORBIDDEN
        assert Issue.objects.filter(id=issue.id).exists()

        # Positive control: ADMIN deletes successfully
        admin_resp = session_client.delete(detail_url)
        assert admin_resp.status_code == status.HTTP_204_NO_CONTENT
        assert not Issue.objects.filter(id=issue.id).exists()

    def test_guest_cannot_retrieve_or_list_foreign_issue_when_view_all_disabled(
        self, guest_client, guest_user, member_client, create_user, workspace, project, project_states
    ):
        """With guest_view_all_features=False, GUEST can read/list own issue but gets 403/exclusion on foreign issue;
        MEMBER can read and list both."""
        assert project.guest_view_all_features is False

        own_issue = _make_issue(
            "Guest Authored Issue",
            project=project,
            workspace=workspace,
            author=guest_user,
            state=project_states["todo"],
        )
        foreign_issue = _make_issue(
            "Private Member Issue",
            project=project,
            workspace=workspace,
            author=create_user,
            state=project_states["todo"],
        )
        own_detail_url = ISSUE_DETAIL_URL.format(slug=workspace.slug, project_id=project.id, pk=own_issue.id)
        foreign_detail_url = ISSUE_DETAIL_URL.format(slug=workspace.slug, project_id=project.id, pk=foreign_issue.id)
        list_url = ISSUES_URL.format(slug=workspace.slug, project_id=project.id)

        # GUEST can retrieve own issue detail (200) with matching ID
        guest_own_detail_resp = guest_client.get(own_detail_url)
        assert guest_own_detail_resp.status_code == status.HTTP_200_OK
        assert guest_own_detail_resp.json()["id"] == str(own_issue.id)

        # GUEST cannot retrieve foreign issue detail (403)
        guest_foreign_detail_resp = guest_client.get(foreign_detail_url)
        assert guest_foreign_detail_resp.status_code == status.HTTP_403_FORBIDDEN

        # GUEST list includes own issue and excludes foreign issue
        guest_list_resp = guest_client.get(list_url)
        assert guest_list_resp.status_code == status.HTTP_200_OK
        guest_ids = {str(item["id"]) for item in guest_list_resp.json()["results"]}
        assert str(own_issue.id) in guest_ids
        assert str(foreign_issue.id) not in guest_ids

        # Positive control: MEMBER can retrieve and list foreign issue (and own issue)
        member_detail_resp = member_client.get(foreign_detail_url)
        assert member_detail_resp.status_code == status.HTTP_200_OK
        assert member_detail_resp.json()["id"] == str(foreign_issue.id)

        member_list_resp = member_client.get(list_url)
        assert member_list_resp.status_code == status.HTTP_200_OK
        member_ids = {str(item["id"]) for item in member_list_resp.json()["results"]}
        assert str(foreign_issue.id) in member_ids
        assert str(own_issue.id) in member_ids
