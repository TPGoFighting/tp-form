# TP Form Project Rules

Repository-scoped rules distilled from the 2026-12-04 to 2026-12-06 postmortem. Keep entries short, verifiable, and linked to root-cause evidence in [POSTMORTEM_2026-12-06.md](docs/POSTMORTEM_2026-12-06.md).

## 1. Environment & Tooling Facts
- **SQLite**: Server uses Node built-in `node:sqlite` (`DatabaseSync`). Do not install or import `better-sqlite3`. (`#rc-6`)
- **Package manager & ESM**: Use `pnpm` only (`pnpm-lock.yaml` in repo root and `mobile/`). Root has `"type": "module"`; inline scripts using `import` require `node --input-type=module`. (`#rc-6`)
- **Production server (`ssh tp`)**: PM2 app `tp-form`, port `8135`, `/var/www/tp-form`, DB at `/var/www/tp-form/data/formcraft.db`. Never run `curl https://form.tpgofighting.top` from inside `ssh tp` (hairpin NAT fails with exit `7`); use `http://127.0.0.1:8135` inside `ssh tp` and verify HTTPS from local Mac. (`#rc-6`)
- **CN GitHub raw**: `raw.githubusercontent.com` is blocked on direct `curl`; read remote repo files with `gh api repos/<owner>/<repo>/contents/<path>?ref=<sha> --jq '.content' | base64 --decode`. (`#rc-6`)
- **Headless browser**: Repo uses direct CDP against `Google Chrome for Testing` (not `playwright` npm package). (`#rc-6`)
- **zsh shell**: Use `command -v <bin>` (never `which`, which writes errors to stdout on zsh). Quote wildcards such as `adb logcat '*:E'`. (`#rc-6`)
- **Live user data**: Never delete or mutate production forms under the owner account. Back up `formcraft.db` before any migration. Test public forms with `?preview=1` and call `/api/auth/logout` (or `adb shell pm clear top.tpgofighting.form`) after verification. (`#rc-5`)

## 2. Product & Copy Redlines
- Never expose `Antigravity`, `DAG`, `⌘K`, server endpoint switchers, E2EE, Outbox, or DSAR controls to normal users. Hide developer-only tools behind `开发者模式` (OFF by default). On mobile, never show `⌘K` at all; use the Settings button. (`#rc-3`)
- New accounts and fresh databases start empty (`0` forms); never add legacy form claiming UI or seed dummy forms on startup. (`#rc-3`)
- Avoid unnecessary secondary labels, subtitles, and explanatory paragraphs. Let layout explain itself. (`#rc-3`)

## 3. API, Streaming & Protocol Contracts
- **Read source before integrating**: Never guess query semantics or rely on third-party blog snippets for binary protocols. Inspect `server/routes/` or installed `node_modules/` native Kotlin/Swift code directly. (`#rc-1`)
  - Known trap: `GET /api/forms?includeDeleted=1` (`server/routes/forms.ts`) returns **only** deleted rows, not all rows. Fetch active and trash separately.
  - Known trap: `expo-updates` Protocol v1 uses `content-disposition: inline; name="manifest"|"directive"|"extensions"`, unpadded `base64url` SHA-256 `hash`, and 32-char hex MD5 `key` matching Metro assets. Send multipart payloads as `Buffer.from(body, 'utf8')` so Express never appends `; charset=utf-8` to `multipart/mixed`.
- **`fetch()` wrapper header safety**: Always destructure `headers` and spread `...restInit` **before** the merged `headers` object so custom headers (e.g. `If-Unmodified-Since-Version`) never wipe `Content-Type: application/json`. (`#rc-1`)
- **SSE resilience**: Streaming endpoints must emit periodic keepalive comments (`: keepalive\n\n`). Clients must track terminal `done`/`error` events, flush trailing buffers, and throw retryable errors on premature EOF instead of silently succeeding. (`#rc-1`)
- **LLM output sanitization**: Always normalize and validate LLM-generated schemas server-side (`server/aiGenerator.ts`) against `src/shared/schema.ts`. (`#rc-1`)

