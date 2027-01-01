---
name: translate
description: Translate or update keys in packages/i18n/src/locales for English (en) and Simplified Chinese (zh-CN). Enforces the strict two-locale policy, do-not-translate terminology, English-to-zh-CN feature noun glossary, placeholder/ICU/tag preservation, zh-CN punctuation/spacing/register rules, and validation checks. Required reading before touching any *.json under src/locales.
user_invocable: true
---

<!--
  `user_invocable: true` is advisory and follows the same convention as the existing
  `pr-description.md` and `release-notes.md` skills in this repo.
-->

# Translate (Plane i18n — English & Simplified Chinese)

Single source of truth for maintaining product UI strings in `packages/i18n/src/locales/`.

**Strict two-locale policy**: Product UI localization supports **only** English (`en`, source of truth and final fallback) and Simplified Chinese (`zh-CN`). Do **not** add any third locale directory, language option, detection mapping, or translation bundle. `pnpm --filter=@plane/i18n check:sync` (`sync:check --ci`) rejects any extra locale directory as well as any missing required locale (`en` or `zh-CN`).

**Scope boundary**: This rule applies only to product UI localization. It does not restrict user-generated content, country/timezone settings, or code syntax-highlighting languages.

**Source of truth**: `packages/i18n/src/locales/en/<namespace>.json`. `zh-CN/<namespace>.json` must mirror `en` file-for-file, key-for-key, and placeholder-for-placeholder. `sync-check.ts` catches missing/stale keys, cross-namespace collisions, path conflicts, blank/non-string `zh-CN` values, placeholder/ICU mismatches, and extra/missing locales; this skill ensures translation quality.

## When to Use

- Adding a new key to any `packages/i18n/src/locales/en/*.json`
- Renaming or rewording an English value (`zh-CN` must be updated in the same PR)
- Syncing upstream feature copy into `en` and `zh-CN` (excluding all other locales)
- Syncing after `pnpm --filter=@plane/i18n run sync:check` reports drift
- Reviewing any PR that touches `packages/i18n/src/locales/`

Skip only for trivial English-only typo fixes that do not change meaning or length meaningfully.

## The Two Iron Rules

1. **Trademarks, brand marks, plan tier names, third-party product names, acronyms, and code tokens are never translated.** Plane's brand marks (`Plane`, `Plane AI`, `Power K`, `PQL`, `Active Cycles`, `Sticky`/`Stickies`, `Intake`), plan tiers (`Pro`, `Business`, `Enterprise`), third-party products (`GitHub`, `Slack`, `Notion`, etc.), and acronyms (`API`, `OAuth`, etc.) stay Latin in both `en` and `zh-CN`.
2. **Valid ICU and placeholder syntax are mandatory.** Every `{variable}`, `{{variable}}`, and `{count, plural, ...}` block must be valid and preserve all placeholders between `en` and `zh-CN`.

Common feature nouns — `Cycle`, `Module`, `Epic`, `Page` — **are translated** into Simplified Chinese using the canonical glossary below. They are everyday product terms, not brand marks.

## Do-Not-Translate (DNT) Glossary

### Plane brand & features

| Source term                        | `zh-CN` rendering                             | **Forbidden** (never produce)                                 |
| ---------------------------------- | --------------------------------------------- | ------------------------------------------------------------- |
| **Plane**                          | Plane                                         | 飞机                                                          |
| **Plane AI** (formerly PI Chat)    | Plane AI                                      | AI 聊天, PI Chat (legacy)                                     |
| **Power K**                        | Power K                                       | Command K, Command Palette, 命令面板                          |
| **PQL**                            | PQL                                           | any Chinese expansion of the acronym                          |
| **Intake** (feature name)          | Intake                                        | Inbox, 收件箱, Triage                                         |
| **Active Cycles** (workspace view) | Active Cycles                                 | Translate as a unit; never split into generic "active" + 周期 |
| **Sticky** / **Stickies**          | Sticky / Stickies (Latin inside Chinese text) | 便签, 便利贴, 贴纸                                            |
| **Pro** (plan tier)                | Pro                                           | 专业版                                                        |
| **Business** (plan tier)           | Business                                      | 商业版                                                        |
| **Enterprise** (plan tier)         | Enterprise                                    | 企业版                                                        |

### Plane feature noun translation glossary (`en` → `zh-CN`)

These are common nouns. **Translate them into Simplified Chinese** using the canonical form below — never leave them in Latin and never coin new variants.

| Source (`en`) | `zh-CN` |
| ------------- | ------- |
| **Cycle**     | 周期    |
| **Cycles**    | 周期    |
| **Module**    | 模块    |
| **Modules**   | 模块    |
| **Epic**      | 史诗    |
| **Epics**     | 史诗    |
| **Page**      | 页面    |
| **Pages**     | 页面    |

Notes:

