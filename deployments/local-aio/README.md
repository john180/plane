# Plane local AIO compose

This compose stack builds the modified source tree and runs all required Plane services plus local middleware.

## Services

- `web`, `admin`, `space`: frontend apps built from this repository.
- `api`, `worker`, `beat-worker`, `migrator`: Django API, Celery worker, Celery beat, migrations.
- `live`: Hocuspocus/Yjs collaboration server.
- `plane-db`: PostgreSQL.
- `plane-redis`: Valkey/Redis.
- `plane-mq`: RabbitMQ.
- `plane-minio`: S3-compatible object storage.
- `proxy`: Caddy reverse proxy.

## Host directories

- `data/postgres`: PostgreSQL data.
- `data/redis`: Valkey appendonly/RDB data.
- `data/rabbitmq`: RabbitMQ durable state.
- `data/minio`: uploaded object data.
- `data/caddy/config` and `data/caddy/data`: Caddy runtime config, certificates, and state.
- `logs/api`, `logs/worker`, `logs/beat-worker`, `logs/migrator`: backend logs.
- `config/*`: mounted service config files.

## Run

```bash
cd deployments/local-aio
cp .env.example .env
# Edit .env: change SECRET_KEY, LIVE_SERVER_SECRET_KEY, passwords, and PUBLIC_ORIGIN/CORS_ALLOWED_ORIGINS.
docker compose up --build -d
```

Then open `http://localhost` unless you changed `LISTEN_HTTP_PORT` or `SITE_ADDRESS`.

## Proxy trust boundary (`TRUSTED_PROXIES`)

- `TRUSTED_PROXIES` defaults to `private_ranges` so Caddy only trusts `X-Forwarded-For` / `X-Real-IP` headers from private and loopback addresses by default.
- If you run this stack behind an external reverse proxy, load balancer, or CDN with public IP ranges, explicitly configure `TRUSTED_PROXIES` in `.env` (space-separated, e.g. `TRUSTED_PROXIES="private_ranges 203.0.113.0/24"`).
- **Upgrade note**: If your existing `.env` file already sets `TRUSTED_PROXIES` explicitly (for example, `TRUSTED_PROXIES=0.0.0.0/0` copied from an earlier `.env.example`), Compose will keep that value after upgrading. Manually review `.env` after upgrading and update `TRUSTED_PROXIES` to `private_ranges` (plus only the specific proxy CIDR ranges you trust).

## Common operations

```bash
docker compose ps
docker compose logs -f api
docker compose logs -f worker
docker compose down
```

To remove all persisted data, stop the stack and delete `data/` manually.
