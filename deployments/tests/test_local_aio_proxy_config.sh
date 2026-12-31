#!/usr/bin/env bash
# Regression test: deployments/local-aio aligns Caddy proxy trust boundary and trace header stripping
# with upstream apps/proxy/Caddyfile.ce without changing local services, ports, or routes.
# Run from the repo root: bash deployments/tests/test_local_aio_proxy_config.sh
set -euo pipefail

repo=${PWD}
aio_dir="${repo}/deployments/local-aio"
env_example="${aio_dir}/.env.example"
compose_file="${aio_dir}/docker-compose.yml"
caddyfile="${aio_dir}/config/Caddyfile"
readme="${aio_dir}/README.md"

fail() {
    echo "FAIL: $*" >&2
    exit 1
}

# 1. Three-layer TRUSTED_PROXIES default alignment (private_ranges, not 0.0.0.0/0)
grep -qx 'TRUSTED_PROXIES=private_ranges' "$env_example" \
    || fail ".env.example must default TRUSTED_PROXIES to private_ranges"
! grep -q '0\.0\.0\.0/0' "$env_example" \
    || fail ".env.example must not reference 0.0.0.0/0"

grep -qE '^[[:space:]]*TRUSTED_PROXIES:[[:space:]]*\$\{TRUSTED_PROXIES:-private_ranges\}[[:space:]]*$' "$compose_file" \
    || fail "docker-compose.yml must default proxy TRUSTED_PROXIES to private_ranges while allowing env override"
! grep -q '0\.0\.0\.0/0' "$compose_file" \
    || fail "docker-compose.yml must not reference 0.0.0.0/0"

grep -qE '^[[:space:]]*trusted_proxies static \{\$\{?TRUSTED_PROXIES:private_ranges\}?\}[[:space:]]*$' "$caddyfile" \
    || fail "config/Caddyfile must default trusted_proxies to private_ranges while allowing env override"
! grep -q '0\.0\.0\.0/0' "$caddyfile" \
    || fail "config/Caddyfile must not reference 0.0.0.0/0"

# 2. Trace context header stripping in (plane_proxy)
for header in traceparent tracestate baggage; do
    grep -qE "^[[:space:]]*request_header -${header}[[:space:]]*$" "$caddyfile" \
        || fail "config/Caddyfile must strip incoming ${header} header"
done

# 3. Preserve existing local routes and do not enable unconfigured optional MCP service/route
for expected_route in \
    'redir /spaces /spaces/ permanent' \
    'reverse_proxy /spaces/\* space:3000' \
    'redir /god-mode /god-mode/ permanent' \
    'reverse_proxy /god-mode/\* admin:3000' \
    'reverse_proxy /live/\* live:3000' \
    'reverse_proxy /api/\* api:8000' \
    'reverse_proxy /auth/\* api:8000' \
    'reverse_proxy /static/\* api:8000' \
    'reverse_proxy /\{\$BUCKET_NAME\}/\* plane-minio:9000' \
    'reverse_proxy /\{\$BUCKET_NAME\} plane-minio:9000' \
    'reverse_proxy /\* web:3000'; do
    grep -qE "^[[:space:]]*${expected_route}[[:space:]]*$" "$caddyfile" \
        || fail "config/Caddyfile is missing expected route: ${expected_route}"
done

! grep -qE 'mcp:8211|/mcp/http' "$caddyfile" \
    || fail "config/Caddyfile must not enable unconfigured MCP route"
! grep -qE '^[[:space:]]*mcp:' "$compose_file" \
    || fail "docker-compose.yml must not add unconfigured MCP service"

# 4. README documents manual upgrade review for existing .env files
grep -q 'TRUSTED_PROXIES' "$readme" \
    || fail "README.md must document TRUSTED_PROXIES"
grep -qi 'upgrade' "$readme" \
    || fail "README.md must include an upgrade note for existing .env files"

# 5. Validate rendered docker compose config (default + explicit operator override) if docker compose is installed
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
    tmp_env=$(mktemp)
    trap 'rm -f "$tmp_env"' EXIT
    cp "$env_example" "$tmp_env"

    default_cfg=$(docker compose -f "$compose_file" --env-file "$tmp_env" config)
    grep -qE '^[[:space:]]*TRUSTED_PROXIES:[[:space:]]*private_ranges[[:space:]]*$' <<< "$default_cfg" \
        || fail "docker compose config did not render default TRUSTED_PROXIES=private_ranges"

    sed -i 's/^TRUSTED_PROXIES=.*/TRUSTED_PROXIES="private_ranges 203.0.113.0\/24"/' "$tmp_env"
    override_cfg=$(docker compose -f "$compose_file" --env-file "$tmp_env" config)
    grep -qE '^[[:space:]]*TRUSTED_PROXIES:[[:space:]]*private_ranges 203\.0\.113\.0/24[[:space:]]*$' <<< "$override_cfg" \
        || fail "docker compose config did not preserve explicit TRUSTED_PROXIES override"
fi

echo OK
