# TP Form 三天复盘报告（2026-12-04 ～ 2026-12-06）

> **数据来源**：本会话完整记录（`2,696` 步、`6` 次上下文压缩快照）、`git log`（`31aaaaa`..`46629c2`）、GitHub Actions 6 次 `Release Web & Mobile App` 运行记录。

## 1. 量化总览

| 指标 | 数值 | 说明 |
| --- | --- | --- |
| 跨度 | 3 天 | `2026-12-04 19:58` → `2026-12-06 23:06`（`+08:00`） |
| 用户指令 | 35 条 | 其中 **6 条**直接反馈线上 Bug / 丑陋 / 不可用 / 缺 OTA |
| 工具调用 | 1,620+ | `read_file` 604、`run_command` 438、`edit_file` 188、`write_file` 144、`invoke_subagent` 27、`codex exec` 17 |
| 命令非零退出 | **43 次**（9.8%） | 其中约 18 次为测试/环境脚本问题，约 11 次为真实 E2E 暴露的 Bug，其余为构建/CI/类型问题 |
| 后台超时告警 | **16 次** | 11 次为长耗时 `codex exec`（300–600s），3 次为 CI/ADB 等待，2 次为真实挂起（`verify-v3-e2e`、`uiautomator`） |
| 被取消的任务 | **8 次** | 含 1 次挂起 30 分钟的 `android-apk` CI Job、1 次卡死 180s 的 `uiautomator` 脚本、1 次未启动的 `5556` 等待 |
| GitHub Actions 成功率 | **3 / 6（50%）** | 3 次失败/取消合计浪费约 **54 分 19 秒** CI 时长（`14m48s` + `30m08s` + `9m23s`） |
| 高频返工文件（Top 6） | `AiFormDrawer.tsx` **16×**、`AgentOrb.tsx` **12×**、`TopBar.tsx` **10×**、`FormRenderer.tsx` **10×**、`App.tsx` **10×**、`DataAnalyticsView.tsx` **9×** | `server/index.ts` 与 `src/core/api.ts` 各 **8×**，`.github/workflows/release.yml` **6×** |

---

## 2. 六大共性根因（Root Causes）

### <a id="rc-1"></a>RC-1｜静态编译通过 ≠ 真实运行可用（跨层契约与运行时边界未测）
- **典型事故**：
  1. **P0 自动保存 `400 无效的表单内容`**（2026-12-06）：并行 Batch 重构后 `src/core/api.ts` 将 `...init` 写在 `headers:` 之后，传入 `If-Unmodified-Since-Version` 时直接覆盖 `Content-Type: application/json`。`tsc` 与单测全绿，但用户实测报错。
  2. **移动端工作台显示 `0` 表单**（2026-12-06）：`workspaceStore.ts` 按字面猜测传 `?includeDeleted=1` 期望拿「全部表单」，实际 `server/routes/forms.ts` 仅返回**已删除**记录。
  3. **AI 侧栏静默失败**（2026-12-05）：Nginx 提前断开长 SSE 连接，`streamFormWithAI()` 把 EOF 当成正常结束且服务端缺心跳。
  4. **微信分享卡片编辑不生效**（2026-12-06）：`PublishModal` 只更新草稿 `schema_json`，而 SSR 爬虫读取 `published_schema_json`。
  5. **CORS 漏 `X-File-Name` / LLM 返回对象数组 `options` / `consent.meta.text` 字段漂移**。
  6. **OTA 协议差点被博客误导（已读源码拦截）** + **Express `res.send(string)` 给 `multipart/mixed` 追加 `; charset=utf-8`**（线上 `curl -si` 拦截）。
- **深层原因**：依赖 `tsc` + 隔离单测代替真实 HTTP/SSE/SQLite 冒烟；调用方凭命名直觉或二手文档写代码，而非先读实现源码。
- **固化对策**：`AGENTS.md` §3 + `scripts/guard.mjs`（`fetch-headers-order`、`ota-and-ci`）+ `tp-verify-and-ship` Skill。

