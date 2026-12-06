/* TP Form Expo Mobile Wireframes — Shared Registry (36 screens × 3 schemes = 108 drafts) */
window.WF_GROUPS = [
  { id: 'all', label: '全部页面', count: 36 },
  { id: 'auth', label: '01 启动与认证', count: 4 },
  { id: 'workspace', label: '02 工作台与发现', count: 6 },
  { id: 'editor', label: '03 表单编辑器', count: 7 },
  { id: 'ai', label: '04 Antigravity AI', count: 4 },
  { id: 'theme-logic', label: '05 外观设置与逻辑', count: 4 },
  { id: 'integrate-pub', label: '06 集成安全与发布', count: 4 },
  { id: 'analytics', label: '07 数据与答卷', count: 4 },
  { id: 'public', label: '08 公开填表与反馈', count: 3 },
];

window.WF_SCHEMES = {
  A: {
    id: 'A',
    code: 'SCHEME A',
    name: '经典底栏文档流',
    en: 'Classic Tab & Sheet',
    tagline: 'iOS 原生 4-Tab 稳态导航 + Tally 单列白纸文档流 + 标准半屏 Bottom Sheet',
    nav: '底部固定 4-Tab（工作台 / 模板 / 数据 / 我的）+ 顶栏大标题 & 4 段二级 Tab',
    editor: '顶部返回/标题/发布 + 居中单列卡片画布 + 右侧边缘停靠 Orb + 底部 Sheet 检查器',
    hero: '居中对称 16:9 纯白白模卡片 + 上方居中图标白模',
    density: '宽松呼吸感 · 单列卡片 · 44pt+ 触控目标',
    modal: '标准底部拉起 Bottom Sheet（顶部居中把手）',
    audience: '零学习成本、首次上手最稳妥，最符合大众移动 App 直觉',
    pros: ['导航位置固定可预期，回退路径清晰', '长表单编辑与阅读节奏最接近 Tally', 'iOS / Android 双端原生组件适配成本最低'],
    tradeoffs: ['底部 4-Tab 常驻占用 84pt 纵向高度', '高频切 AI 或命令需要多一次点击'],
    recommended: true,
  },
  B: {
    id: 'B',
    code: 'SCHEME B',
    name: 'AI 悬浮中枢',
    en: 'Floating AI Hub & Deck',
    tagline: '底部拇指区悬浮药丸 Dock + 居中白模 Orb 指挥入口 + 横向卡片栈 & 网格视图',
    nav: '去传统底栏；底部悬浮药丸 Dock（指令输入 / 居中 Orb / 模块胶囊切换）',
    editor: '极简顶栏释放 82% 画布 + 底部双层拇指工具条（+ 题型 / ⌘ / AI 语音输入）',
    hero: '非对称底部偏置双卡白模 + 居中圆形悬浮 Orb 白模',
    density: '中等节奏 · 2 列网格卡片 + 横向滑动 KPI Deck',
    modal: '居中悬浮卡片弹窗 + 拇指区双列 Grid Action Sheet',
    audience: '重度依赖 Antigravity AI 建表改表、偏好单手大屏拇指操作的用户',
    pros: ['核心动作全部下沉至底部 38% 拇指热区', 'Antigravity AI 成为一级常驻能力而非隐藏抽屉', '画布垂直可视面积最大'],
    tradeoffs: ['首次进入需短暂适应无底栏导航', '2 列卡片对超长中文表单标题截断更敏感'],
    recommended: false,
  },
  C: {
    id: 'C',
    code: 'SCHEME C',
    name: '极简编辑台',
    en: 'Editorial Rail & Peek',
    tagline: '瑞士网格高密度排版 + 顶部横向文字轨道 Rail + 右侧露边侧滑 Peek Drawer',
    nav: '顶部横向滚动文字 Rail + 左上抽屉菜单 + 44px 极薄底部上下文迷你条',
    editor: '顶部双行紧凑工具栏 + 左侧 28px 页码/题序标尺轨 + 满幅线条分隔文档流',
    hero: '左文右图 4:3 编排白模 / 顶部通栏出血 21:9 建筑白模条',
    density: '高信息密度 · 表格线分隔行 · 等宽数字右对齐',
    modal: '右侧 82% 宽「露边侧滑抽屉」，保留左侧 18% 画布上下文对照',
    audience: '高频管理数十份表单与大量答卷、追求信息密度与专业编辑效率的重度创作者',
    pros: ['同屏可见表单数与答卷行数提升 ~60%', '编辑字段属性时左侧仍可对照画布实时变化', '线条网格骨架最克制、极少视觉噪音'],
    tradeoffs: ['顶部 Rail 对大屏单手拇指不够友好', '高密度信息在入门用户眼里略显工具化'],
    recommended: false,
  },
};

