# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Regression guards for deployments/local-aio Caddy proxy trust boundary and trace headers."""

import re
from pathlib import Path

import pytest


def _find_repo_root() -> Path | None:
    for parent in Path(__file__).resolve().parents:
        if (parent / "deployments" / "local-aio").is_dir() and (parent / "apps" / "api").is_dir():
            return parent
    return None


REPO_ROOT = _find_repo_root()
LOCAL_AIO_DIR = REPO_ROOT / "deployments" / "local-aio" if REPO_ROOT is not None else None


def _require_local_aio_dir() -> Path:
    if LOCAL_AIO_DIR is None or not LOCAL_AIO_DIR.is_dir():
        pytest.skip("deployments/local-aio is outside the mounted test directory")
    return LOCAL_AIO_DIR


@pytest.mark.unit
def test_local_aio_trusted_proxies_defaults_to_private_ranges():
    aio_dir = _require_local_aio_dir()

    env_example = (aio_dir / ".env.example").read_text(encoding="utf-8")
    compose_yml = (aio_dir / "docker-compose.yml").read_text(encoding="utf-8")
    caddyfile = (aio_dir / "config" / "Caddyfile").read_text(encoding="utf-8")

    assert re.search(r"^TRUSTED_PROXIES=private_ranges$", env_example, re.MULTILINE)
    assert "0.0.0.0/0" not in env_example

    assert re.search(
        r"^\s*TRUSTED_PROXIES:\s*\$\{TRUSTED_PROXIES:-private_ranges\}\s*$",
        compose_yml,
        re.MULTILINE,
    )
    assert "0.0.0.0/0" not in compose_yml

    assert re.search(
        r"^\s*trusted_proxies static \{\$TRUSTED_PROXIES:private_ranges\}\s*$",
        caddyfile,
        re.MULTILINE,
    )
    assert "0.0.0.0/0" not in caddyfile


@pytest.mark.unit
def test_local_aio_caddyfile_strips_external_trace_headers_and_preserves_routes():
    aio_dir = _require_local_aio_dir()
    caddyfile = (aio_dir / "config" / "Caddyfile").read_text(encoding="utf-8")
    compose_yml = (aio_dir / "docker-compose.yml").read_text(encoding="utf-8")

    for header in ("traceparent", "tracestate", "baggage"):
        assert re.search(rf"^\s*request_header -{header}\s*$", caddyfile, re.MULTILINE)

    expected_routes = [
        "redir /spaces /spaces/ permanent",
        "reverse_proxy /spaces/* space:3000",
        "redir /god-mode /god-mode/ permanent",
        "reverse_proxy /god-mode/* admin:3000",
        "reverse_proxy /live/* live:3000",
        "reverse_proxy /api/* api:8000",
        "reverse_proxy /auth/* api:8000",
        "reverse_proxy /static/* api:8000",
        "reverse_proxy /{$BUCKET_NAME}/* plane-minio:9000",
        "reverse_proxy /{$BUCKET_NAME} plane-minio:9000",
        "reverse_proxy /* web:3000",
    ]
    for route in expected_routes:
        assert route in caddyfile

    assert "/mcp/http" not in caddyfile
    assert "mcp:8211" not in caddyfile
    assert not re.search(r"^\s{2}mcp:\s*$", compose_yml, re.MULTILINE)


@pytest.mark.unit
def test_local_aio_readme_documents_trusted_proxies_upgrade_review():
    aio_dir = _require_local_aio_dir()
    readme = (aio_dir / "README.md").read_text(encoding="utf-8")

    assert "TRUSTED_PROXIES" in readme
    assert "private_ranges" in readme
    assert ".env" in readme
    assert "upgrade" in readme.lower()
