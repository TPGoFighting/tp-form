# TP Form

AI 驱动的在线表单平台，包含 **Web 全栈端**（React 19 + Vite + Express + `node:sqlite`）与 **Expo 移动端 App**（Scheme B · AI 悬浮中枢，Expo SDK 54 / React Native 0.81 / Expo Router）。

- **线上地址**：https://form.tpgofighting.top
- **App 下载（GitHub Releases）**：https://github.com/TPGoFighting/tp-form/releases/latest
- **项目规则与红线**：[AGENTS.md](AGENTS.md)

## 环境要求与配置

- **Node.js `>= 22.13`**（后端直接使用内置 `node:sqlite` 的 `DatabaseSync`，不依赖 `better-sqlite3`）
- **pnpm 10**（仓库根目录与 `mobile/` 各自维护独立的 `pnpm-lock.yaml`，互不共享 Workspace）
- **TypeScript 版本差异**：根目录使用 **TypeScript 7**（`typescript@^7.0.2`），`mobile/` 因 Expo SDK 54 / React Native 工具链约束使用 **TypeScript 5.9**（`~5.9.2`）
- **环境变量**：参考 [`.env.example`](.env.example) 复制为 `.env` 或 `.env.local`（加载优先级与 Vite 一致：`process.env` > `.env.local` > `.env`）

## 目录结构

```text
.
├── src/            # Web 前端源码与权威共享模块（src/shared/）
├── server/         # Express + node:sqlite 后端服务、AI 助手与自托管 OTA 路由
├── public/         # 静态资源与微信正式分享封面（11 套 sq-*.jpg + og-*.jpg）
├── mobile/         # 独立 Expo 移动端 App（独立 pnpm-lock.yaml，iOS / Android / Web）
├── scripts/        # guard.mjs、sync-shared.mjs、publish-ota.mjs
└── docs/           # 方案 B 架构规范与复盘（早期低保真线框已归档至 archive/expo-wireframes-2026-12-06）
```

> 历史低保真线框快照已打 Git Tag **`archive/expo-wireframes-2026-12-06`** 保存，需要回溯时可通过 `git show archive/expo-wireframes-2026-12-06:<path>` 查看。

## 常用命令

### Web 与全仓校验

```bash
pnpm install
pnpm dev              # 同时启动 Express API 与 Vite 前端
pnpm run guard        # 快速静态红线门禁（文案、AppSwitch、微信缩略图、OTA/CI 校验）
pnpm run sync:shared  # 同步 src/shared/ 与 public/brand/share/ 到 mobile/（--check 仅校验漂移）
pnpm test             # 运行 Vitest 单测
pnpm build            # TypeScript 校验 + 生产构建
pnpm run check        # 提交/发布前完整门禁（guard + test + build + mobile typecheck）
```

### 移动端（Expo）

```bash
cd mobile
pnpm install
pnpm start            # 启动 Expo Dev Server
pnpm web              # 浏览器预览
pnpm ios              # iOS 模拟器
pnpm android          # Android 模拟器 / 真机
```

## Web ↔ Mobile 模块与路由映射

| 功能模块 | Web 组件 / 模块 (`src/`) | Mobile 路由 / 组件 (`mobile/`) |
| --- | --- | --- |
| 认证登录 / 注册 | `components/auth/AuthPage.tsx` | `app/(auth)/welcome.tsx` · `login.tsx` · `register.tsx` |
| 工作区 & 回收站 | `components/workspace/WorkspaceDashboard.tsx` | `app/(app)/index.tsx` · `search.tsx` · `trash.tsx` |
| 模板库 | `components/workspace/TemplateGalleryModal.tsx` | `app/(app)/templates.tsx` |
| 设置与开发者模式 | `components/TopBar.tsx` / `CommandPalette.tsx` | `app/(app)/settings.tsx` |
| 表单画布编辑器 | `components/studio/DocumentEditor.tsx` | `app/studio/[id]/index.tsx` |
| 属性检查器 | `components/studio/ContextualInspectorDrawer.tsx` | `src/components/InspectorSheet.tsx` |
| 外观主题与收集设置 | `components/studio/ThemeSettingsDrawer.tsx` | `app/studio/[id]/theme.tsx` |
| 条件逻辑与流程 | `components/LogicView.tsx` | `app/studio/[id]/logic.tsx` |
| 集成、通知与安全 | `components/IntegrationsView.tsx` | `app/studio/[id]/integrations.tsx` |
| 发布与微信分享卡片 | `components/PublishModal.tsx` | `app/studio/[id]/publish.tsx` |
| 数据洞察与答卷明细 | `components/DataAnalyticsView.tsx` | `app/studio/[id]/analytics.tsx` · `responses.tsx` |
| AI 助手 | `components/AiFormDrawer.tsx` | `src/components/AiAssistantSheet.tsx` · `AiOrbAvatar.tsx` |
| 公开填表页 | `components/FormRenderer.tsx` (`/f/:id`) | `app/f/[id].tsx` |
| API 客户端 | `core/api.ts` | `src/lib/api.ts` |
| 共享纯 TS 引擎 | `src/shared/*.ts`（权威源） | `mobile/src/shared/*.ts`（由 `sync:shared` 同步） |

## 移动端 OTA 与发布构建

- **纯 JS / UI / 文案 / 资源热更新（Expo Updates Protocol v1，自托管于 `/api/ota/*`）**：
  ```bash
  pnpm run ota:publish -- -m "更新说明"                          # 导出并发布 iOS + Android 热更新
  pnpm run ota:publish -- --platform android --dry-run          # 本地构建校验但不上传
  pnpm run ota:rollback -- -m "回滚至内置包"                     # 下发 rollBackToEmbedded 指令
  pnpm run ota:publish -- --native-only --native-version 1.0.2  # 仅更新原生版本提示 release.json
  ```
- **原生安装包发布**：仅在新增/变更原生模块时提升 `runtimeVersion`，推送 `v*` Tag（如 `v1.0.2`）触发 `.github/workflows/release.yml` 构建并上传至 GitHub Release：
  - `TP-Form-<tag>-android.apk` — Android 独立 Release 安装包
  - `TP-Form-<tag>-ios-unsigned.ipa` — iOS 未签名包（支持 AltStore / SideStore / 自签）
  - `TP-Form-<tag>-web-dist.tar.gz` — Web 前端生产构建包