window.WF_SCREENS = [
  // Group 1: Auth (4)
  { id: 'W01', group: 'auth', title: '启动与首次引导', route: '/(auth)/welcome', hero: '品牌立体白模主视觉', primaryAction: '立即登录 / 创建账号', api: 'GET /api/auth/status' },
  { id: 'W02', group: 'auth', title: '账号登录', route: '/(auth)/login', hero: '邮箱密码表单 + 生物识别', primaryAction: '登录工作台', api: 'POST /api/auth/login' },
  { id: 'W03', group: 'auth', title: '创建账号与存量继承', route: '/(auth)/register', hero: '注册表单 + 继承存量提示条', primaryAction: '创建并继承表单', api: 'POST /api/auth/register' },
  { id: 'W04', group: 'auth', title: '账号与工作区设置', route: '/(tabs)/profile', hero: '工作区身份卡 + 服务器状态', primaryAction: '切换工作区 / 退出登录', api: 'GET /api/auth/me, POST /logout' },

  // Group 2: Workspace (6)
  { id: 'W05', group: 'workspace', title: '工作台首页', route: '/(tabs)/index', hero: 'AI 一句话建表白模卡 + 表单列表', primaryAction: '发送 AI 建表 / 新建空白', api: 'GET /api/forms' },
  { id: 'W06', group: 'workspace', title: '文件夹与全局搜索', route: '/workspace/search', hero: '实时搜索栏 + 文件夹分组', primaryAction: '按文件夹/关键词筛选', api: 'GET /api/forms?folder=' },
  { id: 'W07', group: 'workspace', title: '表单卡片操作菜单', route: 'Sheet: FormActions', hero: '表单摘要 + 7 项快捷动作', primaryAction: '编辑 / 数据 / 复制 / 分享', api: 'POST /duplicate, DELETE /forms/:id' },
  { id: 'W08', group: 'workspace', title: '模板库画廊', route: '/(tabs)/templates', hero: '分类筛选 + 模板白模封面', primaryAction: '一键套用模板', api: 'GET/POST/DELETE /api/templates' },
  { id: 'W09', group: 'workspace', title: '回收站管理', route: '/workspace/trash', hero: '软删除列表 + 彻底销毁确认', primaryAction: '恢复表单 / 永久清空', api: 'GET ?includeDeleted=1, POST /restore, DELETE /purge' },
  { id: 'W10', group: 'workspace', title: '全局命令面板 (⌘K)', route: 'Modal: CommandPalette', hero: '触控指令搜索 + 最近访问', primaryAction: '直达任意表单/动作', api: 'Client Router + Store', devOnly: true },

  // Group 3: Editor (7)
  { id: 'W11', group: 'editor', title: '编辑器画布 · 空态', route: '/studio/[id] (empty)', hero: '白模封面 + 标题内联 + 插入引导', primaryAction: '插入首题 / AI 生成', api: 'GET /api/forms/:id' },
  { id: 'W12', group: 'editor', title: '编辑器画布 · 多题拖拽', route: '/studio/[id] (edit)', hero: '可拖拽字段块文档流', primaryAction: '长按排序 / 点选编辑 / 保存', api: 'PUT /api/forms/:id (乐观锁)' },
  { id: 'W13', group: 'editor', title: '字段插入面板 (21 类)', route: 'Sheet: SlashPicker', hero: '5 分组 21 题型网格/列表', primaryAction: '搜索并插入题型', api: 'fieldRegistry (21 plugins)' },
  { id: 'W14', group: 'editor', title: '属性检查器 · 基础与选项', route: 'Sheet: InspectorCore', hero: '题型切换 + @变量 + 选项配额', primaryAction: '修改标题/必填/选项分值', api: 'PUT /api/forms/:id' },
  { id: 'W15', group: 'editor', title: '属性检查器 · 校验与计算', route: 'Sheet: InspectorRules', hero: '长度/范围/正则 + calcFormula', primaryAction: '配置公式与 prefillKey', api: 'PUT /api/forms/:id' },
  { id: 'W16', group: 'editor', title: '分页管理与大纲', route: 'Sheet: PageOutline', hero: '多步骤页树状大纲', primaryAction: '新增/拆分/重命名/跳转页', api: 'PUT /api/forms/:id' },
  { id: 'W17', group: 'editor', title: '试填预览与 409 冲突', route: 'Modal: Preview & Conflict', hero: '表单实时预览 + 冲突对比弹窗', primaryAction: '刷新合并 / 强行覆盖', api: 'If-Unmodified-Since-Version (409)' },

  // Group 4: Antigravity AI (4)
  { id: 'W18', group: 'ai', title: 'AI 助手 · 空态与推荐', route: 'Sheet/Screen: AiEmpty', hero: '白模眨眼 Orb + 4 场景卡', primaryAction: '点选模板词 / 输入需求', api: 'GET /api/ai/status' },
  { id: 'W19', group: 'ai', title: 'AI 实时流式思考链', route: 'Sheet/Screen: AiStream', hero: '可折叠思考时间轴 + Markdown 流', primaryAction: '观察进度 / 停止生成', api: 'POST /api/ai/stream-form (SSE)' },
  { id: 'W20', group: 'ai', title: 'AI 变更卡片与撤回', route: 'Sheet/Screen: AiDiff', hero: '+/~/- 变更胶囊 + 引擎徽章', primaryAction: '撤回本次改动 / 应用变更', api: 'POST /api/ai/stream-form' },
  { id: 'W21', group: 'ai', title: 'AI 模型路由与行内生成', route: 'Sheet: AiModels & Inline', hero: '5 Antigravity 模型 + 行内插入条', primaryAction: '切模型 / 自动应用开关', api: 'GET /ai/status, POST /stream-form' },

  // Group 5: Theme, Settings & Logic (4)
  { id: 'W22', group: 'theme-logic', title: '外观主题与封面上传', route: 'Sheet: ThemeStudio', hero: '6 预设主题 + 12 白模封面', primaryAction: '切主题 / 相册上传封面', api: 'POST /api/forms/:id/assets' },
  { id: 'W23', group: 'theme-logic', title: '收集设置与门禁', route: 'Sheet: CollectionSettings', hero: '开关/定时/配额/去重/密码/短链', primaryAction: '保存收集与访问限制', api: 'PUT /api/forms/:id' },
  { id: 'W24', group: 'theme-logic', title: '条件逻辑规则列表', route: '/studio/[id]/logic', hero: 'DAG 无环状态 + IF/THEN 规则卡', primaryAction: '新建/编辑/启停规则', api: 'detectLogicCycles + PUT' },
  { id: 'W25', group: 'theme-logic', title: '步骤流转图谱 (DAG)', route: '/studio/[id]/logic-map', hero: '可缩放步骤节点连线画布', primaryAction: '双指缩放 / 点击节点跳转', api: 'Schema logicRules DAG' },

  // Group 6: Integrations, Security & Publish (4)
  { id: 'W26', group: 'integrate-pub', title: '端到端加密与隐私', route: '/studio/[id]/security', hero: 'RSA-OAEP 密钥卡 + 指纹', primaryAction: '生成密钥 / 导出私钥备份', api: 'WebCrypto / expo-crypto + PUT', devOnly: true },
  { id: 'W27', group: 'integrate-pub', title: 'Webhook、机器人与表格', route: '/studio/[id]/integrations', hero: 'Webhook + 群机器人 + Sheets', primaryAction: '测试推送 (SSRF 校验)', api: 'POST /webhooks/test' },
  { id: 'W28', group: 'integrate-pub', title: 'Outbox 队列与投递日志', route: '/studio/[id]/deliveries', hero: '待投递/死信计数 + 投递日志', primaryAction: '重试 Outbox / 重放投递', api: 'GET /outbox, /deliveries, POST /retry, /replay', devOnly: true },
  { id: 'W29', group: 'integrate-pub', title: '发布、微信卡片与海报', route: 'Modal: Publish & Poster', hero: '微信方图/宽图 + QR + 750×1200 海报', primaryAction: '发布 / 同步卡片 / 分享海报', api: 'POST /publish, GET /versions, POST /rollback' },

  // Group 7: Analytics & Responses (4)
  { id: 'W30', group: 'analytics', title: '数据汇总与 AI 洞察', route: '/studio/[id]/analytics', hero: 'Antigravity 洞察 + KPI + 趋势/漏斗', primaryAction: '生成 AI 答卷洞察', api: 'GET /analytics, POST /ai-insights' },
  { id: 'W31', group: 'analytics', title: '答卷明细与批量操作', route: '/studio/[id]/responses', hero: '筛选胶囊 + 搜索 + 批量勾选', primaryAction: '批量删除 / 导出 CSV', api: 'GET /submissions?paged=1, POST /bulk-delete' },
  { id: 'W32', group: 'analytics', title: '答卷详情与审核工作流', route: '/studio/[id]/responses/[subId]', hero: '审核状态切换 + 备注 + 附件/签名', primaryAction: '更新状态 / 保存备注 / 下载附件', api: 'PATCH /submissions/:subId, GET /uploads/:id' },
  { id: 'W33', group: 'analytics', title: 'DSAR 合规与私钥解密', route: 'Sheet: DsarAndDecrypt', hero: '邮箱/回执检索 + 私钥 JSON 导入', primaryAction: '导出 / 硬删除 / 本地解密', api: 'GET/DELETE /dsar, local decrypt', devOnly: true },

  // Group 8: Public Form & Feedback (3)
  { id: 'W34', group: 'public', title: '公开填表 · 经典分页', route: '/f/[id] (classic)', hero: '白模封面 + 管道引用 + 上传 + 签名', primaryAction: '填写并提交表单', api: 'GET /public/forms/:id, POST /uploads, /submissions' },
  { id: 'W35', group: 'public', title: '公开填表 · 单题与密码锁', route: '/f/[id] (card / gate)', hero: '密码门禁 + 单题聚焦大卡片', primaryAction: '解锁 / 下一题 / 提交', api: 'X-Form-Password + POST /submissions' },
  { id: 'W36', group: 'public', title: '回执、二次修改与反馈', route: '/f/[id]?edit= & Feedback', hero: '成功白模徽章 + 回执码 + 反馈卡', primaryAction: '修改已提交 / 提交产品反馈', api: 'GET/PUT /public/.../submissions/:subId, POST /feedback' },
];

window.WF_DRAWERS = window.WF_DRAWERS || {};
