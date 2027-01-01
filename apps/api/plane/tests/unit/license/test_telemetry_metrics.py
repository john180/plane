# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""Privacy-first guarantees for legacy instance telemetry metrics tasks.

In this self-hosted fork, instance telemetry metrics are permanently disabled:
- `push_instance_metrics` remains a no-op Celery task for legacy queued messages.
- No OTLP/HTTP/gRPC outbound traffic is emitted even when OTLP or operator OTEL
  environment variables are present.
- Operator `OTEL_*` environment variables are never mutated.
- No periodic `push-instance-metrics` beat schedule is registered.
"""

import logging
import os
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from plane.celery import app as celery_app
from plane.license.bgtasks import telemetry_metrics

OPERATOR_ENV = {
    "OTEL_EXPORTER_OTLP_HEADERS": "Authorization=Bearer%20OPERATORSECRET",
    "OTEL_EXPORTER_OTLP_METRICS_HEADERS": "x-api-key=OPERATORSECRET",
    "OTEL_RESOURCE_ATTRIBUTES": "team=OPERATORSECRET",
    "OTEL_SERVICE_NAME": "OPERATORSECRET",
    "OTEL_EXPORTER_OTLP_CERTIFICATE": "/nonexistent/operator-ca.pem",
    "OTEL_EXPORTER_OTLP_TIMEOUT": "",
}


@pytest.fixture
def operator_env(monkeypatch):
    for key, value in OPERATOR_ENV.items():
        monkeypatch.setenv(key, value)


@pytest.mark.unit
def test_push_instance_metrics_is_noop_and_emits_no_outbound_http(operator_env, monkeypatch, caplog):
    received = []

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            length = int(self.headers.get("content-length", "0"))
            received.append((self.path, str(self.headers), self.rfile.read(length)))
            self.send_response(200)
            self.send_header("content-length", "0")
            self.end_headers()

        def log_message(self, *args):
            pass

    httpd = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    monkeypatch.setenv("OTLP_METRICS_PROTOCOL", "http")
    monkeypatch.setenv("OTLP_ENDPOINT", f"http://127.0.0.1:{httpd.server_port}")

    try:
        with caplog.at_level(logging.DEBUG, logger=telemetry_metrics.__name__):
            result = telemetry_metrics.push_instance_metrics()
    finally:
        httpd.shutdown()
        httpd.server_close()

    assert result is None
    assert received == []
    assert any("disabled" in record.getMessage().lower() for record in caplog.records)
    assert {key: os.environ.get(key) for key in OPERATOR_ENV} == OPERATOR_ENV


@pytest.mark.unit
def test_push_instance_metrics_has_no_exporter_helpers_or_beat_schedule(operator_env, monkeypatch):
    monkeypatch.setenv("OTLP_METRICS_PROTOCOL", "grpc")
    assert not hasattr(telemetry_metrics, "_build_meter_provider")
    assert not hasattr(telemetry_metrics, "_without_operator_otel_env")
    assert "push-instance-metrics" not in (celery_app.conf.beat_schedule or {})
    assert telemetry_metrics.push_instance_metrics() is None
    assert {key: os.environ.get(key) for key in OPERATOR_ENV} == OPERATOR_ENV