### <a id="rc-2"></a>RC-2｜用「代理环境」代替「目标环境」的平台盲区
- **典型事故**：
  1. **首次 Android 真机 APK 暴露 14 个 P0/P1**（2026-12-06）：前期仅在 Expo Web `390×844` 截图验收，导致 Android Fabric 专属缺陷全部漏网——`<Text>` 胶囊纵向拉高至 `108–113px`、原生 `<Switch>` 显示青绿 `#008275`、顶栏单行受控 `<TextInput>` 挂载自动左裁切、低 `opacity` 双重衰减导致对比度仅 `1.62:1`。
  2. **微信分享真机空白占位符**（2026-12-05）：本地 OG 预览正常，但发到微信时 `og:image` 为 `272–371 KB` PNG 且 6/11 张 `sq-*.jpg` 超出微信 `32 KB` 限制。
  3. **Web 顶栏 `1440px` 竖排换行**（2026-12-06）：`sm:grid-cols-[1fr_minmax(0,22rem)_1fr]` 挤压右侧列宽，导致 `下载 App` 与 `模板库` 折行成竖排。
  4. **Metro Web 缓存显示旧版本号 `v1.0.0`**（2026-12-06）：`ExponentConstants.web.js` 命中本地旧缓存，容易误判。
- **深层原因**：在最便宜的代理环境拿到视觉绿灯就宣布完成，没有把目标渲染器的硬约束（字节上限、控件包装、多断点高度断言）纳入验收。
- **固化对策**：`AGENTS.md` §4 + `scripts/guard.mjs`（`rn-app-switch`、`wechat-thumbs`）+ `tp-verify-and-ship` 多断点 DOM 高度断言与真机 APK 清单。

### <a id="rc-3"></a>RC-3｜产品红线与 UI 规范靠「对话记忆」而非「可执行门禁」
- **典型事故**：
  1. 跨 6 次上下文压缩、27 个子 Agent、17 次 Codex 任务，每次新 Agent 都会重新引入被禁文案/入口：`Antigravity`、`DAG`、`⌘K`、服务器端点切换器、辅助说明文字、遗留表单继承卡片——导致 Web、96/108 张 SVG 线框图与 Mobile 反复返工清理。
  2. `PublishModal.tsx` 资产路径拼写错 `/brand/frosted/sq-cube.jpg`（正确路径为 `/brand/share/sq-cube.jpg`）。
  3. 核心 UI 文件（`AiFormDrawer.tsx` 16×、`AgentOrb.tsx` 12×、`TopBar.tsx` 10×）历经多次风格推翻（黑白 → 磨砂 → Tally 极简 → 21st.dev Orb → Apple HIG），缺乏统一的仓库级约束文档。
- **深层原因**：仓库根目录原本**没有 `AGENTS.md`**，也没有自动扫描脚本，约束停留在会被压缩截断的聊天上下文里。
- **固化对策**：新增仓库级 `AGENTS.md` §2 + `scripts/guard.mjs`（`mobile-copy`、`web-copy`、`brand-assets`），并接入 `pnpm run check` 与 CI。

### <a id="rc-4"></a>RC-4｜发布基线能力后置 & CI「半截修复」
- **典型事故**：
  1. **`v1.0.0` / `v1.0.1` 未预埋 `expo-updates`**，用户要求给旧版 OTA 更新时只能再发 `v1.0.2` 要求覆盖重装一次。
  2. **Run `47643993599`（`v1.0.0`，`14m48s`，失败）**：`android-actions/setup-android@v3` 在 GitHub runner 强制 Node 24 下崩溃。
  3. **Run `47644455746`（`v1.0.0`，`24m01s`）**：默认打包 4 个 ABI，APK 臃肿至 `93.6 MB`（切 `arm64-v8a` 后降至 `40.7–44.1 MB`）。
  4. **Run `47656915679`（`v1.0.2`，`30m08s`，取消）**：所有原生模块 6m40s 即编译完成，但并行 `lintVitalAnalyzeRelease` 在默认 `-Xmx2g` 下 OOM 并挂起 worker 22 分钟。
  5. **Run `47660096372`（`v1.0.2`，`9m23s`，失败）**：修复时只排除了子任务 `lintVitalAnalyzeRelease` / `lintVitalReportRelease`，漏掉父任务 `:app:lintVitalRelease` 触发 `WorkValidationException`，白白多等 9 分多钟。
