# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# Django imports
from django.db.models import Q

# Third Party imports
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

# Module imports
from .base import BaseAPIView
from plane.db.models import DeployBoard, State
from plane.db.models.state import resolve_default_state_key


class ProjectStatesEndpoint(BaseAPIView):
    permission_classes = [AllowAny]

    def get(self, request, anchor):
        deploy_board = DeployBoard.objects.filter(anchor=anchor).first()
        if not deploy_board:
            return Response({"error": "Invalid anchor"}, status=status.HTTP_404_NOT_FOUND)

        raw_states = State.objects.filter(
            ~Q(name="Triage"),
            workspace__slug=deploy_board.workspace.slug,
            project_id=deploy_board.project_id,
        ).values(
            "name",
            "group",
            "color",
            "id",
            "sequence",
            "slug",
            "description",
            "external_source",
            "external_id",
        )

        states = [
            {
                "id": state["id"],
                "name": state["name"],
                "group": state["group"],
                "color": state["color"],
                "sequence": state["sequence"],
                "default_state_key": resolve_default_state_key(
                    name=state["name"],
                    group=state["group"],
                    slug=state["slug"],
                    description=state["description"],
                    external_source=state["external_source"],
                    external_id=state["external_id"],
                ),
            }
            for state in raw_states
        ]

        return Response(states, status=status.HTTP_200_OK)
