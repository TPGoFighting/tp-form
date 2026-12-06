/* TP Form Expo Wireframes — Part 2: W13–W24 × 3 Schemes (36 unique 390×844 drafts) */
(function () {
  const K = window.WF_KIT;
  const D = (window.WF_DRAWERS = window.WF_DRAWERS || {});

  /* === Shared Muted Editor Canvas Backgrounds (behind Sheets / FloatModals / PeekDrawers) === */
  function bgEditorA() {
    return (
      K.chromeA({
        back: true,
        title: 'Kepler 黑客松',
        studioTab: 0,
        rightBtn: '发布',
        rightSolid: true,
      }) +
      K.clayBox(16, 146, 358, 72, '封面白模', { rx: 12, shape: 'arch' }) +
      K.txt(20, 244, 'Kepler 黑客松 2026 报名表', { size: 15, weight: 800, fill: '#333' }) +
      K.skel(20, 254, 210, 6, '#E5E5E5') +
      K.rect(16, 276, 358, 76, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
      K.txt(30, 298, '01 姓名 *', { size: 11, weight: 600, fill: '#555' }) +
      K.rect(30, 308, 330, 30, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 7 }) +
      K.rect(16, 364, 358, 108, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1.2, rx: 12 }) +
      K.txt(30, 386, '02 参赛方向 *', { size: 11, weight: 700, fill: '#1A1A1A' }) +
      K.radio(32, 400, 'Agent', true) +
      K.radio(32, 422, '多模态', false) +
      K.radio(32, 444, '基础设施', false)
    );
  }

  function bgEditorB() {
    return (
      K.chromeB({
        back: true,
        title: 'Kepler 黑客松',
        statusPill: '已保存 v12',
        dock: false,
      }) +
      K.clayBox(16, 98, 224, 54, '白模封面', { rx: 12, shape: 'cards' }) +
      K.clayBox(248, 98, 126, 54, '徽章', { rx: 12, shape: 'cube' }) +
      K.rect(16, 164, 358, 76, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 }) +
      K.txt(30, 186, '01 姓名 · 单行文本', { size: 10.5, weight: 600, fill: '#555' }) +
      K.skel(30, 198, 280, 18, '#EFEFEF') +
      K.rect(16, 252, 174, 88, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 }) +
      K.txt(28, 274, '02 参赛方向', { size: 10, weight: 700, fill: '#333' }) +
      K.skel(28, 288, 120, 8, '#E5E5E5') +
      K.skel(28, 304, 96, 8, '#E5E5E5') +
      K.rect(200, 252, 174, 88, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 }) +
      K.txt(212, 274, '03 作品集', { size: 10, weight: 700, fill: '#333' }) +
      K.skel(212, 288, 110, 8, '#E5E5E5')
    );
  }

  function bgEditorC(opts = {}) {
    const activeTick = opts.activeIdx ?? 2;
    const diffBars = opts.diffBars || false;
    const insertLine = opts.insertLine || false;
    let body =
      K.chromeC({
        back: true,
        title: 'KEPLER 2026',
        meta: 'v12',
        rail: ['编辑', '逻辑', '集成', '数据'],
        railActive: 0,
        ruler: true,
        rulerLabels: ['P1', '01', '02', '03', '04', 'P2', '05', '06'],
        miniBar: false,
      }) +
      // Left-edge sliver visible outside peekDrawer (x = 28..68)
      K.rect(34, 130, 32, 34, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 2 }) +
      K.txt(38, 151, '封面', { size: 8, fill: '#888', mono: true }) +
      K.txt(34, 184, 'Kepler', { size: 9.5, weight: 700, fill: '#333' }) +
      K.line(28, 198, 70, 198, { stroke: '#E5E5E5' });

    const rows = [
      { y: 210, lbl: '姓名', h: 52 },
      { y: 274, lbl: '邮箱', h: 52 },
      { y: 338, lbl: '方向', h: 66 },
      { y: 416, lbl: '人数', h: 52 },
      { y: 488, lbl: 'P2', h: 24, page: true },
      { y: 524, lbl: '微信', h: 52, plus: true },
      { y: 588, lbl: '作品', h: 52, plus: true },
    ];
    rows.forEach((r, idx) => {
      if (r.page) {
        body += K.rect(28, r.y, 40, r.h, { fill: '#EFEFEF', stroke: 'none' });
        body += K.txt(35, r.y + 15, '── P2', { size: 8, weight: 700, fill: '#1A1A1A', mono: true });
      } else {
        const isAct = idx === activeTick;
        body += K.rect(32, r.y, 38, r.h, {
          fill: isAct ? '#F2F2F2' : '#FFFFFF',
          stroke: isAct ? '#1A1A1A' : '#D4D4D4',
          sw: isAct ? 1.2 : 0.8,
          rx: 2,
        });
        if (isAct) body += K.rect(28, r.y, 3.5, r.h, { fill: '#1A1A1A', stroke: 'none' });
        if (diffBars && r.plus) {
          body += K.rect(29, r.y + 4, 2.5, r.h - 8, { fill: '#1A1A1A', stroke: 'none' });
          body += K.txt(36, r.y + 14, '+', { size: 9, weight: 800, fill: '#1A1A1A', mono: true });
        }
        body += K.txt(36, r.y + 26, r.lbl, { size: 8.5, fill: '#333', weight: isAct ? 700 : 400 });
        body += K.skel(36, r.y + 34, 26, 6, '#E5E5E5');
      }
    });
    if (insertLine) {
      body += K.line(28, 409, 68, 409, { stroke: '#1A1A1A', sw: 1.8, dash: '3 2' });
      body += K.circle(32, 409, 3, { fill: '#1A1A1A', stroke: '#1A1A1A' });
    }
    if (opts.shimmer) {
      body += `<rect x="31" y="520" width="36" height="122" fill="url(#wf-hatch)" opacity="0.55"/>`;
    }
    return body;
  }

  /* Compact reusable chip tag with exact measured width */
  function tag(x, y, w, h, label, opts = {}) {
    const { dark = false, dash = '', rx = 4, size = 8.5, mono = false, fill, fg } = opts;
    return (
      K.rect(x, y, w, h, {
        fill: fill ?? (dark ? '#1A1A1A' : '#F4F4F4'),
        stroke: dark ? '#1A1A1A' : '#BFBFBF',
        sw: 0.9,
        rx,
        dash,
      }) +
      K.txt(x + w / 2, y + h / 2 + size * 0.34, label, {
        size,
        weight: dark ? 600 : 500,
        fill: fg ?? (dark ? '#FFFFFF' : '#262626'),
        anchor: 'middle',
        mono,
      })
    );
  }

  /* Helper to draw crisp grouped tile grid inside W13 */
  function tileGrid(x, y, w, cols, items, cellH = 30, gap = 6, rx = 8, size = 10) {
    const cw = (w - gap * (cols - 1)) / cols;
    let out = '';
    items.forEach((item, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const bx = x + c * (cw + gap);
      const by = y + r * (cellH + gap);
      const isStr = typeof item === 'string';
      const lbl = isStr ? item : item.l;
      const sym = isStr ? '' : item.s;
      const act = !isStr && item.act;
      out += K.rect(bx, by, cw, cellH, {
        fill: act ? '#1A1A1A' : '#FFFFFF',
        stroke: act ? '#1A1A1A' : '#D4D4D4',
        rx,
      });
      if (sym) {
        out += K.txt(bx + 9, by + cellH / 2 + 3.2, sym, {
          size: 8.5,
          mono: true,
          fill: act ? '#D4D4D4' : '#777',
          weight: 600,
        });
        out += K.txt(bx + 26, by + cellH / 2 + 3.4, lbl, {
          size,
          fill: act ? '#FFFFFF' : '#1A1A1A',
          weight: act ? 600 : 500,
        });
      } else {
        out += K.txt(bx + cw / 2, by + cellH / 2 + 3.4, lbl, {
          size,
          fill: act ? '#FFFFFF' : '#1A1A1A',
          anchor: 'middle',
          weight: act ? 600 : 500,
        });
      }
    });
    return out;
  }

  /* ============================================================================
   * W13 — 字段插入面板 (Sheet: SlashPicker) · 5 分组 21 类题型 + 行内 AI
   * ============================================================================ */
  D.W13 = {
    A(uid) {
      const sheetBody =
        // Search box
        K.input(16, 198, 358, '', '/ 搜索题型', { h: 36, icon: 'search', rx: 10, fill: '#F7F7F7', right: '21 类' }) +
        // Group 1: AI 魔法
        K.txt(18, 252, 'AI 魔法 · 1', { size: 10, weight: 700, fill: '#555' }) +
        K.rect(16, 258, 358, 42, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, dash: '4 2.5', rx: 12 }) +
        K.clayOrb(38, 279, 13) +
        K.txt(60, 283, '行内 AI', { size: 12, weight: 700 }) +
        tag(318, 269, 44, 20, '/ai', { mono: true, rx: 10, dark: true }) +
        // Group 2: 基础输入 (6)
        K.txt(18, 318, '基础输入 · 6', { size: 10, weight: 700, fill: '#555' }) +
        K.rect(16, 324, 358, 82, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        tileGrid(24, 332, 342, 3, [
          { s: 'Aa', l: '单行' }, { s: '≡', l: '多行' }, { s: '@', l: '邮箱' },
          { s: '☏', l: '手机' }, { s: '↗', l: '网址' }, { s: '#', l: '数字' },
        ], 30, 6, 8, 10) +
        // Group 3: 选择评分 (5)
        K.txt(18, 424, '选择评分 · 5', { size: 10, weight: 700, fill: '#555' }) +
        K.rect(16, 430, 358, 82, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        tileGrid(24, 438, 342, 3, [
          { s: '◉', l: '单选', act: true }, { s: '☑', l: '多选' }, { s: '⌄', l: '下拉' },
          { s: '★', l: '星级' }, { s: '10', l: 'NPS' },
        ], 30, 6, 8, 10) +
        // Group 4: 文档结构 (4 — 隐藏字段归开发者模式)
        K.txt(18, 530, '文档结构 · 4', { size: 10, weight: 700, fill: '#555' }) +
        K.rect(16, 536, 358, 82, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        tileGrid(24, 544, 342, 2, [
          { s: '¶', l: '段落' }, { s: 'H1', l: '标题' },
          { s: '—', l: '分隔线' }, { s: '⎵', l: '分页' },
        ], 30, 6, 8, 10) +
        // Group 5: 高级收款 (6)
        K.txt(18, 636, '高级收款 · 6', { size: 10, weight: 700, fill: '#555' }) +
        K.rect(16, 642, 358, 82, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        tileGrid(24, 650, 342, 3, [
          { s: '◷', l: '日期' }, { s: '◔', l: '时间' }, { s: '📎', l: '附件' },
          { s: '✎', l: '签名' }, { s: '§', l: 'GDPR' }, { s: '¥', l: '模拟收款' },
        ], 30, 6, 8, 9.5) +
        // Recently used quick strip
        K.line(16, 742, 374, 742, { stroke: '#E5E5E5' }) +
        K.txt(18, 761, '最近常用', { size: 9.5, fill: '#777' }) +
        K.pill(68, 747, 50, 22, '单行', false) +
        K.pill(124, 747, 50, 22, '单选', false) +
        K.pill(180, 747, 50, 22, '附件', false) +
        K.pill(236, 747, 62, 22, '✦ 行内AI', false) +
        K.btn(16, 780, 358, 36, '插入 · 单选', 'solid', 10);

      const body = bgEditorA() + K.sheet(140, '插入字段', sheetBody);
      const notes =
        K.note('L', 1, 165, ['半屏 Sheet 遮罩', '保留上方画布'], 24, 140, { ring: [0, 50, 390, 90] }) +
        K.note('L', 2, 575, ['5 组单列卡片', '隐藏字段归 DEV'], 18, 575, { ring: [16, 536, 358, 82] }) +
        K.note('R', 3, 275, ['AI 魔法置顶', '斜杠 /ai 直达'], 372, 279, { ring: [16, 258, 358, 42] }) +
        K.note('R', 4, 680, ['高级与模拟收款', '点选即插底部'], 372, 682, { ring: [16, 642, 358, 82] });
      return K.frame(uid, body, notes, { aria: 'W13 方案A 字段插入面板' });
    },

    B(uid) {
      // Scheme B: Floating modal with 2-column paired group cards + inverted bottom thumb search
      const mBody =
        // AI 魔法 span-2 featured card
        K.rect(28, 198, 334, 48, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 14 }) +
        K.clayOrb(54, 222, 15) +
        K.txt(78, 226, '行内 AI', { size: 12, weight: 700, fill: '#FFFFFF' }) +
        K.pill(302, 211, 48, 22, '唤起', false) +
        // Row 1: 2-col groups (基础输入 | 选择评分)
        K.rect(28, 258, 162, 154, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(38, 276, '基础输入', { size: 10, weight: 700 }) +
        K.txt(180, 276, '06', { size: 8.5, fill: '#888', anchor: 'end', mono: true }) +
        tileGrid(36, 286, 146, 2, ['单行', '多行', '邮箱', '手机', '网址', '数字'], 34, 6, 8, 9.5) +

        K.rect(200, 258, 162, 154, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(210, 276, '选择评分', { size: 10, weight: 700 }) +
        K.txt(352, 276, '05', { size: 8.5, fill: '#888', anchor: 'end', mono: true }) +
        tileGrid(208, 286, 146, 2, [{ l: '单选', act: true }, '多选', '下拉', '星级', 'NPS'], 34, 6, 8, 9.5) +

        // Row 2: 2-col groups (文档结构 | 高级收款)
        K.rect(28, 424, 162, 154, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(38, 442, '文档结构', { size: 10, weight: 700 }) +
        K.txt(180, 442, '04', { size: 8.5, fill: '#888', anchor: 'end', mono: true }) +
        tileGrid(36, 452, 146, 2, ['段落', '标题', '分隔线', '分页'], 54, 6, 8, 9.5) +

        K.rect(200, 424, 162, 154, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(210, 442, '高级收款', { size: 10, weight: 700 }) +
        K.txt(352, 442, '06', { size: 8.5, fill: '#888', anchor: 'end', mono: true }) +
        tileGrid(208, 452, 146, 2, ['日期', '时间', '附件', '签名', 'GDPR', '模拟收款'], 34, 6, 8, 9) +

        // Quick group filter pills in thumb reach
        K.pill(28, 592, 48, 24, '全部', true) +
        K.pill(81, 592, 42, 24, 'AI', false) +
        K.pill(128, 592, 52, 24, '基础', false) +
        K.pill(185, 592, 52, 24, '选择', false) +
        K.pill(242, 592, 52, 24, '结构', false) +
        K.pill(299, 592, 62, 24, '高级收款', false) +

        // Inverted bottom search box right above Dock
        K.line(14, 628, 376, 628, { stroke: '#E5E5E5' }) +
        K.input(28, 646, 334, '', '/ 搜索题型', { h: 40, icon: 'search', rx: 20, focused: true });

      const body =
        bgEditorB() +
        K.floatModal(144, 574, '插入题型', mBody) +
        K.chromeB({ top: false, dockMode: 'studio' });

      const notes =
        K.note('L', 1, 220, ['居中悬浮弹窗', 'AI 魔法黑底高亮'], 28, 222, { ring: [28, 198, 334, 48] }) +
        K.note('L', 2, 505, ['双列四象限分组', '隐藏字段归 DEV'], 28, 500, { ring: [28, 258, 334, 320] }) +
        K.note('R', 3, 566, ['搜索框下沉底部', '单手拇指易触达'], 362, 666, { ring: [28, 646, 334, 40] }) +
        K.note('R', 4, 746, ['悬浮胶囊 Dock', '始终保持常驻'], 374, 776);
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W13 方案B 字段插入面板' });
    },

    C(uid) {
      // Scheme C: Swiss right-side 82% Peek Drawer (dx=68) with slash-command table
      const groups = [
        { title: '01 AI 魔法', items: [['/ai', '行内 AI · 生成题目']] },
        {
          title: '02 基础输入 (6)',
          items: [
            ['/text', '单行'], ['/area', '多行'],
            ['/mail', '邮箱'], ['/tel', '手机'],
            ['/url', '网址'], ['/num', '数字'],
          ],
        },
        {
          title: '03 选择评分 (5)',
          items: [
            ['/radio', '单选'], ['/check', '多选'],
            ['/sel', '下拉'], ['/star', '星级'],
            ['/nps', 'NPS'],
          ],
        },
        {
          title: '04 文档结构 (4)',
          items: [
            ['/p', '段落'], ['/h', '标题'],
            ['/hr', '分隔线'], ['/page', '分页'],
          ],
        },
        {
          title: '05 高级收款 (6)',
          items: [
            ['/date', '日期'], ['/time', '时间'],
            ['/file', '附件'], ['/sig', '签名'],
            ['/gdpr', 'GDPR'], ['/pay', '模拟收款'],
          ],
        },
      ];

      let dBody = K.input(84, 96, 292, '', '/ 搜索题型', {
        h: 32, icon: 'search', rx: 2, mono: true, focused: true, right: 'ESC',
      });

      let cy = 142;
      groups.forEach((g, gi) => {
        dBody += K.rect(84, cy, 292, 20, { fill: '#F4F4F4', stroke: 'none' });
        dBody += K.line(84, cy, 376, cy, { stroke: '#1A1A1A', sw: 0.9 });
        dBody += K.txt(90, cy + 13.5, g.title, { size: 9, weight: 700, mono: true, fill: '#262626' });
        cy += 22;
        if (gi === 0) {
          dBody += K.rect(84, cy, 292, 30, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1, dash: '3 2', rx: 2 });
          dBody += K.txt(92, cy + 19, '/ai', { size: 9.5, mono: true, weight: 700 });
          dBody += K.txt(126, cy + 19, '✦ 行内 AI', { size: 10.5, weight: 600 });
          dBody += K.txt(368, cy + 19, '↵', { size: 10, mono: true, anchor: 'end', fill: '#555' });
          cy += 38;
        } else {
          const cw = 146;
          for (let i = 0; i < g.items.length; i += 2) {
            const left = g.items[i];
            const right = g.items[i + 1];
            const isSel = left[0] === '/pay' || (right && right[0] === '/pay');
            // Left cell
            dBody += K.txt(90, cy + 17, left[0], { size: 8.5, mono: true, fill: '#777' });
            dBody += K.txt(138, cy + 17, left[1], { size: 10, weight: 500, fill: '#1A1A1A' });
            dBody += K.line(84 + cw, cy + 3, 84 + cw, cy + 23, { stroke: '#E5E5E5' });
            if (right) {
              if (right[0] === '/pay') {
                dBody += K.rect(84 + cw + 1, cy, cw - 1, 26, { fill: '#1A1A1A', stroke: 'none' });
                dBody += K.txt(90 + cw, cy + 17, right[0], { size: 8.5, mono: true, fill: '#D4D4D4' });
                dBody += K.txt(138 + cw, cy + 17, right[1], { size: 10, weight: 600, fill: '#FFFFFF' });
              } else {
                dBody += K.txt(90 + cw, cy + 17, right[0], { size: 8.5, mono: true, fill: '#777' });
                dBody += K.txt(138 + cw, cy + 17, right[1], { size: 10, weight: 500, fill: '#1A1A1A' });
              }
            }
            dBody += K.line(84, cy + 26, 376, cy + 26, { stroke: isSel ? '#1A1A1A' : '#E5E5E5' });
            cy += 26;
          }
          cy += 10;
        }
      });

      // Bottom inspector preview bar
      dBody +=
        K.rect(84, 720, 292, 48, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1, rx: 2 }) +
        K.txt(94, 740, '/pay · 模拟收款', { size: 9.5, weight: 700, mono: true }) +
        K.txt(94, 757, 'P1 · 03 方向后', { size: 8.5, fill: '#777', mono: true }) +
        K.btn(84, 780, 292, 34, '↵ 插入 模拟收款', 'solid', 3);

      const body =
        bgEditorC({ activeIdx: 2, insertLine: true }) +
        K.peekDrawer('/ INSERT · 21', dBody, { dx: 68 });

      const notes =
        K.note('L', 1, 210, ['保留左 18% 画布', '对照页码与题序'], 34, 210, { ring: [0, 86, 68, 690] }) +
        K.note('L', 2, 412, ['虚线标记落点', '明确插在 03 后'], 48, 409) +
        K.note('R', 3, 280, ['等宽斜杠指令表', '隐藏字段归 DEV'], 376, 280, { ring: [84, 202, 292, 100] }) +
        K.note('R', 4, 744, ['底部落点预览', '一键回车确认'], 376, 744, { ring: [84, 720, 292, 48] });
      return K.frame(uid, body, notes, { aria: 'W13 方案C 字段插入面板' });
    },
  };

  /* ============================================================================
   * W14 — 属性检查器 · 基础与选项 (Sheet: InspectorCore)
   * ============================================================================ */
  D.W14 = {
    A(uid) {
      const optRow = (y, name, quota, score) =>
        K.rect(24, y, 342, 38, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 8 }) +
        K.ico(30, y + 11, 15, 'grip') +
        K.txt(50, y + 23, name, { size: 11, weight: 500 }) +
        K.rect(198, y + 7, 54, 24, { fill: '#F7F7F7', stroke: '#CFCFCF', rx: 5 }) +
        K.txt(225, y + 22.5, quota, { size: 9.5, mono: true, anchor: 'middle', fill: '#333' }) +
        K.rect(258, y + 7, 50, 24, { fill: '#F7F7F7', stroke: '#CFCFCF', rx: 5 }) +
        K.txt(283, y + 22.5, score, { size: 9.5, mono: true, anchor: 'middle', fill: '#333' }) +
        K.ico(326, y + 11, 14, 'trash');

      const sBody =
        K.seg(16, 186, 358, 30, ['基础与选项', '校验与计算'], 0, 9) +
        // Type switcher pills
        K.txt(18, 234, '题型切换', { size: 10, weight: 700, fill: '#555' }) +
        K.pill(16, 242, 56, 25, '◉ 单选', true) +
        K.pill(78, 242, 56, 25, '☑ 多选', false) +
        K.pill(140, 242, 56, 25, '⌄ 下拉', false) +
        K.pill(202, 242, 56, 25, '★ 星级', false) +
        K.pill(264, 242, 52, 25, 'NPS', false) +
        // Label & description
        K.input(16, 278, 358, '题目标题', '', { value: '请选择你的参赛方向', h: 36, req: true, focused: true }) +
        K.input(16, 340, 358, '题目说明', '', { value: 'Hi {{f_name}}，可按团队主攻方向选择', h: 34 }) +
        // @变量插入 chip bar
        K.txt(18, 410, '@变量插入', { size: 9.5, weight: 600, fill: '#555' }) +
        K.pill(76, 396, 86, 22, '{{f_name}}', false) +
        K.pill(168, 396, 82, 22, '{{f_role}}', false) +
        K.pill(256, 396, 78, 22, '{{f_team}}', false) +
        // Width & Required row
        K.rect(16, 430, 358, 46, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(28, 457, '宽度', { size: 10.5, weight: 600 }) +
        K.seg(62, 439, 128, 28, ['全行', '半行'], 0, 7) +
        K.line(212, 440, 212, 466, { stroke: '#E5E5E5' }) +
        K.txt(232, 457, '必填项', { size: 10.5, weight: 600 }) +
        K.toggle(324, 443, true) +
        // Options card with quota & score columns
        K.rect(16, 490, 358, 272, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(28, 511, '选项列表', { size: 10.5, weight: 700 }) +
        K.txt(225, 511, '配额', { size: 9, fill: '#777', anchor: 'middle' }) +
        K.txt(283, 511, '分值', { size: 9, fill: '#777', anchor: 'middle' }) +
        optRow(520, 'Agent', '80', '+10') +
        optRow(564, '多模态', '60', '+10') +
        optRow(608, '基础设施', '60', '+5') +
        K.btn(24, 656, 342, 34, '+ 添加选项', 'dashed', 8) +
        K.line(24, 704, 366, 704, { stroke: '#E5E5E5' }) +
        K.txt(28, 734, '允许其他项', { size: 11, weight: 500 }) +
        K.toggle(324, 720, true) +
        // Bottom Save
        K.btn(16, 778, 358, 38, '保存', 'solid', 10);

      const body = bgEditorA() + K.sheet(128, '属性检查器', sBody, { right: '完成' });
      const notes =
        K.note('L', 1, 252, ['保留数据原地', '快速切换题型'], 16, 254, { ring: [16, 240, 304, 30] }) +
        K.note('L', 2, 585, ['拖拽把手排序', '同步改配额分值'], 24, 583, { ring: [16, 490, 358, 162] }) +
        K.note('R', 3, 405, ['点按插入管道', '引用前序变量'], 334, 407, { ring: [74, 394, 262, 26] }) +
        K.note('R', 4, 730, ['支持允许其他项', '自动生成输入框'], 360, 730);
      return K.frame(uid, body, notes, { aria: 'W14 方案A 属性检查器基础' });
    },

    B(uid) {
      // Scheme B: Floating modal with 2-col layout controls + option mini-cards
      const mOpt = (y, name, quota, score) =>
        K.rect(28, y, 334, 42, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 }) +
        K.ico(36, y + 13, 15, 'grip') +
        K.txt(56, y + 25, name, { size: 11, weight: 600 }) +
        tag(172, y + 10, 66, 22, `配额 ${quota}`, { mono: true, rx: 11 }) +
        tag(244, y + 10, 56, 22, `分 ${score}`, { mono: true, rx: 11 }) +
        K.ico(336, y + 14, 14, 'trash');

      const mBody =
        // Horizontal deck switcher for field types
        K.pill(28, 194, 58, 26, '单选', true) +
        K.pill(92, 194, 58, 26, '多选', false) +
        K.pill(156, 194, 58, 26, '下拉', false) +
        K.pill(220, 194, 58, 26, '星级', false) +
        K.pill(284, 194, 58, 26, 'NPS', false) +
        K.txt(354, 211, '→', { size: 10, fill: '#999' }) +
        // Inputs inside unified white card
        K.input(28, 232, 334, '标题 *', '', { value: '请选择你的参赛方向', h: 34, rx: 10 }) +
        K.input(28, 290, 334, '说明', '', { value: '{{f_name}} · 主攻方向', h: 32, rx: 10 }) +
        // @变量 floating bar
        K.rect(28, 346, 334, 30, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 15 }) +
        K.txt(42, 365, '@', { size: 11, weight: 800, mono: true }) +
        K.pill(58, 350, 82, 22, '{{f_name}}', false) +
        K.pill(146, 350, 78, 22, '{{f_role}}', false) +
        K.pill(230, 350, 58, 22, '+ 更多', false) +
        // 2-col side-by-side Width | Required
        K.rect(28, 388, 184, 54, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(38, 405, '字段宽度', { size: 9, fill: '#666' }) +
        K.seg(36, 411, 168, 25, ['全行', '半行'], 1, 7) +
        K.rect(222, 388, 140, 54, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(234, 419, '设为必填', { size: 10.5, weight: 600 }) +
        K.toggle(316, 405, true) +
        // Options
        K.txt(30, 462, '选项 · 配额 · 评分', { size: 10, weight: 700, fill: '#444' }) +
        K.txt(360, 462, '3 项', { size: 9, mono: true, anchor: 'end', fill: '#777' }) +
        mOpt(470, 'Agent', '80', '+10') +
        mOpt(518, '多模态', '60', '+10') +
        mOpt(566, '基础设施', '60', '+5') +
        // Bottom thumb action grid inside modal
        K.btn(28, 622, 162, 36, '+ 添加选项', 'dashed', 12) +
        K.rect(200, 622, 162, 36, { fill: '#F4F4F4', stroke: '#BFBFBF', rx: 12 }) +
        K.txt(214, 644, '允许其他项', { size: 10.5, weight: 500 }) +
        K.toggle(316, 630, true) +
        // Tab switcher pill at very bottom
        K.seg(28, 672, 334, 34, ['基础与选项', '校验与计算'], 0, 17);

      const body =
        bgEditorB() +
        K.floatModal(140, 582, '编辑 · 参赛方向', mBody) +
        K.chromeB({ top: false, dockMode: 'studio' });

      const notes =
        K.note('L', 1, 206, ['横向滑动题型轨', '单手快速切换'], 28, 207) +
        K.note('L', 2, 415, ['双列并排属性卡', '宽度与必填同屏'], 28, 415, { ring: [28, 388, 334, 54] }) +
        K.note('R', 3, 535, ['选项自带胶囊', '内联配额与分值'], 362, 539, { ring: [170, 518, 134, 42] }) +
        K.note('R', 4, 688, ['分页 Tab 下沉', '方便拇指切校验'], 362, 689, { ring: [28, 672, 334, 34] });
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W14 方案B 属性检查器基础' });
    },

    C(uid) {
      // Scheme C: Peek drawer with Swiss monospace table matrix for options
      const tRow = (y, name, quota, score) =>
        K.ico(86, y + 10, 14, 'grip') +
        K.txt(106, y + 21, name, { size: 10.5, weight: 500 }) +
        K.line(214, y + 4, 214, y + 30, { stroke: '#E5E5E5' }) +
        K.txt(244, y + 21, quota, { size: 9.5, mono: true, anchor: 'middle' }) +
        K.line(274, y + 4, 274, y + 30, { stroke: '#E5E5E5' }) +
        K.txt(304, y + 21, score, { size: 9.5, mono: true, anchor: 'middle' }) +
        K.line(334, y + 4, 334, y + 30, { stroke: '#E5E5E5' }) +
        K.ico(350, y + 10, 13, 'trash') +
        K.line(84, y + 34, 376, y + 34, { stroke: '#E5E5E5' });

      const dBody =
        // Sub-rail inside drawer
        K.rect(68, 84, 322, 30, { fill: '#FAFAFA', stroke: 'none' }) +
        K.txt(116, 103, '基础与选项', { size: 10, weight: 700, anchor: 'middle' }) +
        K.line(86, 113, 146, 113, { stroke: '#1A1A1A', sw: 2 }) +
        K.txt(198, 103, '校验与计算', { size: 10, fill: '#777', anchor: 'middle' }) +
        K.txt(272, 103, '关联逻辑', { size: 10, fill: '#777', anchor: 'middle' }) +
        K.line(68, 114, 390, 114, { stroke: '#D4D4D4' }) +
        // TYPE
        K.txt(84, 134, 'TYPE', { size: 8.5, mono: true, fill: '#777', weight: 700 }) +
        tag(84, 142, 48, 22, '单选', { dark: true, rx: 2 }) +
        tag(138, 142, 48, 22, '多选', { rx: 2 }) +
        tag(192, 142, 48, 22, '下拉', { rx: 2 }) +
        tag(246, 142, 48, 22, '星级', { rx: 2 }) +
        tag(300, 142, 44, 22, 'NPS', { rx: 2 }) +
        K.line(84, 174, 376, 174, { stroke: '#E5E5E5' }) +
        // LABEL / DESC
        K.input(84, 184, 292, 'LABEL · 题目标题', '', { value: '请选择你的参赛方向', h: 32, rx: 2, req: true }) +
        K.input(84, 244, 292, 'DESC · 说明', '', { value: 'Hi {{f_name}}', h: 30, rx: 2 }) +
        // @变量插入
        K.txt(84, 312, 'PIPING @', { size: 8.5, mono: true, fill: '#777', weight: 700 }) +
        tag(138, 298, 76, 20, '{{f_name}}', { mono: true, rx: 2 }) +
        tag(220, 298, 74, 20, '{{f_role}}', { mono: true, rx: 2 }) +
        tag(300, 298, 56, 20, '+ 变量', { rx: 2, dash: '3 2' }) +
        K.line(84, 328, 376, 328, { stroke: '#E5E5E5' }) +
        // Key-value rows: WIDTH, REQUIRED
        K.txt(84, 354, 'WIDTH', { size: 9, mono: true, fill: '#555', weight: 700 }) +
        K.txt(136, 354, '栅格宽度', { size: 10.5 }) +
        K.seg(246, 338, 130, 24, ['全行', '半行'], 0, 2) +
        K.line(84, 370, 376, 370, { stroke: '#E5E5E5' }) +
        K.txt(84, 396, 'REQ', { size: 9, mono: true, fill: '#555', weight: 700 }) +
        K.txt(136, 396, '必填校验', { size: 10.5 }) +
        K.toggle(340, 381, true) +
        K.line(84, 412, 376, 412, { stroke: '#1A1A1A', sw: 1 }) +
        // Tabular Options Matrix
        K.rect(84, 413, 292, 24, { fill: '#F4F4F4', stroke: 'none' }) +
        K.txt(106, 429, 'OPTIONS (3)', { size: 8.5, mono: true, weight: 700 }) +
        K.txt(244, 429, 'QUOTA', { size: 8.5, mono: true, anchor: 'middle', fill: '#555' }) +
        K.txt(304, 429, 'SCORE', { size: 8.5, mono: true, anchor: 'middle', fill: '#555' }) +
        K.txt(356, 429, 'DEL', { size: 8, mono: true, anchor: 'middle', fill: '#777' }) +
        K.line(84, 437, 376, 437, { stroke: '#BFBFBF' }) +
        tRow(437, 'Agent', '80', '+10') +
        tRow(471, '多模态', '60', '+10') +
        tRow(505, '基础设施', '60', '+5') +
        // Add option hairline button
        K.btn(84, 550, 292, 30, '+ 添加选项', 'dashed', 2) +
        // Allow other row
        K.line(84, 594, 376, 594, { stroke: '#E5E5E5' }) +
        K.txt(84, 620, 'OTHER', { size: 9, mono: true, fill: '#555', weight: 700 }) +
        K.txt(136, 620, '允许其他项', { size: 10.5 }) +
        K.toggle(340, 605, true) +
        K.line(84, 636, 376, 636, { stroke: '#E5E5E5' }) +
        // Summary meta
        K.rect(84, 654, 292, 44, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 2 }) +
        K.txt(94, 672, 'f_track · 配额 200', { size: 8.5, mono: true, fill: '#555' }) +
        K.txt(94, 688, 'R1 · 方向 = 设计', { size: 9, fill: '#333', mono: true }) +
        // Bottom sharp actions
        K.btn(84, 778, 138, 34, '复制字段', 'outline', 2) +
        K.btn(232, 778, 144, 34, '应用保存', 'solid', 2);

      const body =
        bgEditorC({ activeIdx: 2 }) +
        K.peekDrawer('PROPS · f_track', dBody, { dx: 68, right: 'RADIO' });

      const notes =
        K.note('L', 1, 366, ['左画布高亮 03', '实时对照改动'], 34, 368, { ring: [28, 336, 40, 70] }) +
        K.note('L', 2, 620, ['允许其他项开关', '表格行高密度'], 84, 616) +
        K.note('R', 3, 152, ['直角等宽标签', '快速切 5 类选择'], 376, 153) +
        K.note('R', 4, 485, ['配额与分值列', '电子表格风排版'], 376, 485, { ring: [84, 412, 292, 128] });
      return K.frame(uid, body, notes, { aria: 'W14 方案C 属性检查器基础' });
    },
  };

  /* ============================================================================
   * W15 — 属性检查器 · 校验与计算 (Sheet: InspectorRules)
   * ============================================================================ */
  D.W15 = {
    A(uid) {
      const sBody =
        K.seg(16, 182, 358, 30, ['基础与选项', '校验与计算'], 1, 9) +
        // Card 1: Length & Value Range
        K.rect(16, 228, 358, 96, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(28, 248, '长度与数值范围', { size: 10.5, weight: 700 }) +
        K.input(28, 258, 78, '最短', '', { value: '2', h: 30, mono: true, rx: 6 }) +
        K.input(114, 258, 78, '最长', '', { value: '40', h: 30, mono: true, rx: 6 }) +
        K.input(200, 258, 76, '最小', '', { value: '1', h: 30, mono: true, rx: 6 }) +
        K.input(284, 258, 76, '最大', '', { value: '50', h: 30, mono: true, rx: 6 }) +
        // Card 2: Custom error message (regex hidden in Developer Mode)
        K.rect(16, 340, 358, 78, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(28, 361, '报错提示', { size: 10.5, weight: 700 }) +
        K.input(28, 372, 332, '', '', { value: '请输入 3–16 位字母或数字', h: 34, rx: 6 }) +
        // Card 3: Formula editor
        K.rect(16, 434, 358, 128, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 12 }) +
        K.txt(28, 455, '计算公式', { size: 10.5, weight: 700 }) +
        tag(294, 441, 66, 19, '= 198', { mono: true, rx: 9, dark: true }) +
        K.rect(28, 468, 332, 42, { fill: '#F7F7F7', stroke: '#1A1A1A', rx: 8 }) +
        K.txt(40, 493, '{f_qty} * 99', { size: 12, mono: true, weight: 700 }) +
        K.rect(132, 481, 2, 16, { fill: '#1A1A1A', stroke: 'none' }) +
        K.txt(28, 532, '函数', { size: 9, fill: '#777' }) +
        K.pill(62, 518, 54, 23, 'round', false) +
        K.pill(122, 518, 46, 23, 'max', false) +
        K.pill(174, 518, 38, 23, 'if', false) +
        K.pill(218, 518, 46, 23, 'min', false) +
        K.pill(270, 518, 68, 23, '{f_qty}', false) +
        // Card 4: File Upload restrictions (prefillKey hidden in Developer Mode)
        K.rect(16, 578, 358, 76, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(28, 599, '附件上传限制', { size: 10.5, weight: 700 }) +
        K.pill(28, 612, 52, 24, '.pdf', true) +
        K.pill(86, 612, 52, 24, '.png', true) +
        K.pill(144, 612, 52, 24, '.zip', true) +
        K.pill(202, 612, 52, 24, '.fig', false) +
        K.rect(270, 610, 90, 28, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 7 }) +
        K.txt(315, 628, '10 MB', { size: 9.5, mono: true, anchor: 'middle', weight: 600 }) +

        K.btn(16, 780, 358, 36, '保存', 'solid', 10);

      const body = bgEditorA() + K.sheet(124, '校验与计算', sBody, { right: '完成' });
      const notes =
        K.note('L', 1, 274, ['长度与数值范围', '支持上下限'], 16, 274, { ring: [16, 228, 358, 96] }) +
        K.note('L', 2, 498, ['自动计算公式', '点芯片快速补全'], 16, 498, { ring: [16, 434, 358, 128] }) +
        K.note('R', 3, 378, ['正则与预填键', '藏于开发者模式'], 374, 378) +
        K.note('R', 4, 616, ['附件格式与上限', '支持 MB 限制'], 374, 616, { ring: [16, 578, 358, 76] });
      return K.frame(uid, body, notes, { aria: 'W15 方案A 校验与计算' });
    },

    B(uid) {
      // Scheme B: Formula Sandbox hero + 2-column numeric cards + bottom rule chips
      const mBody =
        // Highlighted Formula Sandbox card at top
        K.rect(28, 198, 334, 126, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 16 }) +
        K.txt(42, 220, '计算公式', { size: 9.5, fill: '#BDBDBD', weight: 600 }) +
        K.pill(296, 206, 54, 20, '= 198', false) +
        K.rect(40, 232, 310, 42, { fill: '#262626', stroke: '#555', rx: 10 }) +
        K.txt(54, 258, '{f_qty} * 99', { size: 13, mono: true, fill: '#FFFFFF', weight: 700 }) +
        K.rect(152, 245, 2, 17, { fill: '#FFFFFF', stroke: 'none' }) +
        // Helper function chips
        K.pill(40, 286, 58, 26, 'round()', false) +
        K.pill(104, 286, 50, 26, 'max()', false) +
        K.pill(160, 286, 42, 26, 'if()', false) +
        K.pill(208, 286, 62, 26, '+ {字段}', false) +

        // 2-column stepper cards: Length | Value
        K.rect(28, 342, 162, 80, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(40, 362, '字符长度', { size: 9.5, weight: 700 }) +
        K.rect(40, 376, 62, 32, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 8 }) +
        K.txt(71, 396, '2', { size: 11, mono: true, anchor: 'middle', weight: 700 }) +
        K.txt(109, 396, '~', { size: 10, anchor: 'middle', fill: '#777' }) +
        K.rect(116, 376, 62, 32, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 8 }) +
        K.txt(147, 396, '40', { size: 11, mono: true, anchor: 'middle', weight: 700 }) +

        K.rect(200, 342, 162, 80, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(212, 362, '数值范围', { size: 9.5, weight: 700 }) +
        K.rect(212, 376, 62, 32, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 8 }) +
        K.txt(243, 396, '1', { size: 11, mono: true, anchor: 'middle', weight: 700 }) +
        K.txt(281, 396, '~', { size: 10, anchor: 'middle', fill: '#777' }) +
        K.rect(288, 376, 62, 32, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 8 }) +
        K.txt(319, 396, '50', { size: 11, mono: true, anchor: 'middle', weight: 700 }) +

        // Error message card (regex hidden in Developer Mode)
        K.rect(28, 440, 334, 76, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(40, 461, '报错提示', { size: 9.5, weight: 700 }) +
        K.input(40, 472, 310, '', '', { value: '请输入 3–16 位有效编号', h: 32, rx: 8 }) +

        // Full-width File Upload Card (prefillKey hidden in Developer Mode)
        K.rect(28, 534, 334, 92, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 }) +
        K.txt(40, 556, '附件限制', { size: 9.5, weight: 700 }) +
        K.txt(350, 556, '10 MB', { size: 10, mono: true, weight: 700, anchor: 'end' }) +
        K.pill(40, 574, 56, 26, '.pdf', true) +
        K.pill(104, 574, 56, 26, '.png', true) +
        K.pill(168, 574, 56, 26, '.zip', true) +
        K.pill(232, 574, 56, 26, '.fig', false) +

        // Bottom tab switch inside modal
        K.seg(28, 668, 334, 34, ['基础与选项', '校验与计算'], 1, 17);

      const body =
        bgEditorB() +
        K.floatModal(140, 582, '校验与计算', mBody) +
        K.chromeB({ top: false, dockMode: 'studio' });

      const notes =
        K.note('L', 1, 258, ['深色公式沙盒卡', '实时演算结果'], 28, 258, { ring: [28, 198, 334, 126] }) +
        K.note('L', 2, 478, ['正则与预填键', '藏于开发者模式'], 28, 478) +
        K.note('R', 3, 382, ['双列区间步进卡', '长度/数值并排'], 362, 382) +
        K.note('R', 4, 580, ['附件类型与上限', '独立卡片配置'], 362, 580, { ring: [28, 534, 334, 92] });
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W15 方案B 校验与计算' });
    },

    C(uid) {
      const kvRow = (y, k, val, rightNote = '') =>
        K.txt(84, y + 19, k, { size: 8.5, mono: true, fill: '#666', weight: 700 }) +
        K.rect(176, y + 3, 198, 24, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 2 }) +
        K.txt(184, y + 19, val, { size: 9.5, mono: true, fill: '#1A1A1A' }) +
        (rightNote ? K.txt(368, y + 18, rightNote, { size: 8, mono: true, fill: '#888', anchor: 'end' }) : '') +
        K.line(84, y + 32, 376, y + 32, { stroke: '#E5E5E5' });

      const dBody =
        // Sub-rail
        K.rect(68, 84, 322, 30, { fill: '#FAFAFA', stroke: 'none' }) +
        K.txt(116, 103, '基础与选项', { size: 10, fill: '#777', anchor: 'middle' }) +
        K.txt(198, 103, '校验与计算', { size: 10, weight: 700, anchor: 'middle' }) +
        K.line(166, 113, 230, 113, { stroke: '#1A1A1A', sw: 2 }) +
        K.txt(272, 103, '关联逻辑', { size: 10, fill: '#777', anchor: 'middle' }) +
        K.line(68, 114, 390, 114, { stroke: '#D4D4D4' }) +

        // Section 1: Bounds
        K.rect(84, 130, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.txt(90, 143.5, '01 范围与长度', { size: 8.5, mono: true, weight: 700 }) +
        K.line(84, 130, 376, 130, { stroke: '#1A1A1A' }) +
        kvRow(152, 'MIN_LEN', '2', '字') +
        kvRow(184, 'MAX_LEN', '40', '字') +
        kvRow(216, 'MIN_VAL', '1') +
        kvRow(248, 'MAX_VAL', '50') +

        // Section 2: Error message (Regex hidden in Developer Mode)
        K.rect(84, 298, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.txt(90, 311.5, '02 报错提示', { size: 8.5, mono: true, weight: 700 }) +
        K.line(84, 298, 376, 298, { stroke: '#1A1A1A' }) +
        kvRow(320, 'ERR_MSG', '请输入 3–16 位字母数字') +

        // Section 3: Formula code block
        K.rect(84, 372, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.txt(90, 385.5, '03 计算公式', { size: 8.5, mono: true, weight: 700 }) +
        K.txt(370, 385.5, '= 198', { size: 8, mono: true, anchor: 'end', fill: '#333' }) +
        K.line(84, 372, 376, 372, { stroke: '#1A1A1A' }) +
        K.rect(84, 396, 292, 46, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx: 2 }) +
        K.rect(84, 396, 26, 46, { fill: '#F2F2F2', stroke: 'none' }) +
        K.line(110, 396, 110, 442, { stroke: '#D4D4D4' }) +
        K.txt(97, 423, '01', { size: 8.5, mono: true, anchor: 'middle', fill: '#888' }) +
        K.txt(118, 423, '{f_qty} * 99', { size: 11, mono: true, weight: 700 }) +
        tag(84, 452, 52, 21, 'round', { mono: true, rx: 2 }) +
        tag(142, 452, 42, 21, 'max', { mono: true, rx: 2 }) +
        tag(190, 452, 34, 21, 'if', { mono: true, rx: 2 }) +
        tag(230, 452, 42, 21, 'min', { mono: true, rx: 2 }) +
        tag(278, 452, 62, 21, '{f_qty}', { mono: true, rx: 2, dark: true }) +

        // Section 4: File Upload (prefillKey hidden in Developer Mode)
        K.rect(84, 496, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.txt(90, 509.5, '04 附件限制', { size: 8.5, mono: true, weight: 700 }) +
        K.line(84, 496, 376, 496, { stroke: '#1A1A1A' }) +
        kvRow(518, 'TYPES', '.pdf, .png, .zip') +
        kvRow(550, 'MAX_SIZE', '10', 'MB') +

        K.btn(84, 778, 292, 34, '保存', 'solid', 2);

      const body =
        bgEditorC({ activeIdx: 3 }) +
        K.peekDrawer('RULES · f_total', dBody, { dx: 68, right: 'EXPR' });

      const notes =
        K.note('L', 1, 208, ['等宽键值规格表', '字段边界清晰'], 84, 208) +
        K.note('L', 2, 420, ['行号公式编辑器', '实时预览 198'], 84, 420, { ring: [84, 396, 292, 46] }) +
        K.note('R', 3, 336, ['正则与预填键', '藏于开发者模式'], 376, 336) +
        K.note('R', 4, 540, ['附件格式与上限', '等宽直观配置'], 376, 540, { ring: [84, 496, 292, 86] });
      return K.frame(uid, body, notes, { aria: 'W15 方案C 校验与计算' });
    },
  };

  /* ============================================================================
   * W16 — 分页管理与大纲 (Sheet: PageOutline)
   * ============================================================================ */
  D.W16 = {
    A(uid) {
      const qRow = (y, num, title, type) =>
        K.line(28, y, 362, y, { stroke: '#EFEFEF' }) +
        K.ico(30, y + 9, 13, 'grip') +
        K.txt(48, y + 20, num, { size: 9, mono: true, fill: '#888' }) +
        K.txt(68, y + 20, title, { size: 10.5, fill: '#1A1A1A' }) +
        K.txt(334, y + 20, type, { size: 9, fill: '#777', anchor: 'end' }) +
        K.ico(342, y + 9, 13, 'chev');

      const sBody =
        // P1 expanded with inline rename active
        K.rect(16, 186, 358, 232, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 12 }) +
        K.ico(26, 200, 15, 'grip') +
        tag(44, 198, 28, 20, 'P1', { dark: true, mono: true, rx: 6 }) +
        // Inline rename field
        K.rect(78, 195, 134, 26, { fill: '#F7F7F7', stroke: '#1A1A1A', rx: 6 }) +
        K.txt(86, 212, '基本信息', { size: 11, weight: 700 }) +
        K.rect(133, 201, 1.5, 14, { fill: '#1A1A1A', stroke: 'none' }) +
        K.txt(218, 212, '· 4 题', { size: 9.5, fill: '#666' }) +
        qRow(230, '01', '姓名 *', '单行') +
        qRow(262, '02', '联系邮箱 *', '邮箱') +
        qRow(294, '03', '手机号', '手机') +
        qRow(326, '04', '所在团队', '单行') +
        K.line(24, 366, 366, 366, { stroke: '#E5E5E5' }) +
        K.btn(28, 376, 154, 30, '拆分页面', 'outline', 8) +
        K.btn(192, 376, 166, 30, '删除页', 'soft', 8) +

        // P2 expanded
        K.rect(16, 432, 358, 196, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.ico(26, 446, 15, 'grip') +
        tag(44, 444, 28, 20, 'P2', { mono: true, rx: 6 }) +
        K.txt(80, 458, '方向与作品 · 3 题', { size: 11.5, weight: 700 }) +
        K.txt(358, 458, '✎', { size: 10, fill: '#777', anchor: 'end' }) +
        qRow(474, '05', '参赛方向 *', '单选') +
        qRow(506, '06', '作品集链接', '网址') +
        qRow(538, '07', '是否需要住宿', '单选') +
        K.line(24, 578, 366, 578, { stroke: '#E5E5E5' }) +
        K.btn(28, 588, 154, 28, '拆分页面', 'outline', 8) +
        K.btn(192, 588, 166, 28, '删除页', 'soft', 8) +

        // P3
        K.rect(16, 642, 358, 92, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.ico(26, 656, 15, 'grip') +
        tag(44, 654, 28, 20, 'P3', { mono: true, rx: 6 }) +
        K.txt(80, 668, '隐私同意 · 1 题', { size: 11.5, weight: 700 }) +
        K.ico(344, 656, 14, 'trash') +
        qRow(684, '08', 'GDPR 隐私授权条款 *', 'GDPR') +

        K.btn(16, 774, 358, 40, '+ 添加新页', 'solid', 11);

      const body = bgEditorA() + K.sheet(128, '分页管理与大纲', sBody, { right: '3 页 · 8 题' });
      const notes =
        K.note('L', 1, 208, ['双击页名直接', '行内重命名'], 78, 208, { ring: [78, 195, 134, 26] }) +
        K.note('L', 2, 515, ['手风琴大纲树', 'P1/P2/P3 全览'], 16, 515) +
        K.note('R', 3, 296, ['点击题目右箭头', '直达画布定位'], 355, 310) +
        K.note('R', 4, 602, ['每页独立提供', '拆分与删除操作'], 358, 602, { ring: [28, 588, 330, 28] });
      return K.frame(uid, body, notes, { aria: 'W16 方案A 分页管理大纲' });
    },

    B(uid) {
      // Scheme B: Horizontal mini page-thumbnail deck + 2-col question jump grid
      const thumb = (x, code, title, cnt, act) =>
        K.rect(x, 194, 96, 108, {
          fill: '#FFFFFF',
          stroke: act ? '#1A1A1A' : '#CFCFCF',
          sw: act ? 1.6 : 1,
          rx: 12,
        }) +
        K.rect(x + 8, 202, 80, 44, { fill: '#FAFAFA', stroke: '#E0E0E0', rx: 6 }) +
        K.skel(x + 14, 211, 44, 4, act ? '#1A1A1A' : '#BFBFBF') +
        K.skel(x + 14, 221, 64, 5, '#E2E2E2') +
        K.skel(x + 14, 231, 52, 5, '#E2E2E2') +
        tag(x + 8, 254, 26, 16, code, { dark: act, mono: true, rx: 5, size: 7.5 }) +
        K.txt(x + 8, 283, title, { size: 9.5, weight: 700 }) +
        K.txt(x + 8, 295, cnt, { size: 8, fill: '#777', mono: true });

      const qChip = (x, y, num, lbl, type) =>
        K.rect(x, y, 162, 46, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 11 }) +
        K.ico(x + 6, y + 16, 13, 'grip') +
        K.txt(x + 24, y + 20, `${num} ${lbl}`, { size: 10.5, weight: 600 }) +
        K.txt(x + 24, y + 35, type, { size: 8.5, fill: '#777' }) +
        K.txt(x + 148, y + 27, '↗', { size: 10, fill: '#555', anchor: 'end' });

      const mBody =
        // Horizontal swipeable white-clay page thumbnails
        thumb(28, 'P1', '基本信息', '4 题', true) +
        thumb(132, 'P2', '方向与作品', '3 题', false) +
        thumb(236, 'P3', '隐私同意', '1 题', false) +
        K.rect(340, 194, 24, 108, { fill: '#F7F7F7', stroke: '#999', dash: '3 2', rx: 10 }) +
        K.txt(352, 252, '+', { size: 14, anchor: 'middle', fill: '#555' }) +

        // Selected P1 inline rename bar
        K.txt(28, 326, '页面名称', { size: 9.5, fill: '#666', weight: 600 }) +
        K.input(28, 334, 334, '', '', { value: 'P1 基本信息', h: 36, rx: 10, focused: true, right: '4 题' }) +

        // 2-column question jump chips for P1
        K.txt(28, 390, '本页题目', { size: 9.5, fill: '#666', weight: 600 }) +
        qChip(28, 398, '01', '姓名 *', '单行') +
        qChip(200, 398, '02', '联系邮箱 *', '邮箱') +
        qChip(28, 452, '03', '手机号', '手机') +
        qChip(200, 452, '04', '所在团队', '单行') +

        // Compact overview rows for P2 & P3
        K.listRow(28, 514, 334, 42, 'P2 方向与作品', '', { card: true, rx: 11, ico: 'grip', right: '3 题', chev: true }) +
        K.listRow(28, 564, 334, 42, 'P3 隐私同意', '', { card: true, rx: 11, ico: 'grip', right: '1 题', chev: true }) +

        // Thumb-zone 3-button action bar
        K.line(14, 626, 376, 626, { stroke: '#E5E5E5' }) +
        K.btn(28, 646, 102, 38, '拆分页面', 'outline', 12) +
        K.btn(138, 646, 86, 38, '删除页', 'soft', 12) +
        K.btn(232, 646, 130, 38, '+ 添加新页', 'solid', 12);

      const body =
        bgEditorB() +
        K.floatModal(140, 582, '步骤页缩略图', mBody) +
        K.chromeB({ top: false, dockMode: 'studio' });

      const notes =
        K.note('L', 1, 245, ['横向白模缩略图', '左右滑动切页'], 28, 245, { ring: [28, 194, 304, 108] }) +
        K.note('L', 2, 446, ['2 列题目跳转卡', '长按拖拽重排'], 28, 446, { ring: [28, 398, 334, 100] }) +
        K.note('R', 3, 352, ['选中页标题框', '直接内联改名'], 362, 352) +
        K.note('R', 4, 660, ['拆分/删除/新增', '聚拢在拇指区'], 362, 661, { ring: [28, 642, 334, 38] });
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W16 方案B 分页管理大纲' });
    },

    C(uid) {
      const node = (y, branch, num, name, type, active = false) =>
        (active ? K.rect(84, y, 292, 28, { fill: '#F2F2F2', stroke: 'none' }) : '') +
        K.txt(94, y + 18, branch, { size: 10, mono: true, fill: '#999' }) +
        K.ico(112, y + 8, 12, 'grip') +
        K.txt(128, y + 18, num, { size: 8.5, mono: true, fill: '#777' }) +
        K.txt(148, y + 18, name, { size: 10, weight: active ? 700 : 400 }) +
        K.txt(354, y + 18, type, { size: 8.5, mono: true, anchor: 'end', fill: '#777' }) +
        K.txt(370, y + 18, '→', { size: 9, anchor: 'end', fill: active ? '#1A1A1A' : '#AAA' }) +
        K.line(108, y + 28, 376, y + 28, { stroke: '#EFEFEF' });

      const pageHead = (y, code, title, cnt, editing = false) =>
        K.rect(84, y, 292, 30, { fill: editing ? '#FFFFFF' : '#F4F4F4', stroke: '#1A1A1A', sw: editing ? 1.2 : 0.8, rx: 2 }) +
        K.ico(88, y + 8, 14, 'grip') +
        K.txt(106, y + 19, code, { size: 9.5, mono: true, weight: 800 }) +
        (editing
          ? K.txt(128, y + 19, title, { size: 10.5, weight: 700 }) +
            K.line(128, y + 23, 198, y + 23, { stroke: '#1A1A1A', sw: 1.2 })
          : K.txt(128, y + 19, title, { size: 10.5, weight: 700 })) +
        K.txt(244, y + 19, cnt, { size: 8.5, mono: true, fill: '#666' }) +
        tag(294, y + 5, 36, 20, '拆分', { rx: 2, size: 8 }) +
        tag(334, y + 5, 36, 20, '删除', { rx: 2, size: 8 });

      const dBody =
        K.txt(84, 106, '3 页 · 8 题', { size: 8.5, mono: true, fill: '#666', weight: 700 }) +
        K.line(84, 114, 376, 114, { stroke: '#1A1A1A' }) +
        // P1
        pageHead(124, 'P1', '基本信息', '· 4 题', true) +
        node(154, '├─', '01', '姓名 *', 'TEXT') +
        node(182, '├─', '02', '联系邮箱 *', 'MAIL') +
        node(210, '├─', '03', '手机号', 'TEL') +
        node(238, '└─', '04', '所在团队', 'TEXT') +
        // P2
        pageHead(280, 'P2', '方向与作品', '· 3 题', false) +
        node(310, '├─', '05', '参赛方向 *', 'RADIO', true) +
        node(338, '├─', '06', '作品集链接', 'URL') +
        node(366, '└─', '07', '是否需要住宿', 'RADIO') +
        // P3
        pageHead(408, 'P3', '隐私同意', '· 1 题', false) +
        node(438, '└─', '08', 'GDPR 隐私授权', 'GDPR') +
        // Add page dashed bar
        K.btn(84, 484, 292, 34, '+ 添加新页 (P4)', 'dashed', 2) +
        // Flow preview summary
        K.rect(84, 540, 292, 80, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 2 }) +
        K.txt(94, 560, 'PAGE FLOW', { size: 8.5, mono: true, weight: 700 }) +
        K.line(94, 568, 366, 568, { stroke: '#E5E5E5' }) +
        K.txt(94, 586, 'P1 基本信息  ──▶  P2 方向与作品', { size: 9.5, mono: true }) +
        K.txt(94, 604, 'P2 方向与作品 ──▶  P3 隐私同意', { size: 9.5, mono: true }) +
        K.btn(84, 778, 292, 34, '完成', 'solid', 2);

      const body =
        bgEditorC({ activeIdx: 2 }) +
        K.peekDrawer('OUTLINE · 3P/8Q', dBody, { dx: 68, right: 'TREE' });

      const notes =
        K.note('L', 1, 145, ['左标尺与右侧', '页码树双向联动'], 34, 150) +
        K.note('L', 2, 325, ['高亮当前焦点题', '点击立即滚动'], 84, 324) +
        K.note('R', 3, 138, ['行内下划线改名', '右置拆分/删除'], 376, 138, { ring: [84, 124, 292, 30] }) +
        K.note('R', 4, 580, ['底部流转摘要', '联动跳页逻辑'], 376, 582, { ring: [84, 540, 292, 84] });
      return K.frame(uid, body, notes, { aria: 'W16 方案C 分页管理大纲' });
    },
  };

  /* ============================================================================
   * W17 — 试填预览与 409 冲突 (Modal: Preview & Conflict)
   * ============================================================================ */
  D.W17 = {
    A(uid) {
      const formPreview =
        // Top preview modal chrome
        K.ico(16, 62, 16, 'close') +
        K.seg(118, 56, 154, 28, ['手机', '平板'], 0, 14) +
        tag(318, 60, 56, 20, 'v11→12', { mono: true, rx: 10 }) +
        K.line(0, 92, 390, 92, { stroke: '#E5E5E5' }) +
        // Banner: 预览模式 · 已暂停收集
        `<rect x="0" y="92" width="390" height="30" fill="url(#wf-hatch)" opacity="0.28"/>` +
        K.line(0, 122, 390, 122, { stroke: '#BFBFBF' }) +
        K.txt(195, 111, '● 预览模式 · 已暂停收集', { size: 10, weight: 600, anchor: 'middle' }) +
        // Form preview sample body
        K.clayBox(16, 136, 358, 76, '封面白模', { rx: 12, shape: 'arch' }) +
        K.txt(20, 238, 'Kepler 黑客松 2026 报名表', { size: 16, weight: 800 }) +
        K.txt(20, 256, '1 / 3 · 基本信息', { size: 9.5, fill: '#777' }) +
        K.input(16, 270, 358, '姓名', '', { value: '林知夏', h: 36, req: true }) +
        K.txt(18, 344, '参赛方向 *', { size: 10.5, weight: 600 }) +
        K.rect(16, 352, 358, 32, { fill: '#F7F7F7', stroke: '#1A1A1A', rx: 8 }) +
        K.radio(26, 361, 'Agent 智能体', true) +
        K.rect(16, 390, 358, 32, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 8 }) +
        K.radio(26, 399, '多模态交互', false) +
        K.btn(16, 434, 358, 36, '下一步', 'soft', 10);

      // Explicit bottom conflict overlay card (409)
      const conflictOverlay =
        K.scrim(456, 388) +
        K.rect(14, 502, 362, 298, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.6, rx: 20 }) +
        K.rect(175, 512, 40, 4, { fill: '#BDBDBD', stroke: 'none', rx: 2 }) +
        tag(30, 528, 88, 22, '版本冲突 v12', { dark: true, mono: true, rx: 11 }) +
        K.txt(360, 543, '14:22', { size: 9.5, fill: '#777', anchor: 'end', mono: true }) +
        K.txt(30, 576, '版本冲突 v12', { size: 16, weight: 800 }) +
        // Version diff comparison box
        K.rect(30, 594, 330, 76, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(42, 616, '本地 v11', { size: 9.5, weight: 700 }) +
        K.txt(42, 636, '+ 微信号', { size: 9.5, fill: '#333' }) +
        K.txt(42, 654, '~ 配额 80', { size: 9.5, fill: '#333' }) +
        K.line(195, 604, 195, 660, { stroke: '#D4D4D4' }) +
        K.txt(208, 616, '远端 v12', { size: 9.5, weight: 700 }) +
        K.txt(208, 636, '~ 截止 05-20', { size: 9.5, fill: '#333' }) +
        K.txt(208, 654, '+ 访问密码', { size: 9.5, fill: '#333' }) +
        // Actions
        K.btn(30, 690, 330, 40, '刷新合并', 'solid', 11) +
        K.btn(30, 740, 330, 38, '覆盖保存', 'outline', 11);

      const body = formPreview + conflictOverlay;
      const notes =
        K.note('L', 1, 128, ['顶部试填提示条', '明确已暂停收集'], 16, 108, { ring: [0, 92, 390, 30] }) +
        K.note('L', 2, 560, ['乐观锁 409 弹窗', '标明 14:22 更新'], 14, 560, { ring: [14, 502, 362, 298] }) +
        K.note('R', 3, 126, ['手机/平板切换', '即时校验响应式'], 272, 70) +
        K.note('R', 4, 710, ['默认推荐刷新合并', '避免静默覆盖'], 360, 710);
      return K.frame(uid, body, notes, { aria: 'W17 方案A 试填预览与409冲突' });
    },

    B(uid) {
      // Scheme B: Framed tablet/responsive preview stage + floating thumb-zone 409 deck
      const body =
        K.circle(28, 70, 14, { fill: '#FFFFFF', stroke: '#BFBFBF' }) +
        K.ico(20, 62, 16, 'close') +
        K.seg(108, 56, 174, 28, ['手机 390', '平板 768'], 1, 14) +
        K.pill(302, 58, 72, 24, '重置试填', false) +
        // Banner pill
        K.rect(16, 98, 358, 28, { fill: '#F2F2F2', stroke: '#1A1A1A', dash: '4 2', rx: 14 }) +
        K.txt(195, 116, '预览模式 · 已暂停收集', { size: 9.5, weight: 600, anchor: 'middle' }) +
        // Scaled tablet viewport wireframe stage
        K.rect(16, 138, 358, 294, { fill: '#F4F4F4', stroke: '#BDBDBD', rx: 16 }) +
        K.rect(28, 150, 334, 260, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 12 }) +
        K.clayBox(42, 162, 306, 54, '白模封面', { rx: 8, shape: 'cards' }) +
        K.txt(44, 236, 'Kepler 黑客松 2026', { size: 13.5, weight: 800 }) +
        K.txt(346, 236, '1 / 3', { size: 8.5, mono: true, anchor: 'end', fill: '#777' }) +
        // 2-col tablet preview inputs
        K.input(42, 246, 148, '姓名', '', { value: '林知夏', h: 28, rx: 6 }) +
        K.input(200, 246, 148, '邮箱', '', { value: 'lin@kepler.dev', h: 28, rx: 6 }) +
        K.txt(42, 310, '参赛方向 *', { size: 9.5, weight: 600 }) +
        K.pill(42, 318, 72, 24, '◉ Agent', true) +
        K.pill(120, 318, 72, 24, '○ 多模态', false) +
        K.pill(198, 318, 78, 24, '○ 基础设施', false) +
        K.btn(244, 366, 104, 28, '下一页 →', 'solid', 14) +
        K.txt(195, 424, '768 × 1024', { size: 8, mono: true, anchor: 'middle', fill: '#777' }) +

        // Floating 409 Conflict Card sitting above bottom Dock
        K.rect(19, 488, 358, 224, { fill: '#DCDCDC', stroke: 'none', rx: 20 }) +
        K.rect(16, 484, 358, 224, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 20 }) +
        K.rect(16, 484, 358, 38, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 20 }) +
        K.rect(16, 506, 358, 16, { fill: '#1A1A1A', stroke: 'none' }) +
        K.txt(32, 508, '版本冲突 v12', { size: 11.5, weight: 700, fill: '#FFFFFF' }) +
        K.txt(358, 508, '14:22', { size: 9.5, mono: true, fill: '#D4D4D4', anchor: 'end' }) +
        // Side by side compare cards
        K.rect(32, 540, 158, 86, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 12 }) +
        tag(42, 550, 56, 18, '本地 v11', { mono: true, rx: 9 }) +
        K.txt(42, 590, '+ 微信号', { size: 9.5 }) +
        K.txt(42, 608, '~ 配额 60→80', { size: 9.5 }) +
        K.rect(200, 540, 158, 86, { fill: '#F2F2F2', stroke: '#1A1A1A', rx: 12 }) +
        tag(210, 550, 56, 18, '远端 v12', { dark: true, mono: true, rx: 9 }) +
        K.txt(210, 590, '~ 截止 05-20', { size: 9.5 }) +
        K.txt(210, 608, '+ 访问密码', { size: 9.5 }) +
        // Dual thumb buttons
        K.btn(32, 646, 158, 42, '覆盖保存', 'outline', 14) +
        K.btn(200, 646, 158, 42, '刷新合并', 'solid', 14) +

        // Floating minimal Dock
        K.rect(16, 748, 358, 54, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 27 }) +
        K.txt(38, 779, '预览模式', { size: 10.5, fill: '#555' }) +
        K.clayOrb(292, 775, 18) +
        K.btn(318, 761, 46, 28, '退出', 'solid', 14);

      const notes =
        K.note('L', 1, 180, ['切平板双列预览', '等比缩放视口'], 28, 180, { ring: [16, 138, 358, 294] }) +
        K.note('L', 2, 585, ['左右双卡对照', 'v11 对比 v12'], 32, 585) +
        K.note('R', 3, 500, ['黑底告警浮卡', '409 冲突插层'], 374, 502, { ring: [16, 484, 358, 224] }) +
        K.note('R', 4, 668, ['刷新合并放右侧', '顺手主拇指区'], 358, 667);
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W17 方案B 试填预览与409冲突' });
    },

    C(uid) {
      const diffLine = (y, field, local, remote) =>
        K.txt(20, y + 17, field, { size: 9, mono: true, weight: 600 }) +
        K.txt(126, y + 17, local, { size: 9, mono: true, fill: '#333' }) +
        K.txt(254, y + 17, remote, { size: 9, mono: true, fill: '#1A1A1A', weight: 600 }) +
        K.line(14, y + 26, 376, y + 26, { stroke: '#E5E5E5' });

      const body =
        K.chromeC({
          back: true,
          title: 'PREVIEW',
          meta: 'v11 ≠ v12',
          right: '退出',
          rail: ['手机 390', '平板 768', '冲突 DIFF'],
          railActive: 0,
          miniItems: ['搜索', '重置', '✦ AI', '历史', '退出'],
          miniActive: 1,
        }) +
        // Top hatched notice bar
        `<rect x="0" y="118" width="390" height="26" fill="url(#wf-hatch)" opacity="0.32"/>` +
        K.line(0, 144, 390, 144, { stroke: '#1A1A1A', sw: 0.9 }) +
        K.txt(14, 135, '预览模式 · 已暂停收集', { size: 9, mono: true, weight: 700 }) +

        // Ruler-framed preview window (top half)
        K.rect(14, 156, 362, 16, { fill: '#F4F4F4', stroke: '#D4D4D4' }) +
        K.txt(22, 167, '0px', { size: 7.5, mono: true, fill: '#777' }) +
        K.txt(195, 167, '390pt', { size: 7.5, mono: true, anchor: 'middle', fill: '#555' }) +
        K.txt(368, 167, '390', { size: 7.5, mono: true, anchor: 'end', fill: '#777' }) +
        K.rect(14, 172, 362, 286, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1 }) +
        K.clayBox(26, 184, 338, 56, '21:9 封面白模', { rx: 2, shape: 'arch' }) +
        K.txt(28, 260, 'KEPLER 黑客松 2026 报名表', { size: 13.5, weight: 800 }) +
        K.line(26, 270, 364, 270, { stroke: '#1A1A1A', sw: 0.8 }) +
        K.input(26, 280, 338, '01 姓名', '', { value: '林知夏', h: 30, rx: 2, req: true }) +
        K.txt(26, 344, '02 参赛方向 *', { size: 10, weight: 600 }) +
        K.radio(26, 354, 'Agent', true) +
        K.radio(118, 354, '多模态', false) +
        K.radio(212, 354, '基础设施', false) +
        K.line(26, 382, 364, 382, { stroke: '#E5E5E5' }) +
        K.input(26, 390, 224, '', '邮箱', { h: 28, rx: 2 }) +
        K.btn(260, 390, 104, 28, '下一步 →', 'outline', 2) +
        K.txt(28, 444, '1 / 3', { size: 8, mono: true, fill: '#777' }) +

        // Bottom docked 409 Conflict Split Pane (Swiss editorial hairline)
        K.line(0, 474, 390, 474, { stroke: '#1A1A1A', sw: 2 }) +
        K.rect(0, 475, 390, 30, { fill: '#1A1A1A', stroke: 'none' }) +
        K.txt(14, 494, '版本冲突 v12 · 14:22', { size: 9.5, mono: true, weight: 700, fill: '#FFFFFF' }) +
        K.rect(14, 518, 362, 134, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 2 }) +
        K.rect(14, 518, 362, 24, { fill: '#F4F4F4', stroke: 'none' }) +
        K.txt(20, 534, 'FIELD', { size: 8.5, mono: true, weight: 700 }) +
        K.txt(126, 534, 'LOCAL (v11)', { size: 8.5, mono: true, weight: 700 }) +
        K.txt(254, 534, 'REMOTE (v12)', { size: 8.5, mono: true, weight: 700 }) +
        K.line(14, 542, 376, 542, { stroke: '#1A1A1A', sw: 0.8 }) +
        diffLine(542, 'f_wechat', '+ 新增 (TEXT)', '—') +
        diffLine(568, 'f_track.q', '80 / 60 / 60', '60 / 60 / 60') +
        diffLine(594, 'closeAt', '05-15 23:59', '05-20 23:59') +
        diffLine(620, 'password', 'OFF', 'ON') +
        K.btn(14, 676, 176, 36, '刷新合并', 'solid', 2) +
        K.btn(200, 676, 176, 36, '覆盖保存', 'outline', 2);

      const notes =
        K.note('L', 1, 132, ['斜线状态横幅', '标明暂停收集'], 14, 132) +
        K.note('L', 2, 576, ['底部固定分屏', '逐字段 Diff 表'], 14, 576, { ring: [14, 518, 362, 134] }) +
        K.note('R', 3, 250, ['顶部像素标尺', '精确试填视口'], 376, 250, { ring: [14, 156, 362, 302] }) +
        K.note('R', 4, 704, ['合并与覆盖并排', '等宽术语清晰'], 376, 704);
      return K.frame(uid, body, notes, { aria: 'W17 方案C 试填预览与409冲突' });
    },
  };

  /* ============================================================================
   * W18 — AI 助手 · 空态与推荐 (Sheet/Screen: AiEmpty)
   * Note: K.clayOrb radius >= 36 hero required!
   * ============================================================================ */
  D.W18 = {
    A(uid) {
      const starter = (y, title, badge) =>
        K.rect(18, y, 354, 52, { fill: '#FFFFFF', stroke: '#CFCFCF', rx: 12 }) +
        K.rect(30, y + 11, 30, 30, { fill: '#F7F7F7', stroke: '#BFBFBF', rx: 8 }) +
        K.ico(37, y + 18, 16, 'spark') +
        K.txt(72, y + 30, title, { size: 12, weight: 600 }) +
        tag(302, y + 16, 44, 20, badge, { rx: 10, size: 8 }) +
        K.txt(360, y + 30, '↗', { size: 11, fill: '#555', anchor: 'end' });

      const sBody =
        // Custom header inside sheet
        K.circle(26, 118, 4.5, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.txt(38, 122, 'Antigravity', { size: 14, weight: 800 }) +
        tag(118, 108, 42, 19, '在线', { rx: 9.5, size: 8.5 }) +
        K.ico(322, 109, 16, 'gear') +
        K.ico(354, 109, 16, 'close') +
        K.line(0, 138, 390, 138, { stroke: '#E5E5E5' }) +

        // Centered pure-white clay blinking Orb hero (r = 38 >= 36!)
        K.clayOrb(195, 224, 38) +
        K.txt(195, 294, 'Antigravity', { size: 16, weight: 800, anchor: 'middle' }) +

        // 4 realistic prompt starter cards (single-column flow)
        starter(334, '黑客松报名 + 条件住宿', '逻辑') +
        starter(398, 'NPS 调研 · 单题卡片', '卡片') +
        starter(462, '周边预购 + 自动算价', '公式') +
        starter(526, '追加签名 + 暗夜主题', '主题') +

        // Floating composer at bottom
        K.rect(14, 668, 362, 128, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 20 }) +
        K.txt(30, 696, '输入需求…', { size: 11.5, fill: '#999' }) +
        K.line(26, 740, 364, 740, { stroke: '#EFEFEF' }) +
        K.circle(38, 767, 13, { fill: '#F4F4F4', stroke: '#C8C8C8' }) +
        K.txt(38, 771, '@', { size: 10.5, weight: 700, anchor: 'middle', mono: true }) +
        K.circle(70, 767, 13, { fill: '#F4F4F4', stroke: '#C8C8C8' }) +
        K.txt(70, 771, '/', { size: 10.5, weight: 700, anchor: 'middle', mono: true }) +
        K.seg(90, 753, 92, 27, ['修改', '新建'], 0, 13) +
        K.pill(188, 754, 122, 26, 'Antigravity ⌄', false) +
        K.circle(344, 767, 17, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.ico(336, 759, 16, 'send');

      const body = bgEditorA() + K.sheet(82, '', sBody);
      const notes =
        K.note('L', 1, 120, ['在线圆点状态', '连接 SSE 服务'], 26, 118) +
        K.note('L', 2, 460, ['4 张场景推荐卡', '单列清晰易读'], 18, 460, { ring: [18, 328, 354, 286] }) +
        K.note('R', 3, 210, ['纯白眨眼白模', 'Orb 主视觉'], 235, 210, { ring: [152, 167, 86, 86] }) +
        K.note('R', 4, 740, ['底部悬浮输入器', '含 @ / 模式与模型'], 376, 740, { ring: [14, 668, 362, 128] });
      return K.frame(uid, body, notes, { aria: 'W18 方案A AI助手空态' });
    },

    B(uid) {
      // Scheme B: Full-height AI Command Mode + 2x2 thumb-zone starter grid + double-bezel dock composer
      const gridCard = (x, y, title, line1, code) =>
        K.rect(x, y, 172, 92, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx: 16 }) +
        tag(x + 12, y + 12, 48, 18, code, { mono: true, rx: 9, size: 7.5 }) +
        K.txt(x + 158, y + 24, '↗', { size: 11, anchor: 'end', fill: '#555' }) +
        K.txt(x + 12, y + 56, title, { size: 12, weight: 700 }) +
        K.txt(x + 12, y + 74, line1, { size: 9, fill: '#666' });

      const body =
        // Full-height command canvas top bar (no dimmed sheet!)
        K.circle(30, 72, 15, { fill: '#FFFFFF', stroke: '#BFBFBF' }) +
        K.ico(22, 64, 16, 'back') +
        K.rect(122, 57, 146, 30, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 15 }) +
        K.circle(138, 72, 4, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.txt(148, 76, 'Antigravity', { size: 11.5, weight: 700 }) +
        K.txt(254, 75, 'ON', { size: 8, mono: true, fill: '#666', anchor: 'end' }) +
        K.circle(360, 72, 15, { fill: '#FFFFFF', stroke: '#BFBFBF' }) +
        K.ico(352, 64, 16, 'gear') +

        // Full-height hero with concentric monochrome drafting orbit rings + large clayOrb (r=42)
        K.circle(195, 228, 96, { fill: 'none', stroke: '#EFEFEF', dash: '4 4' }) +
        K.circle(195, 228, 66, { fill: 'none', stroke: '#D4D4D4', dash: '3 3' }) +
        K.clayOrb(195, 228, 42) +
        K.txt(195, 312, 'AI 助手', { size: 17, weight: 800, anchor: 'middle' }) +
        K.txt(195, 330, 'Kepler 2026 · 8 题', { size: 9.5, fill: '#666', anchor: 'middle', mono: true }) +

        // Thumb-zone 2x2 prompt starter deck
        K.txt(20, 382, '推荐', { size: 10, weight: 700, fill: '#555' }) +
        gridCard(18, 394, '黑客松报名', '+ 条件住宿', '01 LOGIC') +
        gridCard(200, 394, 'NPS 调研', '单题卡片', '02 CARD') +
        gridCard(18, 498, '周边预购', '+ 自动算价', '03 CALC') +
        gridCard(200, 498, '追加签名', '+ 暗夜主题', '04 THEME') +

        // Elevated double-bezel floating composer Dock
        K.rect(17, 650, 362, 150, { fill: '#E2E2E2', stroke: 'none', rx: 26 }) +
        K.rect(14, 646, 362, 150, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 26 }) +
        K.seg(28, 660, 114, 26, ['修改', '新建'], 0, 13) +
        K.pill(232, 660, 130, 26, 'Antigravity ⌄', false) +
        K.rect(28, 696, 334, 44, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(42, 722, '输入需求…', { size: 11.5, fill: '#888' }) +
        K.pill(28, 752, 42, 28, '@', false) +
        K.pill(76, 752, 42, 28, '/', false) +
        K.pill(124, 752, 74, 28, '上下文 8题', false) +
        K.circle(344, 766, 18, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.ico(336, 758, 16, 'send');

      const notes =
        K.note('L', 1, 190, ['全屏指挥模式', '释放完整视口'], 128, 190) +
        K.note('L', 2, 490, ['2×2 推荐卡片', '下沉至拇指热区'], 18, 490, { ring: [18, 378, 354, 228] }) +
        K.note('R', 3, 224, ['放大眨眼白模', 'Orb 直径 84pt'], 239, 224) +
        K.note('R', 4, 720, ['双层悬浮 Dock', '集成修改↔新建'], 376, 720, { ring: [14, 646, 362, 150] });
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W18 方案B AI助手空态' });
    },

    C(uid) {
      // Scheme C: Peek drawer keeping left 18% form canvas visible + editorial left-text/right-orb header (r=36)
      const row = (y, idx, title, code) =>
        K.txt(84, y + 25, idx, { size: 9, mono: true, fill: '#888', weight: 700 }) +
        K.txt(108, y + 25, title, { size: 11.5, weight: 600 }) +
        tag(316, y + 12, 46, 18, code, { mono: true, rx: 2, size: 7.5 }) +
        K.txt(374, y + 25, '→', { size: 10, anchor: 'end', fill: '#333' }) +
        K.line(84, y + 42, 376, y + 42, { stroke: '#E5E5E5' });

      const dBody =
        // Online indicator strip
        K.rect(68, 84, 322, 24, { fill: '#F7F7F7', stroke: 'none' }) +
        K.circle(90, 96, 3.5, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.txt(100, 99.5, 'ANTIGRAVITY · GEMINI-4-NEON', { size: 8, mono: true, weight: 600 }) +
        K.ico(360, 89, 14, 'gear') +
        K.line(68, 108, 390, 108, { stroke: '#D4D4D4' }) +

        // Editorial Asymmetric Hero: Left Text + Right ClayOrb (r=36)
        K.txt(84, 152, 'AI 助手', { size: 16, weight: 800 }) +
        K.txt(84, 172, 'Kepler 2026 · v12', { size: 8.5, mono: true, fill: '#777' }) +
        K.pill(84, 186, 82, 20, '自动应用 ON', false) +
        K.clayOrb(332, 168, 36) +
        K.line(84, 224, 376, 224, { stroke: '#1A1A1A', sw: 1 }) +

        // Numbered hairline prompt starter list
        K.txt(84, 248, 'PROMPTS · 04', { size: 8.5, mono: true, fill: '#666', weight: 700 }) +
        K.line(84, 256, 376, 256, { stroke: '#D4D4D4' }) +
        row(258, '01', '黑客松报名 + 条件住宿', 'LOGIC') +
        row(300, '02', 'NPS 调研 · 单题卡片', 'CARD') +
        row(342, '03', '周边预购 + 自动算价', 'CALC') +
        row(384, '04', '追加签名 + 暗夜主题', 'THEME') +

        // Sharp Swiss bottom composer
        K.rect(84, 666, 292, 146, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 3 }) +
        K.rect(84, 666, 292, 28, { fill: '#F4F4F4', stroke: 'none' }) +
        K.seg(90, 670, 88, 20, ['修改', '新建'], 0, 2) +
        K.txt(368, 684, 'Antigravity ⌄', { size: 9, mono: true, anchor: 'end', weight: 600 }) +
        K.line(84, 694, 376, 694, { stroke: '#D4D4D4' }) +
        K.txt(94, 718, '输入指令…', { size: 10.5, fill: '#999' }) +
        K.line(84, 770, 376, 770, { stroke: '#E5E5E5' }) +
        tag(92, 779, 28, 24, '@', { mono: true, rx: 2 }) +
        tag(126, 779, 28, 24, '/', { mono: true, rx: 2 }) +
        K.rect(318, 777, 50, 28, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 }) +
        K.ico(335, 783, 16, 'send');

      const body =
        bgEditorC({ activeIdx: 2 }) +
        K.peekDrawer('● ANTIGRAVITY', dBody, { dx: 68 });

      const notes =
        K.note('L', 1, 200, ['边看左侧画布', '边向 AI 提需求'], 34, 200) +
        K.note('L', 2, 742, ['@ 引用与 / 动作', '精准指向字段'], 106, 790) +
        K.note('R', 3, 168, ['左文右球编排', '白模 r=36pt'], 368, 168, { ring: [292, 128, 80, 80] }) +
        K.note('R', 4, 345, ['编号细线列表', '一键触发 4 场景'], 376, 345, { ring: [84, 258, 292, 168] });
      return K.frame(uid, body, notes, { aria: 'W18 方案C AI助手空态' });
    },
  };

  /* ============================================================================
   * W19 — AI 实时流式思考链 (Sheet/Screen: AiStream)
   * STRICT MONOCHROME (dark #1A1A1A square stop button — ZERO red!)
   * ============================================================================ */
  D.W19 = {
    A(uid) {
      const sBody =
        // Header
        K.circle(26, 118, 4.5, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.txt(38, 122, 'Antigravity', { size: 14, weight: 800 }) +
        tag(118, 108, 62, 19, '流式生成', { dark: true, rx: 9.5, size: 8 }) +
        K.ico(322, 109, 16, 'gear') +
        K.ico(354, 109, 16, 'close') +
        K.line(0, 138, 390, 138, { stroke: '#E5E5E5' }) +

        // User message bubble
        K.rect(74, 158, 298, 56, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 16 }) +
        K.wrapTxt(90, 180, ['把报名表拆成两页，选设计组时', '显示作品集'], { size: 11.5, fill: '#FFFFFF', lh: 18 }) +
        K.txt(368, 228, '14:28 · 修改模式', { size: 8.5, fill: '#888', anchor: 'end', mono: true }) +

        // Assistant mini orb + collapsible 思考链 card
        K.clayOrb(34, 258, 14) +
        K.txt(56, 262, 'Antigravity', { size: 10.5, weight: 700 }) +

        K.rect(18, 282, 354, 174, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1.1, rx: 14 }) +
        K.txt(32, 305, '⌄  思考链', { size: 11, weight: 700 }) +
        tag(312, 291, 46, 19, '1.2s', { mono: true, rx: 9.5, size: 8 }) +
        K.line(30, 317, 358, 317, { stroke: '#E5E5E5' }) +

        // Vertical rail
        K.line(42, 338, 42, 428, { stroke: '#BDBDBD', sw: 1.3 }) +
        // Step 1 done
        K.circle(42, 342, 7.5, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.txt(42, 345, '✓', { size: 8.5, fill: '#FFFFFF', anchor: 'middle', weight: 700 }) +
        K.txt(58, 346, '解析表单需求', { size: 11, weight: 600 }) +
        K.txt(356, 346, '4ms', { size: 9, mono: true, fill: '#666', anchor: 'end' }) +
        // Step 2 active
        K.circle(42, 384, 10, { fill: 'none', stroke: '#999', dash: '2.5 2' }) +
        K.circle(42, 384, 5.5, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.txt(58, 382, 'Antigravity 生成中', { size: 11, weight: 700 }) +
        K.txt(58, 397, 'gemini-4-neon', { size: 9, mono: true, fill: '#555' }) +
        // Step 3 pending
        K.circle(42, 428, 6.5, { fill: '#FFFFFF', stroke: '#999', sw: 1.2 }) +
        K.txt(58, 432, '校验逻辑规则', { size: 11, fill: '#777' }) +
        K.txt(356, 432, '待执行', { size: 8.5, fill: '#999', anchor: 'end' }) +

        // Streaming Markdown prose with blinking cursor
        K.rect(18, 472, 354, 150, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(32, 496, '变更规划', { size: 12.5, weight: 800 }) +
        K.wrapTxt(32, 520, [
          '1. 拆分为 2 页',
          '2. + 作品集链接（网址）',
          '3. + 微信号（单行）',
          '4. IF 方向 = 设计 → 显示作品集',
        ], { size: 10.5, fill: '#262626', lh: 22 }) +
        // Live cursor bar
        K.rect(198, 574, 7, 14, { fill: '#1A1A1A', stroke: 'none', rx: 1 }) +

        // Composer with dark monochrome square 停止生成 button
        K.rect(14, 722, 362, 68, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 1.3, rx: 20 }) +
        K.txt(30, 760, '342 tok', { size: 10, mono: true, fill: '#666' }) +
        K.rect(272, 736, 92, 40, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 12 }) +
        K.rect(286, 750, 11, 11, { fill: '#FFFFFF', stroke: 'none', rx: 1.5 }) +
        K.txt(304, 760, '停止生成', { size: 10.5, weight: 700, fill: '#FFFFFF' });

      const body = bgEditorA() + K.sheet(82, '', sBody);
      const notes =
        K.note('L', 1, 186, ['用户改表指令', '自动带入当前表'], 74, 186) +
        K.note('L', 2, 378, ['可折叠思考链', '✓/●/○ 纵向轨'], 18, 378, { ring: [18, 282, 354, 174] }) +
        K.note('R', 3, 560, ['流式 Markdown', '末尾实心光标条'], 372, 560, { ring: [18, 472, 354, 178] }) +
        K.note('R', 4, 756, ['深色方块按钮', '中断 SSE 连接'], 364, 756, { ring: [272, 736, 92, 40] });
      return K.frame(uid, body, notes, { aria: 'W19 方案A AI流式思考链' });
    },

    B(uid) {
      // Scheme B: Full-height AI streaming command mode + live 2-page skeleton preview + prominent stop dock
      const stepCard = (y, icon, title, sub, right, state) =>
        K.rect(18, y, 354, 52, {
          fill: state === 'active' ? '#FFFFFF' : '#FAFAFA',
          stroke: state === 'active' ? '#1A1A1A' : '#D4D4D4',
          sw: state === 'active' ? 1.4 : 1,
          rx: 14,
        }) +
        K.circle(42, y + 26, 10, {
          fill: state === 'done' ? '#1A1A1A' : '#FFFFFF',
          stroke: state === 'wait' ? '#BDBDBD' : '#1A1A1A',
          sw: state === 'active' ? 1.5 : 1,
        }) +
        (state === 'active'
          ? K.circle(42, y + 26, 4.5, { fill: '#1A1A1A', stroke: '#1A1A1A' })
          : K.txt(42, y + 29.5, icon, { size: 9.5, anchor: 'middle', fill: state === 'done' ? '#FFFFFF' : '#999', weight: 700 })) +
        K.txt(62, y + 23, title, { size: 11, weight: state === 'wait' ? 400 : 700, fill: state === 'wait' ? '#777' : '#1A1A1A' }) +
        K.txt(62, y + 39, sub, { size: 8.5, mono: true, fill: '#666' }) +
        tag(302, y + 16, 58, 20, right, { mono: true, rx: 10, dark: state === 'active', size: 8 });

      const body =
        // Top live SSE hairline progress bar
        K.rect(0, 48, 390, 3, { fill: '#EFEFEF', stroke: 'none' }) +
        K.rect(0, 48, 248, 3, { fill: '#1A1A1A', stroke: 'none' }) +
        K.circle(30, 72, 14, { fill: '#FFFFFF', stroke: '#BFBFBF' }) +
        K.ico(22, 64, 16, 'back') +
        K.txt(54, 76, 'Antigravity · 流式思考中', { size: 13, weight: 800 }) +
        tag(304, 61, 68, 22, 'SSE 1.2s', { mono: true, rx: 11 }) +

        // Pinned user bubble banner
        K.rect(18, 100, 354, 48, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 14 }) +
        K.txt(32, 120, '指令 · 把报名表拆成两页，', { size: 10.5, weight: 600, fill: '#FFFFFF' }) +
        K.txt(32, 136, '选设计组时显示作品集', { size: 10.5, weight: 600, fill: '#FFFFFF' }) +

        // Collapsible thinking timeline cards
        K.txt(20, 170, '⌄ 思考链', { size: 10.5, weight: 700 }) +
        K.txt(370, 170, '2 / 3', { size: 9, mono: true, anchor: 'end', fill: '#666' }) +
        K.line(42, 206, 42, 326, { stroke: '#1A1A1A', dash: '2 2' }) +
        stepCard(180, '✓', '解析表单需求', '拆页 · 显隐', '4ms', 'done') +
        stepCard(240, '●', 'Antigravity', 'gemini-4-neon', '进行中', 'active') +
        stepCard(300, '○', '校验逻辑规则', '跳页检查', '排队', 'wait') +

        // Live 2-col mini preview of schema being built
        K.txt(20, 376, '实时骨架预演', { size: 9.5, weight: 700, fill: '#555' }) +
        K.rect(18, 386, 164, 86, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 }) +
        tag(28, 396, 30, 16, 'P1', { mono: true, rx: 5, size: 7.5 }) +
        K.txt(64, 408, '基本信息', { size: 9.5, weight: 700 }) +
        K.skel(28, 422, 118, 6, '#DCDCDC') +
        K.skel(28, 436, 98, 6, '#E5E5E5') +
        K.skel(28, 450, 126, 6, '#E5E5E5') +
        K.txt(195, 434, '→', { size: 14, anchor: 'middle', weight: 700 }) +
        K.rect(208, 386, 164, 86, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '4 2.5', rx: 12 }) +
        tag(218, 396, 30, 16, 'P2', { dark: true, mono: true, rx: 5, size: 7.5 }) +
        K.txt(254, 408, '方向与作品', { size: 9.5, weight: 700 }) +
        K.skel(218, 422, 108, 6, '#999') +
        tag(218, 436, 94, 18, 'IF 设计 → 作品', { mono: true, rx: 6, size: 7.5 }) +

        // Streaming Markdown card
        K.rect(18, 488, 354, 180, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 16 }) +
        K.clayOrb(42, 514, 14) +
        K.txt(64, 518, '实时回复', { size: 10.5, weight: 700 }) +
        K.line(30, 536, 358, 536, { stroke: '#EFEFEF' }) +
        K.wrapTxt(32, 560, [
          '• P1：姓名、邮箱、手机号',
          '• P2：参赛方向、作品集、微信号',
          '• R1：选「设计」显示作品集',
        ], { size: 10.5, fill: '#262626', lh: 24 }) +
        K.rect(188, 597, 8, 14, { fill: '#1A1A1A', stroke: 'none' }) +

        // Bottom thumb-zone Stop Capsule Dock (dark monochrome square!)
        K.rect(18, 744, 358, 58, { fill: '#E0E0E0', stroke: 'none', rx: 29 }) +
        K.rect(16, 740, 358, 58, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 29 }) +
        K.rect(128, 761, 15, 15, { fill: '#FFFFFF', stroke: 'none', rx: 2.5 }) +
        K.txt(154, 774, '停止生成 · 342 tok', { size: 12.5, weight: 700, fill: '#FFFFFF' });

      const notes =
        K.note('L', 1, 260, ['独立卡片时间轴', '3 步状态清晰'], 18, 260, { ring: [18, 180, 354, 174] }) +
        K.note('L', 2, 595, ['实时 Markdown', '带闪烁方块光标'], 18, 595) +
        K.note('R', 3, 428, ['同步预演拆页', '双列骨架实时长'], 372, 428, { ring: [18, 386, 354, 86] }) +
        K.note('R', 4, 750, ['底栏整条化身', '深色停止生成键'], 374, 768, { ring: [16, 740, 358, 58] });
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W19 方案B AI流式思考链' });
    },

    C(uid) {
      const dBody =
        // User transcript block
        K.rect(84, 96, 292, 54, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 2 }) +
        K.rect(84, 96, 3, 54, { fill: '#1A1A1A', stroke: 'none' }) +
        K.txt(94, 112, 'USER · 14:28 · MODE:EDIT', { size: 8, mono: true, fill: '#666', weight: 700 }) +
        K.wrapTxt(94, 128, ['把报名表拆成两页，选设计组时', '显示作品集'], { size: 10.5, weight: 600, lh: 15 }) +

        // Collapsible thinking rail log
        K.rect(84, 164, 292, 26, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 }) +
        K.txt(94, 181, '⌄ 思考链 · 进行中', { size: 9.5, weight: 700, fill: '#FFFFFF' }) +
        K.txt(366, 181, '1.2s', { size: 8.5, mono: true, fill: '#D4D4D4', anchor: 'end' }) +

        K.rect(84, 190, 292, 134, { fill: '#FAFAFA', stroke: '#1A1A1A', rx: 2 }) +
        K.line(101, 212, 101, 296, { stroke: '#999', sw: 1 }) +
        // 1
        K.rect(95, 206, 12, 12, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 1 }) +
        K.txt(101, 215, '✓', { size: 8, fill: '#FFF', anchor: 'middle' }) +
        K.txt(116, 216, '解析表单需求', { size: 10, weight: 600 }) +
        K.txt(366, 216, '4ms', { size: 8.5, mono: true, anchor: 'end', fill: '#555' }) +
        K.line(114, 232, 368, 232, { stroke: '#E5E5E5' }) +
        // 2
        K.rect(95, 246, 12, 12, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 1 }) +
        K.rect(98, 249, 6, 6, { fill: '#1A1A1A', stroke: 'none' }) +
        K.txt(116, 255, '连接服务器 Antigravity', { size: 10, weight: 700 }) +
        K.txt(116, 270, 'gemini-4-neon · SSE', { size: 8.5, mono: true, fill: '#555' }) +
        K.txt(366, 255, 'RUN', { size: 8, mono: true, anchor: 'end', weight: 700 }) +
        K.line(114, 282, 368, 282, { stroke: '#E5E5E5' }) +
        // 3
        K.rect(95, 294, 12, 12, { fill: '#FFFFFF', stroke: '#999', rx: 1 }) +
        K.txt(116, 304, '校验逻辑规则', { size: 10, fill: '#777' }) +
        K.txt(366, 304, 'WAIT', { size: 8, mono: true, anchor: 'end', fill: '#999' }) +

        // Streaming Markdown prose block
        K.txt(84, 348, 'ASSISTANT', { size: 8, mono: true, fill: '#666', weight: 700 }) +
        K.line(84, 355, 376, 355, { stroke: '#1A1A1A' }) +
        K.wrapTxt(84, 376, [
          '## 变更计划',
          '- P1 基本信息 / P2 方向与作品',
          '- + 作品集（网址）',
          '- + 微信号（单行）',
          '- IF 方向 = 设计 → 显示作品集',
        ], { size: 10, lh: 20, fill: '#1A1A1A' }) +

        // JSON patch code stream snippet
        K.rect(84, 502, 292, 118, { fill: '#F4F4F4', stroke: '#BFBFBF', rx: 2 }) +
        K.txt(94, 520, 'PATCH STREAM · JSON', { size: 7.5, mono: true, fill: '#777' }) +
        K.line(84, 527, 376, 527, { stroke: '#D4D4D4' }) +
        K.wrapTxt(94, 545, [
          '01  { "op": "splitPage", "at": 4,',
          '02    "title": "方向与作品" },',
          '03  { "op": "addField", "id": "f_port",',
          '04    "type": "url", "req": false }',
        ], { size: 8.5, mono: true, lh: 16, fill: '#262626' }) +
        K.rect(288, 583, 6, 12, { fill: '#1A1A1A', stroke: 'none' }) +

        // Bottom composer with sharp dark square 停止生成
        K.line(68, 728, 390, 728, { stroke: '#1A1A1A' }) +
        K.txt(84, 750, '342 TOK', { size: 8, mono: true, fill: '#666' }) +
        K.rect(84, 762, 198, 40, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 2 }) +
        K.txt(94, 786, '生成中…', { size: 10, fill: '#999' }) +
        K.rect(290, 762, 86, 40, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 }) +
        K.rect(302, 777, 10, 10, { fill: '#FFFFFF', stroke: 'none' }) +
        K.txt(318, 786, '停止生成', { size: 10, weight: 700, fill: '#FFFFFF' });

      const body =
        bgEditorC({ activeIdx: 2, shimmer: true }) +
        K.peekDrawer('● ANTIGRAVITY · SSE', dBody, { dx: 68, right: 'LIVE' });

      const notes =
        K.note('L', 1, 250, ['等宽思考链日志', '含耗时与状态码'], 84, 250) +
        K.note('L', 2, 576, ['左画布斜线预热', '标示待写入区域'], 48, 576, { ring: [30, 518, 38, 126] }) +
        K.note('R', 3, 558, ['实时补丁流代码', '末尾块状光标'], 376, 558, { ring: [84, 502, 292, 118] }) +
        K.note('R', 4, 750, ['直角深色方块', '一键停止生成'], 376, 782);
      return K.frame(uid, body, notes, { aria: 'W19 方案C AI流式思考链' });
    },
  };

  /* ============================================================================
   * W20 — AI 变更卡片与撤回 (Sheet/Screen: AiDiff)
   * Must show BOTH real states: applied SchemaArtifactCard + pending fallback card!
   * ============================================================================ */
  D.W20 = {
    A(uid) {
      const sBody =
        // Header
        K.circle(26, 112, 4.5, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.txt(38, 116, 'Antigravity', { size: 14, weight: 800 }) +
        tag(118, 102, 50, 19, '已完成', { rx: 9.5, size: 8 }) +
        K.ico(322, 103, 16, 'gear') +
        K.ico(354, 103, 16, 'close') +
        K.line(0, 130, 390, 130, { stroke: '#E5E5E5' }) +

        // Assistant header chip
        K.clayOrb(32, 156, 12) +
        K.txt(52, 160, 'Antigravity · v13', { size: 11, weight: 700 }) +

        // Card 1: APPLIED SchemaArtifactCard
        K.rect(16, 182, 358, 286, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 14 }) +
        K.rect(16, 182, 358, 38, { fill: '#F7F7F7', stroke: 'none', rx: 14 }) +
        K.rect(16, 206, 358, 14, { fill: '#F7F7F7', stroke: 'none' }) +
        K.line(16, 220, 374, 220, { stroke: '#D4D4D4' }) +
        tag(28, 192, 66, 20, '✓ 已应用', { dark: true, rx: 10, size: 8.5 }) +
        K.txt(102, 206, 'v13', { size: 10.5, weight: 700, mono: true }) +
        K.txt(362, 206, '14:28', { size: 8.5, mono: true, anchor: 'end', fill: '#777' }) +

        // Diff summary capsules (+ 微信号, + 作品集, ~ 2 页)
        K.txt(28, 242, '变更', { size: 9, fill: '#777', weight: 600 }) +
        K.pill(28, 250, 72, 24, '+ 微信号', true) +
        K.pill(106, 250, 72, 24, '+ 作品集', true) +
        K.pill(184, 250, 62, 24, '~ 2 页', false) +
        K.pill(252, 250, 70, 24, '+ 1 规则', false) +

        // Field preview pills
        K.txt(28, 294, '字段', { size: 9, fill: '#777', weight: 600 }) +
        K.rect(28, 302, 334, 42, { fill: '#FAFAFA', stroke: '#E0E0E0', rx: 9 }) +
        tag(36, 312, 84, 22, '微信号 · 单行', { rx: 6, size: 8.5 }) +
        tag(126, 312, 84, 22, '作品集 · 网址', { rx: 6, size: 8.5 }) +
        tag(216, 312, 118, 22, 'IF 设计 → 作品集', { rx: 6, size: 8, mono: true }) +

        // 4 action buttons (2x2 grid)
        K.btn(28, 356, 162, 32, '试填预览', 'solid', 8) +
        K.btn(200, 356, 162, 32, '查看逻辑', 'outline', 8) +
        K.btn(28, 396, 162, 32, '定位变更', 'soft', 8) +
        K.btn(200, 396, 162, 32, '撤回', 'outline', 8) +

        // Bottom engine badge bar
        K.line(16, 440, 374, 440, { stroke: '#E5E5E5' }) +
        K.ico(28, 447, 13, 'spark') +
        K.txt(46, 458, 'Antigravity · gemini-4-neon', { size: 9, mono: true, weight: 600, fill: '#333' }) +

        // Card 2: Compact PENDING state card
        K.rect(16, 498, 358, 152, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1.2, dash: '5 3', rx: 14 }) +
        `<rect x="16" y="498" width="358" height="32" rx="14" fill="url(#wf-hatch)" opacity="0.22"/>` +
        tag(28, 505, 62, 19, '! 待确认', { rx: 9.5, size: 8 }) +
        K.txt(98, 518, '有手动改动', { size: 10.5, weight: 700 }) +
        K.line(16, 532, 374, 532, { stroke: '#D4D4D4' }) +
        K.pill(28, 546, 74, 22, '+ 饮食偏好', false) +
        K.pill(108, 546, 62, 22, '~ 1 规则', false) +
        K.btn(28, 580, 186, 34, '仍要应用', 'solid', 8) +
        K.btn(224, 580, 138, 34, '丢弃', 'outline', 8) +
        K.line(16, 622, 374, 622, { stroke: '#E5E5E5' }) +
        tag(28, 627, 108, 18, '容灾 · 本地建筑师', { rx: 4, size: 8, mono: true }) +

        // Bottom composer bar
        K.rect(16, 740, 358, 48, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 24 }) +
        K.txt(34, 768, '继续微调…', { size: 10.5, fill: '#888' }) +
        K.circle(350, 764, 16, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +
        K.ico(342, 756, 16, 'send');

      const body = bgEditorA() + K.sheet(76, '', sBody);
      const notes =
        K.note('L', 1, 265, ['已应用态 Diff', '+/~ 胶囊摘要'], 16, 265, { ring: [16, 182, 358, 286] }) +
        K.note('L', 2, 574, ['手动改动冲突态', '阻止静默覆盖'], 16, 574, { ring: [16, 498, 358, 152] }) +
        K.note('R', 3, 412, ['4 项直达动作', '一键撤回改动'], 362, 412) +
        K.note('R', 4, 636, ['底部引擎徽章', '区分云端与容灾'], 374, 636);
      return K.frame(uid, body, notes, { aria: 'W20 方案A AI变更卡片' });
    },

    B(uid) {
      // Scheme B: Full-height AI command mode showing stacked artifact decks
      const kpiBox = (x, num, lbl) =>
        K.rect(x, 182, 102, 44, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 10 }) +
        K.txt(x + 51, 203, num, { size: 13, mono: true, weight: 800, anchor: 'middle' }) +
        K.txt(x + 51, 218, lbl, { size: 8.5, fill: '#666', anchor: 'middle' });

      const body =
        K.circle(30, 70, 14, { fill: '#FFFFFF', stroke: '#BFBFBF' }) +
        K.ico(22, 62, 16, 'back') +
        K.txt(54, 74, 'AI 变更快照 · 2', { size: 13.5, weight: 800 }) +
        K.pill(298, 59, 74, 24, '历史 ⌄', false) +

        // Elevated Card 1 (Applied)
        K.rect(20, 120, 354, 294, { fill: '#E2E2E2', stroke: 'none', rx: 18 }) +
        K.rect(16, 116, 354, 294, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 18 }) +
        tag(28, 128, 64, 20, '✓ 已应用', { dark: true, rx: 10, size: 8.5 }) +
        K.txt(356, 142, 'Antigravity · gemini-4-neon', { size: 8.5, mono: true, anchor: 'end', fill: '#555' }) +
        // 3 KPI counters
        kpiBox(28, '+2', '新增字段') +
        kpiBox(140, '~2 页', '分页') +
        kpiBox(252, '+1', '规则') +
        // Diff pills
        K.pill(28, 238, 74, 24, '+ 微信号', true) +
        K.pill(108, 238, 74, 24, '+ 作品集', true) +
        K.pill(188, 238, 62, 24, '~ 2 页', false) +
        // Field preview strip
        K.rect(28, 274, 330, 44, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        tag(40, 286, 76, 20, '微信号 · 单行', { rx: 10, size: 8 }) +
        tag(122, 286, 76, 20, '作品集 · 网址', { rx: 10, size: 8 }) +
        tag(204, 286, 88, 20, 'IF 设计显示', { rx: 10, size: 8 }) +
        // 3 pill buttons + wide Undo
        K.btn(28, 330, 104, 32, '试填预览', 'solid', 16) +
        K.btn(140, 330, 104, 32, '查看逻辑', 'outline', 16) +
        K.btn(252, 330, 106, 32, '定位变更', 'soft', 16) +
        K.btn(28, 370, 330, 30, '↩ 撤回', 'outline', 15) +

        // Card 2: Compact Pending / Fallback Deck Card
        K.rect(22, 456, 346, 8, { fill: '#F0F0F0', stroke: '#BFBFBF', rx: 4 }) +
        K.rect(16, 462, 354, 146, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, dash: '5 3', rx: 18 }) +
        tag(30, 478, 62, 20, '! 待确认', { rx: 10, size: 8 }) +
        K.txt(100, 492, '有手动改动', { size: 11, weight: 800 }) +
        K.txt(356, 492, '14:27', { size: 8.5, mono: true, fill: '#777', anchor: 'end' }) +
        K.pill(30, 514, 74, 22, '+ 饮食偏好', false) +
        K.pill(110, 514, 62, 22, '~ 1 页', false) +
        tag(246, 514, 110, 22, '容灾 · 本地建筑师', { mono: true, rx: 11, size: 8 }) +
        K.btn(30, 554, 158, 38, '丢弃', 'outline', 19) +
        K.btn(198, 554, 158, 38, '仍要应用', 'solid', 19) +

        // Quick follow-up chips
        K.pill(16, 682, 106, 26, '把微信号设必填', false) +
        K.pill(128, 682, 92, 26, '切暗夜主题', false) +
        K.pill(226, 682, 110, 26, '追加手写签名', false) +

        // Floating Dock composer
        K.chromeB({ top: false, dockHint: '输入指令…', dockRight: 'send' });

      const notes =
        K.note('L', 1, 205, ['三联数字摘要', '秒懂改动规模'], 28, 205, { ring: [28, 182, 326, 44] }) +
        K.note('L', 2, 535, ['虚线待确认卡', '展示容灾降级'], 16, 535, { ring: [16, 462, 354, 146] }) +
        K.note('R', 3, 385, ['宽幅撤回按钮', '防误操作回退'], 358, 385) +
        K.note('R', 4, 695, ['追问推荐胶囊', '拇指一键续改'], 336, 695);
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W20 方案B AI变更卡片' });
    },

    C(uid) {
      const dBody =
        // Card 1: Sharp Swiss Diff Artifact (APPLIED)
        K.rect(84, 108, 292, 266, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 2 }) +
        K.rect(84, 108, 292, 28, { fill: '#1A1A1A', stroke: 'none' }) +
        K.txt(94, 126, '✓ 已应用 · v13', { size: 9, mono: true, weight: 700, fill: '#FFFFFF' }) +
        K.txt(368, 126, '14:28', { size: 8, mono: true, fill: '#D4D4D4', anchor: 'end' }) +

        // Monospace diff table rows
        K.txt(94, 158, '+ 微信号', { size: 10.5, mono: true, weight: 700 }) +
        K.txt(224, 158, 'TEXT · P2', { size: 8.5, mono: true, fill: '#666' }) +
        tag(318, 145, 48, 18, 'ADDED', { dark: true, mono: true, rx: 2, size: 7 }) +
        K.line(92, 170, 368, 170, { stroke: '#E5E5E5' }) +

        K.txt(94, 190, '+ 作品集', { size: 10.5, mono: true, weight: 700 }) +
        K.txt(224, 190, 'URL · P2', { size: 8.5, mono: true, fill: '#666' }) +
        tag(318, 177, 48, 18, 'ADDED', { dark: true, mono: true, rx: 2, size: 7 }) +
        K.line(92, 202, 368, 202, { stroke: '#E5E5E5' }) +

        K.txt(94, 222, '~ 2 页', { size: 10.5, mono: true, weight: 700 }) +
        K.txt(224, 222, 'SPLIT AT 04', { size: 8.5, mono: true, fill: '#666' }) +
        tag(318, 209, 48, 18, 'MOD', { mono: true, rx: 2, size: 7 }) +
        K.line(92, 234, 368, 234, { stroke: '#E5E5E5' }) +

        // Preview chips row
        tag(94, 243, 66, 18, 'f_wechat', { mono: true, rx: 2, size: 7.5 }) +
        tag(166, 243, 72, 18, 'f_portfolio', { mono: true, rx: 2, size: 7.5 }) +
        tag(244, 243, 78, 18, 'R1: 设计→显', { mono: true, rx: 2, size: 7.5 }) +

        // 4 sharp segmented action cells (2x2)
        K.line(84, 274, 376, 274, { stroke: '#1A1A1A' }) +
        K.txt(157, 299, '试填预览', { size: 10, weight: 700, anchor: 'middle' }) +
        K.line(230, 274, 230, 346, { stroke: '#D4D4D4' }) +
        K.txt(303, 299, '查看逻辑', { size: 10, weight: 600, anchor: 'middle' }) +
        K.line(84, 310, 376, 310, { stroke: '#D4D4D4' }) +
        K.txt(157, 334, '定位变更', { size: 10, weight: 600, anchor: 'middle' }) +
        K.txt(303, 334, '撤回', { size: 10, weight: 700, anchor: 'middle' }) +
        K.line(84, 346, 376, 346, { stroke: '#1A1A1A' }) +
        // Engine footer
        K.rect(84, 347, 292, 26, { fill: '#F4F4F4', stroke: 'none' }) +
        K.txt(94, 364, 'Antigravity · gemini-4-neon', { size: 8, mono: true, weight: 600 }) +

        // Card 2: PENDING fallback card
        K.rect(84, 412, 292, 152, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '4 2.5', rx: 2 }) +
        `<rect x="84" y="412" width="292" height="26" fill="url(#wf-hatch)" opacity="0.28"/>` +
        K.line(84, 438, 376, 438, { stroke: '#1A1A1A', sw: 0.8 }) +
        K.txt(94, 429, '[!] 待确认 · 有手动改动', { size: 9.5, weight: 700 }) +
        K.txt(366, 429, 'v11 ≠ v12', { size: 7.5, mono: true, anchor: 'end', fill: '#555' }) +
        K.txt(94, 466, '+ 饮食偏好 · ~ 1 规则', { size: 9.5, mono: true }) +
        K.btn(94, 488, 134, 32, '仍要应用', 'solid', 2) +
        K.btn(234, 488, 132, 32, '丢弃', 'outline', 2) +
        K.line(84, 534, 376, 534, { stroke: '#D4D4D4' }) +
        K.txt(94, 553, '容灾 · 本地建筑师', { size: 8.5, mono: true, weight: 700, fill: '#333' }) +

        // Bottom thin composer
        K.line(68, 760, 390, 760, { stroke: '#1A1A1A' }) +
        K.input(84, 772, 232, '', '输入指令…', { h: 34, rx: 2 }) +
        K.btn(324, 772, 52, 34, '发送', 'solid', 2);

      const body =
        bgEditorC({ activeIdx: 5, diffBars: true }) +
        K.peekDrawer('AI DIFF', dBody, { dx: 68, right: 'v13' });

      const notes =
        K.note('L', 1, 195, ['等宽 Diff 账本', '+ / ~ 变更行'], 84, 195) +
        K.note('L', 2, 560, ['左画布标出 + 栏', '对照新增字段'], 42, 560, { ring: [28, 522, 40, 120] }) +
        K.note('R', 3, 310, ['四格无圆角按钮', '支持一键撤回'], 376, 310, { ring: [84, 274, 292, 72] }) +
        K.note('R', 4, 488, ['待确认冲突卡', '含本地建筑师标'], 376, 488, { ring: [84, 412, 292, 152] });
      return K.frame(uid, body, notes, { aria: 'W20 方案C AI变更卡片' });
    },
  };

  /* ============================================================================
   * W21 — AI 模型路由与行内生成 (Sheet: AiModels & Inline)
   * All 6 server Antigravity options + qwen-plus + 本地建筑师 + settings + InlineAiPrompt
   * ============================================================================ */
  D.W21 = {
    A(uid) {
      const mRow = (y, name, badge, sel = false) =>
        (sel ? K.rect(22, y, 346, 36, { fill: '#F2F2F2', stroke: '#1A1A1A', sw: 1.1, rx: 8 }) : K.line(28, y + 36, 362, y + 36, { stroke: '#EFEFEF' })) +
        K.circle(38, y + 18, 6, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: sel ? 1.6 : 1 }) +
        (sel ? K.circle(38, y + 18, 3, { fill: '#1A1A1A', stroke: '#1A1A1A' }) : '') +
        K.txt(52, y + 22, name, { size: 11, weight: sel ? 700 : 500 }) +
        tag(312, y + 9, 44, 18, badge, { dark: badge === 'agy' && sel, mono: true, rx: 9, size: 7.5 });

      const sBody =
        // Model selector list (all 8: auto + 5 agy + qwen-plus + 本地建筑师)
        K.txt(18, 148, '模型路由', { size: 10, weight: 700, fill: '#555' }) +
        K.rect(16, 156, 358, 304, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 12 }) +
        mRow(162, 'auto 智能路由', 'agy') +
        mRow(199, 'Gemini 4 Neon · 极速', 'agy', true) +
        mRow(236, 'Gemini 4 Carbon · 均衡', 'agy') +
        mRow(273, 'Gemini 4 Hydrogen · 深度', 'agy') +
        mRow(310, 'Claude Sonnet 5.5', 'agy') +
        mRow(347, 'Claude Opus 5.5', 'agy') +
        mRow(384, 'qwen-plus', 'LLM') +
        mRow(421, '本地建筑师', '本地') +

        // Auto-apply toggle card
        K.rect(16, 476, 358, 48, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(28, 504, '自动应用到画布', { size: 11, weight: 600 }) +
        K.toggle(324, 490, true) +

        // Collapsed monochrome [DEV] custom endpoint row (not expanded by default!)
        K.rect(16, 536, 358, 44, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '4 3', rx: 12 }) +
        tag(28, 549, 36, 18, 'DEV', { mono: true, rx: 4, size: 7.5, fill: '#EFEFEF' }) +
        K.txt(72, 562, '自定义端点', { size: 10.5, weight: 500, fill: '#555' }) +
        K.ico(348, 551, 14, 'chev') +

        // Bottom Inset: InlineAiPrompt bar on canvas
        K.txt(18, 616, '行内 AI', { size: 9.5, weight: 700, fill: '#444' }) +
        K.rect(16, 624, 358, 114, { fill: '#F4F4F4', stroke: '#999', dash: '4 3', rx: 12 }) +
        K.skel(28, 636, 130, 8, '#DCDCDC') +
        K.rect(24, 656, 342, 48, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 12 }) +
        K.clayOrb(46, 680, 13) +
        K.txt(66, 684, '✦ 加一组 T 恤尺码与收件地址', { size: 10.5, weight: 600 }) +
        K.btn(296, 666, 60, 28, '生成', 'solid', 14) +
        K.skel(28, 718, 180, 8, '#DCDCDC') +

        K.btn(16, 780, 358, 36, '确认', 'solid', 10);

      const body = bgEditorA() + K.sheet(82, 'AI 模型路由', sBody, { right: '● 在线' });
      const notes =
        K.note('L', 1, 270, ['5 款 agy 模型', '+ auto 智能路由'], 16, 270, { ring: [16, 156, 358, 228] }) +
        K.note('L', 2, 558, ['自定义端点折叠', '开发者模式可见'], 16, 558, { ring: [16, 536, 358, 44] }) +
        K.note('R', 3, 418, ['含 qwen 与', '本地建筑师容灾'], 374, 418) +
        K.note('R', 4, 680, ['画布行内插入条', '就地生成题目'], 366, 680, { ring: [24, 656, 342, 48] });
      return K.frame(uid, body, notes, { aria: 'W21 方案A AI模型路由与行内' });
    },

    B(uid) {
      // Scheme B: Live InlineAiPrompt embedded in canvas peeking at TOP + 2-column 8-engine grid in floatModal!
      const mTile = (x, y, name, sub, badge, sel = false) =>
        K.rect(x, y, 162, 62, {
          fill: sel ? '#1A1A1A' : '#FFFFFF',
          stroke: sel ? '#1A1A1A' : '#CFCFCF',
          sw: sel ? 1.4 : 1,
          rx: 12,
        }) +
        tag(x + 10, y + 9, 36, 16, badge, {
          dark: false,
          fill: sel ? '#333333' : '#F2F2F2',
          fg: sel ? '#FFFFFF' : '#262626',
          mono: true,
          rx: 8,
          size: 7,
        }) +
        (sel ? K.txt(x + 150, y + 20, '✓', { size: 10, fill: '#FFFFFF', anchor: 'end', weight: 700 }) : '') +
        K.txt(x + 10, y + (sub ? 40 : 45), name, { size: 9.5, weight: 700, fill: sel ? '#FFFFFF' : '#1A1A1A' }) +
        (sub ? K.txt(x + 10, y + 53, sub, { size: 7.5, fill: sel ? '#D4D4D4' : '#777' }) : '');

      const mBody =
        // 4x2 model tile grid
        mTile(28, 224, 'auto 智能路由', '', 'agy') +
        mTile(200, 224, 'Gemini 4 Neon', '极速', 'agy', true) +
        mTile(28, 294, 'Gemini 4 Carbon', '均衡', 'agy') +
        mTile(200, 294, 'Gemini 4 Hydrogen', '深度', 'agy') +
        mTile(28, 364, 'Claude Sonnet 5.5', '', 'agy') +
        mTile(200, 364, 'Claude Opus 5.5', '', 'agy') +
        mTile(28, 434, 'qwen-plus', '', 'LLM') +
        mTile(200, 434, '本地建筑师', '', '本地') +

        // Auto-apply toggle
        K.rect(28, 514, 334, 46, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(40, 541, '自动应用到画布', { size: 10.5, weight: 700 }) +
        K.toggle(314, 527, true) +

        // Collapsed monochrome [DEV] custom endpoint row
        K.rect(28, 574, 334, 44, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '4 3', rx: 12 }) +
        tag(40, 587, 36, 18, 'DEV', { mono: true, rx: 4, size: 7.5, fill: '#EFEFEF' }) +
        K.txt(84, 600, '自定义端点', { size: 10, weight: 600, fill: '#555' }) +
        K.ico(338, 589, 14, 'chev') +

        K.btn(28, 666, 334, 38, '使用 Gemini 4 Neon', 'solid', 19);

      const inlineTop =
        // Crisp live InlineAiPrompt floating ABOVE the scrim at top of screen to demonstrate canvas position!
        K.rect(14, 102, 362, 52, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 16 }) +
        K.clayOrb(38, 128, 12) +
        K.txt(58, 132, '✦ 住宿 + 饮食偏好题组', { size: 10.5, weight: 600 }) +
        K.btn(306, 114, 58, 28, '生成', 'solid', 14);

      const body =
        bgEditorB() +
        K.floatModal(174, 548, 'AI 模型路由', mBody) +
        inlineTop +
        K.chromeB({ top: false, dockMode: 'studio' });

      const notes =
        K.note('L', 1, 128, ['行内 AI 插入条', '直接嵌入题间'], 14, 128, { ring: [14, 102, 362, 52] }) +
        K.note('L', 2, 365, ['2×4 模型方格', '区分 agy 与本地'], 28, 365, { ring: [28, 224, 334, 272] }) +
        K.note('R', 3, 255, ['当前选中 Neon', '反白黑卡强调'], 362, 255) +
        K.note('R', 4, 596, ['自定义端点折叠', '开发者模式可见'], 362, 596, { ring: [28, 574, 334, 44] });
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W21 方案B AI模型路由与行内' });
    },

    C(uid) {
      const rRow = (y, name, prov, tier, sel = false) =>
        (sel ? K.rect(84, y, 292, 30, { fill: '#1A1A1A', stroke: 'none' }) : '') +
        K.txt(92, y + 19, sel ? '●' : '○', { size: 9, fill: sel ? '#FFFFFF' : '#777' }) +
        K.txt(108, y + 19, name, { size: 9.5, weight: sel ? 700 : 500, fill: sel ? '#FFFFFF' : '#1A1A1A' }) +
        K.txt(292, y + 19, prov, { size: 8, mono: true, anchor: 'middle', fill: sel ? '#D4D4D4' : '#555' }) +
        K.txt(370, y + 19, tier, { size: 8, mono: true, anchor: 'end', fill: sel ? '#FFFFFF' : '#777' }) +
        K.line(84, y + 30, 376, y + 30, { stroke: '#E5E5E5' });

      const dBody =
        // Table header
        K.rect(84, 96, 292, 22, { fill: '#F4F4F4', stroke: 'none' }) +
        K.line(84, 96, 376, 96, { stroke: '#1A1A1A' }) +
        K.txt(108, 111, 'MODEL', { size: 8, mono: true, weight: 700 }) +
        K.txt(292, 111, 'TAG', { size: 8, mono: true, weight: 700, anchor: 'middle' }) +
        K.txt(370, 111, 'TIER', { size: 8, mono: true, weight: 700, anchor: 'end' }) +
        K.line(84, 118, 376, 118, { stroke: '#1A1A1A', sw: 0.8 }) +
        rRow(118, 'auto 智能路由', 'agy', 'AUTO') +
        rRow(148, 'Gemini 4 Neon · 极速', 'agy', 'FAST', true) +
        rRow(178, 'Gemini 4 Carbon · 均衡', 'agy', 'BAL') +
        rRow(208, 'Gemini 4 Hydrogen · 深度', 'agy', 'DEEP') +
        rRow(238, 'Claude Sonnet 5.5', 'agy', 'PRO') +
        rRow(268, 'Claude Opus 5.5', 'agy', 'MAX') +
        rRow(298, 'qwen-plus', 'LLM', 'EXT') +
        rRow(328, '本地建筑师', '本地', 'SAFE') +

        // Policy settings
        K.rect(84, 380, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.line(84, 380, 376, 380, { stroke: '#1A1A1A' }) +
        K.txt(90, 393.5, 'SETTINGS', { size: 8, mono: true, weight: 700 }) +
        K.txt(84, 424, 'AUTO_APPLY', { size: 8.5, mono: true, fill: '#666', weight: 700 }) +
        K.txt(154, 424, '自动应用到画布', { size: 10.5 }) +
        K.toggle(340, 409, true) +
        K.line(84, 440, 376, 440, { stroke: '#E5E5E5' }) +

        // Collapsed monochrome [DEV] custom endpoint row
        K.rect(84, 456, 292, 36, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '3 2.5', rx: 2 }) +
        tag(94, 465, 34, 18, 'DEV', { mono: true, rx: 2, size: 7.5, fill: '#EFEFEF' }) +
        K.txt(136, 478, '自定义端点', { size: 10, fill: '#555' }) +
        K.ico(354, 467, 14, 'chev') +
        K.line(84, 514, 376, 514, { stroke: '#1A1A1A' }) +

        // Bottom Inset: InlineAiPrompt schematic
        K.txt(84, 540, '行内 AI', { size: 8.5, mono: true, weight: 700, fill: '#555' }) +
        K.rect(84, 548, 292, 134, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '3 2', rx: 2 }) +
        K.txt(94, 568, '02 联系邮箱 (MAIL)', { size: 8.5, mono: true, fill: '#999' }) +
        K.line(94, 576, 366, 576, { stroke: '#E0E0E0' }) +
        K.rect(92, 586, 276, 56, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 2 }) +
        K.txt(102, 606, '✦ /ai', { size: 8, mono: true, weight: 700 }) +
        K.txt(102, 626, '加一组 T 恤尺码与地址_', { size: 10, fill: '#1A1A1A' }) +
        K.btn(306, 600, 52, 28, '↵ 生成', 'solid', 2) +
        K.line(94, 652, 366, 652, { stroke: '#E0E0E0' }) +
        K.txt(94, 668, '03 参赛方向 (RADIO)', { size: 8.5, mono: true, fill: '#999' }) +

        K.btn(84, 778, 292, 34, '保存', 'solid', 2);

      const body =
        bgEditorC({ activeIdx: 2, insertLine: true }) +
        K.peekDrawer('AI ROUTING · 8', dBody, { dx: 68, right: 'AGY' });

      const notes =
        K.note('L', 1, 225, ['8 行路由规格表', '等宽标明分级'], 84, 225, { ring: [84, 96, 292, 262] }) +
        K.note('L', 2, 614, ['行内 AI 组件', '插在 02 与 03 间'], 84, 614) +
        K.note('R', 3, 456, ['自定义端点折叠', '开发者模式可见'], 376, 474, { ring: [84, 456, 292, 36] }) +
        K.note('R', 4, 614, ['画布行内 AI', '回车就地生成'], 368, 614, { ring: [92, 586, 276, 56] });
      return K.frame(uid, body, notes, { aria: 'W21 方案C AI模型路由与行内' });
    },
  };

  /* ============================================================================
   * W22 — 外观主题与封面上传 (Sheet: ThemeStudio)
   * 6 preset theme rows (STRICT MONOCHROME!), 12-tile white-clay cover grid,
   * 相册上传封面 (/assets) + Logo toggle, button/radius/font/display mode segs
   * ============================================================================ */
  D.W22 = {
    A(uid) {
      const themes = [
        { n: '冰瓷磨砂', bg: '#F7F7F7', fg: '#1A1A1A', rx: 6, act: true },
        { n: '冰蓝暗夜', bg: '#1A1A1A', fg: '#FFFFFF', rx: 6 },
        { n: '冰雾琉璃', bg: '#FFFFFF', fg: '#333333', rx: 8, dash: '2 1.5' },
        { n: '黑白画廊', bg: '#FFFFFF', fg: '#1A1A1A', rx: 0, sw: 1.6 },
        { n: '暖石手稿', bg: '#EFEFEF', fg: '#262626', rx: 4 },
        { n: '建筑灰阶', bg: '#E5E5E5', fg: '#1A1A1A', rx: 2, hatch: true },
      ];
      let tRows = '';
      themes.forEach((t, i) => {
        const y = 172 + i * 31;
        tRows +=
          (t.act ? K.rect(22, y, 346, 28, { fill: '#F2F2F2', stroke: '#1A1A1A', rx: 8 }) : K.line(26, y + 29, 364, y + 29, { stroke: '#EFEFEF' })) +
          K.rect(30, y + 5, 28, 18, { fill: t.bg, stroke: '#1A1A1A', sw: t.sw ?? 1, rx: t.rx / 2, dash: t.dash ?? '' }) +
          (t.hatch ? `<rect x="30" y="${y + 5}" width="28" height="18" fill="url(#wf-hatch)" opacity="0.4"/>` : '') +
          K.line(36, y + 14, 52, y + 14, { stroke: t.fg, sw: 1.8 }) +
          K.txt(68, y + 18, t.n, { size: 10.5, weight: t.act ? 700 : 500 }) +
          (t.act ? K.txt(356, y + 18, '✓', { size: 11, weight: 800, anchor: 'end' }) : '');
      });

      // 12-tile white-clay cover picker grid (6 cols × 2 rows)
      let covers = '';
      for (let i = 0; i < 12; i++) {
        const r = Math.floor(i / 6);
        const c = i % 6;
        const bx = 24 + c * 57;
        const by = 398 + r * 42;
        const sel = i === 0;
        covers +=
          K.rect(bx + 1, by + 1.5, 51, 35, { fill: '#E8E8E8', stroke: 'none', rx: 6 }) +
          K.rect(bx, by, 51, 35, { fill: '#FFFFFF', stroke: sel ? '#1A1A1A' : '#BFBFBF', sw: sel ? 1.6 : 0.9, rx: 6 }) +
          (i % 3 === 0
            ? K.rect(bx + 15, by + 8, 21, 14, { fill: '#FAFAFA', stroke: '#999', sw: 0.8, rx: 2 })
            : i % 3 === 1
            ? K.circle(bx + 25.5, by + 15, 7, { fill: '#FAFAFA', stroke: '#999', sw: 0.8 })
            : `<path d="M${bx + 17} ${by + 23} V${by + 13} A8.5 7 0 0 1 ${bx + 34} ${by + 13} V${by + 23} Z" fill="#FAFAFA" stroke="#999" stroke-width="0.8"/>`) +
          K.txt(bx + 25.5, by + 31, `C${String(i + 1).padStart(2, '0')}`, { size: 6.5, mono: true, anchor: 'middle', fill: sel ? '#1A1A1A' : '#888', weight: sel ? 700 : 400 });
      }

      const sBody =
        K.txt(18, 162, '预设主题', { size: 10, weight: 700, fill: '#555' }) +
        K.rect(16, 168, 358, 196, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 12 }) +
        tRows +

        // 12-tile cover picker
        K.txt(18, 384, '封面图', { size: 10, weight: 700, fill: '#555' }) +
        K.rect(16, 390, 358, 142, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        covers +
        K.btn(24, 488, 194, 34, '↑ 相册上传封面', 'outline', 8) +
        K.rect(226, 488, 140, 34, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 8 }) +
        K.txt(238, 509, '显示 Logo', { size: 10, weight: 600 }) +
        K.toggle(322, 495, true) +

        // Segmented controls card
        K.txt(18, 552, '样式', { size: 10, weight: 700, fill: '#555' }) +
        K.rect(16, 558, 358, 194, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(28, 584, '按钮', { size: 10, weight: 600 }) +
        K.seg(104, 567, 258, 28, ['实心', '描边', '柔灰'], 0, 7) +
        K.line(28, 606, 362, 606, { stroke: '#E5E5E5' }) +
        K.txt(28, 632, '圆角', { size: 10, weight: 600 }) +
        K.seg(104, 615, 258, 28, ['直角', '中圆角', '胶囊'], 1, 7) +
        K.line(28, 654, 362, 654, { stroke: '#E5E5E5' }) +
        K.txt(28, 680, '字体', { size: 10, weight: 600 }) +
        K.seg(104, 663, 258, 28, ['无衬线', '衬线', '等宽'], 0, 7) +
        K.line(28, 702, 362, 702, { stroke: '#E5E5E5' }) +
        K.txt(28, 728, '展示', { size: 10, weight: 600 }) +
        K.seg(104, 711, 258, 30, ['经典分页', '单题卡片'], 0, 8) +

        K.btn(16, 778, 358, 36, '应用主题', 'solid', 10);

      const body = bgEditorA() + K.sheet(98, '外观主题与封面', sBody, { right: '重置' });
      const notes =
        K.note('L', 1, 260, ['6 套预设主题行', '纯黑白灰表达'], 16, 260, { ring: [16, 168, 358, 196] }) +
        K.note('L', 2, 658, ['按钮/圆角/字体', '分段控件直调'], 16, 658, { ring: [16, 558, 358, 206] }) +
        K.note('R', 3, 442, ['12 格纯白白模', '封面网格挑选'], 374, 442, { ring: [16, 390, 358, 142] }) +
        K.note('R', 4, 726, ['经典↔单题卡片', '一键切换模式'], 362, 726);
      return K.frame(uid, body, notes, { aria: 'W22 方案A 外观主题与封面' });
    },

    B(uid) {
      // Scheme B: 2x3 theme deck cards + 4x3 12-tile white-clay grid + 2x2 style controls
      const presets = [
        { n: '冰瓷磨砂', bg: '#F7F7F7', fg: '#1A1A1A', act: true },
        { n: '冰蓝暗夜', bg: '#1A1A1A', fg: '#FFFFFF' },
        { n: '冰雾琉璃', bg: '#FFFFFF', fg: '#333', dash: '2.5 1.5' },
        { n: '黑白画廊', bg: '#FFFFFF', fg: '#1A1A1A', sw: 1.6 },
        { n: '暖石手稿', bg: '#EFEFEF', fg: '#262626' },
        { n: '建筑灰阶', bg: '#E5E5E5', fg: '#1A1A1A', hatch: true },
      ];
      let tGrid = '';
      presets.forEach((p, i) => {
        const r = Math.floor(i / 2);
        const c = i % 2;
        const bx = 28 + c * 172;
        const by = 186 + r * 46;
        tGrid +=
          K.rect(bx, by, 162, 40, {
            fill: p.bg,
            stroke: p.act ? '#1A1A1A' : '#BFBFBF',
            sw: p.act ? 1.8 : (p.sw ?? 1),
            rx: 11,
            dash: p.dash ?? '',
          }) +
          (p.hatch ? `<rect x="${bx}" y="${by}" width="162" height="40" rx="11" fill="url(#wf-hatch)" opacity="0.28"/>` : '') +
          K.txt(bx + 12, by + 24, p.n, { size: 10.5, weight: 700, fill: p.fg }) +
          (p.act ? K.txt(bx + 148, by + 24, '✓', { size: 11, fill: p.fg, anchor: 'end', weight: 800 }) : K.circle(bx + 144, by + 20, 5, { fill: 'none', stroke: p.fg, sw: 1 }));
      });

      // 4 cols × 3 rows = 12 white-clay cover tiles
      let cGrid = '';
      for (let i = 0; i < 12; i++) {
        const r = Math.floor(i / 4);
        const c = i % 4;
        const bx = 28 + c * 85;
        const by = 344 + r * 42;
        const sel = i === 1;
        cGrid +=
          K.rect(bx + 1.5, by + 1.5, 78, 35, { fill: '#EAEAEA', stroke: 'none', rx: 8 }) +
          K.rect(bx, by, 78, 35, { fill: '#FFFFFF', stroke: sel ? '#1A1A1A' : '#C4C4C4', sw: sel ? 1.6 : 0.9, rx: 8 }) +
          K.skel(bx + 10, by + 10, 32, 4, '#DCDCDC') +
          K.skel(bx + 10, by + 18, 48, 3, '#EAEAEA') +
          K.txt(bx + 68, by + 29, `${i + 1}`, { size: 7.5, mono: true, anchor: 'end', fill: sel ? '#1A1A1A' : '#999', weight: sel ? 700 : 400 });
      }

      const mBody =
        K.txt(28, 178, '预设主题', { size: 9, fill: '#666', weight: 700 }) +
        tGrid +
        K.txt(28, 336, '封面图', { size: 9, fill: '#666', weight: 700 }) +
        K.txt(360, 336, '12', { size: 8, mono: true, anchor: 'end', fill: '#888' }) +
        cGrid +
        K.btn(28, 476, 192, 34, '↑ 相册上传封面', 'dashed', 12) +
        K.rect(228, 476, 134, 34, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(240, 497, 'Logo', { size: 10, weight: 700 }) +
        K.toggle(316, 483, true) +

        // 2x2 style matrix
        K.txt(28, 530, '按钮', { size: 8.5, fill: '#666' }) +
        K.seg(28, 536, 162, 28, ['实心', '描边', '柔灰'], 0, 9) +
        K.txt(200, 530, '圆角', { size: 8.5, fill: '#666' }) +
        K.seg(200, 536, 162, 28, ['方', '中', '圆'], 2, 9) +

        K.txt(28, 582, '字体', { size: 8.5, fill: '#666' }) +
        K.seg(28, 588, 162, 28, ['系统', '衬线', '等宽'], 0, 9) +
        K.txt(200, 582, '展示', { size: 8.5, fill: '#666' }) +
        K.seg(200, 588, 162, 28, ['经典', '单题卡'], 1, 9) +

        // Quick save
        K.btn(28, 646, 334, 38, '应用主题', 'solid', 19);

      const body =
        bgEditorB() +
        K.floatModal(128, 594, '外观主题工坊', mBody) +
        K.chromeB({ top: false, dockMode: 'studio' });

      const notes =
        K.note('L', 1, 248, ['2×3 主题卡片', '暗夜反白直显'], 28, 248, { ring: [28, 186, 334, 132] }) +
        K.note('L', 2, 578, ['2×2 样式矩阵', '拇指快速切换'], 28, 578, { ring: [28, 536, 334, 80] }) +
        K.note('R', 3, 405, ['4×3 白模封面', '支持相册上传'], 362, 405, { ring: [28, 344, 334, 120] }) +
        K.note('R', 4, 654, ['选中单题卡片', '即时预览生效'], 362, 654);
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W22 方案B 外观主题与封面' });
    },

    C(uid) {
      const themes = [
        ['冰瓷磨砂', 'PORCELAIN', '#F7F7F7', true],
        ['冰蓝暗夜', 'NIGHT-DARK', '#1A1A1A', false],
        ['冰雾琉璃', 'FROST-LINE', '#FFFFFF', false],
        ['黑白画廊', 'GALLERY-BW', '#FFFFFF', false],
        ['暖石手稿', 'STONE-SERIF', '#EFEFEF', false],
        ['建筑灰阶', 'ARCH-GRAY', '#E5E5E5', false],
      ];
      let tList = '';
      themes.forEach(([name, code, bg, act], i) => {
        const y = 120 + i * 28;
        tList +=
          (act ? K.rect(84, y, 292, 28, { fill: '#F2F2F2', stroke: 'none' }) : '') +
          K.rect(90, y + 6, 16, 16, { fill: bg, stroke: '#1A1A1A', sw: i === 3 ? 1.6 : 0.9, rx: 1 }) +
          (i === 5 ? `<rect x="90" y="${y + 6}" width="16" height="16" fill="url(#wf-hatch)" opacity="0.45"/>` : '') +
          K.txt(114, y + 18, name, { size: 10, weight: act ? 700 : 500 }) +
          K.txt(344, y + 18, code, { size: 7.5, mono: true, anchor: 'end', fill: '#777' }) +
          K.txt(370, y + 18, act ? '●' : '○', { size: 8.5, anchor: 'end', fill: act ? '#1A1A1A' : '#AAA' }) +
          K.line(84, y + 28, 376, y + 28, { stroke: '#E5E5E5' });
      });

      // 4x3 = 12 sharp clay cover tiles
      let cTiles = '';
      for (let i = 0; i < 12; i++) {
        const r = Math.floor(i / 4);
        const c = i % 4;
        const bx = 84 + c * 74;
        const by = 320 + r * 40;
        const sel = i === 0;
        cTiles +=
          K.rect(bx, by, 69, 34, { fill: '#FFFFFF', stroke: sel ? '#1A1A1A' : '#BFBFBF', sw: sel ? 1.5 : 0.8, rx: 2 }) +
          K.line(bx + 6, by + 6, bx + 12, by + 6, { stroke: '#D4D4D4' }) +
          K.line(bx + 6, by + 6, bx + 6, by + 12, { stroke: '#D4D4D4' }) +
          K.txt(bx + 34.5, by + 21, `CLAY-${String(i + 1).padStart(2, '0')}`, { size: 6.5, mono: true, anchor: 'middle', fill: sel ? '#1A1A1A' : '#777', weight: sel ? 700 : 400 });
      }

      const dBody =
        K.rect(84, 98, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.line(84, 98, 376, 98, { stroke: '#1A1A1A' }) +
        K.txt(90, 111.5, '01 PRESETS', { size: 8, mono: true, weight: 700 }) +
        tList +

        K.rect(84, 296, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.line(84, 296, 376, 296, { stroke: '#1A1A1A' }) +
        K.txt(90, 309.5, '02 COVERS · 12', { size: 8, mono: true, weight: 700 }) +
        cTiles +
        K.btn(84, 444, 174, 30, '↑ 相册上传', 'outline', 2) +
        K.rect(264, 444, 112, 30, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 2 }) +
        K.txt(272, 463, 'LOGO', { size: 8.5, mono: true, weight: 700 }) +
        K.toggle(334, 449, true) +

        K.rect(84, 490, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.line(84, 490, 376, 490, { stroke: '#1A1A1A' }) +
        K.txt(90, 503.5, '03 TOKENS', { size: 8, mono: true, weight: 700 }) +

        K.txt(84, 534, 'BUTTON', { size: 8, mono: true, fill: '#666', weight: 700 }) +
        K.seg(148, 518, 228, 26, ['实心', '描边', '柔灰'], 0, 2) +
        K.line(84, 552, 376, 552, { stroke: '#E5E5E5' }) +

        K.txt(84, 578, 'RADIUS', { size: 8, mono: true, fill: '#666', weight: 700 }) +
        K.seg(148, 562, 228, 26, ['0px', '8px', '16px'], 0, 2) +
        K.line(84, 596, 376, 596, { stroke: '#E5E5E5' }) +

        K.txt(84, 622, 'FONT', { size: 8, mono: true, fill: '#666', weight: 700 }) +
        K.seg(148, 606, 228, 26, ['无衬线', '衬线', '等宽'], 2, 2) +
        K.line(84, 640, 376, 640, { stroke: '#E5E5E5' }) +

        K.txt(84, 666, 'MODE', { size: 8, mono: true, fill: '#666', weight: 700 }) +
        K.seg(148, 650, 228, 28, ['经典分页', '单题卡片'], 0, 2) +
        K.line(84, 686, 376, 686, { stroke: '#E5E5E5' }) +

        K.btn(84, 778, 134, 34, '恢复默认', 'outline', 2) +
        K.btn(226, 778, 150, 34, '保存主题', 'solid', 2);

      const body =
        bgEditorC({ activeIdx: 0 }) +
        K.peekDrawer('THEME STUDIO', dBody, { dx: 68, right: 'CSS' });

      const notes =
        K.note('L', 1, 165, ['左侧封面露边', '切主题即见变化'], 44, 150) +
        K.note('L', 2, 605, ['等宽 Token 表', '精确控圆角字体'], 84, 605) +
        K.note('R', 3, 200, ['6 行预设主题', '附带英文 Token'], 376, 200, { ring: [84, 120, 292, 168] }) +
        K.note('R', 4, 380, ['12 格直角白模', '含 /assets 上传'], 376, 380, { ring: [84, 320, 292, 120] });
      return K.frame(uid, body, notes, { aria: 'W22 方案C 外观主题与封面' });
    },
  };

  /* ============================================================================
   * W23 — 收集设置与门禁 (Sheet: CollectionSettings)
   * Every field required: 开启收集, closed message, 定时开放/截止, 最大回收份数(200),
   * 填写去重(不限/设备/邮箱/IP), 允许再填一份, 访问密码(masked+eye), 自定义短链(kepler-2026),
   * 工作区文件夹, 提交后跳转 URL
   * ============================================================================ */
  D.W23 = {
    A(uid) {
      const sBody =
        // Card 1: 开启收集 + closed message
        K.rect(16, 132, 358, 82, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx: 12 }) +
        K.txt(28, 157, '开启收集', { size: 12, weight: 700 }) +
        tag(88, 143, 56, 18, '84 / 200', { mono: true, rx: 9, size: 7.5 }) +
        K.toggle(324, 143, true) +
        K.line(28, 171, 362, 171, { stroke: '#E5E5E5' }) +
        K.input(28, 178, 334, '', '', { value: '报名已截止，感谢关注 Kepler 2026', h: 28, rx: 6 }) +

        // Card 2: 定时开放 / 定时截止 / 最大回收份数
        K.txt(18, 232, '时间与配额', { size: 9.5, weight: 700, fill: '#555' }) +
        K.rect(16, 238, 358, 108, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.listRow(24, 240, 342, 34, '定时开放', '', { right: '2026-05-01 09:00', chev: true }) +
        K.listRow(24, 274, 342, 34, '定时截止', '', { right: '2026-05-20 23:59', chev: true }) +
        K.txt(32, 330, '最大回收份数', { size: 11, weight: 600 }) +
        K.rect(268, 314, 88, 24, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 6 }) +
        K.txt(312, 330, '200 份', { size: 10, mono: true, weight: 700, anchor: 'middle' }) +

        // Card 3: 去重 / 允许再填 / 访问密码
        K.txt(18, 364, '防重与门禁', { size: 9.5, weight: 700, fill: '#555' }) +
        K.rect(16, 370, 358, 148, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(28, 391, '填写去重', { size: 10.5, weight: 600 }) +
        K.seg(28, 398, 334, 27, ['不限', '设备', '邮箱', 'IP'], 2, 7) +
        K.line(28, 434, 362, 434, { stroke: '#E5E5E5' }) +
        K.txt(28, 456, '允许再填一份', { size: 10.5, weight: 600 }) +
        K.toggle(324, 442, false) +
        K.line(28, 472, 362, 472, { stroke: '#E5E5E5' }) +
        K.txt(28, 499, '访问密码', { size: 10.5, weight: 600 }) +
        K.rect(144, 481, 218, 28, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 7 }) +
        K.ico(152, 488, 14, 'lock') +
        K.txt(172, 500, '••••••••', { size: 12, mono: true, weight: 700 }) +
        K.ico(338, 487, 16, 'eye') +

        // Card 4: 自定义短链 / 文件夹 / 提交后跳转
        K.txt(18, 536, '短链与归档', { size: 9.5, weight: 700, fill: '#555' }) +
        K.rect(16, 542, 358, 158, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.input(28, 550, 334, '自定义短链', '', { value: 'kepler-2026', h: 28, mono: true, rx: 7, right: '/f/kepler-2026' }) +
        K.line(28, 603, 362, 603, { stroke: '#E5E5E5' }) +
        K.listRow(24, 605, 342, 34, '文件夹', '', { ico: 'folder', right: '春季黑客松', chev: true }) +
        K.input(28, 646, 334, '提交后跳转', '', { value: 'https://kepler.dev/thanks', h: 28, mono: true, rx: 7 }) +

        // Quiet Developer Mode toggle row (OFF by default) at bottom of settings list
        K.rect(16, 718, 358, 42, { fill: '#FAFAFA', stroke: '#E0E0E0', dash: '3 2.5', rx: 11 }) +
        K.txt(28, 743, '开发者模式', { size: 10.5, weight: 500, fill: '#555' }) +
        K.toggle(324, 729, false) +

        K.btn(16, 778, 358, 36, '保存设置', 'solid', 10);

      const body = bgEditorA() + K.sheet(76, '收集设置与门禁', sBody, { right: '保存' });
      const notes =
        K.note('L', 1, 172, ['主开关 + 暂停文案', '随时一键停收'], 16, 172, { ring: [16, 132, 358, 82] }) +
        K.note('L', 2, 412, ['4 档去重策略', '默认按邮箱防重'], 28, 412) +
        K.note('R', 3, 290, ['定时开关与', '200 份配额上限'], 374, 290, { ring: [16, 238, 358, 108] }) +
        K.note('R', 4, 739, ['开发者模式开关', '极客功能总开关'], 360, 739, { ring: [16, 718, 358, 42] });
      return K.frame(uid, body, notes, { aria: 'W23 方案A 收集设置与门禁' });
    },

    B(uid) {
      // Scheme B: Status hero bar + 2-column date/quota/gate cards in floating modal
      const mBody =
        // Hero toggle banner
        K.rect(28, 136, 334, 48, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 14 }) +
        K.circle(46, 160, 4.5, { fill: '#FFFFFF', stroke: '#FFFFFF' }) +
        K.txt(58, 157, '开启收集', { size: 12, weight: 700, fill: '#FFFFFF' }) +
        K.txt(58, 172, '84 / 200', { size: 8.5, mono: true, fill: '#D4D4D4' }) +
        K.rect(310, 150, 38, 20, { fill: '#FFFFFF', stroke: '#FFFFFF', rx: 10 }) +
        K.circle(338, 160, 7.5, { fill: '#1A1A1A', stroke: '#1A1A1A' }) +

        // Closed message input
        K.input(28, 192, 334, '暂停文案', '', { value: '报名已截止，感谢关注 Kepler 2026', h: 28, rx: 10 }) +

        // 2-col Date cards (定时开放 | 定时截止)
        K.rect(28, 246, 162, 52, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(38, 263, '定时开放', { size: 9, fill: '#666', weight: 600 }) +
        K.txt(38, 283, '05-01 09:00', { size: 11, mono: true, weight: 700 }) +
        K.txt(180, 283, '⌄', { size: 10, fill: '#777', anchor: 'end' }) +

        K.rect(200, 246, 162, 52, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(210, 263, '定时截止', { size: 9, fill: '#666', weight: 600 }) +
        K.txt(210, 283, '05-20 23:59', { size: 11, mono: true, weight: 700 }) +
        K.txt(352, 283, '⌄', { size: 10, fill: '#777', anchor: 'end' }) +

        // 2-col Quota | Resubmit cards
        K.rect(28, 306, 162, 52, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(38, 323, '最大份数', { size: 9, fill: '#666', weight: 600 }) +
        K.txt(38, 344, '200', { size: 15, mono: true, weight: 800 }) +
        K.txt(76, 344, '份', { size: 9.5, fill: '#666' }) +
        K.rect(128, 329, 52, 20, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 10 }) +
        K.txt(154, 343, '-  +', { size: 10, mono: true, anchor: 'middle' }) +

        K.rect(200, 306, 162, 52, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(210, 336, '允许再填一份', { size: 10, weight: 700 }) +
        K.toggle(316, 322, false) +

        // Dedup 4-pill seg
        K.txt(28, 376, '填写去重', { size: 9.5, weight: 700, fill: '#555' }) +
        K.seg(28, 383, 334, 28, ['不限', '设备', '邮箱', 'IP'], 2, 14) +

        // 2-col Password (masked + eye) | Custom slug
        K.rect(28, 422, 162, 62, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 12 }) +
        K.ico(38, 431, 13, 'lock') +
        K.txt(55, 441, '访问密码', { size: 9.5, weight: 700 }) +
        K.ico(166, 430, 14, 'eye') +
        K.rect(38, 451, 142, 24, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 6 }) +
        K.txt(48, 468, '••••••••', { size: 11, mono: true, weight: 700 }) +

        K.rect(200, 422, 162, 62, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 }) +
        K.txt(210, 441, '自定义短链', { size: 9.5, weight: 700 }) +
        K.rect(210, 451, 142, 24, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 6 }) +
        K.txt(218, 467, 'kepler-2026', { size: 9.5, mono: true, weight: 600 }) +

        // Folder + Redirect URL
        K.listRow(28, 494, 334, 34, '文件夹', '', { card: true, rx: 11, ico: 'folder', right: '春季黑客松', chev: true }) +
        K.input(28, 536, 334, '提交后跳转', '', { value: 'https://kepler.dev/thanks', h: 28, mono: true, rx: 10 }) +

        // Quiet Developer Mode toggle row (OFF by default)
        K.rect(28, 602, 334, 40, { fill: '#FAFAFA', stroke: '#E0E0E0', dash: '3 2.5', rx: 12 }) +
        K.txt(40, 626, '开发者模式', { size: 10.5, weight: 500, fill: '#555' }) +
        K.toggle(316, 612, false) +

        K.btn(28, 660, 334, 38, '保存设置', 'solid', 19);

      const body =
        bgEditorB() +
        K.floatModal(86, 636, '收集与门禁', mBody) +
        K.chromeB({ top: false, dockMode: 'studio' });

      const notes =
        K.note('L', 1, 160, ['黑底主状态卡', '显示回收进度'], 28, 160, { ring: [28, 136, 334, 48] }) +
        K.note('L', 2, 453, ['密码卡配明暗眼', '短链并排编辑'], 28, 453, { ring: [28, 422, 334, 62] }) +
        K.note('R', 3, 302, ['2×2 时间与配额', '双列节省纵高'], 362, 302, { ring: [28, 246, 334, 112] }) +
        K.note('R', 4, 622, ['开发者模式开关', '极客功能总开关'], 362, 622, { ring: [28, 602, 334, 40] });
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W23 方案B 收集设置与门禁' });
    },

    C(uid) {
      const sRow = (y, key, label, val, extra = '') =>
        K.txt(84, y + 17, key, { size: 7.5, mono: true, fill: '#777', weight: 700 }) +
        K.txt(84, y + 31, label, { size: 10, weight: 600 }) +
        (val ? K.txt(extra ? 350 : 374, y + 25, val, { size: 9, mono: true, anchor: 'end', fill: '#1A1A1A' }) : '') +
        extra +
        K.line(84, y + 40, 376, y + 40, { stroke: '#E5E5E5' });

      const dBody =
        K.rect(84, 96, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.line(84, 96, 376, 96, { stroke: '#1A1A1A' }) +
        K.txt(90, 109.5, 'STATUS & SCHEDULE', { size: 8, mono: true, weight: 700 }) +

        sRow(118, 'COLLECT', '开启收集 (84/200)', '', K.toggle(340, 128, true)) +
        K.txt(84, 174, 'CLOSED_MSG · 暂停文案', { size: 7.5, mono: true, fill: '#777', weight: 700 }) +
        K.input(84, 180, 292, '', '', { value: '报名已截止，感谢关注 Kepler 2026', h: 28, rx: 2 }) +
        K.line(84, 216, 376, 216, { stroke: '#E5E5E5' }) +

        sRow(218, 'OPEN_AT', '定时开放', '2026-05-01 09:00', K.ico(358, 231, 13, 'chev')) +
        sRow(258, 'CLOSE_AT', '定时截止', '2026-05-20 23:59', K.ico(358, 271, 13, 'chev')) +
        sRow(298, 'MAX_QUOTA', '最大回收份数', '', K.rect(298, 306, 76, 24, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 2 }) + K.txt(336, 322, '200', { size: 10, mono: true, weight: 700, anchor: 'middle' })) +

        K.rect(84, 348, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.line(84, 348, 376, 348, { stroke: '#1A1A1A' }) +
        K.txt(90, 361.5, 'DEDUP & GATE', { size: 8, mono: true, weight: 700 }) +

        K.txt(84, 384, 'DEDUP · 填写去重', { size: 7.5, mono: true, fill: '#777', weight: 700 }) +
        K.seg(84, 392, 292, 26, ['不限', '设备', '邮箱', 'IP'], 2, 2) +
        K.line(84, 426, 376, 426, { stroke: '#E5E5E5' }) +

        sRow(428, 'RESUBMIT', '允许再填一份', '', K.toggle(340, 438, false)) +
        K.txt(84, 484, 'PASSWORD · 访问密码', { size: 7.5, mono: true, fill: '#777', weight: 700 }) +
        K.rect(84, 491, 292, 28, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 2 }) +
        K.ico(92, 498, 13, 'lock') +
        K.txt(112, 509, '••••••••', { size: 11, mono: true, weight: 700 }) +
        K.ico(352, 498, 15, 'eye') +
        K.line(84, 528, 376, 528, { stroke: '#E5E5E5' }) +

        K.rect(84, 538, 292, 20, { fill: '#F4F4F4', stroke: 'none' }) +
        K.line(84, 538, 376, 538, { stroke: '#1A1A1A' }) +
        K.txt(90, 551.5, 'SLUG & FOLDER', { size: 8, mono: true, weight: 700 }) +

        K.txt(84, 574, 'SLUG · 自定义短链', { size: 7.5, mono: true, fill: '#777', weight: 700 }) +
        K.input(84, 581, 292, '', '', { value: 'kepler-2026', h: 28, mono: true, rx: 2, right: '/f/…' }) +
        K.line(84, 616, 376, 616, { stroke: '#E5E5E5' }) +

        sRow(618, 'FOLDER', '文件夹', '春季黑客松', K.ico(358, 631, 13, 'chev')) +

        K.txt(84, 672, 'REDIRECT · 提交后跳转', { size: 7.5, mono: true, fill: '#777', weight: 700 }) +
        K.input(84, 679, 292, '', '', { value: 'https://kepler.dev/thanks', h: 26, mono: true, rx: 2 }) +

        // Quiet Developer Mode toggle row (OFF by default)
        K.rect(84, 720, 292, 38, { fill: '#FAFAFA', stroke: '#DCDCDC', dash: '3 2.5', rx: 2 }) +
        K.txt(94, 735, 'DEV_MODE', { size: 7, mono: true, fill: '#888', weight: 700 }) +
        K.txt(94, 749, '开发者模式', { size: 10, weight: 500, fill: '#555' }) +
        K.toggle(332, 729, false) +

        K.btn(84, 778, 292, 34, '保存设置', 'solid', 2);

      const body =
        bgEditorC({ activeIdx: 1 }) +
        K.peekDrawer('SETTINGS · GATE', dBody, { dx: 68, right: 'SAVE' });

      const notes =
        K.note('L', 1, 250, ['核心收集设置', '一屏免滚全览'], 84, 250) +
        K.note('L', 2, 505, ['访问密码含掩码', '与眼睛图标'], 84, 505, { ring: [84, 491, 292, 28] }) +
        K.note('R', 3, 404, ['4 档去重分段', '直角高密排布'], 376, 404) +
        K.note('R', 4, 738, ['开发者模式开关', '极客功能总开关'], 376, 739, { ring: [84, 720, 292, 38] });
      return K.frame(uid, body, notes, { aria: 'W23 方案C 收集设置与门禁' });
    },
  };

  /* ============================================================================
   * W24 — 条件逻辑规则列表 (/studio/[id]/logic) — FULL ROUTE
   * Collapsible rule cards + compact 检测到跳页循环 error pill (zero DAG jargon!)
   * ============================================================================ */
  D.W24 = {
    A(uid) {
      const body =
        K.chromeA({
          back: true,
          title: 'Kepler 黑客松',
          studioTab: 1,
          rightBtn: '发布',
          rightSolid: true,
          orb: true,
          orbY: 702,
        }) +
        // Clean compact header row (no DAG status bar)
        K.txt(18, 164, '2 条启用', { size: 10.5, weight: 700, fill: '#555' }) +
        K.pill(290, 148, 84, 24, '流转图谱 →', false) +

        // Rule 1 (expanded)
        K.rect(16, 186, 358, 152, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 12 }) +
        K.txt(28, 210, '⌄  规则 1 · 设计组作品集', { size: 11.5, weight: 700 }) +
        K.toggle(298, 195, true) +
        K.ico(346, 198, 15, 'trash') +
        K.line(24, 224, 366, 224, { stroke: '#E5E5E5' }) +
        // IF row
        tag(28, 238, 30, 22, 'IF', { dark: true, mono: true, rx: 6, size: 8.5 }) +
        K.pill(64, 237, 76, 24, '参赛方向 ⌄', false) +
        K.pill(146, 237, 54, 24, '等于 ⌄', false) +
        K.pill(206, 237, 58, 24, '设计 ⌄', false) +
        tag(270, 238, 42, 22, 'AND', { mono: true, rx: 6, size: 8 }) +
        K.txt(318, 253, '+ 条件', { size: 8.5, fill: '#666' }) +
        // Connector arrow
        K.line(43, 262, 43, 290, { stroke: '#1A1A1A', dash: '2 2' }) +
        K.txt(43, 290, '▾', { size: 8, anchor: 'middle' }) +
        // THEN row
        tag(28, 294, 44, 22, 'THEN', { mono: true, rx: 6, size: 8 }) +
        K.pill(78, 293, 82, 24, '显示字段 ⌄', false) +
        K.pill(166, 293, 114, 24, '作品集链接 ⌄', false) +
        K.txt(362, 309, '#1', { size: 8.5, mono: true, anchor: 'end', fill: '#777' }) +

        // Rule 2 (expanded)
        K.rect(16, 354, 358, 152, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 }) +
        K.txt(28, 378, '⌄  规则 2 · 住宿条件跳页', { size: 11.5, weight: 700 }) +
        K.toggle(298, 363, true) +
        K.ico(346, 366, 15, 'trash') +
        K.line(24, 392, 366, 392, { stroke: '#E5E5E5' }) +
        tag(28, 406, 30, 22, 'IF', { dark: true, mono: true, rx: 6, size: 8.5 }) +
        K.pill(64, 405, 76, 24, '是否住宿 ⌄', false) +
        K.pill(146, 405, 54, 24, '等于 ⌄', false) +
        K.pill(206, 405, 58, 24, '需要 ⌄', false) +
        K.line(43, 430, 43, 454, { stroke: '#888', dash: '2 2' }) +
        tag(28, 458, 44, 22, 'THEN', { mono: true, rx: 6, size: 8 }) +
        K.pill(78, 457, 76, 24, '跳转页 ⌄', false) +
        K.pill(160, 457, 108, 24, '饮食偏好 ⌄', false) +
        K.txt(362, 473, 'P2→P3', { size: 8.5, mono: true, anchor: 'end', fill: '#777' }) +

        // Rule 3 (collapsed sample)
        K.rect(16, 522, 358, 44, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 }) +
        K.txt(28, 548, '›  规则 3 · 团队人数 > 4', { size: 10.5, fill: '#666', weight: 500 }) +
        K.toggle(298, 534, false) +
        K.ico(346, 537, 14, 'trash') +

        // Compact cycle-error pill
        K.rect(16, 588, 232, 30, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, dash: '4 2.5', rx: 15 }) +
        tag(23, 595, 16, 16, '!', { dark: true, mono: true, rx: 8, size: 8.5 }) +
        K.txt(46, 607, '检测到跳页循环 · P2 ↔ P3', { size: 9.5, weight: 700 }) +

        // + 新建规则 button
        K.btn(16, 762, 358, 42, '+ 新建规则', 'solid', 12);

      const notes =
        K.note('L', 1, 160, ['规则计数与', '流转图谱入口'], 18, 160) +
        K.note('L', 2, 320, ['可折叠规则卡', 'IF → THEN'], 16, 290, { ring: [16, 186, 358, 152] }) +
        K.note('R', 3, 378, ['每卡配启停开关', '与删除图标'], 360, 378) +
        K.note('R', 4, 603, ['跳页循环胶囊', '仅冲突时显示'], 248, 603, { ring: [16, 588, 232, 30] });
      return K.frame(uid, body, notes, { aria: 'W24 方案A 条件逻辑规则列表' });
    },

    B(uid) {
      // Scheme B: Compact header + cycle pill + horizontal flow node cards + AI rule bar + floating Dock
      const body =
        K.chromeB({
          back: true,
          title: '条件逻辑',
          statusPill: '流转图谱 ↗',
          dockMode: 'studio',
          dockMid: '逻辑 ⌄',
        }) +
        // Clean compact strip + error pill (zero DAG jargon!)
        K.txt(18, 120, '2 条启用', { size: 10.5, weight: 700, fill: '#555' }) +
        K.rect(188, 103, 186, 26, { fill: '#FFFFFF', stroke: '#1A1A1A', dash: '4 2', rx: 13 }) +
        tag(194, 108, 16, 16, '!', { dark: true, mono: true, rx: 8, size: 8.5 }) +
        K.txt(216, 120, '检测到跳页循环', { size: 9, weight: 700 }) +

        // Horizontal flow card: 规则 1
        K.rect(16, 146, 358, 136, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 16 }) +
        K.txt(30, 170, '⌄ 规则 1', { size: 12, weight: 800 }) +
        tag(88, 156, 38, 18, 'AND', { mono: true, rx: 9, size: 7.5 }) +
        K.toggle(296, 156, true) +
        K.ico(344, 158, 15, 'trash') +
        // Left IF node → Right THEN node
        K.rect(28, 190, 148, 74, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 12 }) +
        tag(38, 199, 26, 16, 'IF', { dark: true, mono: true, rx: 4, size: 7.5 }) +
        K.txt(38, 230, '参赛方向', { size: 10.5, weight: 700 }) +
        K.txt(38, 248, '等于「设计」', { size: 9.5, fill: '#444' }) +
        // Arrow connector
        K.line(176, 227, 210, 227, { stroke: '#1A1A1A', sw: 1.5 }) +
        K.txt(210, 231, '▸', { size: 11, anchor: 'middle' }) +
        K.rect(214, 190, 148, 74, { fill: '#F2F2F2', stroke: '#1A1A1A', rx: 12 }) +
        tag(224, 199, 38, 16, 'THEN', { mono: true, rx: 4, size: 7.5 }) +
        K.txt(224, 230, '显示字段', { size: 10.5, weight: 700 }) +
        K.txt(224, 248, '作品集链接', { size: 9.5, fill: '#333' }) +

        // Horizontal flow card: 规则 2
        K.rect(16, 298, 358, 136, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 }) +
        K.txt(30, 322, '⌄ 规则 2', { size: 12, weight: 800 }) +
        tag(88, 308, 46, 18, 'JUMP', { mono: true, rx: 9, size: 7.5 }) +
        K.toggle(296, 308, true) +
        K.ico(344, 310, 15, 'trash') +
        K.rect(28, 342, 148, 74, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 12 }) +
        tag(38, 351, 26, 16, 'IF', { dark: true, mono: true, rx: 4, size: 7.5 }) +
        K.txt(38, 382, '是否住宿', { size: 10.5, weight: 700 }) +
        K.txt(38, 400, '等于「需要」', { size: 9.5, fill: '#444' }) +
        K.line(176, 379, 210, 379, { stroke: '#1A1A1A', sw: 1.5 }) +
        K.txt(210, 383, '▸', { size: 11, anchor: 'middle' }) +
        K.rect(214, 342, 148, 74, { fill: '#F2F2F2', stroke: '#1A1A1A', rx: 12 }) +
        tag(224, 351, 38, 16, 'THEN', { mono: true, rx: 4, size: 7.5 }) +
        K.txt(224, 382, '跳转页', { size: 10.5, weight: 700 }) +
        K.txt(224, 400, '饮食偏好 (P3)', { size: 9.5, fill: '#333' }) +

        // Collapsed Rule 3 pill
        K.rect(16, 450, 358, 42, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 }) +
        K.txt(30, 475, '› 规则 3 · 满员跳候补', { size: 10, fill: '#666' }) +
        K.toggle(296, 461, false) +
        K.ico(344, 464, 14, 'trash') +

        // Quick AI logic generator bar + Thumb-zone + 新建规则
        K.rect(16, 586, 358, 52, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '4 2.5', rx: 16 }) +
        K.clayOrb(42, 612, 13) +
        K.txt(62, 616, '✦ 描述一条规则…', { size: 10.5, fill: '#555' }) +
        K.btn(302, 598, 58, 28, '生成', 'outline', 14) +

        K.btn(16, 654, 174, 46, '+ 新建规则', 'solid', 23) +
        K.btn(200, 654, 174, 46, '流转图谱', 'outline', 23);

      const notes =
        K.note('R', 1, 125, ['跳页循环胶囊', '仅冲突时显示'], 374, 116, { ring: [188, 103, 186, 26] }) +
        K.note('L', 2, 240, ['左右节点连线', '直观表达因果'], 28, 227, { ring: [28, 190, 334, 74] }) +
        K.note('L', 3, 400, ['跨页跳转规则', '住宿→饮食偏好'], 28, 379) +
        K.note('R', 4, 654, ['AI 写逻辑与', '新建下沉拇指区'], 374, 654, { ring: [16, 586, 358, 114] });
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W24 方案B 条件逻辑规则列表' });
    },

    C(uid) {
      const body =
        K.chromeC({
          back: true,
          title: 'KEPLER 2026',
          meta: '2 RULES',
          right: '发布',
          rightSolid: true,
          rail: ['编辑', '逻辑', '集成', '数据'],
          railActive: 1,
          ruler: true,
          rulerLabels: ['R1', 'R2', 'R3', '!', '＋'],
          miniItems: ['搜索', '+ 规则', '图谱', '✦ AI', '预览'],
          miniActive: 1,
        }) +
        // Rule 1 ledger block (starts directly — no DAG status bar!)
        K.rect(36, 134, 344, 150, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 2 }) +
        K.rect(36, 134, 344, 28, { fill: '#F7F7F7', stroke: 'none' }) +
        K.txt(46, 152, '⌄ 规则 1 · 设计组作品集', { size: 9.5, weight: 700 }) +
        K.toggle(310, 138, true) +
        K.ico(354, 141, 14, 'trash') +
        K.line(36, 162, 380, 162, { stroke: '#1A1A1A', sw: 0.8 }) +
        // Table rows inside Rule 1
        K.txt(46, 186, 'IF', { size: 9, mono: true, weight: 800 }) +
        K.line(86, 162, 86, 254, { stroke: '#E5E5E5' }) +
        K.txt(96, 186, '参赛方向', { size: 10, weight: 600 }) +
        tag(154, 173, 40, 18, '等于', { rx: 2, size: 8 }) +
        K.txt(204, 186, '设计', { size: 10, weight: 700 }) +
        tag(330, 173, 38, 18, 'AND', { dark: true, mono: true, rx: 2, size: 7.5 }) +
        K.line(36, 206, 380, 206, { stroke: '#E5E5E5' }) +
        K.txt(46, 234, 'THEN', { size: 9, mono: true, weight: 800 }) +
        tag(96, 220, 56, 20, '显示字段', { rx: 2, size: 8.5 }) +
        K.txt(162, 234, '作品集链接', { size: 9.5, weight: 600 }) +
        K.line(36, 254, 380, 254, { stroke: '#E5E5E5' }) +
        K.txt(46, 273, '+ 条件', { size: 8.5, mono: true, fill: '#555' }) +
        K.txt(370, 273, '#01', { size: 8, mono: true, anchor: 'end', fill: '#888' }) +

        // Rule 2 ledger block
        K.rect(36, 300, 344, 128, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 2 }) +
        K.rect(36, 300, 344, 28, { fill: '#F7F7F7', stroke: 'none' }) +
        K.txt(46, 318, '⌄ 规则 2 · 住宿跳页', { size: 9.5, weight: 700 }) +
        K.toggle(310, 304, true) +
        K.ico(354, 307, 14, 'trash') +
        K.line(36, 328, 380, 328, { stroke: '#D4D4D4' }) +
        K.txt(46, 354, 'IF', { size: 9, mono: true, weight: 800 }) +
        K.line(86, 328, 86, 428, { stroke: '#E5E5E5' }) +
        K.txt(96, 354, '是否住宿', { size: 10, weight: 600 }) +
        tag(154, 341, 40, 18, '等于', { rx: 2, size: 8 }) +
        K.txt(204, 354, '需要', { size: 10, weight: 700 }) +
        K.line(36, 376, 380, 376, { stroke: '#E5E5E5' }) +
        K.txt(46, 406, 'THEN', { size: 9, mono: true, weight: 800 }) +
        tag(96, 392, 50, 20, '跳转页', { rx: 2, size: 8.5 }) +
        K.txt(156, 406, '饮食偏好 (P2 → P3)', { size: 9.5, mono: true, weight: 600 }) +

        // Rule 3 collapsed hairline row
        K.rect(36, 444, 344, 38, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 2 }) +
        K.txt(46, 467, '› 规则 3 · 团队人数 > 4', { size: 9.5, fill: '#777' }) +
        K.toggle(310, 453, false) +
        K.ico(354, 456, 13, 'trash') +

        // Compact Cycle Error Pill
        K.rect(36, 506, 224, 28, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, dash: '4 2', rx: 2 }) +
        K.rect(36, 506, 3.5, 28, { fill: '#1A1A1A', stroke: 'none' }) +
        K.txt(48, 524, '! 检测到跳页循环 · P2↔P3', { size: 9, mono: true, weight: 700 }) +

        // Add rule dashed row
        K.btn(36, 558, 344, 38, '+ 新建规则', 'dashed', 2);

      const notes =
        K.note('L', 1, 150, ['直入规则列表', '去掉冗余横幅'], 36, 150) +
        K.note('L', 2, 360, ['左侧标尺轨索引', 'R1/R2/R3 快速扫'], 14, 360, { ring: [0, 118, 28, 656] }) +
        K.note('R', 3, 210, ['瑞士表达式表', 'IF/THEN 左对齐'], 380, 210, { ring: [36, 134, 344, 150] }) +
        K.note('R', 4, 520, ['跳页循环胶囊', '仅冲突时显示'], 260, 520, { ring: [36, 506, 224, 28] });
      return K.frame(uid, body, notes, { aria: 'W24 方案C 条件逻辑规则列表' });
    },
  };
})();