- `zh-CN` is a single-form locale: singular and plural use the same Chinese noun.
- **Generic uses translate normally and do not follow this glossary:** `next page` (paginator), `the page` (browser refresh), `status page`, `web page`, `life cycle`, `release cycle`, `rate-limit cycle` — translate these naturally in context.
- When editing an existing file, migrate occurrences you are already touching. Do not bulk-rewrite unrelated strings in the same PR.

### Third-party products & standards (always Latin)

GitHub, GitLab, Bitbucket, Slack, Discord, Zoom, Microsoft Teams, Jira, Linear, Asana, Notion, Confluence, Trello, Figma, Google, Google Drive, Google Calendar, Google Docs, Google Sheets, Gmail, YouTube, Dropbox, Zapier, Tiptap, ProseMirror, Yjs, Hocuspocus, Socket.IO, React, TypeScript, JavaScript, Python, Django, PostgreSQL, Redis, RabbitMQ.

Also preserve: OAuth, OIDC, SAML, SSO, LDAP, API, REST, GraphQL, URL, URI, ID, UUID, JSON, YAML, CSV, TSV, XML, HTML, PDF, PNG, JPG, SVG, CSS, HTTP, HTTPS, TLS, SSL, IP, CIDR, DNS, ARIA, WCAG.

### Inside-string tokens (mechanical — preserve exactly)

- **ICU & i18next variables**: `{count}`, `{name}`, `{{user}}`, `{workspace}`, `{userName}` — never translate, rename, or change single/double brace style.
- **ICU pluralization / select keywords**: `plural`, `select`, `one`, `other`, `=0`, `=1`, `#` — never translate.
- **HTML & JSX tags**: `<b>…</b>`, `<a href="…">…</a>`, `<br/>`, `<code>…</code>` — preserve attributes and nesting; translate only visible text.
- **i18next `Trans` numbered fragments**: `<0>…</0>`, `<1>…</1>` — preserve numbers exactly; never renumber.
- **Markdown**: `**bold**`, `*italic*`, `` `code` ``, `[text](url)` — keep syntax; translate only prose.
- **Escape sequences**: `\n`, `\t`, `\"`, `\\` — preserve at the same positions.
- **Keyboard keys & modifiers**: `Ctrl`, `Cmd`, `Shift`, `Alt`, `Option`, `Enter`, `Return`, `Esc`, `Tab`, `Space`, `Backspace`, arrow glyphs (`↑↓←→`), and OS glyphs (`⌘⌥⌃⇧`) — preserve exactly.
- **File extensions & formats**: `.json`, `.csv`, `MM/DD/YYYY` format strings — preserve.

## Simplified Chinese (`zh-CN`) Style Rules

- **Feature nouns**: Translate `Cycle` → `周期`, `Module` → `模块`, `Epic` → `史诗`, `Page` → `页面`.
- **Brand marks stay Latin**: `Plane`, `Plane AI`, `Power K`, `PQL`, `Active Cycles`, `Sticky`/`Stickies`, `Intake`, `GitHub`, `Slack`, `Pro`/`Business`/`Enterprise`.
- **Half-width spacing around embedded Latin tokens**: Insert one half-width space on each side of embedded Latin tokens or digits inside Chinese prose. **Exception**: no space between a Latin token and adjacent full-width punctuation (`。，；：？！`).

```
✅ "使用 GitHub 登录"           (Latin brand → half-width spaces around)
✅ "创建周期"                    (zh-CN feature noun translated; no Latin = no spaces)
✅ "归档此史诗"                  (Plane Epic → 史诗 per glossary)
✅ "添加 Sticky"                (Sticky is a brand mark → Latin + half-width space)
✅ "升级到 Pro"                 (Pro is a plan tier → Latin)
✅ "登录 GitHub。"               (no space between Latin token and full-width period)
❌ "使用GitHub登录"               (Latin brand without surrounding half-width space)
❌ "创建 Cycle"                   (feature noun left in Latin — should be 周期)
❌ "登录 GitHub 。"               (stray space before full-width period)
❌ "创建循环"                     (non-glossary translation of Cycle — use 周期)
```

- **Punctuation**: Full-width Chinese punctuation (`。，？！；：`). Primary quotes `"…"` or `“…”` matching surrounding file conventions, nested `'…'`, work titles `《…》`.
- **Variant discipline**: Always use **Simplified Chinese (`zh-CN`)** script and Mainland China software terminology (e.g. `视频`, `软件`, `网络`, `文件`). Never introduce Traditional Chinese (`zh-TW`) script or vocabulary.
- **Register**: Use **您** (formal polite) in B2B SaaS UI copy, matching the surrounding namespace. Avoid casual slang or idioms.

General writing rules (both `en` and `zh-CN`):

- Sentence case in English buttons, headings, and tooltips — not Title Case (except proper nouns).
- No exclamation marks except in genuine celebrations.
- No emoji in UI copy.
- Consistent terminology — never mix "work item" with "ticket" mid-flow.
- Active voice, present tense.

## CLDR Plural Rules (`en` and `zh-CN`)

