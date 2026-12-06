# TP Form Mobile — Expo Scheme B (`AI 悬浮中枢`) Master Specification

## 1. Non-Negotiable Product Rules
1. **Project root**: `mobile/` (standalone Expo SDK Router app, TypeScript strict, New Architecture enabled, `CADisableMinimumFrameDurationOnPhone: true`).
2. **Backend API base URL**: Hard-default to `https://form.tpgofighting.top`.
   - **NEVER show any server endpoint switcher, URL selector, or ping latency badge on Welcome, Login, Register, or normal Settings.**
   - Custom server endpoint override is **only** revealed inside `设置 → 开发者模式` when `devMode === true`.
3. **Auth transport**: Send header `X-Auth-Mode: bearer` on `POST /api/auth/login` and `POST /api/auth/register`. Server returns `{ user, token }`. Store token in `expo-secure-store` on iOS/Android (fallback to `AsyncStorage` / memory on Web) and send `Authorization: Bearer <token>` on all authenticated API requests.
4. **Empty State First (NO legacy form inheritance UI)**:
   - Newly registered accounts start with **0 forms** (`claimedLegacyForms: 0`).
   - Do **NOT** render legacy form claim banners or "继承存量表单" controls on Register (`W03`).
   - Workspace (`W05`) displays a serene, high-craft empty state when `forms.length === 0` (using generated `empty-workspace.png` + inline AI prompt bar + floating Orb dock + `新建空白` / `模板库` pills).
   - Existing production forms live in the owner's migrated workspace (not auto-claimed by new accounts).
5. **AI Branding — NEVER display `Antigravity` in any user-facing UI**:
   - Always display **`AI 助手`** (online dot + `在线` / `AI 助手`).
   - Keep internal backend enum `'antigravity'` untouched for API compatibility, and sanitize any server error string replacing `/Antigravity|TokenPool/gi` → `'AI 助手'`.
6. **AI Bot Avatar — Exact `21st.dev @odysseyui/components-primitives-avatar` (AI Orb Avatar)**:
   - Source reference: `https://cdn.21st.dev/odysseyui/components-primitives-avatar/default/bundle.1789996065944-b7e6a02b-d08e-41d0-84ab-377e3aed049e.html`
   - Implement natively in `src/components/AiOrbAvatar.tsx` using `react-native-svg` + `react-native-reanimated` (60/120fps on UI thread, full `useReducedMotion` support, works on iOS + Android + Web):
     - Default color `blue` (include all 12 official palettes: `blue`, `orange`, `red`, `green`, `purple`, `yellow`, `cyan`, `pink`, `indigo`, `lime`, `turquoise`, `violet`).
     - `blue` radial sphere gradient centered at `(50%, 45%)`: `#0d4d9a` (0%) → `#3d7dd8` (40%) → `#6fb3ff` (68%) → `#e0eeff` (100%).
     - Soft multi-layer sapphire ambient glow halo (`rgba(20,102,216,0.35)` inner + `rgba(20,102,216,0.18)` outer).
     - Subtle procedural noise/grain texture overlay inside clipped circle/squircle/square.
     - Top-left glossy specular ellipse highlight centered at `(30%, 24%)`: `rgba(255,255,255,0.75)` → `rgba(255,255,255,0.1)` (50%) → transparent (70%).
     - Bottom-right depth shadow centered at `(62%, 68%)`: `rgba(0,0,0,0.18)` → transparent (55%).
     - Two vertical pill eyes (`iris` linear gradient `135deg #ffffff → #d4ecff`), slightly elevated above center:
       - `sm` (32pt): eye `4×6`, gap `6`, `offsetY: -2`
       - `md` (48pt): eye `6×10`, gap `10`, `offsetY: -2`
       - `lg` (64pt): eye `8×12`, gap `14`, `offsetY: -4`
       - Also support arbitrary numeric `diameter` scaling proportionally.
     - Blink animation: `3.6s` cycle (`0%..88%..100% scaleY(1)`, `93%..97% scaleY(0.07)`), right eye delayed `60ms`. In `thinking` / `streaming` state: subtle horizontal eye glance + gentle breathing halo.
     - Tap feedback: springy squash-and-stretch (`scaleX: 1.15, scaleY: 1.3` back to `1.0`) + `Haptics.impactAsync(Light)`.