## 4. Platform-Specific UI Rules (Web, WeChat & Android Fabric)
- **Web headers**: Never squeeze multi-button action bars into narrow equal `1fr` CSS Grid tracks. Give every top-bar action `whitespace-nowrap shrink-0` and verify single-line height (`<= 40px`) at both `1280×800` and `1440×900`. (`#rc-2`)
- **WeChat share cards**: Every `sq-*.jpg` (`public/brand/share/` & `mobile/assets/share/`) must remain a baseline JPEG `<= 32 KB` (`360×360`). Saving `share` or `acceptingResponses` must fast-sync to live SSR without leaking unpublished draft fields. (`#rc-1`, `#rc-2`)
- **Android Fabric (`mobile/`)** — Expo Web passing is **not** sufficient proof: (`#rc-2`)
  - Always use `AppSwitch` from `mobile/src/components/UiPrimitives.tsx` (never raw React Native `<Switch>`).
  - Always wrap rounded/tinted pill `<Text>` inside a `<View>` (raw styled `<Text>` pills stretch vertically on Fabric).
  - Never mount a controlled single-line `<TextInput>` in a navigation header (Android auto-scrolls to end, clipping the start). Use `<Text numberOfLines={1}>` that focuses the canvas title input.
  - Never rely on low `opacity` alone for disabled primary buttons (double-alpha collapse fails contrast); use explicit solid colors at full opacity.
  - Give horizontal pill `ScrollView`s `flexGrow: 0, flexShrink: 0` so chips never stretch vertically.
  - Use `borderCurve: 'continuous'` for cards, pills, and flush bottom-anchored sheets (`AppModalSheet`).

## 5. Mobile Release, OTA & Android CI
- **OTA first**: Pure JS/UI/copy/asset changes ship via `pnpm run ota:publish -- -m "<note>"` (rollback: `pnpm run ota:rollback`). Only build a new binary and bump `runtimeVersion` when adding or changing native modules; then run `pnpm run ota:publish -- --native-only --native-version <ver>`. (`#rc-4`)
- **Android CI (`.github/workflows/release.yml`)**: (`#rc-4`)
  - Do not use legacy Node 20 `android-actions/setup-android@v3`; use preinstalled `$ANDROID_HOME` and accept SDK licenses.
  - Build `arm64-v8a` by default (`ORG_GRADLE_PROJECT_reactNativeArchitectures: "arm64-v8a"`).
  - Keep `GRADLE_OPTS="-Xmx4g -XX:MaxMetaspaceSize=1g"` and `--max-workers=3`.
  - When excluding Gradle `lintVital` tasks, always exclude the full task chain (`-x lintVitalRelease -x lintVitalAnalyzeRelease -x lintVitalReportRelease`). Never exclude a child task while leaving its parent active.
- **Version parity**: Keep `mobile/package.json` `version` === `mobile/app.json` `expo.version`, and numeric `ios.buildNumber` === `android.versionCode`. (`#rc-4`)

## 6. Mandatory Pre-Ship Verification Gate
- Run `pnpm run check` (`guard` + Vitest + Web `tsc`/build + Mobile `typecheck`) before committing or deploying. (`#rc-3`)
- After multi-agent or Codex batch refactors, run a real runtime smoke check (not just `tsc` + unit tests). (`#rc-1`)
- In all automation/screenshot scripts: wait for `img.complete && naturalWidth > 0` (Web) or non-splash frame `> 200 KB` (Android), put explicit timeouts on every `adb`/subprocess call, kill spawned child process groups on exit (`server.closeAllConnections?.()` in HTTP tests), and check `adb shell dumpsys window` before interrupting a shared emulator. See `.agents/skills/tp-verify-and-ship/SKILL.md`. (`#rc-5`)