| Locale  | Required keywords                                                             | Notes                                                                                                           |
| ------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `en`    | `one, other`                                                                  | 1 → `one`; 0, 2+ → `other`                                                                                      |
| `zh-CN` | `other` (or `one, other` when mirroring `en` plural blocks with `{variable}`) | CLDR `zh-CN` has only `other`. If simplifying an `en` plural block into plain Chinese prose, keep `{variable}`. |

Rules:

1. In `en`, always include both `one` and `other`.
2. In `zh-CN`, every placeholder referenced in `en` (e.g. `{count}`, `{entity}`) must remain present.
3. Never leave a `zh-CN` value blank (`""` or whitespace-only) when `en` is non-empty — `i18next` has `returnEmptyString: false` and will silently fall back to English.

## Placeholders, HTML, Markdown (preservation checklist)

For every translated string, verify before saving:

- [ ] Identical set of `{variables}` and `{{variables}}` in `en` and `zh-CN` (case-sensitive and brace-style exact)
- [ ] Identical HTML/JSX tags with identical attributes and nesting
- [ ] Identical i18next `Trans` numbered tags (`<0>…</0>`, `<1>…</1>` — never renumber)
- [ ] Identical Markdown syntax (`**bold**`, `` `code` ``, `[link text](url)`)
- [ ] Identical `\n` positions
- [ ] No additions (extra explanatory text) and no omissions (dropped clauses)

## Numbers, Dates, Currency, Units

**Never hard-code locale-specific formats or rely on implicit browser locales.** Use ICU skeletons or explicit `currentLocale` (`en` / `zh-CN`):

```json
"updated_on": "Updated {date, date, medium}",
"percent_done": "{ratio, number, percent} complete",
"item_count": "{count, number} items"
```

## AI Translation Workflow

1. **Inject the DNT and feature-noun glossaries into every translation prompt** — including forbidden renderings.
2. **Prompt `target=zh-CN` explicitly** — never allow `zh-TW` drift.
3. **Provide surrounding UI context** (2–5 sentences describing screen and flow).
4. **Placeholder/tag diff check**: Verify exact variable and markup parity before and after.
5. **Preserve human-reviewed `zh-CN` copy**: Before overwriting an existing `zh-CN` value, check `git log -- <file>` to avoid regressing intentional Chinese customizations.

### Per-string review rubric (MQM-aligned)

Reject any translation with a Major issue in:

1. **Terminology** — DNT violation or deviation from the `en` → `zh-CN` glossary
2. **Accuracy** — Mistranslation, addition, omission, or `zh-TW` script/vocabulary leak
3. **Linguistic** — Grammar, full-width punctuation, half-width Latin spacing, encoding
4. **Style / Register** — Inconsistent register or unlocalized English copy
5. **Locale conventions** — Hard-coded date/number format or translated keyboard key
6. **Markup** — Changed placeholder, dropped HTML/Markdown, renumbered `Trans` tag
7. **Plural / ICU** — Invalid ICU syntax or missing `other` branch

## Workflow

### Add a new key

1. Add the key to `packages/i18n/src/locales/en/<namespace>.json` first.
2. Use it in the component via `t("my.new_key")`.
3. Translate it into `packages/i18n/src/locales/zh-CN/<namespace>.json` in the same PR. **Do not** copy English as a placeholder.
4. Run `pnpm --filter=@plane/i18n run generate:types`.
5. Run `pnpm --filter=@plane/i18n run check:sync`, `pnpm --filter=@plane/i18n run check:hardcoded`, and `pnpm --filter=@plane/i18n run test`.

### Add a new namespace

1. Add the namespace name to `NAMESPACES` in `packages/i18n/src/constants/namespaces.ts` (keep alphabetical order).
2. Create `<namespace>.json` in **both** `packages/i18n/src/locales/en/` and `packages/i18n/src/locales/zh-CN/` — do **not** create any other locale directory.
3. Add keys in `en/<namespace>.json` and translate every key in `zh-CN/<namespace>.json`.
4. Run `generate:types`, `check:sync`, and `test`.

### Update an English value

1. Edit `packages/i18n/src/locales/en/<namespace>.json`.
2. Update the corresponding key in `packages/i18n/src/locales/zh-CN/<namespace>.json` in the same PR.

### Adding a third language is prohibited

Do **not** add any language beyond `en` and `zh-CN`. When syncing upstream commits, keep new feature copy for `en` and `zh-CN` only, and exclude other locales' JSON files, language options, detection mappings, and scripts.

### Validation commands

```bash
# Regenerate the TTranslationKeys union (auto on build)
pnpm --filter=@plane/i18n run generate:types

# Local report
pnpm --filter=@plane/i18n run sync:check

# Strict CI gate (fails on missing/extra locales, missing keys, collisions, zh-CN regressions)
pnpm --filter=@plane/i18n run check:sync

# Check for newly added hardcoded strings
pnpm --filter=@plane/i18n run check:hardcoded

# Run i18n unit & regression tests
pnpm --filter=@plane/i18n run test
```
