# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# Module imports
from rest_framework import serializers
from .base import BaseSerializer
from plane.db.models import State
from plane.db.models.state import get_default_state_key


class StateSerializer(BaseSerializer):
    default_state_key = serializers.SerializerMethodField(read_only=True)

    def get_default_state_key(self, obj):
        return get_default_state_key(obj)

    class Meta:
        model = State
        fields = "__all__"
        read_only_fields = ["workspace", "project", "default_state_key"]


class StateLiteSerializer(BaseSerializer):
    default_state_key = serializers.SerializerMethodField(read_only=True)

    def get_default_state_key(self, obj):
        return get_default_state_key(obj)

    class Meta:
        model = State
        fields = ["id", "name", "color", "group", "default_state_key"]
        read_only_fields = fields