- **深层原因**：移动端首发缺少基线清单（OTA / ABI / 签名 / 堆内存）；修改耗时 10 分钟的 CI 任务时未先核对 Gradle 任务依赖图。
- **固化对策**：`AGENTS.md` §5 + `scripts/guard.mjs`（`mobile-ota-config`、`ota-and-ci`）+ `tp-verify-and-ship` §2 决策树。

### <a id="rc-5"></a>RC-5｜验证脚本缺少确定性等待、超时与资源隔离
- **典型事故**：
  1. `uiautomator dump` 因 `AiOrbAvatar` 持续 Reanimated 眨眼动画卡死 `180s`（Python `subprocess.check_output` 无 `timeout=`）。
  2. `verify-v3-e2e.mjs` 打印 `ALL_BROWSER_E2E_PASSED` 后因未杀 detached 子进程组挂起；`otaServer.test.ts` 首次因 HTTP keep-alive 拖慢至 `3072ms`（加 `closeAllConnections()` 后降至 `60ms`）。
  3. 至少 4 次未等渲染/解码就截图导致假阳性：`cube-prism.webp` 误报破图、`hero-checklist.webp` / `tp-orb.webp` 未解码、`11-analytics.png` 还在转圈、`03-register.png` / `android-v102-launch1.png` 截成 `24 KB` 启动屏。
  4. 与外部并行会话（`TransPaper`）共享 `emulator-5554`，导致 5 张截图被抢占覆盖、弹出 ANR 对话框、以及 2 次重复启动同一 AVD 失败。
- **深层原因**：每次临时手写一次性脚本，重复丢掉 `timeout`、图片解码等待、进程清理与设备焦点检查。
- **固化对策**：`AGENTS.md` §6 + `.agents/skills/tp-verify-and-ship/SKILL.md` §3–§4。

### <a id="rc-6"></a>RC-6｜易变环境事实在上下文压缩后反复踩坑
- **典型事故**：`better-sqlite3`（实际 `node:sqlite`）、`ssh tp` 内 `curl https://` hairpin NAT 失败、`raw.githubusercontent.com` 被墙、`import('playwright')` 不存在、`zsh` 下 `which` 污染 stdout 与 `*:E` 未加引号、`node -e` 缺 `--input-type=module`、Git 首次提交缺少 `user.email`、`codex exec --full-auto` 已移除。
- **深层原因**：机器与项目环境事实没有持久化到仓库规则文件。
- **固化对策**：`AGENTS.md` §1。

---

## 3. 已落地的预防资产（规则 / 自动化 / Skill）

| 类型 | 路径 | 覆盖根因 | 触发方式 |
| --- | --- | --- | --- |
| **项目规则** | [AGENTS.md](../AGENTS.md) | RC-1 ～ RC-6 | Antigravity & Codex 进入仓库自动加载 |
| **自动化门禁** | [scripts/guard.mjs](../scripts/guard.mjs) | RC-1 / RC-2 / RC-3 / RC-4 | `pnpm run guard`、`pnpm run check`、GitHub Actions `release.yml` |
| **项目 Skill** | [.agents/skills/tp-verify-and-ship/SKILL.md](../.agents/skills/tp-verify-and-ship/SKILL.md) | RC-1 / RC-2 / RC-4 / RC-5 | 部署、OTA、发版、CDP/Android 验证与多 Agent 委派时按需加载 |

---

## 4. 维护与复验触发器（Cause-Aware Decay）

| 规则组 | 衰减类型 / 频率 | 复验触发条件 |
| --- | --- | --- |
| `AGENTS.md` §1（本机 Chrome 路径、CN 网络、VPS 端口） | `reality` / `medium` | 换机、升级 Playwright Chromium、变更 nginx/PM2 配置时 |
| `AGENTS.md` §2（产品文案红线、开发者模式边界） | `decision` / `slow` | 用户明确调整产品定位或公开功能范围时 |
| `AGENTS.md` §3–§4（`expo-updates` 协议、Android Fabric 怪癖） | `dependency` / `medium` | 升级 Expo SDK / React Native / `expo-updates` 主版本时 |
| `AGENTS.md` §5（Android CI Gradle 标志、Node 24 runner） | `dependency` / `medium` | 升级 AGP / Gradle / GitHub Actions runner 镜像时 |
| `scripts/guard.mjs` 阈值（微信 `32 KB`、`AppSwitch`） | `reality` / `slow` | 微信分享规范变更或新增平台控件封装时 |
