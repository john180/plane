# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# Module imports
from .base import BaseSerializer
from rest_framework import serializers

from plane.db.models import State, StateGroup
from plane.db.models.state import get_default_state_key


class StateSerializer(BaseSerializer):
    order = serializers.FloatField(required=False)
    default_state_key = serializers.SerializerMethodField(read_only=True)

    def get_default_state_key(self, obj):
        return get_default_state_key(obj)

    class Meta:
        model = State
        fields = [
            "id",
            "project_id",
            "workspace_id",
            "name",
            "color",
            "group",
            "default",
            "description",
            "sequence",
            "order",
            "default_state_key",
        ]
        # Defaults only change through mark_as_default, which also clears the old one
        read_only_fields = ["workspace", "project", "default", "default_state_key"]

    def validate(self, attrs):
        if attrs.get("group") == StateGroup.TRIAGE.value:
            raise serializers.ValidationError("Cannot create triage state")
        return attrs


class StateLiteSerializer(BaseSerializer):
    default_state_key = serializers.SerializerMethodField(read_only=True)

    def get_default_state_key(self, obj):
        return get_default_state_key(obj)

    class Meta:
        model = State
        fields = ["id", "name", "color", "group", "default_state_key"]
        read_only_fields = fields