7. **NO Global Command Palette (`⌘K`) in normal mobile UI — use direct Settings button (`设置`)**:
   - Place a clean `44×44pt` gear **设置按钮** in the workspace header (and bottom dock quick switcher) that navigates directly to `/settings`.
   - Zero `⌘K` triggers in ordinary user UI.
8. **Zero unnecessary explanatory prose**:
   - Strip all helper paragraphs, subtitles, marketing blurbs, and verbose tooltips — let hierarchy, spacing, icons, and live previews explain everything.
9. **Developer Mode (`devMode`, default `false`, persisted via AsyncStorage)**:
   - Quiet toggle tucked at the bottom of `/settings` AND at the bottom of Studio `收集设置`.
   - Hidden when `devMode === false`:
     - 服务器端点切换 (`serverBaseUrl` override)
     - 端到端加密（E2EE）、数据保留期、蜜罐反垃圾
     - Webhook (`HMAC-SHA256`)、Outbox 队列与投递日志
     - DSAR 导出 / 硬删除与私钥解密（**except** if a form already has `encryptedCount > 0`, still expose local decrypt so legacy encrypted submissions are never locked out）
     - AI 自定义 OpenAI API 端点
     - 属性检查器原始公式代码框、正则表达式 `pattern`、URL `prefillKey`
     - `hidden` 隐藏字段类型
     - 发布页 `iframe` 嵌入、`JS-SDK`、`UTM` 生成器
     - 原始 `sub_` UUID & `Stripe` 模拟收款卡
10. **Beginner-Friendly Property Inspector (`W15` redesign)**:
    - Replace code-style `{f_qty} * 99` / `round()` / `max()` raw inputs with an effortless two-tab sheet (`基础` / `规则`):
      - **基础**：题目标题、占位提示、必填开关、宽度（通栏 / 半宽）、选项增删排序（支持「允许其他」与选项配额）。
      - **规则（零代码可视化）**：
        - 文本类：常用格式一键胶囊（`不限` / `手机号` / `邮箱` / `网址` / `纯数字`）+ 字数挡位（`短 ≤20` / `中 ≤100` / `长 ≤500` / `自定义`）+ 报错提示。
        - 数字类：最小 / 最大步进器（`− / +`）。
        - **自动算价 / 计算（可视化积木）**：开关启用 → 选择 `来源字段`（数字/单选）→ 点选运算符（`×` / `+` / `−` / `÷`）→ 输入固定数值或选择另一字段 → 实时预览示例（如 `3 × 99 = 297`），自动双向解析/生成 `meta.calcFormula`（如 `{f_qty} * 99`）。
        - 附件类：类型大胶囊勾选（`PDF` / `图片` / `Word` / `表格` / `压缩包`）+ 大小挡位（`5 MB` / `10 MB` / `20 MB`）。
        - 评分 / NPS / 模拟收款：简洁步进器与分段切换。
      - Only when `devMode === true` reveal a collapsed `高级` row with raw formula text, regex `pattern`, and URL `prefillKey`.

## 2. Visual System — TP Frosted Ice-Blue Glass + Scheme B (`AI 悬浮中枢`)
- Match Web TP Form aesthetic with refined iOS 18–style tactile clarity:
  - Stage background: `#EEF3FA` (luminous cool alabaster with soft radial ice-blue wash)
  - Ceramic surface: `#FFFFFF` (hairline border `rgba(186,206,236,0.58)`, soft sapphire-tinted shadow)
  - Translucent frosted glass chrome: `rgba(255,255,255,0.84)` + subtle `BlurView` on native (static opacity — never animate blur intensity!)
  - Primary obsidian CTA: `#152036` (pressed `#0F172A`, crisp white text)
  - Accent sapphire: `#2563EB` / `#3B82F6`, soft wash `#EFF6FF`, ice border `#BFD3EE`
  - Ink hierarchy: `#121A2B` primary, `#475569` secondary, `#64748B` muted
  - Semantic status: published `#059669` / `#ECFDF5`, draft `#475569` / `#F1F5F9`, paused `#B45309` / `#FFFBEB`, danger `#DC2626` / `#FEF2F2`
  - Typography: system SF Pro / PingFang SC with `fontVariant: ['tabular-nums']` on all numbers/KPIs/counts.
  - Touch targets: every interactive button >= `44×44pt` (using `hitSlop` for small icons).
  - Motion rules (`animate-expo` + Reanimated 4):
    - Only animate `transform` and `opacity`.
    - Press feedback `scale: 0.97` (`110ms`), sheet spring `{ duration: 300, dampingRatio: 0.85 }`, drag snaps with velocity.
    - Respect `useReducedMotion()`.
    - Use `expo-haptics` sparingly at real semantic commits (`selectionAsync`, `impactAsync(Light)`), no-op safely on Web.

