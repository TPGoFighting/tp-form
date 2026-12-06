# TP Form

AI 驱动的在线表单平台，包含 **Web 全栈端**（React 19 + Vite + Express + SQLite）与 **Expo 移动端 App**（Scheme B · AI 悬浮中枢，Expo SDK 54 / React Native 0.81 / Expo Router）。

- **线上地址**：https://form.tpgofighting.top
- **App 下载（GitHub Releases）**：https://github.com/TPGoFighting/tp-form/releases/latest

## 目录结构

```text
.
├── src/            # Web 前端源码（编辑器、逻辑、发布、数据洞察、公开填表）
├── server/         # Express + node:sqlite 后端服务与 AI 助手路由
├── public/         # 静态资源与微信正式分享封面（11 套 sq/og JPG）
├── mobile/         # Expo 移动端 App 源码（iOS / Android / Web）
└── docs/           # 方案 B 架构规范与低保真线框评审板
```

## 快速启动

### Web 端

```bash
pnpm install
pnpm dev            # 同时启动 Express API 与 Vite 前端
pnpm test           # 运行 Vitest 单测
pnpm build          # TypeScript 校验 + 生产构建
```

### 移动端（Expo）

```bash
cd mobile
pnpm install
pnpm start          # 启动 Expo Dev Server
pnpm web            # 浏览器预览
pnpm ios            # iOS 模拟器
pnpm android        # Android 模拟器 / 真机
```

## 发布构建

推送 `v*` Tag（如 `v1.0.0`）将自动触发 `.github/workflows/release.yml` 构建并上传以下产物至对应 GitHub Release：

- `TP-Form-<tag>-android.apk` — Android 独立 Release 安装包
- `TP-Form-<tag>-ios-unsigned.ipa` — iOS 未签名包（支持 AltStore / SideStore / 自签）
- `TP-Form-<tag>-web-dist.tar.gz` — Web 前端生产构建包
