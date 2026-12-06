/* TP Form Expo Wireframes — Part 1: W01–W12 × 3 Schemes (A / B / C) = 36 Drafts */
(function () {
  const K = window.WF_KIT;
  const D = (window.WF_DRAWERS = window.WF_DRAWERS || {});
  const PW = K.PW;

  /* === Local Monochrome Micro-Helpers (strictly #FFFFFF..#1A1A1A) === */
  function faceIdIco(x, y, s = 22, stroke = '#1A1A1A') {
    const k = s * 0.26;
    const cx = x + s / 2;
    const cy = y + s / 2;
    return `<g stroke="${stroke}" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M${x} ${y + k} V${y} H${x + k}"/>
      <path d="M${x + s - k} ${y} H${x + s} V${y + k}"/>
      <path d="M${x} ${y + s - k} V${y + s} H${x + k}"/>
      <path d="M${x + s - k} ${y + s} H${x + s} V${y + s - k}"/>
      <line x1="${cx - s * 0.16}" y1="${cy - s * 0.14}" x2="${cx - s * 0.16}" y2="${cy - s * 0.02}"/>
      <line x1="${cx + s * 0.16}" y1="${cy - s * 0.14}" x2="${cx + s * 0.16}" y2="${cy - s * 0.02}"/>
      <path d="M${cx} ${cy - s * 0.14} V${cy + s * 0.06} H${cx - s * 0.06}"/>
      <path d="M${cx - s * 0.16} ${cy + s * 0.17} Q${cx} ${cy + s * 0.28} ${cx + s * 0.16} ${cy + s * 0.17}"/>
    </g>`;
  }

  function statusTag(x, y, label, mode = 'pub', rx = 4) {
    const w = Math.max(36, label.length * 9 + 12);
    if (mode === 'pub') {
      return `${K.rect(x, y, w, 17, { fill: '#1A1A1A', stroke: '#1A1A1A', rx })}${K.txt(x + w / 2, y + 11.8, label, { size: 8.5, weight: 600, fill: '#FFFFFF', anchor: 'middle' })}`;
    }
    if (mode === 'draft') {
      return `${K.rect(x, y, w, 17, { fill: '#FFFFFF', stroke: '#999999', dash: '2.5 2', rx })}${K.txt(x + w / 2, y + 11.8, label, { size: 8.5, weight: 500, fill: '#555555', anchor: 'middle' })}`;
    }
    return `${K.rect(x, y, w, 17, { fill: '#EFEFEF', stroke: '#BFBFBF', rx })}${K.txt(x + w / 2, y + 11.8, label, { size: 8.5, weight: 500, fill: '#555555', anchor: 'middle' })}`;
  }

  function whiteGrip(x, y) {
    let g = '';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        g += `<circle cx="${x + c * 5}" cy="${y + r * 5}" r="1.25" fill="#FFFFFF"/>`;
      }
    }
    return g;
  }

  function pagerDots(cx, y, total, active) {
    const gap = 8;
    const totalW = (total - 1) * 6 + 18 + (total - 1) * gap;
    let x = cx - totalW / 2;
    let out = '';
    for (let i = 0; i < total; i++) {
      const w = i === active ? 18 : 6;
      out += K.rect(x, y, w, 4.5, { fill: i === active ? '#1A1A1A' : '#D4D4D4', stroke: 'none', rx: 2.25 });
      x += w + gap;
    }
    return out;
  }

  function studioBottomBarA(items, activeIdx = 0) {
    const ty = 762;
    let out = K.rect(0, ty, PW, 82, { fill: '#FFFFFF', stroke: '#D4D4D4' });
    const tw = PW / items.length;
    items.forEach((it, i) => {
      const cx = i * tw + tw / 2;
      const act = i === activeIdx;
      if (act) out += K.rect(cx - 21, ty + 7, 42, 24, { fill: '#EFEFEF', stroke: '#1A1A1A', rx: 12 });
      out += K.ico(cx - 8, ty + 11, 16, it.ic);
      out += K.txt(cx, ty + 44, it.lbl, { size: 9, weight: act ? 700 : 400, fill: act ? '#1A1A1A' : '#777777', anchor: 'middle' });
    });
    return out;
  }

  /* Reusable background workspace canvases for W07 & W10 overlays */
  function workspaceBodyA() {
    const forms = [
      { t: '开普勒工作室 2026秋季招新', m: '86 份 · 12 题 · 2h', tag: '已发布', mode: 'pub' },
      { t: '2026 开发者峰会报名', m: '142 份 · 9 题 · 1d', tag: '已发布', mode: 'pub' },
      { t: '产品 NPS 调研', m: '0 份 · 6 题 · 3d', tag: '草稿', mode: 'draft' },
      { t: '周边预购单', m: '39 份 · 8 题 · 11/28', tag: '已暂停', mode: 'paused' },
    ];
    let body = K.chromeA({ largeTitle: true, title: '工作台', rightIcons: ['search'], rightBtn: '新建', rightSolid: true, tabs: 0, orb: true, orbY: 722 });
    // AI hero pure-white clay card
    body += K.rect(18, 113, 354, 138, { fill: '#EFEFEF', stroke: 'none', rx: 14 });
    body += K.rect(16, 110, 358, 138, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.25, rx: 14 });
    body += K.clayOrb(44, 140, 15);
    body += K.txt(68, 136, 'AI 建表', { size: 12.5, weight: 700 });
    body += K.txt(68, 150, '● Antigravity', { size: 9, fill: '#777777', mono: true });
    body += K.pill(298, 127, 64, 20, '✦ 自动', false);
    body += K.rect(28, 166, 334, 36, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 10 });
    body += K.txt(40, 188, '输入需求…', { size: 10.5, fill: '#999999' });
    body += K.circle(344, 184, 13, { fill: '#1A1A1A', stroke: '#1A1A1A' });
    body += K.ico(337, 177, 14, 'send');
    body += K.pill(28, 212, 68, 22, '秋季招新', false);
    body += K.pill(102, 212, 68, 22, '峰会报名', false);
    body += K.pill(176, 212, 68, 22, 'NPS 调研', false);
    body += K.pill(250, 212, 68, 22, '周边预购', false);

    // Status filter chips
    body += K.pill(16, 264, 58, 25, '全部 10', true);
    body += K.pill(80, 264, 54, 25, '已发布', false);
    body += K.pill(140, 264, 46, 25, '草稿', false);
    body += K.pill(192, 264, 54, 25, '已暂停', false);
    body += K.pill(310, 264, 64, 25, '↓ 最新', false);

    // Count bar
    body += K.txt(18, 310, '表单 (10)', { size: 10.5, weight: 600, fill: '#555555' });
    body += K.txt(374, 310, '文件夹 ›', { size: 10, fill: '#777777', anchor: 'end' });

    // Single-column form cards
    forms.forEach((f, i) => {
      const y = 322 + i * 94;
      body += K.rect(16, y, 358, 84, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 });
      body += K.rect(16, y + 12, 3.5, 60, { fill: f.mode === 'pub' ? '#1A1A1A' : '#D4D4D4', stroke: 'none', rx: 1.5 });
      body += K.txt(30, y + 27, f.t, { size: 12.5, weight: 700 });
      body += K.ico(346, y + 14, 16, 'dots');
      body += statusTag(30, y + 40, f.tag, f.mode, 8.5);
      body += K.txt(82, y + 52, f.m, { size: 9.5, fill: '#777777', mono: true });
      body += K.line(30, y + 66, 360, y + 66, { stroke: '#EFEFEF' });
      body += K.txt(30, y + 78, '编辑', { size: 9, fill: '#555555', weight: 500 });
      body += K.txt(72, y + 78, '数据', { size: 9, fill: '#555555', weight: 500 });
      body += K.txt(360, y + 78, '短链 ›', { size: 9, fill: '#777777', anchor: 'end', mono: true });
    });
    return body;
  }

  function workspaceBodyB() {
    let body = K.chromeB({ title: '开普勒工作室', statusPill: '● AI', dockHint: '输入指令…', dockRight: 'send' });
    body += K.pill(16, 98, 48, 24, '全部', true);
    body += K.pill(70, 98, 52, 24, '已发布', false);
    body += K.pill(128, 98, 44, 24, '草稿', false);
    body += K.pill(178, 98, 52, 24, '已暂停', false);
    body += K.pill(318, 98, 56, 24, '↓ 最新', false);

    // Peeking horizontal KPI strip
    const kpis = [
      { x: 16, w: 122, k: '今日', v: '+24' },
      { x: 146, w: 112, k: '收集中', v: '06' },
      { x: 266, w: 112, k: '待审核', v: '08' },
      { x: 386, w: 96, k: '草稿', v: '03' },
    ];
    kpis.forEach((c) => {
      body += K.rect(c.x, 134, c.w, 56, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 });
      body += K.txt(c.x + 12, 155, c.k, { size: 9, fill: '#777777' });
      body += K.txt(c.x + 12, 178, c.v, { size: 17, weight: 800, mono: true });
    });

    // 2-col white-clay thumbnail cards
    const cards = [
      { x: 16, y: 204, t1: '开普勒工作室', t2: '2026秋季招新', s: '发布', mode: 'pub', meta: '86份 · 12题', sh: 'cube' },
      { x: 202, y: 204, t1: '2026 开发者', t2: '峰会报名', s: '发布', mode: 'pub', meta: '142份 · 9题', sh: 'arch' },
      { x: 16, y: 378, t1: '产品 NPS', t2: '满意度调研', s: '草稿', mode: 'draft', meta: '0份 · 6题', sh: 'cards' },
      { x: 202, y: 378, t1: '周边预购单', t2: '限量款登记', s: '暂停', mode: 'paused', meta: '39份 · 8题', sh: 'sphere' },
    ];
    cards.forEach((c) => {
      body += K.rect(c.x, c.y, 172, 162, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 });
      body += K.clayBox(c.x + 8, c.y + 8, 156, 72, '', { rx: 11, shape: c.sh });
      body += statusTag(c.x + 14, c.y + 14, c.s, c.mode, 7);
      body += K.ico(c.x + 146, c.y + 14, 14, 'dots');
      body += K.txt(c.x + 12, c.y + 102, c.t1, { size: 11.5, weight: 700 });
      body += K.txt(c.x + 12, c.y + 118, c.t2, { size: 11, weight: 600, fill: '#333333' });
      body += K.line(c.x + 12, c.y + 132, c.x + 160, c.y + 132, { stroke: '#EFEFEF' });
      body += K.txt(c.x + 12, c.y + 149, c.meta, { size: 9, fill: '#777777', mono: true });
      body += K.ico(c.x + 148, c.y + 139, 13, 'chev');
    });

    // Bottom thumb-zone asymmetric AI hero card
    body += K.rect(18, 559, 354, 164, { fill: '#E5E5E5', stroke: 'none', rx: 20 });
    body += K.rect(16, 556, 358, 164, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 20 });
    body += K.txt(32, 584, '● Antigravity', { size: 9, fill: '#777777', mono: true, weight: 600 });
    body += K.txt(32, 608, 'AI 建表', { size: 15, weight: 800 });
    body += K.clayBox(278, 568, 82, 62, '', { rx: 12, shape: 'cards' });
    // Horizontal peeking example chips
    body += K.pill(30, 638, 92, 28, '秋季招新', false);
    body += K.pill(130, 638, 92, 28, '峰会报名', false);
    body += K.pill(230, 638, 92, 28, 'NPS 调研', false);
    body += K.pill(330, 638, 76, 28, '预购单', false);
    body += K.btn(30, 678, 152, 30, '+ 空白表单', 'outline', 15);
    body += K.btn(192, 678, 168, 30, '✦ 模板', 'soft', 15);
    return body;
  }

  function workspaceBodyC() {
    let body = K.chromeC({
      title: 'WORKSPACE',
      meta: '10 FORMS',
      right: '+ 新建',
      rightSolid: true,
      rail: ['全部10', '发布6', '草稿2', '暂停2', '回收站'],
      railActive: 0,
      miniItems: ['搜索', '文件夹', '✦ AI', '模板', '我的'],
      miniActive: 0,
    });
    // Editorial split left-text / right-clay 4:3 hero
    body += K.rect(0, 118, PW, 116, { fill: '#FAFAFA', stroke: 'none' });
    body += K.txt(16, 140, '● Antigravity', { size: 8.5, fill: '#777777', mono: true });
    body += K.txt(16, 162, 'AI 建表', { size: 15, weight: 800 });
    body += K.rect(16, 174, 224, 30, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 2 });
    body += K.txt(24, 193, '输入需求…', { size: 10, fill: '#999999' });
    body += K.rect(208, 174, 32, 30, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 });
    body += K.txt(224, 193, '↵', { size: 12, fill: '#FFFFFF', anchor: 'middle', mono: true });
    body += K.txt(16, 222, '#招新   #峰会   #NPS   #预购', { size: 9, fill: '#555555', mono: true });
    body += K.clayBox(254, 130, 120, 90, '4:3 白模', { rx: 2, shape: 'cube' });
    body += K.line(0, 234, PW, 234, { stroke: '#1A1A1A', sw: 1 });

    // Table header
    body += K.rect(0, 234.5, PW, 28, { fill: '#F2F2F2', stroke: 'none' });
    body += K.txt(16, 252, '表单', { size: 8.5, weight: 700, fill: '#555555', mono: true });
    body += K.txt(226, 252, '状态', { size: 8.5, weight: 700, fill: '#555555', mono: true });
    body += K.txt(292, 252, '题数', { size: 8.5, weight: 700, fill: '#555555', anchor: 'end', mono: true });
    body += K.txt(336, 252, '答卷', { size: 8.5, weight: 700, fill: '#555555', anchor: 'end', mono: true });
    body += K.txt(374, 252, '更新↓', { size: 8.5, weight: 700, fill: '#1A1A1A', anchor: 'end', mono: true });
    body += K.line(0, 262.5, PW, 262.5, { stroke: '#BFBFBF' });

    const rows = [
      ['开普勒工作室 2026秋季招新', 'kpl26 · 招新', 'PUB', '12', '86', '2h', true],
      ['2026 开发者峰会报名', 'dev26 · 活动', 'PUB', '09', '142', '1d', false],
      ['产品 NPS 调研', 'nps04 · 调研', 'DRF', '06', '0', '3d', false],
      ['周边预购单', 'mrch9 · 活动', 'PSD', '08', '39', '11/28', false],
      ['设计评审预约表', 'rev12 · 调研', 'PUB', '05', '21', '11/24', false],
      ['校园大使申请表', 'amb26 · 招新', 'PUB', '11', '54', '11/19', false],
      ['内测 Bug 反馈单', 'bug08 · 未分组', 'DRF', '07', '0', '11/12', false],
      ['年终答谢晚宴回执', 'gala6 · 活动', 'PUB', '06', '118', '11/05', false],
    ];
    rows.forEach((r, i) => {
      const y = 263 + i * 62;
      if (r[6]) {
        body += K.rect(0, y, PW, 62, { fill: '#F7F7F7', stroke: 'none' });
        body += K.rect(0, y, 3, 62, { fill: '#1A1A1A', stroke: 'none' });
      }
      body += K.txt(16, y + 25, r[0], { size: 11.5, weight: 700 });
      body += K.txt(16, y + 44, r[1], { size: 9, fill: '#777777', mono: true });
      body += K.rect(222, y + 19, 32, 16, {
        fill: r[2] === 'PUB' ? '#1A1A1A' : '#FFFFFF',
        stroke: r[2] === 'DRF' ? '#999999' : '#1A1A1A',
        dash: r[2] === 'DRF' ? '2 1.5' : '',
        rx: 2,
      });
      body += K.txt(238, y + 30.2, r[2], { size: 8, weight: 700, fill: r[2] === 'PUB' ? '#FFFFFF' : '#333333', anchor: 'middle', mono: true });
      body += K.txt(292, y + 32, r[3], { size: 10.5, fill: '#555555', anchor: 'end', mono: true });
      body += K.txt(336, y + 32, r[4], { size: 11, weight: 700, anchor: 'end', mono: true });
      body += K.txt(374, y + 32, r[5], { size: 9, fill: '#777777', anchor: 'end', mono: true });
      body += K.line(16, y + 62, PW, y + 62, { stroke: '#E5E5E5' });
    });
    return body;
  }

  /* =========================================================================
   * W01 · 启动与首次引导 (/(auth)/welcome)
   * ========================================================================= */
  D.W01 = {
    A(uid) {
      let body = '';
      // Centered pure-white clay brand mark
      body += K.clayBox(169, 82, 52, 52, '', { rx: 14, shape: 'cube' });
      body += K.txt(195, 152, 'TP FORM', { size: 11, weight: 800, anchor: 'middle', mono: true, ls: 2 });
      // Centered symmetric 16:9 white-clay hero
      body += K.clayBox(20, 174, 350, 200, '16:9 白模', { rx: 16, shape: 'cube' });
      body += pagerDots(195, 392, 3, 0);
      // Clean headline only
      body += K.txt(195, 442, 'TP Form', { size: 26, weight: 800, anchor: 'middle' });
      // 3 crisp single-column monochrome capability rows
      const feats = [
        { ic: 'spark', t: 'AI 建表', r: 'Antigravity' },
        { ic: 'grid', t: '21 类题型', r: '拖拽' },
        { ic: 'chart', t: '数据汇总', r: 'CSV' },
      ];
      feats.forEach((f, i) => {
        const y = 486 + i * 48;
        body += K.rect(24, y, 342, 40, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 10 });
        body += K.ico(36, y + 12, 16, f.ic);
        body += K.txt(62, y + 24, f.t, { size: 11.5, fill: '#1A1A1A', weight: 600 });
        body += K.txt(352, y + 24, f.r, { size: 9.5, fill: '#777777', anchor: 'end', mono: true });
      });
      // Solid bottom CTA stack
      body += K.line(0, 660, PW, 660, { stroke: '#EFEFEF' });
      body += K.btn(20, 680, 350, 46, '立即登录', 'solid', 12);
      body += K.btn(20, 738, 350, 44, '创建账号', 'outline', 12);

      const notes = [
        K.note('L', 1, 224, ['居中 16:9 白模', '品牌立体主视觉'], 26, 258, { ring: [20, 174, 350, 200], ringRx: 16 }),
        K.note('R', 2, 440, ['居中大字标题', '首屏传达核心价值'], 260, 436),
        K.note('L', 3, 556, ['单列要点卡片', '宽松呼吸感间距'], 28, 556),
        K.note('R', 4, 710, ['底部固定双 CTA', '主次黑白强对比'], 366, 703, { ring: [20, 680, 350, 102], ringRx: 12 }),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W01-A 启动与首次引导' });
    },

    B(uid) {
      let body = '';
      // Minimal top bar
      body += K.txt(20, 74, 'TP FORM', { size: 13, weight: 800, mono: true, ls: 1.4 });
      body += K.pill(276, 58, 96, 24, '● Antigravity', false);
      // Asymmetric left headline
      body += K.txt(20, 134, '对话即表单', { size: 28, weight: 800 });
      // Asymmetric double white-clay hero + peeking card
      body += K.clayBox(212, 184, 196, 178, '次级白模', { rx: 18, shape: 'cards' });
      body += K.clayBox(20, 214, 226, 196, '拱门白模', { rx: 20, shape: 'arch' });
      // Floating overlapping blinking Orb
      body += K.clayOrb(292, 388, 36, 'ORB');
      // Horizontal peeking prompt deck (crisp title + count)
      body += K.rect(20, 474, 186, 56, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 16 });
      body += K.txt(34, 498, '秋季招新', { size: 12, weight: 700 });
      body += K.txt(34, 517, '12 题', { size: 9, fill: '#777777', mono: true });
      body += K.rect(216, 474, 190, 56, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 16 });
      body += K.txt(230, 498, '峰会报名', { size: 12, weight: 700 });
      body += K.txt(230, 517, '10 题', { size: 9, fill: '#777777', mono: true });
      // Bottom 38% thumb-zone launch hub
      body += K.rect(18, 567, 354, 224, { fill: '#E5E5E5', stroke: 'none', rx: 26 });
      body += K.rect(16, 564, 358, 224, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 26 });
      body += K.txt(195, 604, 'TP Form', { size: 16, weight: 800, anchor: 'middle' });
      // 2-column capsule thumb buttons
      body += K.btn(30, 634, 160, 52, '立即登录', 'solid', 26);
      body += K.btn(200, 634, 160, 52, '创建账号', 'outline', 26);
      body += K.line(34, 712, 356, 712, { stroke: '#EFEFEF' });
      body += K.pill(78, 732, 234, 30, 'form.tpgofighting.top ⌄', false);

      const notes = [
        K.note('L', 1, 290, ['非对称双白模卡', '右侧卡片露边暗示'], 26, 306),
        K.note('R', 2, 388, ['悬浮居中 Orb', '强化 AI 一级入口'], 328, 388),
        K.note('L', 3, 502, ['横向滑动指令栈', '可先看 AI 案例'], 28, 502),
        K.note('R', 4, 668, ['动作下沉拇指热区', '双列药丸单手可达'], 358, 660, { ring: [16, 564, 358, 224], ringRx: 26 }),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W01-B 启动与首次引导' });
    },

    C(uid) {
      let body = K.chromeC({
        title: 'TP FORM',
        meta: 'v1.0',
        miniItems: ['状态', '隐私', '条款', '帮助'],
      });
      // Editorial left-text / right-clay 4:3 split hero
      body += K.txt(16, 154, '移动表单', { size: 24, weight: 800 });
      body += K.txt(16, 186, '编辑台', { size: 24, weight: 800 });
      body += K.clayBox(198, 104, 176, 146, '4:3 白模', { rx: 2, shape: 'arch' });
      body += K.line(0, 268, PW, 268, { stroke: '#1A1A1A', sw: 1 });

      // 4-row Swiss index table (concise single-line items)
      const specs = [
        ['01', 'AI 建表', 'AI'],
        ['02', '21 类题型', '21-FLD'],
        ['03', '条件逻辑', 'RULE'],
        ['04', '离线草稿', 'SYNC'],
      ];
      specs.forEach((s, i) => {
        const y = 268 + i * 62;
        body += K.txt(16, y + 36, s[0], { size: 11, weight: 700, fill: '#777777', mono: true });
        body += K.txt(48, y + 36, s[1], { size: 13, weight: 700 });
        body += K.rect(318, y + 21, 56, 20, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 2 });
        body += K.txt(346, y + 34.5, s[2], { size: 8.5, weight: 600, anchor: 'middle', mono: true });
        body += K.line(16, y + 62, PW - 16, y + 62, { stroke: '#E5E5E5' });
      });

      // 3-col hairline metrics strip
      body += K.line(0, 526, PW, 526, { stroke: '#1A1A1A', sw: 1 });
      const stats = [
        ['10', '表单'],
        ['5', 'AI 模型'],
        ['24ms', '延迟'],
      ];
      stats.forEach((st, i) => {
        const x = i * 130;
        if (i > 0) body += K.line(x, 526, x, 588, { stroke: '#D4D4D4' });
        body += K.txt(x + 16, 558, st[0], { size: 18, weight: 800, mono: true });
        body += K.txt(x + 16, 576, st[1], { size: 9, fill: '#777777' });
      });
      body += K.line(0, 588, PW, 588, { stroke: '#1A1A1A', sw: 1 });

      // Endpoint spec row
      body += K.rect(0, 589, PW, 44, { fill: '#FAFAFA', stroke: 'none' });
      body += K.txt(16, 615, 'SERVER', { size: 9, fill: '#777777', mono: true, weight: 700 });
      body += K.txt(76, 615, 'form.tpgofighting.top', { size: 10.5, mono: true });
      body += K.btn(322, 599, 52, 24, '切换', 'outline', 2);
      body += K.line(0, 633, PW, 633, { stroke: '#D4D4D4' });

      // Sharp dual CTA row
      body += K.btn(16, 676, 174, 46, '登录', 'solid', 3);
      body += K.btn(200, 676, 174, 46, '创建账号', 'outline', 3);

      const notes = [
        K.note('L', 1, 168, ['左文右图编排', '4:3 尖角白模占位'], 18, 165),
        K.note('R', 2, 390, ['高密度索引表格', '等宽标签右对齐'], 372, 390),
        K.note('L', 3, 556, ['1px 实线网格', '实时展示节点指标'], 18, 556),
        K.note('R', 4, 698, ['直角双按钮操作', '紧贴 44px 迷你条'], 374, 699),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W01-C 启动与首次引导' });
    },
  };

  /* =========================================================================
   * W02 · 账号登录 (/(auth)/login)
   * ========================================================================= */
  D.W02 = {
    A(uid) {
      let body = K.chromeA({ back: true, title: '登录', rightBtn: '注册' });
      body += K.clayBox(163, 120, 64, 64, '', { rx: 16, shape: 'cube' });
      body += K.txt(195, 208, 'TP Form', { size: 18, weight: 800, anchor: 'middle' });

      // Rounded form card
      body += K.rect(16, 240, 358, 204, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 });
      body += K.input(32, 256, 326, '邮箱', '', { value: 'pantylertang@gmail.com', focused: true, rx: 10, mono: true });
      body += K.input(32, 328, 326, '密码', '', { value: '••••••••••••', right: '显示', rx: 10 });
      body += K.checkbox(32, 404, '记住设备', true);
      body += K.txt(358, 415, '忘记密码', { size: 10.5, fill: '#555555', anchor: 'end', weight: 500 });

      // Solid login CTA
      body += K.btn(16, 464, 358, 46, '登录', 'solid', 12);

      // Divider
      body += K.line(24, 536, 168, 536, { stroke: '#E5E5E5' });
      body += K.txt(195, 540, '或', { size: 10, fill: '#999999', anchor: 'middle' });
      body += K.line(222, 536, 366, 536, { stroke: '#E5E5E5' });

      // FaceID biometric shortcut wireframe
      body += K.rect(16, 560, 358, 54, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1.15, rx: 12 });
      body += faceIdIco(126, 576, 22);
      body += K.txt(160, 591, '面容 ID 登录', { size: 12, weight: 600 });

      // Server endpoint switcher card
      body += K.txt(18, 650, '服务器', { size: 10, weight: 600, fill: '#777777' });
      body += K.rect(16, 660, 358, 52, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 12 });
      body += K.circle(34, 686, 4, { fill: '#1A1A1A', stroke: 'none' });
      body += K.txt(48, 690, 'form.tpgofighting.top', { size: 11.5, weight: 600, mono: true });
      body += K.txt(294, 690, '24ms', { size: 9.5, fill: '#777777', anchor: 'end', mono: true });
      body += K.pill(304, 674, 56, 24, '切换 ›', false);

      const notes = [
        K.note('R', 1, 152, ['纯白品牌白模徽章', '建立登录页信任感'], 227, 152),
        K.note('L', 2, 316, ['单列卡片表单', '聚焦 1.5px 黑框'], 32, 294, { ring: [16, 240, 358, 204], ringRx: 14 }),
        K.note('L', 3, 586, ['FaceID 快捷入口', '已绑定设备一键进'], 20, 586),
        K.note('R', 4, 686, ['支持切换私有端点', '显示节点连通延迟'], 368, 686),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W02-A 账号登录' });
    },

    B(uid) {
      let body = K.chromeB({ back: true, title: '登录', statusPill: '24ms', dock: false });
      // Upper identity bar with floating orb
      body += K.rect(16, 108, 358, 86, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 20 });
      body += K.txt(34, 146, 'TP Form', { size: 18, weight: 800 });
      body += K.pill(34, 158, 68, 20, '3 份草稿', false);
      body += K.clayOrb(330, 151, 24);

      // Horizontal server endpoint pills (peeking right)
      body += K.txt(20, 222, '端点', { size: 9.5, fill: '#777777', weight: 600 });
      body += K.pill(16, 234, 184, 28, '● form.tpgofighting.top', true);
      body += K.pill(208, 234, 114, 28, 'staging', false);
      body += K.pill(330, 234, 86, 28, '+ 自定义', false);

      // Thumb-shifted floating double-bezel login panel
      body += K.rect(18, 285, 354, 304, { fill: '#E5E5E5', stroke: 'none', rx: 24 });
      body += K.rect(16, 282, 358, 304, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 24 });
      body += K.seg(32, 300, 326, 34, ['密码', '面容 ID'], 0, 17);
      body += K.input(32, 352, 326, '邮箱', '', { value: 'pantylertang@gmail.com', focused: true, rx: 14, mono: true });
      body += K.input(32, 424, 326, '密码', '', { value: '••••••••••••', right: '显示', rx: 14 });
      body += K.txt(356, 499, '忘记密码', { size: 10, fill: '#777777', anchor: 'end' });
      body += K.checkbox(32, 488, '记住设备', true);
      // Primary capsule + circular FaceID button side by side
      body += K.btn(32, 520, 266, 48, '登录', 'solid', 24);
      body += K.circle(334, 544, 24, { fill: '#F4F4F4', stroke: '#1A1A1A', sw: 1.3 });
      body += faceIdIco(323, 533, 22);

      // Bottom thumb biometric quick card
      body += K.rect(16, 614, 358, 178, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '4 3', rx: 24 });
      body += faceIdIco(169, 648, 52);
      body += K.txt(195, 722, '面容 ID', { size: 13, weight: 700, anchor: 'middle' });
      body += K.txt(195, 742, 'pantylertang@gmail.com', { size: 9.5, fill: '#777777', anchor: 'middle', mono: true });
      body += K.txt(195, 772, '创建账号 ›', { size: 10, fill: '#333333', anchor: 'middle', weight: 600 });

      const notes = [
        K.note('R', 1, 152, ['恢复上下文提示', '显示待同步草稿数'], 354, 151),
        K.note('L', 2, 248, ['胶囊端点横滑切换', '支持自托管 API'], 20, 248),
        K.note('L', 3, 540, ['登录与 FaceID', '并排置于拇指区'], 36, 544),
        K.note('R', 4, 692, ['底部大面积触控区', '单手盲按面容解锁'], 368, 696, { ring: [16, 614, 358, 178], ringRx: 24 }),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W02-B 账号登录' });
    },

    C(uid) {
      let body = K.chromeC({
        back: true,
        title: 'LOGIN',
        meta: '24ms',
        miniItems: ['面容 ID', '端点', '找回', '注册'],
      });
      // Section 01: Credentials
      body += K.txt(16, 112, '01 凭据', { size: 9.5, weight: 700, fill: '#555555', mono: true });
      body += K.line(16, 120, PW - 16, 120, { stroke: '#1A1A1A', sw: 1 });
      body += K.input(16, 134, 358, '邮箱', '', { value: 'pantylertang@gmail.com', focused: true, rx: 2, mono: true, right: '✓' });
      body += K.input(16, 204, 358, '密码', '', { value: '••••••••••••', rx: 2, right: '显示' });
      body += K.listRow(16, 272, 358, 42, '记住设备', '', { toggle: true });

      // Section 02: Server Endpoint matrix
      body += K.txt(16, 344, '02 服务器', { size: 9.5, weight: 700, fill: '#555555', mono: true });
      body += K.line(16, 352, PW - 16, 352, { stroke: '#1A1A1A', sw: 1 });
      body += K.rect(16, 360, 358, 42, { fill: '#F7F7F7', stroke: '#1A1A1A', rx: 2 });
      body += K.radio(28, 374, 'form.tpgofighting.top', true);
      body += K.txt(362, 385, '24ms', { size: 8.5, fill: '#555555', anchor: 'end', mono: true });
      body += K.rect(16, 408, 358, 40, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 2 });
      body += K.radio(28, 421, '自定义端点', false);
      body += K.txt(362, 432, '编辑 ›', { size: 8.5, fill: '#777777', anchor: 'end', mono: true });

      // Section 03: Biometric inline bar
      body += K.txt(16, 478, '03 生物识别', { size: 9.5, weight: 700, fill: '#555555', mono: true });
      body += K.line(16, 486, PW - 16, 486, { stroke: '#1A1A1A', sw: 1 });
      body += K.rect(16, 496, 358, 48, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 2 });
      body += faceIdIco(28, 508, 24);
      body += K.txt(62, 524, '面容 ID', { size: 11.5, weight: 700 });
      body += K.btn(308, 506, 56, 28, '验证', 'outline', 2);

      // Submit bar
      body += K.btn(16, 572, 358, 44, '登录', 'solid', 3);

      // Compact status key-value rows (data values only)
      body += K.line(16, 658, PW - 16, 658, { stroke: '#D4D4D4' });
      const logs = [
        ['上次登录', 'macOS · 12m'],
        ['离线草稿', '3 份 · 1.4 MB'],
      ];
      logs.forEach((l, i) => {
        const y = 660 + i * 36;
        body += K.txt(16, y + 23, l[0], { size: 9.5, fill: '#777777' });
        body += K.txt(374, y + 23, l[1], { size: 9.5, fill: '#333333', anchor: 'end', mono: true });
        body += K.line(16, y + 36, PW - 16, y + 36, { stroke: '#EFEFEF' });
      });

      const notes = [
        K.note('L', 1, 188, ['编号分区表单', '直角 2px 边框'], 18, 174),
        K.note('R', 2, 392, ['端点单选矩阵', '右对齐等宽延迟值'], 372, 381),
        K.note('L', 3, 520, ['FaceID 行内条', '一键唤起验证'], 18, 520),
        K.note('R', 4, 692, ['上次登录与草稿', '精简键值对照'], 372, 690),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W02-C 账号登录' });
    },
  };

  /* =========================================================================
   * W03 · 创建账号与存量继承 (/(auth)/register)
   * ========================================================================= */
  D.W03 = {
    A(uid) {
      let body = K.chromeA({ back: true, title: '创建账号', rightBtn: '登录' });
      // Legacy inheritance highlight banner
      body += K.rect(16, 112, 358, 56, { fill: '#F4F4F4', stroke: '#1A1A1A', sw: 1.2, rx: 12 });
      body += K.rect(16, 112, 5, 56, { fill: '#1A1A1A', stroke: 'none', rx: 2 });
      body += K.ico(30, 132, 16, 'folder');
      body += K.txt(52, 144, '继承存量表单', { size: 12.5, weight: 800 });
      body += K.pill(318, 129, 44, 22, '10 份', true);

      // Single-column rounded registration fields
      body += K.input(16, 188, 358, '姓名', '', { value: 'Pan Tang', req: true, rx: 10 });
      body += K.input(16, 258, 358, '邮箱', '', { value: 'pantylertang@gmail.com', req: true, rx: 10, mono: true });
      body += K.input(16, 328, 358, '密码', '', { value: '••••••••••', req: true, focused: true, right: '良好', rx: 10 });

      // Password strength meter & crisp tiny rule chips
      for (let i = 0; i < 4; i++) {
        body += K.rect(16 + i * 91, 394, 85, 5, { fill: i < 3 ? '#1A1A1A' : '#E5E5E5', stroke: 'none', rx: 2.5 });
      }
      body += K.pill(16, 408, 56, 20, '8+ 位', true);
      body += K.pill(78, 408, 68, 20, '字母数字', true);
      body += K.pill(152, 408, 52, 20, '符号', false);

      body += K.input(16, 444, 358, '工作区', '', { value: '开普勒工作室', req: true, rx: 10 });

      // Terms checkbox
      body += K.checkbox(16, 526, '同意服务条款', true);

      // Primary CTA
      body += K.btn(16, 564, 358, 48, '创建并继承 (10)', 'solid', 12);

      // Legacy forms preview card
      body += K.rect(16, 640, 358, 114, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 });
      body += K.txt(30, 662, '存量表单', { size: 10, weight: 700, fill: '#333333' });
      body += K.txt(360, 662, '全部 10 ›', { size: 9.5, fill: '#777777', anchor: 'end' });
      body += K.listRow(28, 672, 334, 34, '开普勒工作室 2026秋季招新', '', { right: '86 份' });
      body += K.listRow(28, 708, 334, 34, '2026 开发者峰会报名', '', { right: '142 份' });

      const notes = [
        K.note('L', 1, 140, ['顶部强提示横幅', '明确 10 份继承'], 18, 140, { ring: [16, 112, 358, 56], ringRx: 12 }),
        K.note('R', 2, 396, ['4 段密码强度条', '精简规则胶囊'], 372, 396),
        K.note('L', 3, 478, ['同步初始化工作区', '减少注册后弹窗'], 18, 478),
        K.note('R', 4, 588, ['主按钮写明数量', '降低继承顾虑'], 372, 588),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W03-A 创建账号与存量继承' });
    },

    B(uid) {
      let body = K.chromeB({ back: true, title: '创建账号', statusPill: '10 份', statusSolid: true, dock: false });
      // Top peeking horizontal deck of legacy forms to inherit
      body += K.txt(18, 106, '存量表单 (10)', { size: 10.5, weight: 700 });
      const leg = [
        { x: 16, t: '秋季招新', sub: '86 份', sh: 'cube' },
        { x: 164, t: '开发者峰会', sub: '142 份', sh: 'arch' },
        { x: 312, t: '产品 NPS', sub: '草稿', sh: 'cards' },
      ];
      leg.forEach((l) => {
        body += K.rect(l.x, 116, 138, 106, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 });
        body += K.clayBox(l.x + 8, 124, 122, 50, '', { rx: 9, shape: l.sh });
        body += K.txt(l.x + 10, 192, l.t, { size: 11, weight: 700 });
        body += K.txt(l.x + 10, 209, l.sub, { size: 8.5, fill: '#777777', mono: true });
      });

      // Compact 2-column inputs for Name + Workspace
      body += K.input(16, 244, 172, '姓名', '', { value: 'Pan Tang', req: true, rx: 14 });
      body += K.input(202, 244, 172, '工作区', '', { value: '开普勒工作室', req: true, rx: 14 });
      body += K.input(16, 316, 358, '邮箱', '', { value: 'pantylertang@gmail.com', req: true, rx: 14, mono: true });
      body += K.input(16, 388, 358, '密码', '', { value: '••••••••••', req: true, focused: true, right: '良好', rx: 14 });

      // Crisp tiny strength chips
      body += K.pill(16, 456, 58, 22, '8+ 位', true);
      body += K.pill(80, 456, 70, 22, '字母数字', true);
      body += K.pill(156, 456, 54, 22, '符号', false);

      // Floating bottom confirmation hub (thumb zone)
      body += K.rect(18, 513, 354, 280, { fill: '#E5E5E5', stroke: 'none', rx: 26 });
      body += K.rect(16, 510, 358, 280, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 26 });
      body += K.clayOrb(50, 550, 18);
      body += K.txt(78, 555, '继承 10 个表单', { size: 13, weight: 800 });
      body += K.line(30, 584, 360, 584, { stroke: '#EFEFEF' });
      body += K.listRow(30, 592, 330, 40, '离线草稿', '', { toggle: true });
      body += K.listRow(30, 634, 330, 40, '面容 ID', '', { toggle: false });
      body += K.btn(30, 690, 330, 50, '创建并继承 (10)', 'solid', 25);
      body += K.txt(195, 764, '跳过继承', { size: 10, fill: '#777777', anchor: 'middle' });

      const notes = [
        K.note('L', 1, 168, ['横向白模卡片栈', '可视化 10 份存量'], 20, 168),
        K.note('R', 2, 282, ['姓名与工作区并排', '压缩纵向滚动高度'], 372, 282),
        K.note('L', 3, 466, ['胶囊式密码规则', '达标自动反黑高亮'], 22, 467),
        K.note('R', 4, 715, ['底部确认悬浮卡', '含跳过继承逃生口'], 358, 715, { ring: [16, 510, 358, 280], ringRx: 26 }),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W03-B 创建账号与存量继承' });
    },

    C(uid) {
      let body = K.chromeC({
        back: true,
        title: 'REGISTER',
        meta: '10 FORMS',
        miniItems: ['登录', '存量(10)', '条款'],
      });
      // Full-width hatched-edge inheritance notice banner
      body += K.rect(0, 86, PW, 48, { fill: '#FAFAFA', stroke: 'none' });
      body += K.rect(0, 86, 10, 48, { fill: 'url(#wf-hatch)', stroke: 'none' });
      body += K.txt(20, 114, '存量表单 · 10', { size: 12, weight: 800 });
      body += K.btn(318, 98, 56, 24, '清单', 'outline', 2);
      body += K.line(0, 134, PW, 134, { stroke: '#1A1A1A', sw: 1 });

      // Swiss hairline 2-column form matrix
      const rows = [
        ['01 姓名 *', 'Pan Tang', false],
        ['02 邮箱 *', 'pantylertang@gmail.com', true],
        ['03 密码 *', '••••••••••', true],
        ['04 工作区 *', '开普勒工作室', false],
        ['05 端点', 'form.tpgofighting.top', true],
      ];
      rows.forEach((r, i) => {
        const y = 134 + i * 48;
        body += K.rect(0, y, 98, 48, { fill: '#F7F7F7', stroke: 'none' });
        body += K.line(98, y, 98, y + 48, { stroke: '#D4D4D4' });
        body += K.txt(12, y + 28, r[0], { size: 9.5, weight: 700, fill: '#333333', mono: true });
        body += K.txt(110, y + 28, r[1], { size: 11, fill: '#1A1A1A', mono: r[2], weight: i === 2 ? 600 : 400 });
        if (i === 2) {
          for (let b = 0; b < 4; b++) {
            body += K.rect(310 + b * 16, y + 21, 12, 6, { fill: b < 3 ? '#1A1A1A' : '#E5E5E5', stroke: 'none', rx: 1 });
          }
        }
        body += K.line(0, y + 48, PW, y + 48, { stroke: '#D4D4D4' });
      });

      // Crisp rule chips strip
      body += K.rect(0, 374, PW, 34, { fill: '#FAFAFA', stroke: 'none' });
      body += K.rect(16, 382, 42, 18, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 });
      body += K.txt(37, 394, '8+ 位', { size: 8, fill: '#FFFFFF', anchor: 'middle', mono: true });
      body += K.rect(64, 382, 58, 18, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 });
      body += K.txt(93, 394, 'A-z/0-9', { size: 8, fill: '#FFFFFF', anchor: 'middle', mono: true });
      body += K.rect(128, 382, 42, 18, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 2 });
      body += K.txt(149, 394, '符号', { size: 8, fill: '#777777', anchor: 'middle', mono: true });
      body += K.line(0, 408, PW, 408, { stroke: '#1A1A1A', sw: 1 });

      // Legacy manifest table
      body += K.txt(16, 434, '存量清单 (4/10)', { size: 9, weight: 700, fill: '#555555', mono: true });
      body += K.line(16, 442, PW - 16, 442, { stroke: '#BFBFBF' });
      const manifest = [
        ['F-01', '开普勒工作室 2026秋季招新', 'PUB', '86'],
        ['F-02', '2026 开发者峰会报名', 'PUB', '142'],
        ['F-03', '产品 NPS 调研', 'DRF', '0'],
        ['F-04', '周边预购单', 'PSD', '39'],
      ];
      manifest.forEach((m, i) => {
        const y = 443 + i * 38;
        body += K.txt(16, y + 24, m[0], { size: 9, fill: '#777777', mono: true });
        body += K.txt(52, y + 24, m[1], { size: 10.5, weight: 600 });
        body += K.txt(312, y + 24, m[2], { size: 8.5, fill: '#555555', mono: true });
        body += K.txt(374, y + 24, m[3], { size: 10, weight: 700, anchor: 'end', mono: true });
        body += K.line(16, y + 38, PW - 16, y + 38, { stroke: '#E5E5E5' });
      });
      body += K.txt(16, 616, '+6 表单 · 267 份', { size: 9, fill: '#777777', mono: true });

      // Agreement + submit
      body += K.checkbox(16, 646, '同意服务条款', true);
      body += K.btn(16, 680, 358, 46, '创建并继承 (10)', 'solid', 3);
      body += K.txt(16, 748, '跳过继承 ›', { size: 9, fill: '#777777' });

      const notes = [
        K.note('L', 1, 120, ['通栏斜线警示条', '声明 10 份继承'], 12, 110),
        K.note('L', 2, 286, ['双列表格化表单', '内联字符强度条'], 16, 256),
        K.note('R', 3, 520, ['可核对迁移清单', '含状态与答卷计数'], 374, 520),
        K.note('R', 4, 703, ['直角主提交按钮', '留空表注册入口'], 372, 703),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W03-C 创建账号与存量继承' });
    },
  };

  /* =========================================================================
   * W04 · 账号与工作区设置 (/(tabs)/profile)
   * ========================================================================= */
  D.W04 = {
    A(uid) {
      let body = K.chromeA({ largeTitle: true, title: '我的', rightIcons: ['gear'], tabs: 3 });
      // Profile identity card
      body += K.rect(16, 112, 358, 84, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.15, rx: 14 });
      body += K.clayBox(28, 126, 56, 56, '', { rx: 28, shape: 'sphere' });
      body += K.txt(98, 149, 'Pan Tang', { size: 15.5, weight: 800 });
      body += K.pill(176, 134, 50, 18, 'OWNER', true);
      body += K.txt(98, 170, 'pantylertang@gmail.com', { size: 10, fill: '#777777', mono: true });
      body += K.ico(346, 146, 16, 'chev');

      // Group 1: Workspace
      body += K.txt(20, 222, '工作区', { size: 10, weight: 700, fill: '#777777' });
      body += K.rect(16, 230, 358, 96, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 12 });
      body += K.listRow(16, 230, 358, 48, '开普勒工作室', '', { ico: 'folder', right: '10', chev: true });
      body += K.listRow(16, 278, 358, 48, '回收站', '', { ico: 'trash', right: '3', chev: true });

      // Group 2: Server & Antigravity
      body += K.txt(20, 352, '服务', { size: 10, weight: 700, fill: '#777777' });
      body += K.rect(16, 360, 358, 96, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 12 });
      body += K.listRow(16, 360, 358, 48, 'Antigravity', '', { ico: 'spark', right: '● 在线', chev: true });
      body += K.listRow(16, 408, 358, 48, '离线缓存', '', { ico: 'doc', right: '1.4 MB', chev: true });

      // Group 3: Preferences (quiet Developer Mode toggle OFF tucked at bottom)
      body += K.txt(20, 482, '偏好', { size: 10, weight: 700, fill: '#777777' });
      body += K.rect(16, 490, 358, 144, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 12 });
      body += K.listRow(16, 490, 358, 48, '面容 ID', '', { ico: 'lock', toggle: true });
      body += K.listRow(16, 538, 358, 48, '服务器', '', { ico: 'gear', right: '24ms', chev: true });
      body += K.listRow(16, 586, 358, 48, '开发者模式', '', { toggle: false });

      // Logout button
      body += K.btn(16, 662, 358, 44, '退出登录', 'dashed', 12);

      const notes = [
        K.note('L', 1, 154, ['纯白球体头像白模', '展示账号与角色'], 28, 154),
        K.note('R', 2, 254, ['iOS 分组设置流', '支持多工作区切换'], 372, 254),
        K.note('L', 3, 408, ['AI 状态与缓存', '右对齐精简数值'], 20, 408),
        K.note('R', 4, 610, ['开发者模式默认关', '极客功能收纳于此'], 354, 610, { ring: [16, 586, 358, 48], ringRx: 10 }),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W04-A 账号与工作区设置' });
    },

    B(uid) {
      let body = K.chromeB({ title: '设置', statusPill: '● 在线', statusSolid: true, dockHint: '搜索设置…' });
      // Compact hero profile card
      body += K.rect(16, 102, 358, 92, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 20 });
      body += K.clayBox(30, 120, 56, 56, '', { rx: 28, shape: 'sphere' });
      body += K.txt(100, 144, 'Pan Tang', { size: 16, weight: 800 });
      body += K.txt(100, 165, 'pantylertang@gmail.com', { size: 9.5, fill: '#777777', mono: true });
      body += K.pill(296, 135, 64, 24, 'OWNER', false);

      // Horizontal peeking Workspace Switcher Deck
      body += K.txt(18, 218, '工作区', { size: 10.5, weight: 700 });
      body += K.rect(16, 228, 166, 78, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 16 });
      body += K.txt(30, 256, '开普勒工作室', { size: 12, weight: 700, fill: '#FFFFFF' });
      body += K.txt(30, 276, '10 份', { size: 9.5, fill: '#D4D4D4', mono: true });
      body += K.txt(166, 256, '✓', { size: 11, fill: '#FFFFFF', anchor: 'end' });

      body += K.rect(192, 228, 146, 78, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 });
      body += K.txt(206, 256, '个人实验空间', { size: 11.5, weight: 700 });
      body += K.txt(206, 276, '3 份', { size: 9.5, fill: '#777777', mono: true });

      body += K.rect(348, 228, 72, 78, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '3 2', rx: 16 });
      body += K.txt(368, 270, '+ 新建', { size: 10, fill: '#555555' });

      // 2-Column Control Tiles Grid
      // Tile 1: Antigravity
      body += K.rect(16, 326, 172, 118, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 18 });
      body += K.clayOrb(46, 360, 16);
      body += K.pill(116, 344, 58, 20, '● 在线', true);
      body += K.txt(28, 408, 'Antigravity', { size: 12, weight: 700 });
      body += K.txt(28, 426, '5 模型', { size: 9, fill: '#777777', mono: true });

      // Tile 2: Offline draft cache
      body += K.rect(202, 326, 172, 118, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 18 });
      body += K.ico(216, 344, 18, 'doc');
      body += K.pill(312, 342, 48, 22, '清理', false);
      body += K.txt(216, 400, '1.4 MB', { size: 19, weight: 800, mono: true });
      body += K.txt(216, 422, '离线缓存', { size: 11, weight: 600 });

      // Tile 3: Biometric lock
      body += K.rect(16, 458, 172, 110, { fill: '#FAFAFA', stroke: '#1A1A1A', rx: 18 });
      body += faceIdIco(28, 474, 22);
      body += K.toggle(138, 475, true);
      body += K.txt(28, 538, '面容 ID', { size: 12.5, weight: 700 });

      // Tile 4: Endpoint
      body += K.rect(202, 458, 172, 110, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 18 });
      body += K.ico(216, 474, 18, 'gear');
      body += K.txt(358, 486, '24ms', { size: 9.5, fill: '#555555', anchor: 'end', mono: true });
      body += K.txt(216, 538, '服务器', { size: 12.5, weight: 700 });

      // Bottom thumb quick rows (quiet Developer Mode toggle OFF tucked at bottom)
      body += K.btn(16, 588, 358, 42, '回收站 (3) ›', 'soft', 21);
      body += K.rect(16, 642, 358, 44, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 22 });
      body += K.txt(34, 668, '开发者模式', { size: 11.5, weight: 500, fill: '#555555' });
      body += K.toggle(322, 654, false);
      body += K.btn(16, 698, 358, 36, '退出登录', 'dashed', 18);

      const notes = [
        K.note('L', 1, 266, ['横滑工作区卡栈', '当前项反黑高亮'], 20, 266),
        K.note('R', 2, 384, ['2 列控制瓷砖', '缓存大小直接可见'], 372, 384),
        K.note('L', 3, 514, ['FaceID 开关卡片', '单手拇指直接拨动'], 24, 514),
        K.note('R', 4, 664, ['开发者模式默认关', '极客功能收纳于此'], 358, 664, { ring: [16, 642, 358, 44], ringRx: 22 }),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W04-B 账号与工作区设置' });
    },

    C(uid) {
      let body = K.chromeC({
        title: 'SETTINGS',
        meta: 'OWNER',
        rail: ['账号', '工作区', '服务', '偏好'],
        railActive: 0,
        miniItems: ['工作台', '模板', '回收站', '我的'],
        miniActive: 3,
      });
      // Editorial split profile header
      body += K.txt(16, 162, 'Pan Tang', { size: 20, weight: 800 });
      body += K.txt(16, 184, 'pantylertang@gmail.com', { size: 10, fill: '#555555', mono: true });
      body += K.clayBox(314, 134, 60, 60, '', { rx: 2, shape: 'sphere' });
      body += K.line(0, 210, PW, 210, { stroke: '#1A1A1A', sw: 1 });

      // 3-cell hairline stat strip
      const cells = [
        ['10', '表单'],
        ['5', 'AI 模型'],
        ['1.4M', '缓存'],
      ];
      cells.forEach((c, i) => {
        const x = i * 130;
        if (i > 0) body += K.line(x, 210, x, 262, { stroke: '#D4D4D4' });
        body += K.txt(x + 14, 238, c[0], { size: 16, weight: 800, mono: true });
        body += K.txt(x + 14, 253, c[1], { size: 8.5, fill: '#777777' });
      });
      body += K.line(0, 262, PW, 262, { stroke: '#1A1A1A', sw: 1 });

      // Workspace switcher table
      body += K.rect(0, 263, PW, 26, { fill: '#F2F2F2', stroke: 'none' });
      body += K.txt(16, 279, '工作区', { size: 8.5, weight: 700, fill: '#555555' });
      body += K.txt(374, 279, '+ 新建', { size: 8.5, weight: 700, anchor: 'end', mono: true });
      body += K.rect(0, 289, PW, 42, { fill: '#FAFAFA', stroke: 'none' });
      body += K.radio(16, 303, '开普勒工作室', true);
      body += K.txt(374, 314, '10', { size: 9.5, weight: 700, anchor: 'end', mono: true });
      body += K.line(16, 331, PW, 331, { stroke: '#E5E5E5' });
      body += K.radio(16, 345, '个人实验空间', false);
      body += K.txt(374, 356, '3', { size: 9.5, fill: '#777777', anchor: 'end', mono: true });
      body += K.line(0, 374, PW, 374, { stroke: '#1A1A1A', sw: 1 });

      // System config hairline table (quiet Developer Mode toggle OFF at bottom)
      body += K.rect(0, 375, PW, 26, { fill: '#F2F2F2', stroke: 'none' });
      body += K.txt(16, 391, '系统', { size: 8.5, weight: 700, fill: '#555555' });
      body += K.listRow(16, 402, 358, 48, 'Antigravity', '', { right: '● 在线', chev: true });
      body += K.listRow(16, 450, 358, 48, '服务器', '', { right: '24ms', chev: true });
      body += K.listRow(16, 498, 358, 48, '离线缓存', '', { right: '1.4 MB', chev: true });
      body += K.listRow(16, 546, 358, 48, '面容 ID', '', { toggle: true });
      body += K.listRow(16, 594, 358, 48, '开发者模式', '', { toggle: false });

      // Logout bar
      body += K.btn(16, 676, 358, 42, '退出登录', 'outline', 2);

      const notes = [
        K.note('L', 1, 168, ['左文右图身份条', '配 3 格指标栏'], 18, 168),
        K.note('R', 2, 326, ['工作区单选行', '同屏直切无弹窗'], 374, 314),
        K.note('L', 3, 474, ['高密度键值配置', '右对齐精简数值'], 18, 426),
        K.note('R', 4, 618, ['开发者模式默认关', '极客功能收纳于此'], 354, 618, { ring: [16, 594, 358, 48], ringRx: 2 }),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W04-C 账号与工作区设置' });
    },
  };

  /* =========================================================================
   * W05 · 工作台首页 (/(tabs)/index)
   * ========================================================================= */
  D.W05 = {
    A(uid) {
      const body = workspaceBodyA();
      const notes = [
        K.note('L', 1, 178, ['AI 一句话建表', '纯白白模 Hero 卡'], 18, 178, { ring: [16, 110, 358, 138], ringRx: 14 }),
        K.note('R', 2, 276, ['状态筛选胶囊', '右侧排序切换'], 372, 276),
        K.note('L', 3, 456, ['单列文档流卡片', '44pt+ 舒适触控'], 18, 456),
        K.note('R', 4, 722, ['右侧停靠 AI Orb', '底部固定 4-Tab'], 380, 722),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W05-A 工作台首页' });
    },

    B(uid) {
      const body = workspaceBodyB();
      const notes = [
        K.note('L', 1, 162, ['横向滑动 KPI 栈', '右侧露边可拖拽'], 20, 162),
        K.note('R', 2, 290, ['2 列白模封面网格', '同屏 4 份表单'], 374, 286),
        K.note('L', 3, 636, ['底部 AI 引导卡', '示例词可横向滑动'], 20, 636, { ring: [16, 556, 358, 164], ringRx: 20 }),
        K.note('R', 4, 748, ['悬浮药丸 Dock', '常驻指令 + Orb'], 368, 774),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W05-B 工作台首页' });
    },

    C(uid) {
      const body = workspaceBodyC();
      const notes = [
        K.note('L', 1, 130, ['顶部文字 Rail', '替代底部 Tab 栏'], 30, 102),
        K.note('R', 2, 178, ['左文右 4:3 白模', '紧凑 AI 快捷入口'], 374, 175),
        K.note('L', 3, 418, ['高密度细线表格', '同屏 8 份表单'], 18, 418),
        K.note('R', 4, 610, ['等宽数字右对齐', '题数答卷一目了然'], 336, 608),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W05-C 工作台首页' });
    },
  };

  /* =========================================================================
   * W06 · 文件夹与全局搜索 (`/workspace/search`)
   * ========================================================================= */
  D.W06 = {
    A(uid) {
      let body = '';
      // Active search bar
      body += K.rect(16, 58, 314, 38, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 19 });
      body += K.ico(28, 70, 14, 'search');
      body += K.txt(48, 81, '招新|', { size: 12, weight: 600 });
      body += K.circle(312, 77, 8.5, { fill: '#E5E5E5', stroke: 'none' });
      body += K.txt(312, 80.5, '×', { size: 10, fill: '#333333', anchor: 'middle', weight: 700 });
      body += K.txt(356, 81, '取消', { size: 11.5, fill: '#333333', anchor: 'middle', weight: 500 });
      body += K.line(0, 104, PW, 104, { stroke: '#E5E5E5' });

      // Recent queries
      body += K.txt(18, 124, '最近', { size: 10, weight: 700, fill: '#777777' });
      body += K.txt(372, 124, '清空', { size: 9.5, fill: '#777777', anchor: 'end' });
      body += K.pill(16, 132, 52, 24, '招新', true);
      body += K.pill(74, 132, 52, 24, '峰会', false);
      body += K.pill(132, 132, 76, 24, 'RCP-8841', false);
      body += K.pill(214, 132, 52, 24, 'NPS', false);

      // 2x2 Folder tiles
      body += K.txt(18, 180, '文件夹', { size: 10, weight: 700, fill: '#777777' });
      body += K.txt(372, 180, '+ 新建', { size: 9.5, fill: '#333333', anchor: 'end', weight: 600 });
      const folders = [
        { x: 16, y: 188, name: '招新', cnt: '3', act: true },
        { x: 202, y: 188, name: '活动', cnt: '4', act: false },
        { x: 16, y: 244, name: '调研', cnt: '2', act: false },
        { x: 202, y: 244, name: '未分组', cnt: '1', act: false },
      ];
      folders.forEach((f) => {
        body += K.rect(f.x, f.y, 172, 48, { fill: f.act ? '#F4F4F4' : '#FFFFFF', stroke: f.act ? '#1A1A1A' : '#D4D4D4', sw: f.act ? 1.4 : 1, rx: 11 });
        body += K.ico(f.x + 12, f.y + 16, 16, 'folder');
        body += K.txt(f.x + 34, f.y + 28, f.name, { size: 11.5, weight: 700 });
        body += K.pill(f.x + 132, f.y + 14, 28, 20, f.cnt, f.act);
      });

      // Matched forms
      body += K.txt(18, 320, '表单 (2)', { size: 10, weight: 700, fill: '#777777' });
      body += K.listRow(16, 330, 358, 52, '开普勒工作室 2026秋季招新', '', { card: true, ico: 'doc', right: '86 份', chev: true, rx: 10 });
      body += K.listRow(16, 392, 358, 52, '校园大使招新意向表', '', { card: true, ico: 'doc', right: '54 份', chev: true, rx: 10 });

      // Matched receipts
      body += K.txt(18, 474, '回执 (2)', { size: 10, weight: 700, fill: '#777777' });
      body += K.listRow(16, 484, 358, 50, '林知夏 · RCP-8841', '', { card: true, right: '已通过', chev: true, rx: 10 });
      body += K.listRow(16, 544, 358, 50, '陈子墨 · RCP-8837', '', { card: true, right: '待审核', chev: true, rx: 10 });

      body += K.keyboard(638);

      const notes = [
        K.note('R', 1, 140, ['实时搜索框聚焦', '配最近搜索胶囊'], 328, 77),
        K.note('L', 2, 236, ['2×2 文件夹磁贴', '显示实时计数角标'], 18, 236, { ring: [16, 188, 358, 104], ringRx: 11 }),
        K.note('L', 3, 484, ['表单与回执分栏', '支持按回执码直达'], 18, 508),
        K.note('R', 4, 712, ['默认唤起系统键盘', '进页即可连续键入'], 370, 712),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W06-A 文件夹与全局搜索' });
    },

    B(uid) {
      let body = K.chromeB({ back: true, title: '搜索', statusPill: '4 条', dockHint: '招新|', dockRight: 'send' });
      // Peeking horizontal folder deck
      body += K.txt(18, 108, '文件夹', { size: 10, weight: 700, fill: '#555555' });
      const fDeck = [
        { x: 16, name: '招新', cnt: '3', act: true },
        { x: 116, name: '活动', cnt: '4', act: false },
        { x: 216, name: '调研', cnt: '2', act: false },
        { x: 316, name: '未分组', cnt: '1', act: false },
      ];
      fDeck.forEach((f) => {
        body += K.rect(f.x, 118, 92, 74, { fill: f.act ? '#1A1A1A' : '#FFFFFF', stroke: f.act ? '#1A1A1A' : '#BFBFBF', rx: 16 });
        body += K.txt(f.x + 12, 146, f.cnt, { size: 20, weight: 800, fill: f.act ? '#FFFFFF' : '#1A1A1A', mono: true });
        body += K.txt(f.x + 12, 174, f.name, { size: 11, weight: 600, fill: f.act ? '#EFEFEF' : '#333333' });
      });

      // Top best match featured card
      body += K.txt(18, 218, '最佳匹配', { size: 10, weight: 700, fill: '#777777' });
      body += K.rect(16, 228, 358, 118, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 18 });
      body += K.clayBox(28, 240, 86, 62, '', { rx: 10, shape: 'cube' });
      body += K.txt(126, 260, '开普勒工作室', { size: 12.5, weight: 800 });
      body += K.txt(126, 277, '2026秋季招新', { size: 12.5, weight: 800 });
      body += K.txt(126, 296, '86 份 · 12 题', { size: 9, fill: '#777777', mono: true });
      body += K.btn(28, 310, 160, 26, '编辑', 'solid', 13);
      body += K.btn(198, 310, 164, 26, '数据 (86)', 'outline', 13);

      // 2-col matched receipts & secondary forms
      body += K.txt(18, 370, '结果', { size: 10, weight: 700, fill: '#777777' });
      const cards = [
        { x: 16, y: 380, k: '招新', t: '校园大使招新', sub: '54 份' },
        { x: 202, y: 380, k: '招新', t: '设计实习生登记', sub: '草稿' },
        { x: 16, y: 472, k: 'RCP-8841', t: '林知夏', sub: '已通过' },
        { x: 202, y: 472, k: 'RCP-8837', t: '陈子墨', sub: '待审核' },
      ];
      cards.forEach((c) => {
        body += K.rect(c.x, c.y, 172, 80, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 14 });
        body += K.txt(c.x + 12, c.y + 22, c.k, { size: 8.5, fill: '#777777', mono: true, weight: 600 });
        body += K.txt(c.x + 12, c.y + 44, c.t, { size: 12, weight: 700 });
        body += K.txt(c.x + 12, c.y + 64, c.sub, { size: 9, fill: '#555555' });
      });

      // Recent history pills in thumb zone
      body += K.txt(18, 598, '最近', { size: 9.5, fill: '#777777', weight: 600 });
      body += K.pill(16, 610, 58, 26, '招新 ×', true);
      body += K.pill(80, 610, 54, 26, '峰会', false);
      body += K.pill(140, 610, 76, 26, 'RCP-8841', false);
      body += K.pill(222, 610, 52, 26, 'NPS', false);
      body += K.pill(280, 610, 56, 26, '草稿', false);

      // Search scope switch directly above floating dock
      body += K.seg(16, 692, 358, 34, ['全部 4', '表单 2', '文件夹', '回执 2'], 0, 17);

      const notes = [
        K.note('L', 1, 154, ['文件夹横滑卡片', '数字大字一眼可读'], 20, 154),
        K.note('R', 2, 286, ['首条最佳匹配卡', '内嵌编辑与数据键'], 372, 286),
        K.note('L', 3, 464, ['2 列混合结果网格', '区分表单与回执码'], 20, 464),
        K.note('R', 4, 756, ['搜索栏下沉底部', '配上方范围分段条'], 368, 770),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W06-B 文件夹与全局搜索' });
    },

    C(uid) {
      let body = K.chromeC({ back: true, title: 'SEARCH', meta: '4 HIT', miniBar: false });
      // Inline sharp search bar
      body += K.rect(0, 86, PW, 42, { fill: '#FAFAFA', stroke: 'none' });
      body += K.ico(14, 100, 14, 'search');
      body += K.txt(34, 111, '招新|', { size: 12, weight: 700 });
      body += K.rect(308, 96, 68, 22, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 2 });
      body += K.txt(342, 110.5, '全部 ⌄', { size: 8.5, anchor: 'middle', weight: 600 });
      body += K.line(0, 128, PW, 128, { stroke: '#1A1A1A', sw: 1 });

      // Split 2-pane: left folder tree (0..118), right match table (118..390)
      body += K.rect(0, 129, 118, 509, { fill: '#F7F7F7', stroke: 'none' });
      body += K.line(118, 129, 118, 638, { stroke: '#BFBFBF' });
      body += K.txt(10, 150, '文件夹', { size: 8.5, weight: 700, fill: '#777777' });
      const tree = [
        ['全部', '10', false],
        ['招新', '3', true],
        ['活动', '4', false],
        ['调研', '2', false],
        ['未分组', '1', false],
      ];
      tree.forEach((t, i) => {
        const y = 160 + i * 36;
        if (t[2]) body += K.rect(0, y, 118, 34, { fill: '#1A1A1A', stroke: 'none' });
        body += K.txt(12, y + 21, (t[2] ? '▾ ' : '▸ ') + t[0], { size: 10.5, weight: t[2] ? 700 : 500, fill: t[2] ? '#FFFFFF' : '#262626' });
        body += K.txt(106, y + 21, t[1], { size: 9.5, fill: t[2] ? '#E5E5E5' : '#777777', anchor: 'end', mono: true });
      });
      body += K.line(10, 356, 108, 356, { stroke: '#D4D4D4' });
      body += K.txt(10, 378, '最近', { size: 8.5, weight: 700, fill: '#777777' });
      ['招新', '峰会报名', 'RCP-8841', 'NPS'].forEach((q, i) => {
        body += K.txt(12, 402 + i * 28, '# ' + q, { size: 9.5, fill: '#555555', mono: i === 2 });
      });
      body += K.btn(10, 586, 98, 28, '+ 文件夹', 'outline', 2);

      // Right pane results table
      body += K.rect(119, 129, 271, 24, { fill: '#EFEFEF', stroke: 'none' });
      body += K.txt(130, 145, '表单 (3)', { size: 8.5, weight: 700, fill: '#555555' });
      const mForms = [
        ['开普勒 2026秋季招新', 'PUB · kpl26', '86'],
        ['校园大使招新意向', 'PUB · amb26', '54'],
        ['设计实习生登记', 'DRF · int26', '12'],
      ];
      mForms.forEach((m, i) => {
        const y = 153 + i * 54;
        body += K.txt(130, y + 22, m[0], { size: 11, weight: 700 });
        body += K.txt(130, y + 39, m[1], { size: 8.5, fill: '#777777', mono: true });
        body += K.txt(376, y + 28, m[2], { size: 10.5, weight: 700, anchor: 'end', mono: true });
        body += K.line(130, y + 54, PW, y + 54, { stroke: '#E5E5E5' });
      });

      body += K.rect(119, 316, 271, 24, { fill: '#EFEFEF', stroke: 'none' });
      body += K.txt(130, 332, '回执 (3)', { size: 8.5, weight: 700, fill: '#555555' });
      const mRcps = [
        ['RCP-8841 · 林知夏', '前端', 'PASS'],
        ['RCP-8837 · 陈子墨', '设计', 'WAIT'],
        ['RCP-8812 · 周予安', '华东', 'WAIT'],
      ];
      mRcps.forEach((m, i) => {
        const y = 340 + i * 52;
        body += K.txt(130, y + 22, m[0], { size: 10.5, weight: 600, mono: true });
        body += K.txt(130, y + 38, m[1], { size: 8.5, fill: '#777777' });
        body += K.rect(340, y + 16, 36, 16, { fill: m[2] === 'PASS' ? '#1A1A1A' : '#FFFFFF', stroke: '#999999', rx: 2 });
        body += K.txt(358, y + 27.2, m[2], { size: 7.5, fill: m[2] === 'PASS' ? '#FFFFFF' : '#555555', anchor: 'middle', mono: true });
        body += K.line(130, y + 52, PW, y + 52, { stroke: '#E5E5E5' });
      });

      body += K.rect(119, 498, 271, 24, { fill: '#EFEFEF', stroke: 'none' });
      body += K.txt(130, 514, '题目 (1)', { size: 8.5, weight: 700, fill: '#555555' });
      body += K.txt(130, 546, '意向招新组别', { size: 10.5, weight: 600 });
      body += K.txt(130, 563, '秋季招新 · #03', { size: 8.5, fill: '#777777', mono: true });
      body += K.line(130, 578, PW, 578, { stroke: '#E5E5E5' });

      body += K.keyboard(638);

      const notes = [
        K.note('L', 1, 224, ['左侧常驻目录树', '快速切换文件夹'], 16, 212),
        K.note('R', 2, 164, ['右侧双栏结果表', '表单/回执/题干'], 374, 180),
        K.note('L', 3, 440, ['最近搜索记录', '嵌入树栏下半部'], 16, 430),
        K.note('R', 4, 712, ['底部原生键盘', '支持 ↵ 直达首项'], 370, 712),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W06-C 文件夹与全局搜索' });
    },
  };

  /* =========================================================================
   * W07 · 表单卡片操作菜单 (`Sheet: FormActions`)
   * ========================================================================= */
  D.W07 = {
    A(uid) {
      let body = workspaceBodyA();
      const acts = [
        { ic: 'doc', t: '编辑', r: '' },
        { ic: 'chart', t: '数据', r: '86' },
        { ic: 'copy', t: '复制', r: '' },
        { ic: 'share', t: '分享', r: '' },
        { ic: 'lock', t: '暂停收集', r: '' },
        { ic: 'grid', t: '存为模板', r: '' },
      ];
      let sheetBody = '';
      sheetBody += K.txt(18, 370, 'kpl26 · 86 份 · 12 题', { size: 9.5, fill: '#777777', mono: true });
      sheetBody += K.rect(16, 384, 358, 288, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 12 });
      acts.forEach((a, i) => {
        const y = 384 + i * 48;
        sheetBody += K.listRow(16, y, 358, 48, a.t, '', { ico: a.ic, right: a.r, chev: true });
      });
      // 7th action: move to trash (separated for safety)
      sheetBody += K.rect(16, 684, 358, 48, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '4 2.5', rx: 12 });
      sheetBody += K.ico(28, 700, 16, 'trash');
      sheetBody += K.txt(52, 712, '移入回收站', { size: 11.5, weight: 700 });
      sheetBody += K.txt(360, 712, '30 天', { size: 9.5, fill: '#777777', anchor: 'end', mono: true });

      sheetBody += K.btn(16, 746, 358, 44, '取消', 'soft', 12);

      body += K.sheet(304, '开普勒工作室 2026秋季招新', sheetBody, { right: '已发布' });

      const notes = [
        K.note('L', 1, 188, ['底层工作台斜线', '遮罩保持上下文'], 40, 188),
        K.note('R', 2, 336, ['标准底部 Sheet', '顶部居中拖拽把手'], 240, 320),
        K.note('L', 3, 526, ['7 项快捷动作', '含短ID复制与模板'], 18, 526, { ring: [16, 384, 358, 288], ringRx: 12 }),
        K.note('R', 4, 708, ['回收站独立虚线框', '防误触且标明30天'], 372, 708),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W07-A 表单卡片操作菜单' });
    },

    B(uid) {
      let body = workspaceBodyB();
      let modalBody = '';
      // Primary 2-col tall tiles
      modalBody += K.rect(30, 382, 160, 74, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 16 });
      modalBody += K.txt(44, 424, '编辑', { size: 14, weight: 700, fill: '#FFFFFF' });
      modalBody += K.txt(174, 424, '→', { size: 13, fill: '#D4D4D4', anchor: 'end', mono: true });

      modalBody += K.rect(200, 382, 160, 74, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1.2, rx: 16 });
      modalBody += K.ico(214, 396, 16, 'chart');
      modalBody += K.txt(214, 434, '数据', { size: 13, weight: 700 });
      modalBody += K.txt(348, 414, '86', { size: 17, weight: 800, anchor: 'end', mono: true });

      // Secondary 2x2 tiles (4 actions, zero subtitles)
      const tiles = [
        { x: 30, y: 468, ic: 'copy', t: '复制' },
        { x: 200, y: 468, ic: 'share', t: '分享' },
        { x: 30, y: 544, ic: 'lock', t: '暂停收集' },
        { x: 200, y: 544, ic: 'grid', t: '存为模板' },
      ];
      tiles.forEach((tl) => {
        modalBody += K.rect(tl.x, tl.y, 160, 66, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 });
        modalBody += K.ico(tl.x + 14, tl.y + 15, 16, tl.ic);
        modalBody += K.txt(tl.x + 14, tl.y + 49, tl.t, { size: 12, weight: 700 });
      });

      // 7th action: trash capsule
      modalBody += K.rect(30, 626, 330, 48, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '4 3', rx: 24 });
      modalBody += K.ico(144, 642, 16, 'trash');
      modalBody += K.txt(168, 654, '移入回收站', { size: 11.5, weight: 700 });

      modalBody += K.btn(30, 688, 330, 40, '关闭', 'soft', 20);

      body += K.floatModal(324, 424, '操作 · kpl26', modalBody, { mx: 14 });

      // Lifted target form preview card floating above scrim
      body += K.rect(19, 198, 352, 102, { fill: '#BFBFBF', stroke: 'none', rx: 18 });
      body += K.rect(16, 194, 358, 102, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 18 });
      body += K.clayBox(28, 208, 76, 74, '', { rx: 12, shape: 'cube' });
      body += statusTag(116, 212, '已发布', 'pub', 8);
      body += K.txt(116, 248, '开普勒工作室 2026秋季招新', { size: 13, weight: 800 });
      body += K.txt(116, 268, 'kpl26 · 86 份 · 12 题', { size: 9.5, fill: '#777777', mono: true });

      const notes = [
        K.note('L', 1, 244, ['目标表单浮起预览', '确认操作对象无误'], 18, 244, { ring: [16, 194, 358, 102], ringRx: 18 }),
        K.note('R', 2, 418, ['高频 2 动作放大', '编辑与数据置顶'], 360, 418),
        K.note('L', 3, 542, ['2×2 拇指动作网格', '比长列表更省位移'], 30, 542),
        K.note('R', 4, 650, ['虚线药丸移回收站', '全部 7 项齐全'], 360, 650),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W07-B 表单卡片操作菜单' });
    },

    C(uid) {
      let body = workspaceBodyC();
      let dBody = '';
      // Form summary block
      dBody += K.rect(68, 85, 322, 92, { fill: '#FAFAFA', stroke: 'none' });
      dBody += K.txt(86, 110, 'kpl26 · PUB', { size: 8.5, fill: '#555555', mono: true, weight: 700 });
      dBody += K.txt(86, 132, '开普勒工作室 2026秋季招新', { size: 13, weight: 800 });
      dBody += K.txt(86, 154, '86 份 · 12 题 · v14', { size: 9, fill: '#777777', mono: true });
      dBody += K.clayBox(322, 102, 54, 46, '', { rx: 2, shape: 'cube' });
      dBody += K.line(68, 177, PW, 177, { stroke: '#1A1A1A', sw: 1 });

      // Grouped 7 actions with numbered Swiss indices
      dBody += K.txt(86, 200, '核心', { size: 8.5, weight: 700, fill: '#777777' });
      const g1 = [
        ['01', '编辑', '›'],
        ['02', '数据', '86 ›'],
      ];
      g1.forEach((it, i) => {
        const y = 208 + i * 50;
        dBody += K.txt(86, y + 30, it[0], { size: 9.5, fill: '#777777', mono: true });
        dBody += K.txt(114, y + 30, it[1], { size: 12, weight: 700 });
        dBody += K.txt(374, y + 30, it[2], { size: 9.5, fill: '#555555', anchor: 'end', mono: true });
        dBody += K.line(86, y + 50, PW, y + 50, { stroke: '#E5E5E5' });
      });

      dBody += K.txt(86, 334, '操作', { size: 8.5, weight: 700, fill: '#777777' });
      const g2 = [
        ['03', '复制', '›'],
        ['04', '分享', '›'],
        ['05', '暂停收集', '›'],
        ['06', '存为模板', '›'],
      ];
      g2.forEach((it, i) => {
        const y = 342 + i * 50;
        dBody += K.txt(86, y + 30, it[0], { size: 9.5, fill: '#777777', mono: true });
        dBody += K.txt(114, y + 30, it[1], { size: 12, weight: 600 });
        dBody += K.txt(374, y + 30, it[2], { size: 9.5, fill: '#777777', anchor: 'end', mono: true });
        dBody += K.line(86, y + 50, PW, y + 50, { stroke: '#E5E5E5' });
      });

      dBody += K.txt(86, 568, '删除', { size: 8.5, weight: 700, fill: '#555555' });
      dBody += K.rect(86, 578, 288, 52, { fill: '#F7F7F7', stroke: '#1A1A1A', dash: '4 2.5', rx: 2 });
      dBody += K.txt(98, 608, '07  移入回收站', { size: 12, weight: 700 });
      dBody += K.txt(362, 608, '30d', { size: 9, fill: '#555555', anchor: 'end', mono: true });

      // Compact footer
      dBody += K.line(68, 686, PW, 686, { stroke: '#D4D4D4' });
      dBody += K.txt(86, 716, '/f/kpl26', { size: 9.5, fill: '#777777', mono: true });
      dBody += K.txt(374, 716, '招新 · 2h', { size: 9, fill: '#999999', anchor: 'end', mono: true });
      dBody += K.btn(86, 750, 288, 38, '关闭', 'outline', 2);

      body += K.peekDrawer('操作', dBody, { dx: 68, right: 'kpl26' });

      const notes = [
        K.note('L', 1, 290, ['保留 18% 画布', '对照高亮表格行'], 34, 290, { ring: [2, 52, 64, 768], ringRx: 0 }),
        K.note('R', 2, 132, ['抽屉顶栏摘要区', '短ID/状态/题数'], 374, 132),
        K.note('R', 3, 442, ['01–06 编号分组', '右侧精简数值'], 374, 442),
        K.note('L', 4, 604, ['07 软删除独立框', '左滑把手即可收起'], 72, 604),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W07-C 表单卡片操作菜单' });
    },
  };

  /* =========================================================================
   * W08 · 模板库画廊 (`/(tabs)/templates`)
   * ========================================================================= */
  D.W08 = {
    A(uid) {
      let body = K.chromeA({ largeTitle: true, title: '模板库', rightIcons: ['search'], tabs: 1, orb: true, orbY: 724 });
      // All 6 category filters evenly balanced across 358px row
      const cats = [
        ['全部', 48, true],
        ['招新', 48, false],
        ['调研', 48, false],
        ['活动', 48, false],
        ['订单', 48, false],
        ['我的模板', 78, false],
      ];
      let cx = 16;
      cats.forEach((c) => {
        body += K.pill(cx, 108, c[1], 26, c[0], c[2]);
        cx += c[1] + 8;
      });
      body += K.txt(18, 156, '精选 (12)', { size: 10.5, weight: 700, fill: '#555555' });
      body += K.txt(372, 156, '我的 3 ›', { size: 9.5, fill: '#777777', anchor: 'end' });

      const tpls = [
        { t: '工作室秋季招新', sub: '招新 · 12 题', sh: 'arch', lbl: '16:9 白模' },
        { t: 'NPS 满意度调研', sub: '调研 · 8 题', sh: 'cards', lbl: '16:9 白模' },
        { t: '开发者峰会报名', sub: '活动 · 10 题', sh: 'cube', lbl: '16:9 白模' },
      ];
      tpls.forEach((tp, i) => {
        const y = 168 + i * 178;
        body += K.rect(16, y, 358, 166, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 });
        body += K.clayBox(26, y + 10, 338, 96, tp.lbl, { rx: 10, shape: tp.sh });
        body += K.pill(36, y + 20, 44, 19, tp.sub.slice(0, 2), false);
        body += K.txt(28, y + 129, tp.t, { size: 13, weight: 700 });
        body += K.txt(28, y + 148, tp.sub, { size: 9.5, fill: '#777777', mono: true });
        body += K.btn(296, y + 119, 66, 34, '复用', 'solid', 10);
      });

      const notes = [
        K.note('L', 1, 122, ['6 大分类筛选胶囊', '含「我的模板」'], 18, 122),
        K.note('R', 2, 224, ['居中 16:9 白模', '预览模板视觉气质'], 362, 224),
        K.note('L', 3, 442, ['单列大卡呼吸感', '标注分类与题数'], 20, 442),
        K.note('R', 4, 654, ['右下角一键复用', '直建新表进编辑'], 362, 660),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W08-A 模板库画廊' });
    },

    B(uid) {
      let body = K.chromeB({ title: '模板', statusPill: '我的 3', dockHint: '搜索模板…' });
      // Top horizontal featured deck peeking off right
      body += K.txt(18, 104, '推荐', { size: 10, weight: 700, fill: '#555555' });
      body += K.rect(16, 114, 286, 152, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 18 });
      body += K.clayBox(26, 124, 266, 84, '封面白模', { rx: 12, shape: 'arch' });
      body += K.pill(36, 134, 46, 18, 'HOT', true);
      body += K.txt(28, 231, '工作室秋季招新', { size: 12.5, weight: 800 });
      body += K.txt(28, 248, '招新 · 12 题', { size: 9, fill: '#777777', mono: true });
      body += K.btn(224, 220, 66, 32, '复用', 'solid', 16);

      // Peeking second featured card
      body += K.rect(312, 114, 150, 152, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 18 });
      body += K.clayBox(322, 124, 120, 84, '', { rx: 12, shape: 'cube' });
      body += K.txt(324, 231, '开发者峰会', { size: 12, weight: 700 });
      body += K.txt(324, 248, '活动 · 10 题', { size: 9, fill: '#777777', mono: true });

      // All 6 category pills evenly balanced across 358px
      const cats = [
        ['全部', 48, true],
        ['招新', 48, false],
        ['调研', 48, false],
        ['活动', 48, false],
        ['订单', 48, false],
        ['我的模板', 78, false],
      ];
      let cx = 16;
      cats.forEach((c) => {
        body += K.pill(cx, 282, c[1], 25, c[0], c[2]);
        cx += c[1] + 8;
      });

      // 2-col template grid
      const grid = [
        { x: 16, y: 322, t: '产品 NPS 调研', m: '调研 · 8 题', sh: 'cards', mine: false },
        { x: 202, y: 322, t: '峰会报名签到', m: '活动 · 10 题', sh: 'cube', mine: false },
        { x: 16, y: 526, t: '文创周边预购单', m: '订单 · 9 题', sh: 'sphere', mine: false },
        { x: 202, y: 526, t: '面试评分表', m: '我的 · 7 题', sh: 'flat', mine: true },
      ];
      grid.forEach((g) => {
        body += K.rect(g.x, g.y, 172, 188, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 });
        body += K.clayBox(g.x + 10, g.y + 10, 152, 86, g.mine ? '白模' : '', { rx: 11, shape: g.sh });
        if (g.mine) body += K.pill(g.x + 18, g.y + 18, 42, 18, '私有', true);
        body += K.txt(g.x + 12, g.y + 118, g.t, { size: 12, weight: 700 });
        body += K.txt(g.x + 12, g.y + 135, g.m, { size: 9, fill: '#777777', mono: true });
        body += K.btn(g.x + 12, g.y + 148, 148, 28, '复用', g.mine ? 'outline' : 'soft', 14);
      });

      const notes = [
        K.note('L', 1, 188, ['横向精选推荐栈', '右卡露边引导滑动'], 20, 188),
        K.note('R', 2, 294, ['6 分类横向胶囊', '置于双列网格上方'], 368, 294),
        K.note('L', 3, 428, ['2 列紧凑白模卡', '含题数与一键复用'], 20, 428),
        K.note('R', 4, 620, ['自建私有模板角标', '区分官方与我的'], 372, 616),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W08-B 模板库画廊' });
    },

    C(uid) {
      let body = K.chromeC({
        title: 'TEMPLATES',
        meta: '12 + 3',
        right: '+ 保存',
        rail: ['全部', '招新', '调研', '活动', '订单', '我的模板'],
        railActive: 0,
        miniItems: ['工作台', '模板', '✦ AI', '回收站'],
        miniActive: 1,
      });
      // Editorial split featured row
      body += K.rect(0, 118, PW, 116, { fill: '#FAFAFA', stroke: 'none' });
      body += K.txt(16, 140, '精选', { size: 8.5, fill: '#777777', weight: 700 });
      body += K.txt(16, 164, '工作室秋季招新', { size: 16, weight: 800 });
      body += K.txt(16, 183, '招新 · 12 题', { size: 9.5, fill: '#555555', mono: true });
      body += K.btn(16, 196, 72, 26, '复用', 'solid', 2);
      body += K.btn(96, 196, 54, 26, '预览', 'outline', 2);
      body += K.clayBox(246, 130, 128, 92, '4:3 白模', { rx: 2, shape: 'arch' });
      body += K.line(0, 234, PW, 234, { stroke: '#1A1A1A', sw: 1 });

      // Directory table header
      body += K.rect(0, 235, PW, 24, { fill: '#F2F2F2', stroke: 'none' });
      body += K.txt(16, 250, '模板', { size: 8.5, weight: 700, fill: '#555555' });
      body += K.txt(292, 250, '题数', { size: 8.5, weight: 700, fill: '#555555', anchor: 'end' });
      body += K.txt(374, 250, '操作', { size: 8.5, weight: 700, fill: '#555555', anchor: 'end' });

      const rows = [
        ['工作室秋季招新', '招新', '12Q', 'arch'],
        ['产品 NPS 调研', '调研', '08Q', 'cards'],
        ['开发者峰会报名', '活动', '10Q', 'cube'],
        ['文创周边预购单', '订单', '09Q', 'sphere'],
        ['校园大使申请表', '招新', '11Q', 'cube'],
        ['面试综合评价表', '我的', '07Q', 'flat'],
        ['线下沙龙签到卡', '活动', '05Q', 'cards'],
      ];
      rows.forEach((r, i) => {
        const y = 260 + i * 72;
        body += K.clayBox(16, y + 12, 62, 48, '', { rx: 2, shape: r[3] });
        body += K.txt(90, y + 31, r[0], { size: 11.5, weight: 700 });
        body += K.txt(90, y + 48, r[1], { size: 9, fill: '#777777' });
        body += K.txt(292, y + 39, r[2], { size: 10.5, weight: 700, anchor: 'end', mono: true });
        body += K.btn(316, y + 23, 58, 26, '复用', i === 5 ? 'outline' : 'soft', 2);
        body += K.line(16, y + 72, PW, y + 72, { stroke: '#E5E5E5' });
      });

      const notes = [
        K.note('L', 1, 130, ['顶部 6 分类 Rail', '含「我的模板」'], 48, 102),
        K.note('R', 2, 176, ['首推左文右图编排', '4:3 尖角白模'], 374, 176),
        K.note('L', 3, 412, ['高密度目录列表', '同屏 7 套模板'], 18, 412),
        K.note('R', 4, 624, ['等宽题数右对齐', '每行直达一键复用'], 342, 620),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W08-C 模板库画廊' });
    },
  };

  /* =========================================================================
   * W09 · 回收站管理 (`/workspace/trash`)
   * ========================================================================= */
  D.W09 = {
    A(uid) {
      let body = K.chromeA({ back: true, title: '回收站', rightBtn: '清空' });
      body += K.pill(94, 62, 42, 20, '3 份', false);

      const items = [
        { t: '2025 春季招新备份', sub: '12/01 · 64 份', left: '剩 25 天', warn: false },
        { t: '旧版内测反馈单', sub: '11/18 · 18 份', left: '剩 12 天', warn: false },
        { t: '临时测试表单_03', sub: '11/09 · 2 份', left: '剩 3 天', warn: true },
      ];
      items.forEach((it, i) => {
        const y = 114 + i * 108;
        body += K.rect(16, y, 358, 94, { fill: '#FFFFFF', stroke: it.warn ? '#1A1A1A' : '#BFBFBF', rx: 12 });
        body += K.txt(30, y + 29, it.t, { size: 12.5, weight: 700 });
        body += K.pill(302, y + 14, 60, 20, it.left, it.warn);
        body += K.txt(30, y + 48, it.sub, { size: 9.5, fill: '#777777', mono: true });
        body += K.btn(30, y + 58, 152, 26, '恢复', 'outline', 8);
        body += K.btn(192, y + 58, 168, 26, '销毁', 'dashed', 8);
      });

      // Secondary confirmation Bottom Sheet for permanent purge
      let sBody = '';
      sBody += K.rect(168, 560, 54, 34, { fill: '#F4F4F4', stroke: '#1A1A1A', dash: '3 2', rx: 8 });
      sBody += K.txt(195, 582, '!', { size: 16, weight: 800, anchor: 'middle', mono: true });
      sBody += K.txt(195, 620, '临时测试表单_03', { size: 14, weight: 800, anchor: 'middle' });
      sBody += K.txt(195, 639, '2 份答卷 · 剩 3 天', { size: 9.5, fill: '#777777', anchor: 'middle', mono: true });
      sBody += K.input(20, 656, 350, '输入「销毁」确认', '销毁', { value: '销毁', focused: true, rx: 10 });
      sBody += K.btn(20, 734, 166, 46, '取消', 'soft', 12);
      sBody += K.btn(198, 734, 172, 46, '永久销毁', 'solid', 12);

      body += K.sheet(494, '永久销毁', sBody, { center: true });

      const notes = [
        K.note('R', 1, 138, ['剩余天数角标', '右上角一键清空'], 362, 138),
        K.note('L', 2, 212, ['软删除卡片列表', '恢复与销毁并排'], 18, 212),
        K.note('L', 3, 556, ['底部 Sheet 确认', '避免单次误删'], 18, 556),
        K.note('R', 4, 692, ['需键入确认词后', '方可触发永久销毁'], 368, 692, { ring: [20, 656, 350, 60], ringRx: 10 }),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W09-A 回收站管理' });
    },

    B(uid) {
      let body = K.chromeB({ back: true, title: '回收站', statusPill: '3 份', dock: false });
      // Underlying 2-col soft-deleted cards
      const cards = [
        { x: 16, y: 112, t: '2025 春季招新', d: '12/01', left: '剩 25 天', warn: false },
        { x: 202, y: 112, t: '旧版内测反馈', d: '11/18', left: '剩 12 天', warn: false },
        { x: 16, y: 604, t: '临时测试_03', d: '11/09', left: '剩 3 天', warn: true },
      ];
      cards.forEach((c) => {
        body += K.rect(c.x, c.y, 172, 118, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 });
        body += K.pill(c.x + 12, c.y + 12, 56, 20, c.left, c.warn);
        body += K.txt(c.x + 12, c.y + 56, c.t, { size: 11.5, weight: 700 });
        body += K.txt(c.x + 12, c.y + 73, c.d, { size: 9, fill: '#777777', mono: true });
        body += K.btn(c.x + 12, c.y + 84, 72, 24, '恢复', 'outline', 12);
        body += K.btn(c.x + 90, c.y + 84, 70, 24, '销毁', 'dashed', 12);
      });
      // Bottom batch dock (dimmed beneath modal)
      body += K.rect(16, 748, 358, 56, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 28 });
      body += K.btn(28, 761, 162, 30, '全部恢复', 'outline', 15);
      body += K.btn(200, 761, 162, 30, '清空', 'solid', 15);

      // Centered floating double-bezel secondary confirm modal
      let mBody = '';
      mBody += K.rect(163, 316, 64, 48, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '3 2', rx: 12 });
      mBody += K.ico(185, 330, 20, 'trash');
      mBody += K.txt(195, 390, '临时测试表单_03', { size: 15, weight: 800, anchor: 'middle' });
      mBody += K.txt(195, 410, '2 份 · 剩 3 天', { size: 9.5, fill: '#777777', anchor: 'middle', mono: true });
      mBody += K.rect(40, 428, 310, 44, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 10 });
      mBody += K.checkbox(54, 443, '确认永久删除', true);
      // Long-press / slide-to-purge tactile capsule
      mBody += K.rect(40, 490, 310, 48, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 24 });
      mBody += K.circle(64, 514, 18, { fill: '#FFFFFF', stroke: '#1A1A1A' });
      mBody += K.txt(64, 518, '→', { size: 12, weight: 800, anchor: 'middle' });
      mBody += K.txt(206, 518, '滑动销毁', { size: 12, weight: 700, fill: '#FFFFFF', anchor: 'middle' });
      mBody += K.txt(195, 562, '取消', { size: 10.5, fill: '#555555', anchor: 'middle', weight: 600 });

      body += K.floatModal(254, 332, '永久销毁', mBody, { mx: 20 });

      const notes = [
        K.note('L', 1, 168, ['2 列软删除卡片', '醒目剩余天数角标'], 24, 168),
        K.note('R', 2, 342, ['居中悬浮确认弹窗', '高亮待销毁对象'], 368, 342),
        K.note('L', 3, 514, ['防误触滑动胶囊', '替代输入确认文字'], 44, 514, { ring: [40, 490, 310, 48], ringRx: 24 }),
        K.note('R', 4, 748, ['批量恢复与清空', '双胶囊停靠热区'], 364, 774),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W09-B 回收站管理' });
    },

    C(uid) {
      let body = K.chromeC({
        back: true,
        title: 'TRASH',
        meta: '3 ITEMS',
        right: '清空',
        miniItems: ['全选', '恢复', '临期', '清空'],
      });

      // Table header
      body += K.rect(0, 87, PW, 26, { fill: '#F2F2F2', stroke: 'none' });
      body += K.txt(14, 104, '表单', { size: 8.5, weight: 700, fill: '#555555' });
      body += K.txt(204, 104, '删除', { size: 8.5, weight: 700, fill: '#555555', anchor: 'end' });
      body += K.txt(260, 104, '剩余', { size: 8.5, weight: 700, fill: '#555555', anchor: 'end' });
      body += K.txt(374, 104, '操作', { size: 8.5, weight: 700, fill: '#555555', anchor: 'end' });
      body += K.line(0, 113, PW, 113, { stroke: '#BFBFBF' });

      const rows = [
        ['2025 春季招新备份', '64 份 · spr25', '12/01', '剩 25 天', false],
        ['旧版内测反馈单', '18 份 · beta2', '11/18', '剩 12 天', false],
        ['临时测试表单_03', '2 份 · tmp03', '11/09', '剩 3 天', true],
      ];
      rows.forEach((r, i) => {
        const y = 114 + i * 64;
        if (r[4]) {
          body += K.rect(0, y, PW, 64, { fill: '#F4F4F4', stroke: 'none' });
          body += K.rect(0, y, 4, 64, { fill: '#1A1A1A', stroke: 'none' });
        }
        body += K.txt(14, y + 26, r[0], { size: 11, weight: 700 });
        body += K.txt(14, y + 44, r[1], { size: 8.5, fill: '#777777', mono: true });
        body += K.txt(204, y + 34, r[2], { size: 9, fill: '#555555', anchor: 'end', mono: true });
        if (r[4]) {
          body += K.rect(214, y + 21, 50, 18, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 });
          body += K.txt(239, y + 33.2, r[3], { size: 8, weight: 700, fill: '#FFFFFF', anchor: 'middle' });
        } else {
          body += K.txt(260, y + 34, r[3], { size: 8.5, weight: 600, anchor: 'end' });
        }
        body += K.btn(274, y + 19, 46, 26, '恢复', 'outline', 2);
        body += K.btn(326, y + 19, 48, 26, r[4] ? '销毁▾' : '销毁', r[4] ? 'solid' : 'dashed', 2);
        body += K.line(0, y + 64, PW, y + 64, { stroke: r[4] ? '#1A1A1A' : '#E5E5E5' });
      });

      // Inline expanded secondary confirmation (zero prose)
      body += K.rect(0, 306, PW, 112, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3 });
      body += K.rect(0, 306, 10, 112, { fill: 'url(#wf-hatch)', stroke: 'none' });
      body += K.txt(22, 336, '永久销毁 · tmp03', { size: 11, weight: 800 });
      body += K.txt(374, 336, '2 份', { size: 9, fill: '#777777', anchor: 'end', mono: true });
      body += K.input(22, 356, 212, '', 'tmp03', { value: 'tmp03', h: 36, rx: 2, focused: true, mono: true });
      body += K.btn(242, 356, 56, 36, '取消', 'outline', 2);
      body += K.btn(304, 356, 72, 36, '销毁', 'solid', 2);

      // Retention TTL visualization strip
      body += K.txt(16, 468, '保留进度', { size: 9, weight: 700, fill: '#555555' });
      body += K.line(16, 478, PW - 16, 478, { stroke: '#D4D4D4' });
      body += K.hbar(16, 496, 358, '2025 春季招新备份', 83, '25/30d');
      body += K.hbar(16, 540, 358, '旧版内测反馈单', 40, '12/30d');
      body += K.hbar(16, 584, 358, '临时测试表单_03', 10, '3/30d');

      // Compact log footer (data values only)
      body += K.line(16, 650, PW - 16, 650, { stroke: '#D4D4D4' });
      body += K.txt(16, 672, '最近记录', { size: 8.5, weight: 700, fill: '#777777' });
      body += K.txt(16, 698, '11/02', { size: 9, fill: '#777777', mono: true });
      body += K.txt(68, 698, '自动清理 · 2 份', { size: 9.5, fill: '#333333' });
      body += K.txt(16, 724, '10/19', { size: 9, fill: '#777777', mono: true });
      body += K.txt(68, 724, '恢复 · 校园大使申请表', { size: 9.5, fill: '#555555' });

      const notes = [
        K.note('L', 1, 152, ['表格行同列操作', '恢复与销毁并排'], 16, 152),
        K.note('R', 2, 274, ['临期 3 天反黑', '展开行内确认面板'], 264, 274),
        K.note('L', 3, 362, ['行内二次确认', '不遮挡列表对照'], 14, 362, { ring: [0, 306, 390, 112], ringRx: 0 }),
        K.note('R', 4, 552, ['30 天倒计时进度', '直观看清到期顺序'], 374, 552),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W09-C 回收站管理' });
    },
  };

  /* =========================================================================
   * W10 · 全局命令面板 (`Modal: CommandPalette`) [DEV]
   * ========================================================================= */
  D.W10 = {
    A(uid) {
      let body = workspaceBodyA();
      body += K.scrim(0, K.PH);

      // Top-anchored rounded Spotlight / Command Palette modal
      body += K.rect(15, 65, 360, 548, { fill: '#BFBFBF', stroke: 'none', rx: 18 });
      body += K.rect(12, 62, 366, 548, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 18 });

      // Search header with ⌘K badge
      body += K.rect(24, 76, 36, 26, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 6 });
      body += K.txt(42, 93, '⌘K', { size: 10, weight: 700, fill: '#FFFFFF', anchor: 'middle', mono: true });
      body += K.txt(70, 93, '搜索命令…|', { size: 11.5, fill: '#555555' });
      body += K.txt(362, 93, '取消', { size: 10.5, fill: '#555555', anchor: 'end', weight: 600 });
      body += K.line(12, 114, 378, 114, { stroke: '#E5E5E5' });

      const drawGroup = (y, title) =>
        K.txt(26, y, title, { size: 8.5, weight: 700, fill: '#777777', mono: true });
      const drawCmd = (y, ic, label, kbd, active = false) => {
        let s = '';
        if (active) s += K.rect(20, y, 350, 38, { fill: '#F2F2F2', stroke: '#1A1A1A', rx: 9 });
        s += K.ico(30, y + 11, 16, ic);
        s += K.txt(54, y + 23, label, { size: 11.5, weight: active ? 700 : 500 });
        if (kbd) {
          const kw = Math.max(32, kbd.length * 6.5 + 10);
          s += K.rect(362 - kw, y + 9, kw, 20, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 4 });
          s += K.txt(362 - kw / 2, y + 22.5, kbd, { size: 8.5, fill: '#555555', anchor: 'middle', mono: true });
        }
        return s;
      };

      body += drawGroup(136, '最近');
      body += drawCmd(144, 'doc', '开普勒工作室 2026秋季招新', 'kpl26');
      body += drawCmd(184, 'doc', '2026 开发者峰会报名', 'dev26');
      body += K.line(24, 228, 366, 228, { stroke: '#EFEFEF' });

      body += drawGroup(248, 'ANTIGRAVITY');
      body += drawCmd(256, 'spark', 'AI 建表 / 修改', '⌘J', true);
      body += K.line(24, 302, 366, 302, { stroke: '#EFEFEF' });

      body += drawGroup(322, '视图');
      body += drawCmd(330, 'chart', '数据汇总', 'G A');
      body += drawCmd(370, 'grid', '条件逻辑', 'G L');
      body += K.line(24, 414, 366, 414, { stroke: '#EFEFEF' });

      body += drawGroup(434, '题型');
      body += drawCmd(442, 'plus', '单选 / 评分 / 签名', '/field');
      body += drawCmd(482, 'plus', '文件上传', '/file');
      body += K.line(24, 526, 366, 526, { stroke: '#EFEFEF' });

      body += drawGroup(546, '发布');
      body += drawCmd(554, 'share', '发布当前表单', '⌘⇧P');

      body += K.keyboard(638);

      const notes = [
        K.note('L', 1, 130, ['顶部 ⌘K 聚焦栏', '触控/键盘双友好'], 24, 89),
        K.note('R', 2, 276, ['AI 助手置中推荐', '高亮默认回车项'], 368, 275, { ring: [20, 256, 350, 38], ringRx: 9 }),
        K.note('L', 3, 466, ['5 大命令分组', '含一键发布直达'], 24, 466),
        K.note('R', 4, 714, ['底部原生键盘', '实时过滤全部指令'], 370, 714),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W10-A 全局命令面板' });
    },

    B(uid) {
      let body = workspaceBodyB();
      body += K.scrim(0, K.PH);

      // Top quick 2x2 action pills floating above results (no subtitles)
      const quick = [
        { x: 14, y: 74, t: 'Antigravity', r: '●', solid: true },
        { x: 200, y: 74, t: '发布表单', r: '↗', solid: false },
        { x: 14, y: 142, t: '插入题型', r: '21', solid: false },
        { x: 200, y: 142, t: '切换视图', r: '4', solid: false },
      ];
      quick.forEach((q, idx) => {
        body += K.rect(q.x, q.y, 176, 56, { fill: q.solid ? '#1A1A1A' : '#FFFFFF', stroke: '#1A1A1A', sw: 1.25, rx: 16 });
        if (idx === 0) body += K.clayOrb(q.x + 26, q.y + 28, 13);
        body += K.txt(q.x + (idx === 0 ? 48 : 16), q.y + 33, q.t, { size: 12, weight: 700, fill: q.solid ? '#FFFFFF' : '#1A1A1A' });
        body += K.txt(q.x + 160, q.y + 32, q.r, { size: 9.5, fill: q.solid ? '#D4D4D4' : '#777777', anchor: 'end', mono: true });
      });

      // Reverse-stacked floating results card anchored above bottom ⌘K input
      body += K.rect(14, 216, 362, 340, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.35, rx: 20 });
      body += K.txt(28, 240, '最近', { size: 9.5, weight: 700, fill: '#777777' });
      body += K.pill(26, 250, 108, 28, '秋季招新 · 86', true);
      body += K.pill(140, 250, 112, 28, '开发者峰会 · 142', false);
      body += K.pill(258, 250, 96, 28, 'NPS 调研', false);
      body += K.line(26, 290, 364, 290, { stroke: '#EFEFEF' });

      body += K.txt(28, 310, '视图', { size: 9.5, weight: 700, fill: '#777777' });
      body += K.seg(26, 318, 338, 32, ['编辑', '逻辑', '集成', '数据'], 0, 16);

      body += K.txt(28, 372, '题型', { size: 9.5, weight: 700, fill: '#777777' });
      body += K.pill(26, 380, 58, 26, '+ 文本', false);
      body += K.pill(90, 380, 58, 26, '+ 单选', false);
      body += K.pill(154, 380, 58, 26, '+ 评分', false);
      body += K.pill(218, 380, 58, 26, '+ 签名', false);
      body += K.pill(282, 380, 58, 26, '+ 上传', false);
      body += K.line(26, 418, 364, 418, { stroke: '#EFEFEF' });

      body += K.txt(28, 438, '推荐', { size: 9.5, weight: 700, fill: '#555555' });
      body += K.rect(24, 448, 342, 44, { fill: '#F4F4F4', stroke: '#1A1A1A', rx: 12 });
      body += K.ico(36, 462, 16, 'spark');
      body += K.txt(58, 474, 'AI：追加手机号校验', { size: 11, weight: 700 });
      body += K.rect(24, 500, 342, 42, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 12 });
      body += K.ico(36, 513, 16, 'share');
      body += K.txt(58, 525, '发布「开普勒招新」', { size: 11, weight: 600 });

      // Bottom-anchored ⌘K capsule search bar right above keyboard
      body += K.rect(14, 572, 362, 50, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.6, rx: 25 });
      body += K.pill(24, 584, 40, 26, '⌘K', true);
      body += K.txt(72, 601, '搜索命令…|', { size: 11.5, fill: '#333333' });
      body += K.circle(351, 597, 16, { fill: '#1A1A1A', stroke: '#1A1A1A' });
      body += K.ico(343, 589, 16, 'send');

      body += K.keyboard(638);

      const notes = [
        K.note('L', 1, 138, ['2×2 高频大胶囊', 'AI 与发布一键点'], 16, 108),
        K.note('R', 2, 334, ['反向结果堆叠', '高频项靠近键盘'], 374, 470),
        K.note('L', 3, 596, ['⌘K 输入框下沉', '紧贴键盘免伸手'], 18, 596, { ring: [14, 572, 362, 50], ringRx: 25 }),
        K.note('R', 4, 718, ['输入自然语言可', '直接转给 AI 执行'], 370, 718),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W10-B 全局命令面板' });
    },

    C(uid) {
      let body = workspaceBodyC();
      // Left 15% peeking hatched canvas
      body += K.rect(0, 0, 56, 638, { fill: 'url(#wf-hatch)', stroke: 'none', op: 0.45 });
      // Right 85% sharp terminal-style command drawer above keyboard
      body += K.rect(56, 48, 334, 590, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4 });
      // Prompt row
      body += K.rect(56, 48, 334, 44, { fill: '#FAFAFA', stroke: 'none' });
      body += K.txt(70, 75, '> ⌘K', { size: 11, weight: 800, mono: true });
      body += K.txt(114, 75, '命令…|', { size: 11, fill: '#555555' });
      body += K.rect(344, 59, 34, 22, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 2 });
      body += K.txt(361, 73.5, 'ESC', { size: 8, anchor: 'middle', mono: true });
      body += K.line(56, 92, PW, 92, { stroke: '#1A1A1A', sw: 1 });

      // Scope filter rail inside command panel
      const scopes = ['ALL', 'FORM', 'VIEW', 'FLD', 'AI', 'PUB'];
      let sx = 66;
      body += K.rect(56, 93, 334, 28, { fill: '#F2F2F2', stroke: 'none' });
      scopes.forEach((sc, i) => {
        const w = sc.length * 7 + 16;
        if (i === 0) body += K.rect(sx, 97, w, 20, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 });
        body += K.txt(sx + w / 2, 110.5, sc, { size: 8, weight: 700, fill: i === 0 ? '#FFFFFF' : '#555555', anchor: 'middle', mono: true });
        sx += w + 6;
      });
      body += K.line(56, 121, PW, 121, { stroke: '#D4D4D4' });

      // High-density 10 command rows covering all 5 required groups
      const cmds = [
        ['RECENT', '开普勒工作室 2026秋季招新', 'OPEN', false],
        ['RECENT', '2026 开发者峰会报名', 'OPEN', false],
        ['VIEW', '数据汇总', 'G A', false],
        ['VIEW', '条件逻辑图谱', 'G M', false],
        ['FIELD', '/radio  单选题', 'INS', false],
        ['FIELD', '/star   星级评分', 'INS', false],
        ['FIELD', '/sign   手写签名', 'INS', false],
        ['AI', '✦ Antigravity', '⌘J', true],
        ['PUB', '发布表单 (v14)', '⌘⇧P', false],
        ['PUB', '复制 /f/kpl26', '⌘C', false],
      ];
      cmds.forEach((c, i) => {
        const y = 122 + i * 48;
        if (c[3]) body += K.rect(56, y, 334, 48, { fill: '#1A1A1A', stroke: 'none' });
        body += K.rect(68, y + 16, 44, 16, { fill: c[3] ? '#333333' : '#F4F4F4', stroke: c[3] ? '#777777' : '#D4D4D4', rx: 2 });
        body += K.txt(90, y + 27, c[0], { size: 7.5, weight: 700, fill: c[3] ? '#FFFFFF' : '#555555', anchor: 'middle', mono: true });
        body += K.txt(122, y + 28, c[1], { size: 10.5, weight: c[3] ? 700 : 500, fill: c[3] ? '#FFFFFF' : '#1A1A1A' });
        body += K.txt(376, y + 28, c[2], { size: 8.5, fill: c[3] ? '#E5E5E5' : '#777777', anchor: 'end', mono: true });
        body += K.line(56, y + 48, PW, y + 48, { stroke: c[3] ? '#1A1A1A' : '#E5E5E5' });
      });

      // Minimal count strip above keyboard
      body += K.rect(56, 604, 334, 32, { fill: '#FAFAFA', stroke: 'none' });
      body += K.txt(376, 624, '10/42', { size: 8.5, fill: '#555555', anchor: 'end', mono: true });

      body += K.keyboard(638);

      const notes = [
        K.note('L', 1, 210, ['保留左侧露边画布', '不丢失编辑上下文'], 28, 210),
        K.note('R', 2, 130, ['前缀范围快速过滤', '支持 / @ # 语法'], 374, 108),
        K.note('L', 3, 480, ['反黑高亮选中指令', '同屏 10 条高密度'], 62, 482),
        K.note('R', 4, 712, ['紧接全宽键盘', '右对齐快捷键帽'], 370, 712),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W10-C 全局命令面板' });
    },
  };

  /* =========================================================================
   * W11 · 编辑器画布 · 空态 (`/studio/[id] empty`)
   * ========================================================================= */
  D.W11 = {
    A(uid) {
      let body = K.chromeA({
        back: true,
        title: '未命名表单',
        rightIcons: ['eye'],
        rightBtn: '发布',
        studioTab: 0,
        orb: true,
        orbY: 694,
      });
      // Save / Undo subbar
      body += K.txt(18, 154, '○ 草稿', { size: 9.5, fill: '#777777', mono: true });
      body += K.ico(304, 141, 16, 'undo');
      body += K.ico(332, 141, 16, 'redo');
      body += K.ico(360, 141, 16, 'dots');

      // Centered 16:9 white-clay cover banner
      body += K.clayBox(16, 166, 358, 146, '16:9 白模', { rx: 14, shape: 'arch' });
      body += K.pill(302, 178, 60, 22, '+ 封面', false);

      // Centered overlapping white-clay logo badge
      body += K.rect(164, 281, 62, 62, { fill: '#E5E5E5', stroke: 'none', rx: 16 });
      body += K.rect(162, 278, 66, 66, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 16 });
      body += K.rect(168, 284, 54, 54, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '3 2', rx: 12 });
      body += K.txt(195, 315, 'LOGO', { size: 9, weight: 700, fill: '#777777', anchor: 'middle', mono: true });

      // Inline editable title
      body += K.txt(195, 382, '未命名表单|', { size: 21, weight: 800, anchor: 'middle' });
      body += K.line(118, 391, 272, 391, { stroke: '#BFBFBF', dash: '3 2' });
      body += K.skel(148, 408, 94, 6, '#EBEBEB');

      // Empty state insert card (zero prose!)
      body += K.rect(16, 444, 358, 148, { fill: '#FAFAFA', stroke: '#999999', dash: '5 3', rx: 14 });
      body += K.btn(34, 476, 154, 44, '+ 插入首题', 'solid', 10);
      body += K.btn(202, 476, 154, 44, '✦ AI 生成', 'outline', 10);
      body += K.pill(58, 544, 56, 24, '+ 文本', false);
      body += K.pill(122, 544, 56, 24, '+ 单选', false);
      body += K.pill(186, 544, 56, 24, '+ 评分', false);
      body += K.pill(250, 544, 56, 24, '+ 上传', false);

      // + 添加页 divider
      body += K.line(16, 646, 134, 646, { stroke: '#D4D4D4', dash: '3 3' });
      body += K.btn(142, 630, 106, 32, '+ 添加页', 'dashed', 16);
      body += K.line(256, 646, 374, 646, { stroke: '#D4D4D4', dash: '3 3' });
      body += K.txt(195, 682, '1 / 1', { size: 9, fill: '#999999', anchor: 'middle', mono: true });

      body += studioBottomBarA([
        { ic: 'plus', lbl: '题型' },
        { ic: 'spark', lbl: 'AI' },
        { ic: 'grid', lbl: '外观' },
        { ic: 'gear', lbl: '设置' },
        { ic: 'doc', lbl: '大纲' },
      ], 0);

      const notes = [
        K.note('L', 1, 228, ['居中 16:9 封面', '叠放 Logo 白模'], 18, 228),
        K.note('R', 2, 382, ['标题与说明内联', '轻触直接就地编辑'], 276, 382),
        K.note('L', 3, 518, ['空态双主动作', '首题 / AI 生成'], 20, 518, { ring: [16, 444, 358, 148], ringRx: 14 }),
        K.note('R', 4, 646, ['虚线分页按钮', '支持多步骤表单'], 248, 646),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W11-A 编辑器画布 · 空态' });
    },

    B(uid) {
      let body = K.chromeB({
        back: true,
        title: '草稿 · P1',
        statusPill: '0 题',
        dockMode: 'studio',
        dockMid: '编辑 ⌄',
      });
      // Large asymmetric rounded white-clay cover
      body += K.clayBox(16, 102, 358, 174, '封面白模', { rx: 20, shape: 'cube' });
      body += K.pill(302, 114, 60, 22, '+ 封面', false);

      // Bottom-left overlapping circular white-clay logo badge
      body += K.circle(60, 274, 30, { fill: '#E5E5E5', stroke: 'none' });
      body += K.circle(58, 272, 30, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3 });
      body += K.circle(58, 272, 23, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '2.5 2' });
      body += K.txt(58, 276, 'LOGO', { size: 8.5, weight: 700, fill: '#777777', anchor: 'middle', mono: true });

      // Left-aligned inline title
      body += K.txt(20, 336, '未命名表单|', { size: 23, weight: 800 });
      body += K.skel(20, 352, 128, 6, '#EBEBEB');
      body += K.pill(288, 316, 84, 24, '+ 欢迎页', false);

      // Antigravity AI primary starter hero card (double-bezel)
      body += K.rect(18, 391, 354, 148, { fill: '#E5E5E5', stroke: 'none', rx: 20 });
      body += K.rect(16, 388, 358, 148, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.35, rx: 20 });
      body += K.clayOrb(50, 426, 18);
      body += K.txt(80, 431, '● Antigravity', { size: 13.5, weight: 800 });
      // Peeking prompt chips
      body += K.pill(28, 458, 92, 26, '秋季招新', false);
      body += K.pill(126, 458, 92, 26, 'NPS 调研', false);
      body += K.pill(224, 458, 92, 26, '活动签到', false);
      body += K.pill(322, 458, 66, 26, '预购', false);
      body += K.btn(28, 494, 334, 34, '✦ AI 生成', 'solid', 17);

      // Thumb-zone 2-column quick actions
      body += K.rect(16, 560, 172, 82, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '4 3', rx: 16 });
      body += K.ico(94, 579, 16, 'plus');
      body += K.txt(102, 616, '插入首题', { size: 12, weight: 700, anchor: 'middle' });
      body += K.txt(102, 632, '21 类', { size: 9, fill: '#777777', anchor: 'middle', mono: true });

      body += K.rect(202, 560, 172, 82, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 });
      body += K.ico(280, 579, 16, 'grid');
      body += K.txt(288, 616, '套用模板', { size: 12, weight: 700, anchor: 'middle' });
      body += K.txt(288, 632, '12 套', { size: 9, fill: '#777777', anchor: 'middle', mono: true });

      // + 添加页 capsule
      body += K.btn(128, 672, 134, 34, '+ 添加页', 'dashed', 17);

      const notes = [
        K.note('L', 1, 200, ['极简顶栏释放画布', '左下圆形 Logo'], 26, 260),
        K.note('R', 2, 462, ['AI 卡为主入口', '示例词可横向滑动'], 372, 462, { ring: [16, 388, 358, 148], ringRx: 20 }),
        K.note('L', 3, 602, ['2 列拇指起手卡片', '首题 / 套用模板'], 20, 602),
        K.note('R', 4, 748, ['底部工作室 Dock', '题型·Orb·发布'], 368, 774),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W11-B 编辑器画布 · 空态' });
    },

    C(uid) {
      let body = K.chromeC({
        back: true,
        title: 'STUDIO / NEW',
        meta: '0Q',
        right: '发布',
        rail: ['编辑', '逻辑', '集成', '数据', '设置'],
        railActive: 0,
        ruler: true,
        rulerLabels: ['CV', 'HD', '01', 'P2'],
        miniItems: ['搜索', '+ 首题', '✦ AI', '+ 页', '外观'],
        miniActive: 1,
      });
      // Edge-to-edge 21:9 architectural white-clay cover bar
      body += K.clayBox(28, 118, 362, 106, '21:9 白模', { rx: 0, shape: 'arch' });
      body += K.line(28, 224, PW, 224, { stroke: '#1A1A1A', sw: 1 });

      // Editorial split header: left inline title, right sharp logo badge
      body += K.txt(42, 248, 'P1 / 01', { size: 8.5, fill: '#777777', mono: true });
      body += K.txt(42, 280, '未命名表单|', { size: 20, weight: 800 });
      body += K.line(42, 288, 210, 288, { stroke: '#1A1A1A', dash: '2 2' });
      body += K.skel(42, 304, 118, 5, '#EBEBEB');
      body += K.rect(318, 242, 58, 58, { fill: '#FFFFFF', stroke: '#1A1A1A', dash: '3 2', rx: 2 });
      body += K.txt(347, 275, 'LOGO', { size: 8.5, weight: 700, fill: '#777777', anchor: 'middle', mono: true });
      body += K.line(28, 328, PW, 328, { stroke: '#D4D4D4' });

      // Minimal inline slash prompt line
      body += K.rect(28, 329, 362, 52, { fill: '#FAFAFA', stroke: 'none' });
      body += K.txt(42, 360, '/ 插入题型|', { size: 11.5, fill: '#777777', mono: true });
      body += K.line(28, 381, PW, 381, { stroke: '#D4D4D4' });

      // Dual sharp starter buttons
      body += K.btn(42, 404, 162, 40, '+ 插入首题', 'solid', 2);
      body += K.btn(214, 404, 162, 40, '✦ AI 生成', 'outline', 2);

      // Quick 2x4 field-type hairline matrix
      body += K.txt(42, 476, '常用题型', { size: 8.5, weight: 700, fill: '#777777' });
      const quickTypes = [
        ['单行文本', 'TEXT'],
        ['多行文本', 'LONG'],
        ['单选题', 'RADIO'],
        ['多选题', 'CHECK'],
        ['星级评分', 'STAR'],
        ['NPS 量表', 'NPS'],
        ['文件上传', 'FILE'],
        ['手写签名', 'SIGN'],
      ];
      quickTypes.forEach((qt, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 42 + col * 170;
        const y = 486 + row * 40;
        body += K.rect(x, y, 164, 34, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 2 });
        body += K.txt(x + 10, y + 21, '+ ' + qt[0], { size: 10.5, weight: 500 });
        body += K.txt(x + 154, y + 21, qt[1], { size: 8, fill: '#999999', anchor: 'end', mono: true });
      });

      // Full-width page break rule
      body += K.line(28, 686, PW, 686, { stroke: '#1A1A1A', dash: '4 3' });
      body += K.rect(158, 671, 104, 30, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 2 });
      body += K.txt(210, 690, '+ 添加页', { size: 10, weight: 700, anchor: 'middle' });

      const notes = [
        K.note('L', 1, 174, ['左侧 28px 标尺轨', '标识封面/标题/页'], 14, 180),
        K.note('R', 2, 170, ['21:9 通栏白模', '右置尖角 Logo 格'], 374, 170),
        K.note('L', 3, 424, ['斜杠行内输入流', '配 2×4 直插矩阵'], 42, 424),
        K.note('R', 4, 686, ['通栏分页符控制', '清晰划分多步页'], 262, 686),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W11-C 编辑器画布 · 空态' });
    },
  };

  /* =========================================================================
   * W12 · 编辑器画布 · 多题拖拽 (`/studio/[id] edit`)
   * ========================================================================= */
  D.W12 = {
    A(uid) {
      let body = K.chromeA({
        back: true,
        title: '开普勒招新',
        rightBtn: '发布',
        rightSolid: true,
        studioTab: 0,
        orb: true,
        orbY: 696,
      });
      // Save status + undo/redo subbar
      body += K.rect(16, 141, 88, 22, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 11 });
      body += K.txt(60, 155.5, '✓ 已保存', { size: 9, weight: 600, fill: '#262626', anchor: 'middle', mono: true });
      body += K.rect(288, 140, 26, 24, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 6 });
      body += K.ico(293, 144, 16, 'undo');
      body += K.rect(318, 140, 26, 24, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 6 });
      body += K.ico(323, 144, 16, 'redo');
      body += K.rect(348, 140, 26, 24, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 6 });
      body += K.ico(353, 144, 16, 'eye');

      // Mini collapsed form cover strip
      body += K.rect(16, 172, 358, 38, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 10 });
      body += K.rect(24, 179, 32, 24, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 5 });
      body += K.txt(64, 195, '开普勒招新 · 2026秋季', { size: 11, weight: 700 });
      body += K.txt(362, 195, '封面 ›', { size: 9, fill: '#777777', anchor: 'end' });

      // Field 1: 姓名 *
      body += K.rect(16, 220, 358, 74, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 });
      body += K.ico(22, 232, 16, 'grip');
      body += K.txt(42, 244, '01  姓名 *', { size: 11.5, weight: 700 });
      body += K.txt(360, 243, '单行文本', { size: 8.5, fill: '#999999', anchor: 'end', mono: true });
      body += K.rect(30, 254, 330, 28, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 7 });
      body += K.skel(40, 265, 96, 5, '#E5E5E5');

      // Dashed drop insertion guideline
      body += K.circle(22, 310, 4, { fill: '#1A1A1A', stroke: 'none' });
      body += K.line(26, 310, 364, 310, { stroke: '#1A1A1A', sw: 1.8, dash: '5 3' });
      body += K.circle(368, 310, 4, { fill: '#1A1A1A', stroke: 'none' });
      body += K.pill(172, 300, 46, 20, '#02', true);

      // Lifted / dragged card: 微信号 * (offset shadow + slight tilt + 6-dot grip)
      body += `<g transform="rotate(-1.3 195 368)">
        ${K.rect(24, 338, 354, 76, { fill: '#D4D4D4', stroke: 'none', rx: 12 })}
        ${K.rect(18, 330, 354, 76, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.8, rx: 12 })}
        ${K.rect(25, 342, 20, 26, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 5 })}
        ${whiteGrip(32, 350)}
        ${K.txt(52, 357, '02  微信号 *', { size: 12, weight: 800 })}
        ${K.pill(302, 343, 58, 19, '拖拽中', true)}
        ${K.rect(32, 370, 326, 26, { fill: '#FAFAFA', stroke: '#999999', rx: 7 })}
        ${K.skel(42, 380, 112, 5, '#DCDCDC')}
      </g>`;

      // Field 3: 参赛方向 (radio)
      body += K.rect(16, 424, 358, 114, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 });
      body += K.ico(22, 435, 16, 'grip');
      body += K.txt(42, 447, '03  参赛方向', { size: 11.5, weight: 700 });
      body += K.txt(360, 446, '单选题', { size: 8.5, fill: '#999999', anchor: 'end', mono: true });
      body += K.radio(32, 460, '前端工程', true);
      body += K.radio(32, 484, '产品设计', false);
      body += K.radio(32, 508, 'AI 算法', false);

      // Page divider
      body += K.line(16, 558, 134, 558, { stroke: '#999999', dash: '4 3' });
      body += K.rect(140, 546, 110, 24, { fill: '#F2F2F2', stroke: '#999999', rx: 12 });
      body += K.txt(195, 561.5, '第 2 页 / 共 2 页', { size: 9, weight: 600, anchor: 'middle', mono: true });
      body += K.line(256, 558, 374, 558, { stroke: '#999999', dash: '4 3' });

      // Field 4: 活动满意度 (stars)
      body += K.rect(16, 582, 358, 86, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 });
      body += K.ico(22, 594, 16, 'grip');
      body += K.txt(42, 606, '04  活动满意度', { size: 11.5, weight: 700 });
      body += K.txt(360, 605, '星级评分', { size: 8.5, fill: '#999999', anchor: 'end', mono: true });
      body += K.stars(32, 622, 4, 5, 26);

      // Ghost add question bar (leaves right room for Orb)
      body += K.btn(16, 682, 294, 38, '+ 插入新题', 'dashed', 10);

      body += studioBottomBarA([
        { ic: 'plus', lbl: '题型' },
        { ic: 'gear', lbl: '属性' },
        { ic: 'doc', lbl: '大纲' },
        { ic: 'grid', lbl: '外观' },
        { ic: 'spark', lbl: 'AI' },
      ], 0);

      const notes = [
        K.note('L', 1, 152, ['乐观锁已保存状态', '右侧撤销/重做键'], 18, 152),
        K.note('R', 2, 310, ['虚线落点指示线', '提示插入题序位置'], 368, 310),
        K.note('L', 3, 372, ['微信号卡浮起微倾', '6 点握把长按拖拽'], 24, 366),
        K.note('R', 4, 558, ['分页符切第 2 页', '下方星级评分题'], 250, 558),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W12-A 编辑器画布 · 多题拖拽' });
    },

    B(uid) {
      let body = K.chromeB({
        back: true,
        title: '开普勒招新',
        statusPill: '✓ 已保存',
        dockMode: 'studio',
        dockMid: '编辑 ⌄',
      });
      // Compact floating history + page capsule bar
      body += K.rect(16, 98, 74, 28, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 });
      body += K.ico(28, 104, 16, 'undo');
      body += K.line(53, 104, 53, 120, { stroke: '#E5E5E5' });
      body += K.ico(62, 104, 16, 'redo');
      body += K.pill(142, 98, 106, 28, 'P1–P2 · 4 题', false);
      body += K.pill(302, 98, 72, 28, '● 排序', true);

      // Field 1: 姓名 *
      body += K.rect(16, 140, 358, 72, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 });
      body += K.ico(24, 154, 16, 'grip');
      body += K.txt(44, 166, '姓名 *', { size: 12, weight: 700 });
      body += K.pill(318, 151, 44, 18, 'TEXT', false);
      body += K.rect(30, 178, 330, 22, { fill: '#FAFAFA', stroke: '#E5E5E5', rx: 6 });
      body += K.skel(40, 186, 88, 5, '#E5E5E5');

      // Field 3: 参赛方向 (compact 2-col radio chips)
      body += K.rect(16, 224, 358, 104, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 });
      body += K.ico(24, 236, 16, 'grip');
      body += K.txt(44, 248, '参赛方向', { size: 12, weight: 700 });
      body += K.pill(312, 234, 50, 18, 'RADIO', false);
      body += K.rect(30, 260, 160, 26, { fill: '#F4F4F4', stroke: '#1A1A1A', rx: 13 });
      body += K.radio(38, 266, '前端工程', true);
      body += K.rect(198, 260, 160, 26, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 13 });
      body += K.radio(206, 266, '产品设计', false);
      body += K.rect(30, 292, 160, 26, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 13 });
      body += K.radio(38, 298, 'AI 算法', false);
      body += K.rect(198, 292, 160, 26, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 13 });
      body += K.radio(206, 298, '硬件研发', false);

      // Highlighted drop target slot
      body += K.rect(16, 340, 358, 28, { fill: '#F4F4F4', stroke: '#1A1A1A', sw: 1.4, dash: '5 3', rx: 12 });
      body += K.txt(195, 358, '#03', { size: 9.5, weight: 700, anchor: 'middle', mono: true });

      // Lifted / dragged floating card: 微信号 * (slight +1.5 deg offset, zero helper text)
      body += `<g transform="rotate(1.5 198 416)">
        ${K.rect(28, 384, 346, 76, { fill: '#BFBFBF', stroke: 'none', rx: 18 })}
        ${K.rect(22, 376, 346, 76, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 2, rx: 18 })}
        ${K.rect(30, 390, 22, 26, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 6 })}
        ${whiteGrip(38, 398)}
        ${K.txt(60, 407, '微信号 *', { size: 12.5, weight: 800 })}
        ${K.pill(310, 391, 46, 20, '⇅', true)}
        ${K.rect(34, 422, 322, 20, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 6 })}
        ${K.skel(44, 429, 108, 5, '#DCDCDC')}
      </g>`;

      // Page divider pill
      body += K.line(16, 488, 134, 488, { stroke: '#999999', sw: 1.2, dash: '4 3' });
      body += K.pill(140, 476, 110, 24, '第 2 页 · 1 题', false);
      body += K.line(256, 488, 374, 488, { stroke: '#999999', sw: 1.2, dash: '4 3' });

      // Field 4: 活动满意度 (stars)
      body += K.rect(16, 514, 358, 92, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 });
      body += K.ico(24, 526, 16, 'grip');
      body += K.txt(44, 538, '活动满意度', { size: 12, weight: 700 });
      body += K.pill(308, 524, 54, 18, 'RATING', false);
      body += K.stars(32, 558, 4, 5, 28);

      // Subtle next card add slot
      body += K.rect(16, 620, 358, 48, { fill: '#FAFAFA', stroke: '#D4D4D4', dash: '4 3', rx: 16 });
      body += K.txt(195, 648, '+ 插入新题', { size: 10.5, fill: '#777777', anchor: 'middle' });

      // Second-tier thumb contextual drag toolbar above Dock
      body += K.rect(16, 690, 358, 42, { fill: '#FAFAFA', stroke: '#1A1A1A', rx: 21 });
      body += K.pill(24, 697, 74, 28, '移至 P2', false);
      body += K.pill(104, 697, 68, 28, '复制', false);
      body += K.pill(178, 697, 64, 28, '删除', false);
      body += K.btn(250, 697, 116, 28, '✓ 完成', 'solid', 14);

      const notes = [
        K.note('L', 1, 130, ['撤销 / 重做胶囊', '顶部 ✓ 已保存'], 28, 112),
        K.note('R', 2, 352, ['高亮虚线落点槽', '实时预告新题序'], 370, 354),
        K.note('L', 3, 418, ['浮起微信号卡片', '6 点握把跨页拖放'], 32, 412),
        K.note('R', 4, 710, ['二级拖拽工具条', '拇指跨页或完成'], 366, 710, { ring: [16, 690, 358, 42], ringRx: 21 }),
      ].join('');
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W12-B 编辑器画布 · 多题拖拽' });
    },

    C(uid) {
      let body = K.chromeC({
        back: true,
        title: '开普勒招新',
        meta: '✓ 已保存',
        right: '发布',
        rightSolid: true,
        rail: ['编辑', '逻辑', '集成', '数据'],
        railActive: 0,
        ruler: true,
        rulerLabels: ['P1', '01', '02', '03', 'P2', '04', '05'],
        miniItems: ['↶ 撤销', '↷ 重做', '+ 插入', '✦ AI', '大纲'],
        miniActive: 2,
      });
      // History & lock status sub-strip
      body += K.rect(28, 118, 362, 28, { fill: '#F7F7F7', stroke: 'none' });
      body += K.ico(36, 124, 15, 'undo');
      body += K.ico(58, 124, 15, 'redo');
      body += K.line(80, 124, 80, 140, { stroke: '#D4D4D4' });
      body += K.txt(88, 136, '✓ v14 · 14:22', { size: 8.5, fill: '#333333', mono: true });
      body += K.txt(378, 136, 'SORT', { size: 8, weight: 700, anchor: 'end', mono: true });
      body += K.line(28, 146, PW, 146, { stroke: '#D4D4D4' });

      // Row 01: 姓名 *
      body += K.ico(34, 160, 15, 'grip');
      body += K.txt(54, 171, '01  姓名 *', { size: 11.5, weight: 700 });
      body += K.txt(376, 170, 'TEXT', { size: 8, fill: '#777777', anchor: 'end', mono: true });
      body += K.rect(54, 180, 322, 26, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 2 });
      body += K.skel(62, 190, 92, 5, '#E5E5E5');
      body += K.line(28, 218, PW, 218, { stroke: '#E5E5E5' });

      // Original ghost slot placeholder for dragged 微信号
      body += K.rect(32, 222, 354, 30, { fill: 'url(#wf-hatch)', stroke: '#999999', dash: '3 2', op: 0.35, rx: 1 });
      body += K.txt(209, 240, '#02', { size: 8.5, fill: '#555555', anchor: 'middle', mono: true });
      body += K.line(28, 256, PW, 256, { stroke: '#E5E5E5' });

      // Row 03: 参赛方向 (radio)
      body += K.ico(34, 268, 15, 'grip');
      body += K.txt(54, 279, '03  参赛方向', { size: 11.5, weight: 700 });
      body += K.txt(376, 278, 'RADIO', { size: 8, fill: '#777777', anchor: 'end', mono: true });
      body += K.radio(54, 292, '前端工程', true);
      body += K.radio(54, 314, '产品设计', false);
      body += K.radio(54, 336, 'AI 算法', false);

      // Sharp drop insertion guideline with triangular notches
      body += K.line(28, 368, PW, 368, { stroke: '#1A1A1A', sw: 2.2 });
      body += `<polygon points="28,363 36,368 28,373" fill="#1A1A1A"/>`;
      body += `<polygon points="390,363 382,368 390,373" fill="#1A1A1A"/>`;
      body += K.rect(334, 359, 40, 17, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 });
      body += K.txt(354, 370.5, '#03', { size: 8, weight: 700, fill: '#FFFFFF', anchor: 'middle', mono: true });

      // Lifted / dragged sharp Swiss card: 微信号 *
      body += K.rect(47, 391, 332, 74, { fill: '#BFBFBF', stroke: 'none', rx: 2 });
      body += K.rect(41, 384, 332, 74, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.8, rx: 2 });
      body += K.rect(41, 384, 24, 74, { fill: '#1A1A1A', stroke: 'none' });
      body += whiteGrip(49, 413);
      body += K.txt(76, 409, '微信号 *', { size: 12, weight: 800 });
      body += K.txt(362, 408, '⇅', { size: 9, weight: 700, anchor: 'end', mono: true });
      body += K.rect(76, 420, 286, 24, { fill: '#FAFAFA', stroke: '#999999', rx: 2 });
      body += K.skel(84, 429, 108, 5, '#DCDCDC');

      // Sharp full-width Page Divider band
      body += K.rect(28, 480, 362, 30, { fill: '#F2F2F2', stroke: 'none' });
      body += K.line(28, 480, PW, 480, { stroke: '#1A1A1A', sw: 1 });
      body += K.line(28, 510, PW, 510, { stroke: '#1A1A1A', sw: 1 });
      body += K.txt(42, 499, 'P2 / 02', { size: 8.5, weight: 700, mono: true });
      body += K.txt(376, 499, '+ 添加页', { size: 8.5, weight: 700, anchor: 'end' });

      // Row 04: 活动满意度 (stars)
      body += K.ico(34, 524, 15, 'grip');
      body += K.txt(54, 535, '04  活动满意度', { size: 11.5, weight: 700 });
      body += K.txt(376, 534, 'STAR', { size: 8, fill: '#777777', anchor: 'end', mono: true });
      body += K.stars(54, 549, 4, 5, 24);
      body += K.line(28, 590, PW, 590, { stroke: '#E5E5E5' });

      // Row 05: 补充建议 (clean skeleton textarea)
      body += K.ico(34, 604, 15, 'grip');
      body += K.txt(54, 615, '05  补充建议', { size: 11.5, weight: 700 });
      body += K.txt(376, 614, 'LONG', { size: 8, fill: '#777777', anchor: 'end', mono: true });
      body += K.rect(54, 626, 322, 44, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 2 });
      body += K.skel(62, 639, 132, 5, '#E5E5E5');
      body += K.skel(62, 651, 86, 5, '#ECECEC');
      body += K.line(28, 686, PW, 686, { stroke: '#E5E5E5' });

      // Inline add row
      body += K.txt(54, 718, '+ 插入新题', { size: 10.5, fill: '#777777' });
      body += K.txt(376, 718, '21 类', { size: 8.5, fill: '#999999', anchor: 'end', mono: true });

      const notes = [
        K.note('R', 1, 132, ['顶栏 ✓ 已保存', '内联撤销与重做'], 372, 72),
        K.note('L', 2, 236, ['斜线原槽位占位', '清楚对比拖拽起点'], 36, 237),
        K.note('L', 3, 420, ['反黑 6 点握把条', '直角阴影浮起拖拽'], 44, 420),
        K.note('R', 4, 495, ['通栏分页符带', '标尺同步跳至 P2'], 376, 495),
      ].join('');
      return K.frame(uid, body, notes, { aria: 'W12-C 编辑器画布 · 多题拖拽' });
    },
  };
})();
