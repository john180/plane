# Agent Development Guide

## Project Goal

This fork tracks upstream Plane while preserving a privacy-first, self-hostable build: no telemetry, no session recording, no default data reporting, and no required outbound calls for core product use.

- Keep telemetry disabled by default and at rest: `Instance.is_telemetry_enabled` defaults to `false`, legacy event/metrics Celery tasks stay no-op, and existing instances remain opted out through migrations.
- Do not reintroduce PostHog/event capture, session recorder scripts, default Sentry/OTLP collectors, product-update iframes, marketing/upsell flows, or hard-coded Plane cloud links that can disclose instance or user activity.
- Keep local deployment safe by default: `deployments/local-aio`, Dockerfiles, and env examples should route to local services or empty same-origin defaults unless an operator explicitly configures an integration.
- When syncing upstream, audit new env vars, dependencies, background jobs, frontend scripts, and external links for telemetry or privacy-reporting behavior, then remove or gate them behind explicit opt-in settings.
- Operator-configured integrations such as SMTP, S3-compatible storage, LLM providers, Unsplash, webhooks, or update checks must stay opt-in and make any outbound data flow obvious in configuration.
- Keep product UI localization strictly scoped to English (`en`, source of truth and final fallback) and Simplified Chinese (`zh-CN`); see `## Translations` for ongoing localization maintenance requirements.

## Commands

- `pnpm dev` - Start all dev servers (web:3000, admin:3001, space:3002, live:3100); the API runs in Docker via `docker-compose-local.yml` on :8000
- `pnpm build` - Build all packages and apps
- `pnpm check` - Run all checks (format, lint, types)
- `pnpm check:lint` - OxLint across all packages
- `pnpm check:types` - TypeScript type checking
- `pnpm fix` - Auto-fix format and lint issues
- `pnpm turbo run <command> --filter=<package>` - Target specific package/app

## Code Style

- **Imports**: Use `workspace:*` for internal packages, `catalog:` for external deps
- **TypeScript**: Strict mode enabled, all files must be typed
- **Formatting**: oxfmt, run `pnpm fix:format`
- **Linting**: OxLint with shared `.oxlintrc.json` config
- **Naming**: camelCase for variables/functions, PascalCase for components/types
- **Error Handling**: Use try-catch with proper error types, log errors appropriately
- **State Management**: MobX stores live in each app's `store/` folder (`apps/web/store`, `apps/space/store`, `apps/admin/store`); stores shared across apps go in `packages/shared-state`
- **Testing**: All features require unit tests, use existing test framework per package
- **Components**: Primitives come from the published `@makeplane/propel` npm package (`@makeplane/propel/components/*`, `elements/*`, `icons`); composite/Plane-specific components live in `@plane/blocks` (`packages/blocks`, subpath imports only, e.g. `@plane/blocks/toast`)

## Backend dependencies (uv)