## 3. Scheme B Signature Chrome — Floating Capsule Dock
- **Workspace mode** (`/(app)/index`, `/templates`):
  - Bottom thumb-zone floating frosted capsule (`borderRadius: 32`, centered above safe area): inline quick `AI 助手` input or quick pills + **centered prominent `AiOrbAvatar` (`46pt`)** + primary `+` / `发送` obsidian circle.
  - Top bar: workspace title (left) + clean circular `搜索` button + circular `模板` button + circular **`设置` 齿轮按钮** (right, NO `⌘K`!).
- **Studio mode** (`/studio/[id]` and sub-views):
  - Leaves ~82% vertical canvas visible!
  - Top bar: `< 返回` + compact form title + auto-save pill (`已保存 vN` / `保存中` / `冲突`) + undo/redo buttons.
  - Bottom thumb-zone floating pill dock:
    `[ + 题型 ]  [ 视图 ⌄ ]  ( AiOrbAvatar )  [ 预览 ]  [ 发布 ]`
    - `视图 ⌄` opens a compact floating grid popover switching between: `编辑画布` / `外观与设置` / `条件逻辑` / `逻辑图谱` / `集成通知` / `数据洞察` / `答卷明细` (+ when `devMode`: `加密与隐私` / `投递队列`).

## 4. Complete Screen & Route Map (Scheme B — Full Feature Parity)
- `app/_layout.tsx` — `GestureHandlerRootView` + `SafeAreaProvider` + auth bootstrap + toast host
- `app/index.tsx` — redirects cleanly to `/(auth)/welcome` or `/(app)`
- `app/(auth)/welcome.tsx` — Asymmetric twin frosted hero cards (`welcome-hero-primary.png`, `welcome-hero-secondary.png`) + centered floating `AiOrbAvatar` (`lg`) + sample prompt pills + bottom twin capsules (`立即登录` / `创建账号`)
- `app/(auth)/login.tsx` — Clean email + password form + optional biometric quick login button (no server endpoint switcher!)
- `app/(auth)/register.tsx` — Clean empty-state signup (姓名 / 工作区 / 邮箱 / 密码 + 4-bar strength capsules; NO legacy form inheritance!)
- `app/(app)/index.tsx` — Scheme B Workspace: empty state (`empty-workspace.png`) OR horizontal KPI deck (`今日 / 收集中 / 总答卷`) + status pills + sort + **2-column cover card grid** + form actions floating sheet + floating AI Orb dock
- `app/(app)/search.tsx` — Instant search + folder pills filter + recent results
- `app/(app)/templates.tsx` — Built-in & custom template gallery (category filter pills + preview modal + one-tap `使用模板`)
- `app/(app)/trash.tsx` — Deleted forms with restore & permanent delete
- `app/(app)/settings.tsx` — Profile & workspace card + **`AI 助手` 状态瓷砖（带 `AiOrbAvatar`）** + offline cache card + Face ID toggle + 回收站 + 意见反馈 + quiet **`开发者模式` 开关** (when ON: expands server endpoint override input) + 退出登录
- `app/studio/[id]/index.tsx` — Document block editor canvas + page pills + field cards + inline move/duplicate/delete + undo/redo + `FieldPickerSheet` + simplified `InspectorSheet` + `PageOutlineSheet` + `AiAssistantSheet` (with diff card & revert & model picker) + 409 conflict modal + floating Studio Orb dock
- `app/studio/[id]/theme.tsx` — Appearance presets (color / cover / classic vs card / font / progress bar) & Collection Settings (open toggle, schedule, quota, dedup, password, custom slug, folder, redirect, quiet bottom `开发者模式` toggle)
- `app/studio/[id]/logic.tsx` — Conditional logic rules visual builder + toggleable SVG step flow map (`detectLogicCycles()` loop warning, zero `DAG` jargon)
- `app/studio/[id]/integrations.tsx` — WeCom / Feishu / DingTalk bots + email notification & auto-reply + Google Sheets mapping (+ when `devMode`: Webhook HMAC + Outbox DLQ / Delivery Logs + E2EE Security panel)
- `app/studio/[id]/publish.tsx` — Live WeChat formal card preview (square/wide toggle), title / badge preset pills / summary / 11 official JPG cover picker, QR code, `750×1200` vertical poster preview + save/native share, short & direct link copy, version history + rollback (+ when `devMode`: `iframe` / `JS-SDK` / `UTM`)
- `app/studio/[id]/analytics.tsx` — 7d/30d/all range, 5 KPI tiles, `AI 助手洞察` card (`POST /api/forms/:id/ai-insights`), daily SVG bar trend, step funnel, question breakdown, source & device share
- `app/studio/[id]/responses.tsx` — Response list (search + status filter + bulk delete + CSV export) + detail modal (receipt code, answers, status review, notes, attachment/signature preview) (+ when `devMode` or `encryptedCount > 0`: DSAR & local decrypt panel)
- `app/f/[id].tsx` — Public form renderer (classic pagination + single-question card mode, password gate, real-time `piping.ts` & `logicEngine.ts`, live formula auto-calculation, offline draft auto-save/restore, touch signature pad via `Gesture.Pan` + SVG, file/image upload, privacy consent, success receipt card with `success-celebration.png`, rating feedback widget)

