# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Privacy-first defaults for MCP server metadata (icons and website URL)."""

from __future__ import annotations

import pytest

from plane_mcp.server import get_header_mcp, get_stdio_mcp


@pytest.mark.parametrize("factory", [get_header_mcp, get_stdio_mcp])
def test_no_default_external_icon_or_website_url(monkeypatch, factory):
    monkeypatch.delenv("PLANE_MCP_ICON_URL", raising=False)
    monkeypatch.delenv("PLANE_MCP_WEBSITE_URL", raising=False)

    server = factory()

    assert not server.icons
    assert server.website_url is None


@pytest.mark.parametrize("factory", [get_header_mcp, get_stdio_mcp])
def test_blank_env_vars_do_not_expose_external_urls(monkeypatch, factory):
    monkeypatch.setenv("PLANE_MCP_ICON_URL", "   ")
    monkeypatch.setenv("PLANE_MCP_WEBSITE_URL", "   ")

    server = factory()

    assert not server.icons
    assert server.website_url is None


@pytest.mark.parametrize("factory", [get_header_mcp, get_stdio_mcp])
def test_operator_configured_icon_and_website_url_are_used(monkeypatch, factory):
    monkeypatch.setenv("PLANE_MCP_ICON_URL", "https://plane.internal.example/favicon.ico")
    monkeypatch.setenv("PLANE_MCP_WEBSITE_URL", "https://plane.internal.example")

    server = factory()

    assert server.icons is not None
    assert len(server.icons) == 1
    assert server.icons[0].src == "https://plane.internal.example/favicon.ico"
    assert server.website_url == "https://plane.internal.example"
