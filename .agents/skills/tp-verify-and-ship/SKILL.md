---
name: tp-verify-and-ship
description: >-
  Project runbook for verifying, deploying, and releasing TP Form (Web + Node SQLite server +
  Expo iOS/Android + self-hosted OTA). Use before shipping Web deploys, publishing OTA updates,
  cutting GitHub Release binaries, running headless CDP or Android emulator visual checks, or
  delegating batch changes to subagents/Codex.
---

# TP Form Verify & Ship Runbook

Follow these procedures to avoid repeating verified failures from `docs/POSTMORTEM_2026-12-06.md`.

## 1. Local Preflight Gate (Always First)

```bash
cd /Users/tyler/formcraft
pnpm run check
```

Runs `scripts/guard.mjs` (forbidden copy, `AppSwitch`, WeChat `<= 32 KB` `sq-*.jpg`, `/brand/*` links, `fetch()` header order, version/OTA parity, RFC 2046 `Buffer.from`, CI Gradle flags), Vitest, Web `tsc --noEmit && vite build`, and Mobile `tsc --noEmit`.

## 2. Choose Release Path (OTA vs Native Binary)

| Change Type | Action |
| --- | --- |
| Web frontend (`src/`) only | `pnpm run check` → `rsync -az --delete dist/ tp:/var/www/tp-form/dist/` → `ssh tp 'pm2 restart tp-form'` → verify `1280` & `1440` |
| Backend (`server/`) only | `pnpm run check` → `rsync -az server/ tp:/var/www/tp-form/server/` → `ssh tp 'pm2 restart tp-form && sleep 1 && curl -sf http://127.0.0.1:8135/api/health'` → verify HTTPS from local Mac |
| Mobile JS / UI / copy / assets only | `pnpm run ota:publish -- -m "<summary>"` → verify `https://form.tpgofighting.top/api/ota/manifest` SHA-256 & idempotent `noUpdateAvailable` |
| Mobile native module / `app.json` native config | Bump `version`, `runtimeVersion`, `ios.buildNumber`, `android.versionCode` → tag `vX.Y.Z` & push → `gh run watch` → `pnpm run ota:publish -- --native-only --native-version X.Y.Z` |
| Broken live OTA | `pnpm run ota:rollback -- -m "<reason>"` |

Never `curl https://form.tpgofighting.top` from inside `ssh tp` (hairpin NAT exit `7`).

## 3. Web Visual Verification (Direct CDP)

`playwright` is not installed; launch `/Users/tyler/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing` with `--headless=new --remote-debugging-port=<port>` and select the target with `t.type === 'page'`.

Required assertions on every layout change:
1. Wait for `[...document.images].every((img) => img.complete && img.naturalWidth > 0)` before calling `Page.captureScreenshot`.
2. Measure `header a, header button, header input` bounding rects at **both** `1440×900` and `1280×800`; confirm every item has `height <= 40` (no vertical text wrap) and no horizontal overlap.
3. For authenticated checks, keep owner forms read-only (`?preview=1` for public forms) and call `POST /api/auth/logout` in `finally`.
4. Always kill the Chrome child process and remove the temp `--user-data-dir` in `finally`.

## 4. Native Android APK Verification (`Medium_Phone_API_37.0`)

Before running `adb` commands:
1. Check active emulators and foreground app:
   ```bash
   adb devices
   adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | head -n 4
   ```
   If another project (e.g. `top.tpgofighting.tpaper`) is actively running tests on `emulator-5554`, **do not** kill that emulator or fight it for focus.
2. Put an explicit `timeout=15` on **every** `adb` subprocess call in Python/Node.
3. Prefer `tpform://<route>` deep links (`am start -W -a android.intent.action.VIEW -d ... top.tpgofighting.form`) + verified tap coordinates over `uiautomator dump` (continuous Reanimated animations on `AiOrbAvatar` can cause `uiautomator` to hang or exit `137`).
4. After `pm clear` cold boot, wait until `screencap -p` exceeds `200 KB` before navigating or saving a screenshot (avoids capturing the `#EEF3FA` splash frame).
5. Verify overwrite install (`adb install -r -g`), zero fatal logs (`adb logcat -d -s AndroidRuntime:E ReactNativeJS:E libc:F` — quote wildcards like `'*:E'` in zsh), visually inspect screenshots via `read_file`, then clean up: `adb shell pm clear top.tpgofighting.form` and delete `/tmp/*.apk`.

## 5. Multi-Agent / Codex Batch Delegation Guardrails

When spawning parallel subagents or `codex exec`:
- Assign strict disjoint file/directory ownership boundaries in every prompt.
- State verified backend/native contracts explicitly (e.g., `?includeDeleted=1` returns deleted rows only; use `AppSwitch`; wrap pill `<Text>` in `<View>`).
- Use `codex exec -m gpt-6.2-sol -c 'model_reasoning_effort="medium"' --skip-git-repo-check` (do not pass removed `--full-auto` flag).
- After workers finish, run `pnpm run check` **and** at least one real HTTP/browser/device mutation or read-only E2E pass before reporting completion.