## 5. Exact Backend API Contract (`server/routes/`)
- `GET /api/auth/status` → `{ hasAnyUser, legacyFormCount }`
- `GET /api/auth/me` → `{ user: AuthUser | null }`
- `POST /api/auth/register` (`X-Auth-Mode: bearer`) `{ email, password, name, workspaceName? }` → `{ user, claimedLegacyForms, token }`
- `POST /api/auth/login` (`X-Auth-Mode: bearer`) `{ email, password }` → `{ user, token }`
- `POST /api/auth/logout` → `{ ok: true }`
- `GET /api/forms?folder=&includeDeleted=1` (alias: `onlyDeleted=1`) → returns `FormSummary[]`; when `includeDeleted=1` or `onlyDeleted=1` is passed, returns **only** soft-deleted forms (fetch active and trash separately).
- **Self-hosted OTA (`v1.0.2+`, `expo-updates` Protocol v1)**: `GET /api/ota/manifest`, `GET /api/ota/assets/:channel/:runtimeVersion/:updateId/*`, and `GET /api/ota/status`. Pure JS/UI/asset updates ship via `pnpm run ota:publish -- -m "<note>"` (rollback via `pnpm run ota:rollback`; update native version metadata via `pnpm run ota:publish -- --native-only --native-version <ver>`).
- Sync exact pure-TS shared modules from `src/shared/` to `mobile/src/shared/` via `pnpm run sync:shared`: `brandCopy.ts`, `crypto.ts`, `logicEngine.ts`, `piping.ts`, `schema.ts`, `shareMeta.ts`, `submissionAnalytics.ts`, `templates.ts`.
- Read `src/core/api.ts` directly before editing `mobile/src/lib/api.ts` so every endpoint path, query param, header (`If-Unmodified-Since-Version`, `X-Form-Password`, `X-Auth-Mode: bearer`), and response shape matches 100%.

## 6. Generated & Shared Visual Assets (`mobile/assets/images/` & `mobile/assets/share/`)
- Generated by Codex (`gpt-6.2-sol`) in matching luminous frosted ice-blue glass & matte white porcelain (`#EEF3FA`, `#FFFFFF`, `#2563EB`), zero baked-in text:
  - `app-icon.png` (1024×1024)
  - `adaptive-icon.png` (1024×1024)
  - `splash-mark.png` (1024×1024)
  - `welcome-hero-primary.png`
  - `welcome-hero-secondary.png`
  - `empty-workspace.png`
  - `empty-responses.png`
  - `success-celebration.png`
- Synced from `public/brand/share/` into `mobile/assets/share/` via `pnpm run sync:shared`: all 11 official square thumbnails (`sq-*.jpg`, baseline JPEG `<= 32 KB`, `360×360`) **and** all 11 wide covers (`og-*.jpg`, `1200×630`) across `cube`, `arcade`, `gallery`, `checklist`, `dawn`, `desk`, `atrium`, `mist`, `orb`, `library`, `moon` for instant local preview in Publish & card covers.