`apps/api` dependencies are managed with [uv](https://docs.astral.sh/uv/): declared in `apps/api/pyproject.toml`, pinned in `apps/api/uv.lock` (commit both). Groups: `dev` and `test` (installed by default; they use `psycopg-binary`), `production` (gunicorn + the source-built `psycopg-c`; production image and migration-check only). Lint config lives in `apps/api/ruff.toml`.

- uv must be exactly the `required-version` in `apps/api/pyproject.toml` (`uv self update <version>`); bump it together with the uv image in both Dockerfiles
- Set up a local env: `cd apps/api && uv sync`
- Inside the dev/test containers, always pass `--inexact` (`uv sync --inexact`): uv targets the image's system Python there, and an exact sync would uninstall pip
- Add/upgrade a dependency: `uv add <pkg>==<version>` (or `--group test`/`--group dev`), or edit `pyproject.toml` and run `uv lock`
- Run tools: `uv run python manage.py ...`, `uv run ruff check .`

## Migrations

- Generate migrations with `uv run python manage.py makemigrations <app> -n <name>`. The command also rewrites `apps/api/migrations_lockfile.txt`; commit it with the migration and never edit it by hand
- A merge conflict in the lockfile means another PR added a migration to the same app first: merge `preview`, delete your migration, and run `makemigrations` again
- `migration-check.yml` fails a PR that touches migrations when the lockfile does not match the migration graph

## Backend core app and domain signals

`apps/api/plane/core` is the Django app for backend code the other apps share. It has no models. `plane/core/signals.py` defines the domain signals (business and lifecycle events) and `BetterSignal`, the `Signal` subclass they are instances of; the module docstring lists each signal's kwargs.

- Send a signal where the event happens, with `signals.<name>.send_robust(sender=<Model>, ...)`. A receiver that fails is logged to `plane.exception` and returned, so it cannot break the sender; under pytest it is raised instead
- Put receivers in the app that reacts, in its `receivers.py`, decorated with `@receiver(signals.<name>, weak=False, dispatch_uid="<app>.<name>")`, and import that module from the app's `AppConfig.ready()` (see `plane/app/apps.py`). A receiver in a module nothing imports is never connected
- When adding a signal, add its kwargs to the docstring in `plane/core/signals.py`

## Backend tests (Docker)

The Django/pytest suite for `apps/api` runs in an isolated stack defined by `docker-compose-test.yml` at the repo root.

Prereq (once): `./setup.sh` — generates `apps/api/.env` from `.env.example`.

- Full suite: `docker compose -f docker-compose-test.yml up --build --abort-on-container-exit --exit-code-from api-tests`
- Subset: `docker compose -f docker-compose-test.yml run --rm --build api-tests pytest -m unit`
- Teardown: `docker compose -f docker-compose-test.yml down -v`

See `apps/api/tests/RUNNING_TESTS.md` for the full walkthrough and troubleshooting; see `apps/api/plane/tests/TESTING_GUIDE.md` for test conventions and fixtures.

## MCP server

`apps/mcp` is the Plane MCP server: a standalone Python project (FastMCP, calling the API over HTTP with no SDK) with its own `pyproject.toml` and `uv.lock`, outside the pnpm workspace. Its tools call the public API (`apps/api/plane/api`, mounted at `/api/v1/`), so it offers a tool only for a route that API serves. See `apps/mcp/README.md`.

- Set up: `cd apps/mcp && uv sync --extra dev` (uv version in `apps/mcp/mise.toml`, not the one `apps/api` pins)
- Check: `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .` (CI: `pull-request-lint-mcp.yml`)
- `tests/tools/test_routes.py` checks every request a tool makes against `apps/api/plane/api/urls`. Changing or removing a public API route can fail it; adding a route is the cue to add a tool action
- `tests/tools/request_contract.json` records the exact request (method, path, query, body) each action sends. When a change to one is intended, rewrite it with `UPDATE_REQUEST_CONTRACT=1 uv run pytest tests/tools/test_request_contract.py` and review the diff

## Translations

Product UI localization in this fork is limited to two supported locales: English (`en`, the source of truth and final fallback) and Simplified Chinese (`zh-CN`). Strings live in `packages/i18n/src/locales/<lang>/<namespace>.json`, and both locales must share the same keys and placeholders. Treat the rules below as ongoing maintenance requirements rather than assuming legacy multi-locale code cleanup has already been completed.

- **End-to-end locale scope**: Locale bundles, locale registries and type definitions, language-selector UI, automatic language detection, frontend and backend language preference persistence, and locale-aware formatting must only use `en` and `zh-CN`. Legacy stored preferences and unsupported locale inputs must normalize safely or fall back (for example, to `en`).
- **Upstream sync and tooling**: When syncing upstream changes, keep new feature copy for `en` and `zh-CN` and exclude other locales' resources, selector options, detection mappings, and generation logic. Translation tools, scripts, and related skills (including the `translate` skill when editing locale files) must follow this two-locale policy.
- **Verification**: When changing localization files or language handling, verify that the supported locale set is strictly `en` and `zh-CN`, translation keys and placeholders stay aligned, language selection and auto-detection have no regressions, and existing i18n checks pass (`pnpm --filter=@plane/i18n sync:check` — CI runs it with `--ci` — along with `pnpm --filter=@plane/i18n check:hardcoded` and package tests).
- **Policy boundary**: This policy applies only to product UI localization; it does not affect user content, country/timezone settings, or code syntax-highlighting languages.

### Hardcoded strings

`pnpm --filter=@plane/i18n check:hardcoded` fails a PR that adds user-facing strings bypassing `t()` in `apps/web`, `apps/admin`, `apps/space` or `packages/*` (JSX text, attributes such as `placeholder`/`title`/`label`, and object props such as `title`/`message`/`description`). It compares the PR's changed files, taken together, with their versions on the base branch, so existing strings, moved or renamed files and removed strings never fail it. Rewording an existing hardcoded string counts as adding one.

- For a string that must not be translated (a standalone product name such as `Wiki` or `Argus`, code samples), add `// i18n-ignore: <reason>` on the same line or on a comment-only line directly above (inside JSX children use `{/* i18n-ignore: <reason> */}`: a bare `//` there is text that renders on screen, and the check does not honour it). A marker covers one string: on a line with several, it covers none, so put each string that must not be translated on its own line. A product name inside a sentence still goes through `t()`; keep it untranslated via the Do-Not-Translate glossary in the `translate` skill. The reason is required: a marker without one is not honoured.
- For a string that should be translated but cannot be in this PR (a hotfix, copy that is not final), a maintainer adds the `i18n-hardcoded-ok` label. The check then lists the new strings as a warning and passes. Do not use `i18n-ignore` for this: it hides the string from the cleanup report.
- `pnpm --filter=@plane/i18n hardcoded:check` prints the remaining hardcoded strings by package.

## Pull requests

Open PRs against `preview`. New `.py`, `.ts` and `.tsx` files need the `COPYRIGHT.txt` header (checked in CI, see `COPYRIGHT_CHECK.md`).
