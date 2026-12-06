/* TP Form Expo Wireframes — Part 3: W25 through W36 × Schemes A / B / C (36 Drafts) */
(function () {
  const K = window.WF_KIT;
  const D = (window.WF_DRAWERS = window.WF_DRAWERS || {});

  /* === Local Monochrome Vector Helpers (zero external marker IDs, zero color) === */
  function arrowHead(x, y, dir = 'down', s = 4.5, fill = '#1A1A1A') {
    if (dir === 'right') {
      return `<polygon points="${x},${y} ${x - s * 1.35},${y - s} ${x - s * 1.35},${y + s}" fill="${fill}"/>`;
    }
    if (dir === 'left') {
      return `<polygon points="${x},${y} ${x + s * 1.35},${y - s} ${x + s * 1.35},${y + s}" fill="${fill}"/>`;
    }
    if (dir === 'up') {
      return `<polygon points="${x},${y} ${x - s},${y + s * 1.35} ${x + s},${y + s * 1.35}" fill="${fill}"/>`;
    }
    return `<polygon points="${x},${y} ${x - s},${y - s * 1.35} ${x + s},${y - s * 1.35}" fill="${fill}"/>`;
  }

  function dagEdge(d, ax, ay, dir, label, lx, ly, opts = {}) {
    const stroke = opts.stroke || '#1A1A1A';
    const sw = opts.sw || 1.25;
    const dash = opts.dash ? ` stroke-dasharray="${opts.dash}"` : '';
    const lw = opts.lw || (label ? Math.max(32, label.length * 9 + 12) : 0);
    const rx = opts.rx ?? 7;
    return `<g>
      <path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash} stroke-linejoin="round"/>
      ${arrowHead(ax, ay, dir, opts.arrowSize || 4, stroke)}
      ${
        label
          ? `${K.rect(lx - lw / 2, ly - 8, lw, 16, { fill: opts.lblFill || '#FFFFFF', stroke: stroke, sw: 0.9, rx })}
             ${K.txt(lx, ly + 3, label, { size: 8.5, weight: 600, fill: '#1A1A1A', anchor: 'middle', mono: opts.mono })}`
          : ''
      }
    </g>`;
  }

  function warnTri(x, y, s = 14) {
    const cx = x + s / 2;
    return `<g>
      <polygon points="${cx},${y + 1.5} ${x + s - 1},${y + s - 1.5} ${x + 1},${y + s - 1.5}" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.2" stroke-linejoin="round"/>
      <line x1="${cx}" y1="${y + s * 0.42}" x2="${cx}" y2="${y + s * 0.68}" stroke="#1A1A1A" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${y + s * 0.8}" r="0.85" fill="#1A1A1A"/>
    </g>`;
  }

  /* Pure-white clay shield + key sculpture (strict monochrome) */
  function shieldClay(cx, cy, r = 34) {
    const d = `M${cx} ${cy - r} L${cx + r * 0.86} ${cy - r * 0.62} V${cy + r * 0.08} C${cx + r * 0.86} ${cy + r * 0.56} ${cx + r * 0.42} ${cy + r * 0.86} ${cx} ${cy + r * 1.02} C${cx - r * 0.42} ${cy + r * 0.86} ${cx - r * 0.86} ${cy + r * 0.56} ${cx - r * 0.86} ${cy + r * 0.08} V${cy - r * 0.62} Z`;
    const di = `M${cx} ${cy - r * 0.78} L${cx + r * 0.66} ${cy - r * 0.48} V${cy + r * 0.06} C${cx + r * 0.66} ${cy + r * 0.42} ${cx + r * 0.32} ${cy + r * 0.66} ${cx} ${cy + r * 0.78} C${cx - r * 0.32} ${cy + r * 0.66} ${cx - r * 0.66} ${cy + r * 0.42} ${cx - r * 0.66} ${cy + r * 0.06} V${cy - r * 0.48} Z`;
    return `<g>
      <ellipse cx="${cx}" cy="${cy + r * 1.15}" rx="${r * 0.72}" ry="${r * 0.16}" fill="#EFEFEF"/>
      <g transform="translate(2.5,3)"><path d="${d}" fill="#E5E5E5"/></g>
      <path d="${d}" fill="#FFFFFF" stroke="#999999" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="${di}" fill="#FAFAFA" stroke="#D4D4D4" stroke-width="0.9"/>
      <circle cx="${cx}" cy="${cy - r * 0.1}" r="${r * 0.2}" fill="#FFFFFF" stroke="#555555" stroke-width="1.2"/>
      <path d="M${cx - r * 0.07} ${cy + r * 0.06} L${cx - r * 0.11} ${cy + r * 0.36} H${cx + r * 0.11} L${cx + r * 0.07} ${cy + r * 0.06} Z" fill="#FFFFFF" stroke="#555555" stroke-width="1.1"/>
    </g>`;
  }

  /* Pure-white clay check medallion sculpture for W36 */
  function medallionClay(cx, cy, r = 38) {
    return `<g>
      <ellipse cx="${cx}" cy="${cy + r + 7}" rx="${r * 0.78}" ry="${r * 0.16}" fill="#EFEFEF"/>
      <circle cx="${cx + 2}" cy="${cy + 3}" r="${r}" fill="#E5E5E5"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFFFFF" stroke="#999999" stroke-width="1.25"/>
      <circle cx="${cx}" cy="${cy}" r="${r * 0.78}" fill="#FAFAFA" stroke="#D4D4D4" stroke-width="1" stroke-dasharray="3 2.5"/>
      <circle cx="${cx}" cy="${cy}" r="${r * 0.56}" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.35"/>
      <path d="M${cx - r * 0.24} ${cy + r * 0.02} L${cx - r * 0.06} ${cy + r * 0.2} L${cx + r * 0.26} ${cy - r * 0.16}" fill="none" stroke="#1A1A1A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`;
  }

  /* Small dot-grid background inside canvas frames */
  function dotMatrix(x, y, w, h, step = 18) {
    let out = '';
    for (let gx = x + step / 2; gx < x + w - 4; gx += step) {
      for (let gy = y + step / 2; gy < y + h - 4; gy += step) {
        out += `<circle cx="${gx}" cy="${gy}" r="0.85" fill="#D4D4D4"/>`;
      }
    }
    return out;
  }

  /* Micro poster white-clay inset (scaled 750x1200 ratio ≈ 5:8) */
  function posterInset(x, y, w, h) {
    return `<g>
      ${K.rect(x + 2, y + 2.5, w, h, { fill: '#E5E5E5', stroke: 'none', rx: 4 })}
      ${K.rect(x, y, w, h, { fill: '#FFFFFF', stroke: '#777777', sw: 1, rx: 4 })}
      ${K.rect(x + 5, y + 5, w - 10, h * 0.34, { fill: '#FAFAFA', stroke: '#BFBFBF', sw: 0.7, rx: 2 })}
      <polygon points="${x + w / 2},${y + 10} ${x + w / 2 + 8},${y + 16} ${x + w / 2},${y + 22} ${x + w / 2 - 8},${y + 16}" fill="#FFFFFF" stroke="#999999" stroke-width="0.8"/>
      ${K.skel(x + 6, y + h * 0.45, w - 14, 4, '#262626')}
      ${K.skel(x + 6, y + h * 0.54, w - 20, 3, '#BFBFBF')}
      ${K.skel(x + 6, y + h * 0.61, w - 24, 3, '#D4D4D4')}
      ${K.line(x + 5, y + h * 0.7, x + w - 5, y + h * 0.7, { stroke: '#E5E5E5', sw: 0.7 })}
      ${K.rect(x + w - 21, y + h - 21, 15, 15, { fill: '#FFFFFF', stroke: '#555555', sw: 0.7, rx: 1.5 })}
      ${K.rect(x + w - 18, y + h - 18, 4, 4, { fill: '#1A1A1A', stroke: 'none' })}
      ${K.rect(x + w - 12, y + h - 18, 3, 3, { fill: '#1A1A1A', stroke: 'none' })}
      ${K.rect(x + w - 18, y + h - 12, 3, 3, { fill: '#1A1A1A', stroke: 'none' })}
      ${K.rect(x + w - 13, y + h - 13, 4, 4, { fill: '#555555', stroke: 'none' })}
      ${K.txt(x + 6, y + h - 12, '750×', { size: 5.5, fill: '#777777', mono: true })}
      ${K.txt(x + 6, y + h - 6, '1200', { size: 5.5, fill: '#777777', mono: true })}
    </g>`;
  }

  /* Underlying Studio canvas thumbnail for W29 modal/sheet/drawer */
  function bgStudioCanvas() {
    return `<g opacity="0.55">
      ${K.txt(18, 72, '开普勒招新表', { size: 13, weight: 700, fill: '#555555' })}
      ${K.line(0, 86, 390, 86, { stroke: '#D4D4D4' })}
      ${K.rect(14, 106, 362, 74, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 6 })}
      ${K.skel(24, 126, 120, 7, '#D4D4D4')}
      ${K.skel(24, 144, 210, 5, '#E5E5E5')}
      ${K.rect(14, 198, 362, 68, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 4 })}
      ${K.txt(24, 218, '01 姓名 *', { size: 9, fill: '#777777', mono: true })}
      ${K.rect(24, 228, 180, 24, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 3 })}
      ${K.rect(14, 282, 362, 82, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 4 })}
      ${K.txt(24, 302, '02 组别 *', { size: 9, fill: '#777777', mono: true })}
      ${K.skel(24, 316, 110, 6, '#D4D4D4')}
      ${K.skel(24, 332, 95, 6, '#E5E5E5')}
      ${K.rect(14, 380, 362, 74, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 4 })}
      ${K.txt(24, 400, '03 作品集', { size: 9, fill: '#777777', mono: true })}
      ${K.rect(14, 470, 362, 74, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 4 })}
      ${K.txt(24, 490, '04 签名', { size: 9, fill: '#777777', mono: true })}
    </g>`;
  }

  /* Underlying Responses table canvas for W32-C / W33 overlays */
  function bgResponsesCanvas(showLocks = false) {
    const rows = ['6F5DD', '8A1BC', '4D9EE', '2C7FA', '9K3PQ', '5M2XY', '7H4RN', '3B8WT', '1P6KL'];
    let out = `<g opacity="0.65">
      ${K.txt(12, 72, 'RESP', { size: 10.5, weight: 700, fill: '#333333', mono: true })}
      ${K.line(0, 86, 390, 86, { stroke: '#1A1A1A' })}
      ${K.rect(0, 86, 390, 28, { fill: '#F4F4F4', stroke: 'none' })}
      ${K.txt(10, 104, 'ID', { size: 8.5, fill: '#555555', mono: true })}
      ${K.line(0, 114, 390, 114, { stroke: '#D4D4D4' })}`;
    rows.forEach((code, i) => {
      const ry = 114 + i * 54;
      const sel = i === 0;
      out += K.rect(0, ry, 390, 54, { fill: sel ? '#EFEFEF' : '#FFFFFF', stroke: 'none' });
      if (sel) out += K.rect(0, ry, 3, 54, { fill: '#1A1A1A', stroke: 'none' });
      out += K.txt(10, ry + 24, code, { size: 8.5, weight: sel ? 700 : 400, fill: '#1A1A1A', mono: true });
      if (showLocks && (i === 1 || i === 5)) {
        out += K.ico(10, ry + 30, 11, 'lock');
        out += K.txt(24, ry + 40, 'E2EE', { size: 7.5, fill: '#555555', mono: true });
      } else {
        out += K.skel(10, ry + 34, 42, 4, '#D4D4D4');
      }
      out += K.line(0, ry + 54, 390, ry + 54, { stroke: '#E5E5E5' });
    });
    return out + '</g>';
  }

  /* Tight micro badge (sharp or pill) */
  function tag(x, y, text, opts = {}) {
    const h = opts.h ?? 18;
    const size = opts.size ?? 8.5;
    const pad = opts.pad ?? 12;
    const approx = Array.from(String(text)).reduce((acc, ch) => acc + (ch.charCodeAt(0) > 127 ? size : size * 0.6), 0);
    const w = opts.w ?? Math.max(28, Math.ceil(approx + pad));
    const fill = opts.dark ? '#1A1A1A' : (opts.fill ?? '#F4F4F4');
    const stroke = opts.dark ? '#1A1A1A' : (opts.stroke ?? '#BFBFBF');
    const color = opts.dark ? '#FFFFFF' : (opts.color ?? '#262626');
    const rx = opts.rx ?? 4;
    return `<g>${K.rect(x, y, w, h, { fill, stroke, sw: opts.sw ?? 0.85, rx, dash: opts.dash ?? '' })}${K.txt(x + w / 2, y + h / 2 + size * 0.34, text, { size, weight: opts.weight ?? 600, fill: color, anchor: 'middle', mono: opts.mono })}</g>`;
  }

  /* ========================================================================
   * W25 · 步骤流转图谱 (DAG) — /studio/[id]/logic-map
   * ======================================================================== */
  D.W25 = {
    A(uid) {
      const body = `
        ${K.chromeA({ back: true, title: '步骤流转图谱', rightBtn: '规则', studioTab: 1 })}
        <!-- Dot-grid interactive DAG canvas -->
        ${K.rect(16, 144, 358, 412, { fill: '#FAFAFA', stroke: '#BFBFBF', sw: 1.1, rx: 14 })}
        ${dotMatrix(16, 144, 358, 412, 20)}
        ${tag(26, 154, '4 节点', { fill: '#FFFFFF', stroke: '#999999', rx: 10 })}

        <!-- Edges (top-down symmetric branching) -->
        ${dagEdge('M152 246 V266 H104 V290', 104, 290, 'down', '设计', 104, 266, { lw: 38 })}
        ${dagEdge('M238 246 V266 H286 V362', 286, 362, 'down', '其他', 286, 266, { lw: 38, dash: '4 2.5', stroke: '#555555' })}
        ${dagEdge('M104 358 V412 H196', 196, 412, 'right', '提交后', 132, 404, { lw: 44, stroke: '#555555' })}
        ${dagEdge('M286 430 V460 H195 V480', 195, 480, 'down', '', 0, 0)}
        ${dagEdge('M104 358 V460 H195', 195, 480, 'down', '', 0, 0, { stroke: '#999999', dash: '2 2', arrowSize: 0.1 })}

        <!-- STEP 01: 基本信息 -->
        ${K.rect(112, 186, 166, 60, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 12 })}
        ${tag(122, 195, 'STEP 01', { dark: true, h: 15, size: 7.5, mono: true, rx: 7 })}
        ${K.txt(268, 206, '4 题', { size: 8.5, fill: '#777777', anchor: 'end', mono: true })}
        ${K.txt(122, 229, '基本信息', { size: 12.5, weight: 700 })}
        ${K.txt(268, 229, '入口', { size: 8.5, fill: '#777777', anchor: 'end' })}

        <!-- STEP 02: 作品集 (Selected active node) -->
        ${K.rect(28, 292, 152, 66, { fill: '#E5E5E5', stroke: 'none', rx: 12 })}
        ${K.rect(26, 290, 152, 66, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 2, rx: 12 })}
        ${tag(36, 300, 'STEP 02', { dark: true, h: 15, size: 7.5, mono: true, rx: 7 })}
        ${K.txt(168, 311, '已选中', { size: 8, weight: 700, fill: '#1A1A1A', anchor: 'end' })}
        ${K.txt(36, 333, '作品集', { size: 12.5, weight: 700 })}
        ${K.txt(36, 347, 'PDF上传 · 链接 · 说明', { size: 8, fill: '#777777' })}

        <!-- STEP 03: 隐私同意 -->
        ${K.rect(206, 364, 158, 66, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 12 })}
        ${tag(216, 374, 'STEP 03', { fill: '#F2F2F2', stroke: '#999999', h: 15, size: 7.5, mono: true, rx: 7 })}
        ${K.txt(354, 385, '2 题', { size: 8.5, fill: '#777777', anchor: 'end', mono: true })}
        ${K.txt(216, 407, '隐私同意', { size: 12.5, weight: 700 })}
        ${K.txt(216, 421, 'GDPR · 手写签名', { size: 8, fill: '#777777' })}

        <!-- END node: 提交成功 -->
        ${K.rect(128, 482, 134, 34, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 17 })}
        ${K.txt(195, 503, 'END · 提交成功', { size: 10.5, weight: 700, fill: '#FFFFFF', anchor: 'middle', mono: true })}

        <!-- Mini zoom controls -->
        ${K.rect(26, 518, 140, 28, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 })}
        ${K.txt(42, 536, '−', { size: 13, weight: 700, anchor: 'middle' })}
        ${K.line(56, 523, 56, 541, { stroke: '#E5E5E5' })}
        ${K.txt(82, 535, '100%', { size: 9.5, weight: 600, anchor: 'middle', mono: true })}
        ${K.line(108, 523, 108, 541, { stroke: '#E5E5E5' })}
        ${K.txt(122, 536, '+', { size: 12, weight: 700, anchor: 'middle' })}
        ${K.line(136, 523, 136, 541, { stroke: '#E5E5E5' })}
        ${K.txt(151, 535, '重置', { size: 8.5, fill: '#555555', anchor: 'middle' })}

        <!-- Bottom Selected-Node Detail Card -->
        ${K.rect(16, 570, 358, 178, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 14 })}
        ${tag(30, 584, 'STEP 02 · 分支页', { dark: true, rx: 9 })}
        ${K.txt(360, 596, '入边 1 · 出边 1', { size: 9, fill: '#777777', anchor: 'end', mono: true })}
        ${K.txt(30, 622, '作品集上传页', { size: 14.5, weight: 700 })}
        ${K.txt(30, 640, '3 题 · PDF / 链接 / 说明', { size: 10, fill: '#555555' })}
        ${K.rect(30, 652, 330, 32, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 8 })}
        ${K.txt(42, 672, 'IF 组别 = 设计 → 本页', { size: 9.5, fill: '#262626', mono: true })}
        ${K.btn(30, 696, 160, 38, '编辑规则', 'outline', 10)}
        ${K.btn(200, 696, 160, 38, '编辑该页', 'solid', 10)}

        <!-- Subtle footer bar -->
        ${K.line(0, 762, 390, 762, { stroke: '#E5E5E5' })}
        ${K.btn(274, 774, 100, 30, '导出图谱', 'soft', 15)}
        ${K.clayOrb(352, 520, 19)}
      `;
      const notes = `
        ${K.note('L', 1, 210, ['单列纵向DAG', '对称分支流向'], 112, 216, { ring: [16, 144, 358, 412] })}
        ${K.note('R', 2, 330, ['边标签标明', '条件分支路径'], 286, 266)}
        ${K.note('L', 3, 525, ['左下迷你缩放', '支持双指重置'], 88, 532)}
        ${K.note('R', 4, 650, ['底部选中节点', '详情与直达'], 360, 656, { ring: [16, 570, 358, 178] })}
      `;
      return K.frame(uid, body, notes, { aria: 'W25 步骤流转图谱 方案A' });
    },

    B(uid) {
      const body = `
        ${K.chromeB({ back: true, title: '流转图谱', statusPill: '4 节点', dockMode: 'studio', dockMid: '图谱 ⌄' })}
        <!-- Full-bleed edge-to-edge horizontal pan canvas -->
        ${K.rect(0, 94, 390, 480, { fill: '#FAFAFA', stroke: '#E5E5E5' })}
        ${dotMatrix(0, 94, 390, 480, 18)}

        <!-- Top-right minimap inset -->
        ${K.rect(282, 106, 94, 52, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 8 })}
        ${K.rect(290, 126, 14, 10, { fill: '#1A1A1A', stroke: 'none', rx: 1.5 })}
        ${K.rect(316, 115, 16, 10, { fill: '#555555', stroke: 'none', rx: 1.5 })}
        ${K.rect(316, 136, 16, 10, { fill: '#999999', stroke: 'none', rx: 1.5 })}
        ${K.rect(346, 126, 14, 10, { fill: '#1A1A1A', stroke: 'none', rx: 4 })}
        ${K.rect(286, 110, 62, 42, { fill: 'none', stroke: '#1A1A1A', sw: 0.9, dash: '2 2', rx: 3 })}
        ${K.txt(370, 152, 'MAP', { size: 6.5, fill: '#777777', anchor: 'end', mono: true })}

        <!-- Top-left floating filter chips -->
        ${tag(14, 110, '横向全景', { dark: true, rx: 10 })}
        ${tag(78, 110, '4 节点 · 4 边', { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 10 })}

        <!-- Smooth Bezier horizontal edges (left -> right) -->
        ${dagEdge('M112 316 C138 316, 136 238, 162 238', 162, 238, 'right', '设计', 136, 260, { lw: 34 })}
        ${dagEdge('M112 342 C138 342, 136 410, 162 410', 162, 410, 'right', '其他', 136, 392, { lw: 34, dash: '4 2.5', stroke: '#555555' })}
        ${dagEdge('M278 238 C302 238, 294 318, 314 318', 314, 318, 'right', '', 0, 0)}
        ${dagEdge('M278 410 C302 410, 294 338, 314 338', 314, 338, 'right', '', 0, 0)}
        ${dagEdge('M220 278 C220 326, 220 342, 220 368', 220, 368, 'down', '接续', 220, 326, { lw: 34, stroke: '#777777', dash: '3 2' })}

        <!-- STEP 01 (left) -->
        ${K.rect(14, 286, 98, 86, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 14 })}
        ${tag(22, 295, 'S01', { dark: true, h: 15, size: 7.5, mono: true, rx: 7 })}
        ${K.txt(22, 329, '基本信息', { size: 11.5, weight: 700 })}
        ${K.txt(22, 346, '4 题 · 入口', { size: 8.5, fill: '#777777' })}
        ${K.skel(22, 356, 62, 4, '#E5E5E5')}

        <!-- STEP 02 (upper mid - selected) -->
        ${K.rect(164, 198, 114, 82, { fill: '#E5E5E5', stroke: 'none', rx: 14 })}
        ${K.rect(162, 196, 114, 82, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 2, rx: 14 })}
        ${tag(172, 206, 'STEP 02', { dark: true, h: 15, size: 7.5, mono: true, rx: 7 })}
        ${K.txt(172, 240, '作品集', { size: 12.5, weight: 700 })}
        ${K.txt(172, 256, '3 题 · PDF上传', { size: 8.5, fill: '#555555' })}
        ${K.circle(264, 213, 3.5, { fill: '#1A1A1A', stroke: 'none' })}

        <!-- STEP 03 (lower mid) -->
        ${K.rect(162, 370, 114, 80, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 14 })}
        ${tag(172, 380, 'STEP 03', { fill: '#F2F2F2', stroke: '#999999', h: 15, size: 7.5, mono: true, rx: 7 })}
        ${K.txt(172, 413, '隐私同意', { size: 12, weight: 700 })}
        ${K.txt(172, 429, 'GDPR · 签名', { size: 8.5, fill: '#777777' })}

        <!-- END node (right, crisp pill + peeking canvas edge) -->
        ${K.rect(314, 294, 66, 68, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 16 })}
        ${K.txt(347, 323, 'END', { size: 9, weight: 700, fill: '#BFBFBF', anchor: 'middle', mono: true })}
        ${K.txt(347, 341, '提交成功', { size: 10.5, weight: 700, fill: '#FFFFFF', anchor: 'middle' })}

        <!-- Floating capsule zoom controls above card deck -->
        ${K.rect(14, 528, 174, 32, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx: 16 })}
        ${K.txt(34, 549, '−', { size: 13, weight: 700, anchor: 'middle' })}
        ${K.txt(68, 548, '100%', { size: 9.5, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(102, 549, '+', { size: 12, weight: 700, anchor: 'middle' })}
        ${K.line(118, 535, 118, 553, { stroke: '#D4D4D4' })}
        ${K.txt(152, 548, '重置', { size: 9.5, fill: '#333333', anchor: 'middle' })}
        ${K.pill(288, 528, 88, 32, 'AI 查死链', false)}

        <!-- Swipeable bottom node detail deck (peeking next card!) -->
        ${K.rect(16, 590, 294, 140, { fill: '#E5E5E5', stroke: 'none', rx: 18 })}
        ${K.rect(14, 588, 294, 140, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 18 })}
        ${tag(28, 602, 'STEP 02 · 当前节点', { dark: true, rx: 9 })}
        ${K.txt(294, 614, '2 / 4', { size: 9, fill: '#777777', anchor: 'end', mono: true })}
        ${K.txt(28, 640, '作品集上传页', { size: 14, weight: 700 })}
        ${K.txt(28, 658, '组别 = 设计 → 隐私同意', { size: 9.5, fill: '#555555' })}
        ${K.btn(28, 676, 126, 36, '改分支条件', 'outline', 18)}
        ${K.btn(164, 676, 130, 36, '进入编辑 →', 'solid', 18)}

        <!-- Peeking next node card clipped at right -->
        ${K.rect(320, 594, 96, 128, { fill: '#F7F7F7', stroke: '#BFBFBF', rx: 16 })}
        ${tag(332, 608, 'STEP 03', { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 8 })}
        ${K.txt(332, 644, '隐私同意', { size: 12, weight: 700, fill: '#555555' })}
        ${K.txt(332, 662, '2 题 · GDPR', { size: 8.5, fill: '#777777' })}
      `;
      const notes = `
        ${K.note('R', 1, 145, ['右上角缩略图', '指示当前视口'], 328, 132)}
        ${K.note('L', 2, 290, ['满幅横向流向', '贝塞尔分流线'], 136, 260)}
        ${K.note('L', 3, 540, ['拇指区缩放条', '一键重置居中'], 82, 544)}
        ${K.note('R', 4, 650, ['底卡横滑切换', '右缘露边提示'], 328, 656, { ring: [14, 588, 294, 140] })}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W25 步骤流转图谱 方案B' });
    },

    C(uid) {
      const body = `
        ${K.chromeC({
          back: true,
          title: 'LOGIC MAP',
          meta: '4 NODES',
          right: '规则表',
          rail: ['编辑', '逻辑规则', '流转图谱', '设置'],
          railActive: 2,
          miniItems: ['搜索', '100%', '重置', '导出', '预览'],
          miniActive: 1,
        })}
        <!-- Top hairline metrics + zoom strip -->
        ${K.rect(0, 118, 390, 34, { fill: '#F4F4F4', stroke: 'none' })}
        ${K.txt(12, 139, 'NODES 04 · EDGES 04 · DEPTH 03', { size: 8.5, weight: 600, fill: '#333333', mono: true })}
        ${K.rect(240, 124, 138, 22, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 0.9, rx: 2 })}
        ${K.txt(256, 139, '−', { size: 11, weight: 700, anchor: 'middle', mono: true })}
        ${K.line(270, 124, 270, 146, { stroke: '#D4D4D4' })}
        ${K.txt(296, 139, '100%', { size: 8.5, weight: 700, anchor: 'middle', mono: true })}
        ${K.line(322, 124, 322, 146, { stroke: '#D4D4D4' })}
        ${K.txt(335, 139, '+', { size: 10.5, weight: 700, anchor: 'middle', mono: true })}
        ${K.line(348, 124, 348, 146, { stroke: '#D4D4D4' })}
        ${K.txt(363, 138, '重置', { size: 7.5, fill: '#333333', anchor: 'middle' })}
        ${K.line(0, 152, 390, 152, { stroke: '#1A1A1A', sw: 1 })}

        <!-- Left depth ruler column -->
        ${K.rect(0, 152, 32, 344, { fill: '#F7F7F7', stroke: 'none' })}
        ${K.line(32, 152, 32, 496, { stroke: '#1A1A1A', sw: 0.9 })}
        ${K.txt(16, 200, 'D0', { size: 8.5, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(16, 294, 'D1', { size: 8.5, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(16, 384, 'D2', { size: 8.5, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(16, 464, 'END', { size: 7.5, weight: 700, anchor: 'middle', mono: true })}
        ${K.line(32, 244, 390, 244, { stroke: '#E5E5E5', dash: '3 3' })}
        ${K.line(32, 336, 390, 336, { stroke: '#E5E5E5', dash: '3 3' })}
        ${K.line(32, 426, 390, 426, { stroke: '#E5E5E5', dash: '3 3' })}

        <!-- Strictly 90-degree orthogonal PCB-style traces -->
        ${dagEdge('M170 222 V244 H126 V264', 126, 264, 'down', '设计', 126, 244, { rx: 2, mono: true, lw: 36 })}
        ${dagEdge('M250 222 V244 H298 V352', 298, 352, 'down', '其他', 298, 244, { rx: 2, mono: true, lw: 36, dash: '3 2' })}
        ${dagEdge('M126 318 V380 H216', 216, 380, 'right', '始终', 168, 380, { rx: 2, mono: true, lw: 34, stroke: '#555555' })}
        ${dagEdge('M298 408 V426 H212 V446', 212, 446, 'down', '', 0, 0, { rx: 2 })}

        <!-- Sharp Swiss DAG nodes (rx=2) -->
        ${K.rect(128, 170, 166, 52, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx: 2 })}
        ${K.rect(128, 170, 4, 52, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(140, 187, 'STEP 01', { size: 8, fill: '#777777', mono: true })}
        ${K.txt(284, 187, '4Q', { size: 8, fill: '#555555', anchor: 'end', mono: true })}
        ${K.txt(140, 208, '基本信息', { size: 12, weight: 700 })}

        <!-- STEP 02 selected inverted top strip -->
        ${K.rect(48, 264, 156, 54, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.8, rx: 2 })}
        ${K.rect(48, 264, 156, 17, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(56, 276, 'STEP 02 · ACTIVE', { size: 7.5, weight: 700, fill: '#FFFFFF', mono: true })}
        ${K.txt(196, 276, '3Q', { size: 7.5, fill: '#E5E5E5', anchor: 'end', mono: true })}
        ${K.txt(56, 302, '作品集', { size: 12, weight: 700 })}
        ${K.txt(196, 302, '[编辑]', { size: 8, fill: '#555555', anchor: 'end', mono: true })}

        <!-- STEP 03 -->
        ${K.rect(218, 352, 156, 54, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx: 2 })}
        ${K.rect(218, 352, 4, 54, { fill: '#777777', stroke: 'none' })}
        ${K.txt(230, 369, 'STEP 03', { size: 8, fill: '#777777', mono: true })}
        ${K.txt(364, 369, '2Q', { size: 8, fill: '#555555', anchor: 'end', mono: true })}
        ${K.txt(230, 391, '隐私同意', { size: 12, weight: 700 })}

        <!-- END -->
        ${K.rect(144, 446, 136, 34, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 })}
        ${K.txt(212, 467, 'END / 提交成功', { size: 9.5, weight: 700, fill: '#FFFFFF', anchor: 'middle', mono: true })}

        <!-- Bottom hairline-ruled Inspector & Adjacency Edge Table -->
        ${K.line(0, 496, 390, 496, { stroke: '#1A1A1A', sw: 1.3 })}
        ${K.rect(0, 496, 390, 30, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(14, 515, 'SELECTED: STEP 02 作品集', { size: 9.5, weight: 700, mono: true })}
        ${K.btn(304, 501, 74, 20, '跳转编辑', 'solid', 2)}
        ${K.line(0, 526, 390, 526, { stroke: '#1A1A1A', sw: 0.8 })}

        ${K.rect(0, 526, 390, 22, { fill: '#FAFAFA', stroke: 'none' })}
        ${K.txt(14, 541, 'EDGE', { size: 8, weight: 700, fill: '#777777', mono: true })}
        ${K.txt(116, 541, 'CONDITION', { size: 8, weight: 700, fill: '#777777', mono: true })}
        ${K.txt(376, 541, 'SHARE', { size: 8, weight: 700, fill: '#777777', anchor: 'end', mono: true })}
        ${K.line(0, 548, 390, 548, { stroke: '#D4D4D4' })}

        ${[
          ['S01 → S02', '组别 == 设计', '54%', true],
          ['S01 → S03', '组别 != 设计 (其他)', '46%', false],
          ['S02 → S03', 'ALWAYS (接续)', '100%', true],
          ['S03 → END', 'GDPR == TRUE', '98%', false],
        ]
          .map(([edge, cond, pct, hi], i) => {
            const ry = 548 + i * 38;
            return `${K.rect(0, ry, 390, 38, { fill: hi ? '#F7F7F7' : '#FFFFFF', stroke: 'none' })}
              ${hi ? K.rect(0, ry, 3, 38, { fill: '#1A1A1A', stroke: 'none' }) : ''}
              ${K.txt(14, ry + 23, edge, { size: 9.5, weight: hi ? 700 : 500, mono: true })}
              ${K.txt(116, ry + 23, cond, { size: 9.5, fill: '#333333', mono: true })}
              ${K.txt(376, ry + 23, pct, { size: 9.5, weight: 600, fill: '#1A1A1A', anchor: 'end', mono: true })}
              ${K.line(0, ry + 38, 390, ry + 38, { stroke: '#E5E5E5' })}`;
          })
          .join('')}

        ${K.txt(14, 728, 'PDF · 链接 · 文本', { size: 8.5, fill: '#777777', mono: true })}
        ${K.btn(14, 740, 174, 26, '+ 新建条件边', 'outline', 2)}
        ${K.btn(198, 740, 178, 26, '导出图谱', 'soft', 2)}
      `;
      const notes = `
        ${K.note('R', 1, 140, ['顶栏嵌入缩放', '等宽指标计数'], 302, 135)}
        ${K.note('L', 2, 275, ['左侧深度标尺', '直角正交连线'], 32, 290)}
        ${K.note('L', 3, 560, ['下方邻接边表', '高亮选中出入'], 110, 566, { ring: [0, 526, 390, 174] })}
        ${K.note('R', 4, 690, ['右对齐等宽数', '展示路径占比'], 368, 606)}
      `;
      return K.frame(uid, body, notes, { aria: 'W25 步骤流转图谱 方案C' });
    },
  };

  /* ========================================================================
   * W26 · 端到端加密与隐私 [DEV] — /studio/[id]/security
   * ======================================================================== */
  D.W26 = {
    A(uid) {
      const body = `
        ${K.chromeA({ back: true, title: '加密与隐私', rightBtn: '保存', rightSolid: true, studioTab: 2 })}
        ${tag(120, 62, 'DEV', { dark: true, h: 17, size: 7.5, mono: true, rx: 4, w: 32 })}

        <!-- Centered White-Clay Shield/Key Hero Card -->
        ${K.rect(18, 148, 354, 198, { fill: '#EFEFEF', stroke: 'none', rx: 14 })}
        ${K.rect(16, 145, 354, 198, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 14 })}
        <!-- Corner crop ticks -->
        <line x1="24" y1="153" x2="34" y2="153" stroke="#D4D4D4" stroke-width="0.9"/>
        <line x1="24" y1="153" x2="24" y2="163" stroke="#D4D4D4" stroke-width="0.9"/>
        <line x1="362" y1="335" x2="352" y2="335" stroke="#D4D4D4" stroke-width="0.9"/>
        <line x1="362" y1="335" x2="362" y2="325" stroke="#D4D4D4" stroke-width="0.9"/>
        ${tag(140, 158, 'E2EE · 已启用', { dark: true, rx: 10 })}
        ${shieldClay(193, 222, 34)}
        ${K.txt(193, 286, 'RSA-OAEP + AES-256-GCM', { size: 11.5, weight: 700, anchor: 'middle', mono: true })}
        <!-- Fingerprint box -->
        ${K.rect(38, 300, 310, 30, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 8 })}
        ${K.ico(48, 308, 14, 'key')}
        ${K.txt(68, 319, 'SHA256: 9F4A...C812', { size: 10.5, weight: 600, mono: true })}
        ${K.ico(324, 308, 14, 'copy')}

        <!-- Compact Backup Warning Pill -->
        ${K.rect(16, 360, 358, 38, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1, dash: '5 3', rx: 10 })}
        ${warnTri(28, 371, 15)}
        ${K.txt(49, 383, '私钥仅存本机 · 请及时备份', { size: 10.5, weight: 700 })}

        <!-- Key Actions -->
        ${K.btn(16, 412, 358, 42, '导出私钥 JSON', 'solid', 12)}
        <path d="M348 434 V426.5 M344.5 429.5 L348 426 L351.5 429.5 M342.5 433 V438.5 H353.5 V433" fill="none" stroke="#FFFFFF" stroke-width="1.25" stroke-linecap="round"/>
        ${K.btn(16, 464, 358, 38, '生成新密钥对', 'outline', 12)}

        <!-- Privacy & GDPR Card -->
        ${K.txt(20, 532, '隐私与反垃圾', { size: 11, weight: 700, fill: '#555555' })}
        ${K.rect(16, 542, 358, 180, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}

        ${K.txt(30, 566, '数据保留期', { size: 11.5, weight: 600 })}
        ${K.txt(360, 566, '365 天', { size: 11, weight: 700, anchor: 'end', mono: true })}
        ${K.chipRow(30, 578, ['90 天', '180 天', '365 天', '永久'], 2, 26, 8)}
        ${K.line(30, 616, 360, 616, { stroke: '#E5E5E5' })}

        ${K.listRow(16, 620, 358, 48, '蜜罐反垃圾', '已拦 19', { toggle: true })}
        ${K.listRow(16, 668, 358, 48, 'GDPR 协议版本', '', { right: 'v2026.1', chev: true })}

        <!-- Bottom Quick Link -->
        ${K.rect(16, 748, 358, 42, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 10 })}
        ${K.ico(28, 761, 16, 'lock')}
        ${K.txt(52, 773, '12 份已加密 · 本地解密', { size: 10.5, weight: 500 })}
        ${K.ico(350, 762, 14, 'chev')}
      `;
      const notes = `
        ${K.note('L', 1, 215, ['居中纯白盾牌', '白模密钥主卡'], 158, 222, { ring: [16, 145, 354, 198] })}
        ${K.note('R', 2, 315, ['等宽指纹核验', '一键复制核对'], 348, 315)}
        ${K.note('L', 3, 434, ['虚线警示条', '调起原生分享'], 20, 434)}
        ${K.note('R', 4, 610, ['保留期胶囊组', '与蜜罐开关'], 354, 644)}
      `;
      return K.frame(uid, body, notes, { aria: 'W26 端到端加密与隐私 方案A' });
    },

    B(uid) {
      const body = `
        ${K.chromeB({ back: true, title: 'E2EE 与隐私', statusPill: 'E2EE ON', statusSolid: true, dockMode: 'studio', dockMid: '安全 ⌄' })}
        ${tag(142, 63, 'DEV', { dark: true, h: 17, size: 7.5, mono: true, rx: 4, w: 32 })}

        <!-- Asymmetric 2-col hero: left white-clay shield, right stacked spec tiles -->
        ${K.rect(16, 102, 152, 156, { fill: '#EFEFEF', stroke: 'none', rx: 18 })}
        ${K.rect(14, 100, 152, 156, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 18 })}
        ${shieldClay(90, 174, 34)}

        ${K.rect(178, 100, 198, 72, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(192, 121, '算法套件', { size: 9, fill: '#777777' })}
        ${K.txt(192, 141, 'RSA-OAEP', { size: 12.5, weight: 800, mono: true })}
        ${K.txt(192, 158, '+ AES-256-GCM', { size: 10.5, weight: 600, fill: '#555555', mono: true })}

        ${K.rect(178, 184, 198, 72, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 1.1, rx: 16 })}
        ${K.txt(192, 205, 'FINGERPRINT', { size: 8, fill: '#777777', mono: true })}
        ${K.txt(192, 226, 'SHA256:', { size: 9, fill: '#555555', mono: true })}
        ${K.txt(192, 242, '9F4A...C812', { size: 12, weight: 700, mono: true })}
        ${K.ico(348, 224, 15, 'copy')}

        <!-- Dashed Warning Pill -->
        ${K.rect(14, 270, 362, 36, { fill: '#FFFFFF', stroke: '#1A1A1A', dash: '4 3', rx: 14 })}
        ${warnTri(26, 280, 15)}
        ${K.txt(48, 292, '私钥仅存本机', { size: 10.5, weight: 700 })}

        <!-- 2-Column Privacy Tiles (Thumb-friendly) -->
        ${K.rect(14, 322, 176, 122, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 344, '数据保留期', { size: 10, weight: 600, fill: '#555555' })}
        ${K.txt(28, 384, '365', { size: 30, weight: 800, mono: true })}
        ${K.txt(88, 384, '天', { size: 12, weight: 600, fill: '#555555' })}
        ${K.pill(28, 404, 42, 24, '90', false)}
        ${K.pill(74, 404, 48, 24, '365', true)}
        ${K.pill(126, 404, 48, 24, '永久', false)}

        ${K.rect(200, 322, 176, 122, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(214, 344, '蜜罐反垃圾', { size: 10, weight: 600, fill: '#555555' })}
        ${K.toggle(326, 332, true)}
        ${K.txt(214, 404, '19', { size: 28, weight: 800, mono: true })}
        ${K.txt(252, 404, '已拦', { size: 9.5, fill: '#555555' })}

        <!-- Horizontal swipeable compliance cards (peeking right!) -->
        ${K.rect(14, 462, 256, 92, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 16 })}
        ${K.ico(28, 480, 15, 'lock')}
        ${K.txt(50, 492, '已加密 · 12 份', { size: 11.5, weight: 700 })}
        ${K.txt(28, 512, 'GDPR v2026.1', { size: 9, fill: '#777777', mono: true })}
        ${K.pill(28, 524, 96, 22, '本地解密 →', false)}

        ${K.rect(282, 462, 124, 92, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(296, 492, 'DSAR', { size: 11, weight: 700, mono: true })}
        ${K.txt(296, 512, '导出 / 删除', { size: 8.5, fill: '#777777' })}
        ${K.pill(296, 524, 72, 22, '打开 →', false)}

        <!-- Thumb-zone Bottom Key Action Deck -->
        ${K.rect(14, 594, 362, 126, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 1.2, rx: 20 })}
        ${K.btn(28, 610, 334, 46, '导出私钥 JSON', 'solid', 23)}
        ${K.btn(28, 666, 334, 40, '生成新密钥对', 'outline', 20)}
      `;
      const notes = `
        ${K.note('L', 1, 165, ['非对称双列', '左白模右参数'], 18, 178, { ring: [14, 100, 152, 156] })}
        ${K.note('R', 2, 220, ['指纹独立卡', '点击即复制'], 368, 222)}
        ${K.note('R', 3, 382, ['双格大数字', '保留期与蜜罐'], 372, 382)}
        ${K.note('L', 4, 650, ['高频密钥动作', '下沉拇指热区'], 28, 645, { ring: [14, 594, 362, 126] })}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W26 端到端加密与隐私 方案B' });
    },

    C(uid) {
      const body = `
        ${K.chromeC({
          back: true,
          title: 'SECURITY · E2EE',
          meta: 'ACTIVE',
          right: '保存',
          rightSolid: true,
          rail: ['安全加密', '集成', '投递队列', '设置'],
          railActive: 0,
          miniItems: ['搜索', '导出私钥', '新密钥', 'DSAR', '解密'],
          miniActive: 1,
        })}
        ${tag(164, 59, 'DEV', { dark: true, h: 17, size: 7.5, mono: true, rx: 2, w: 32 })}

        <!-- Editorial Left-text / Right-clay 4:3 header -->
        ${K.txt(16, 144, 'E2EE', { size: 8.5, weight: 700, fill: '#777777', mono: true })}
        ${K.txt(16, 168, '端到端加密', { size: 19, weight: 800 })}
        ${K.txt(16, 188, 'RSA-OAEP + AES-256-GCM', { size: 9.5, weight: 600, fill: '#333333', mono: true })}
        ${tag(16, 200, 'ENABLED', { dark: true, h: 17, size: 7.5, mono: true, rx: 2 })}
        ${tag(78, 200, '12 份密文', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 17, size: 7.5, mono: true, rx: 2 })}

        ${K.rect(272, 128, 104, 92, { fill: '#FFFFFF', stroke: '#999999', rx: 2 })}
        ${shieldClay(324, 174, 26)}
        ${K.line(0, 232, 390, 232, { stroke: '#1A1A1A', sw: 1 })}

        <!-- Compact left-accent warning callout -->
        ${K.rect(14, 244, 362, 32, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 0.9, rx: 2 })}
        ${K.rect(14, 244, 5, 32, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(28, 264, '[WARN] 私钥仅存本机', { size: 9.5, weight: 700, mono: true })}

        <!-- Section 01: Cryptography Key Table -->
        ${K.rect(0, 290, 390, 24, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(14, 306, '01 / KEY MATERIAL', { size: 8, weight: 700, fill: '#333333', mono: true })}
        ${K.line(0, 314, 390, 314, { stroke: '#1A1A1A', sw: 0.8 })}
        ${[
          ['算法套件', 'RSA-OAEP / AES-256-GCM'],
          ['公钥指纹', 'SHA256: 9F4A...C812 [复制]'],
          ['密钥编号', 'k_2612_a9f0 · 2026-11-18'],
          ['密文统计', '12 / 186'],
        ]
          .map(([k, v], i) => {
            const ry = 314 + i * 36;
            return `${K.txt(14, ry + 22, k, { size: 10, fill: '#555555' })}
              ${K.txt(376, ry + 22, v, { size: 9.5, weight: i === 1 ? 700 : 500, fill: '#1A1A1A', anchor: 'end', mono: true })}
              ${K.line(0, ry + 36, 390, ry + 36, { stroke: '#E5E5E5' })}`;
          })
          .join('')}
        ${K.btn(14, 472, 186, 32, '导出私钥 JSON', 'solid', 2)}
        ${K.btn(210, 472, 166, 32, '生成新密钥对', 'outline', 2)}

        <!-- Section 02: Privacy & Anti-Spam Table -->
        ${K.rect(0, 520, 390, 24, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(14, 536, '02 / PRIVACY', { size: 8, weight: 700, fill: '#333333', mono: true })}
        ${K.line(0, 544, 390, 544, { stroke: '#1A1A1A', sw: 0.8 })}

        <!-- GDPR retention row with sharp inline seg -->
        ${K.txt(14, 572, '数据保留期', { size: 10.5, weight: 600 })}
        ${K.txt(376, 572, '365 天', { size: 10, weight: 700, anchor: 'end', mono: true })}
        ${K.seg(14, 582, 362, 28, ['30 天', '90 天', '365 天', '永久'], 2, 2)}
        ${K.line(0, 622, 390, 622, { stroke: '#E5E5E5' })}

        ${K.txt(14, 650, '蜜罐反垃圾', { size: 10.5, weight: 600 })}
        ${K.txt(14, 664, '已拦 19', { size: 8, fill: '#777777', mono: true })}
        ${K.toggle(338, 642, true)}
        ${K.line(0, 676, 390, 676, { stroke: '#E5E5E5' })}

        ${K.txt(14, 704, 'IP 掩码脱敏', { size: 10.5, weight: 500 })}
        ${K.toggle(338, 692, true)}
        ${K.line(0, 722, 390, 722, { stroke: '#E5E5E5' })}

        ${K.txt(14, 750, 'GDPR 协议版本', { size: 10.5, weight: 500 })}
        ${K.txt(376, 750, 'v2026.1', { size: 9.5, fill: '#333333', anchor: 'end', mono: true })}
      `;
      const notes = `
        ${K.note('L', 1, 170, ['左文右图编排', '4:3 锐角白模'], 20, 174)}
        ${K.note('R', 2, 260, ['粗黑左杠警示', '私钥永不上云'], 370, 260)}
        ${K.note('L', 3, 386, ['表格线参数区', '等宽指纹右齐'], 16, 370, { ring: [0, 314, 390, 144] })}
        ${K.note('R', 4, 645, ['锐角保留期与', '蜜罐反垃圾行'], 356, 652)}
      `;
      return K.frame(uid, body, notes, { aria: 'W26 端到端加密与隐私 方案C' });
    },
  };

  /* ========================================================================
   * W27 · 消息通知、机器人与表格 (+ collapsed [DEV] Webhook)
   * ======================================================================== */
  D.W27 = {
    A(uid) {
      const body = `
        ${K.chromeA({ back: true, title: '集成与通知', rightBtn: '保存', rightSolid: true, studioTab: 2 })}

        <!-- IM Group Bots Card (Normal-user priority #1) -->
        ${K.txt(20, 162, '群机器人', { size: 11, weight: 700, fill: '#555555' })}
        ${K.rect(16, 170, 358, 144, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx: 12 })}
        ${K.listRow(16, 170, 358, 48, '企业微信', '招新通知群', { toggle: true })}
        ${K.listRow(16, 218, 358, 48, '飞书', '设计评审群', { toggle: true })}
        ${K.listRow(16, 266, 358, 48, '钉钉', '未配置', { toggle: false })}

        <!-- Email Notification Card (Normal-user priority #2) -->
        ${K.txt(20, 338, '消息通知', { size: 11, weight: 700, fill: '#555555' })}
        ${K.rect(16, 346, 358, 98, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${K.input(30, 358, 330, '', '', { h: 32, value: 'ops@kepler.studio', mono: true, rx: 8, right: '提醒' })}
        ${K.line(30, 400, 360, 400, { stroke: '#E5E5E5' })}
        ${K.txt(30, 426, '自动回执邮件', { size: 11, weight: 600 })}
        ${K.toggle(324, 412, true)}

        <!-- Google Sheets Card (Normal-user priority #3) -->
        ${K.txt(20, 468, 'Google Sheets', { size: 11, weight: 700, fill: '#555555' })}
        ${K.rect(16, 476, 358, 146, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(30, 498, 'Spreadsheet ID', { size: 9, fill: '#777777', mono: true })}
        ${K.toggle(324, 484, true)}
        ${K.rect(30, 508, 330, 28, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 6 })}
        ${K.txt(40, 526, '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs', { size: 9, mono: true, fill: '#262626' })}
        ${K.txt(30, 554, '列映射', { size: 9, fill: '#777777' })}
        ${K.rect(30, 562, 104, 44, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 6 })}
        ${K.txt(82, 580, 'Col A', { size: 8, fill: '#777777', anchor: 'middle', mono: true })}
        ${K.txt(82, 596, '姓名', { size: 10, weight: 600, anchor: 'middle' })}
        ${K.rect(143, 562, 104, 44, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 6 })}
        ${K.txt(195, 580, 'Col B', { size: 8, fill: '#777777', anchor: 'middle', mono: true })}
        ${K.txt(195, 596, '组别', { size: 10, weight: 600, anchor: 'middle' })}
        ${K.rect(256, 562, 104, 44, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 6 })}
        ${K.txt(308, 580, 'Col C', { size: 8, fill: '#777777', anchor: 'middle', mono: true })}
        ${K.txt(308, 596, '总价', { size: 10, weight: 600, anchor: 'middle' })}

        <!-- Collapsed dashed [DEV] Webhook row -->
        ${K.rect(16, 650, 358, 48, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '4 3', rx: 12 })}
        ${tag(28, 665, 'DEV', { fill: '#EFEFEF', stroke: '#BFBFBF', h: 18, size: 7.5, mono: true, rx: 4, w: 34 })}
        ${K.txt(72, 678, 'Webhook (HMAC)', { size: 11, weight: 500, fill: '#555555' })}
        ${K.ico(348, 667, 14, 'chev')}
      `;
      const notes = `
        ${K.note('R', 1, 240, ['企微飞书钉钉', '独立开关置顶'], 354, 240, { ring: [16, 170, 358, 144] })}
        ${K.note('L', 2, 395, ['提醒邮箱与', '自动回执开关'], 16, 395)}
        ${K.note('L', 3, 560, ['表格ID与三列', '自动映射预览'], 16, 560, { ring: [16, 476, 358, 146] })}
        ${K.note('R', 4, 674, ['Webhook 折叠', '开发者模式可见'], 368, 674, { ring: [16, 650, 358, 48] })}
      `;
      return K.frame(uid, body, notes, { aria: 'W27 集成与通知 方案A' });
    },

    B(uid) {
      const body = `
        ${K.chromeB({ back: true, title: '集成与通知', statusPill: '3 已连', dockMode: 'studio', dockMid: '集成 ⌄' })}

        <!-- Horizontal swipeable channel status deck (normal-user priority) -->
        ${K.rect(14, 100, 128, 86, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 16 })}
        ${K.txt(26, 123, 'IM BOTS', { size: 8, fill: '#BFBFBF', mono: true })}
        ${K.txt(26, 146, '群机器人', { size: 12, weight: 700, fill: '#FFFFFF' })}
        ${K.txt(26, 170, '2 / 3 已开启', { size: 8.5, fill: '#E5E5E5' })}

        ${K.rect(152, 100, 124, 86, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(164, 123, 'NOTIFY', { size: 8, fill: '#777777', mono: true })}
        ${K.txt(164, 146, '消息通知', { size: 12, weight: 700 })}
        ${K.txt(164, 170, '自动回执 ON', { size: 8.5, fill: '#555555' })}

        ${K.rect(286, 100, 122, 86, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 16 })}
        ${K.txt(298, 123, 'SHEETS', { size: 8, fill: '#777777', mono: true })}
        ${K.txt(298, 146, 'Google 表格', { size: 12, weight: 700 })}
        ${K.txt(298, 170, '186 行', { size: 8.5, fill: '#555555', mono: true })}

        <!-- Active Focus Card: Group Bots -->
        ${K.rect(16, 206, 362, 166, { fill: '#E5E5E5', stroke: 'none', rx: 18 })}
        ${K.rect(14, 203, 362, 166, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 18 })}
        ${K.txt(28, 229, '群机器人', { size: 13, weight: 700 })}
        ${tag(92, 216, '2 / 3', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 17, size: 7.5, mono: true, rx: 8.5 })}
        ${K.line(28, 242, 362, 242, { stroke: '#E5E5E5' })}
        ${K.txt(28, 267, '企业微信', { size: 11, weight: 600 })}
        ${K.txt(116, 267, '招新通知群', { size: 9.5, fill: '#666666' })}
        ${K.toggle(326, 253, true)}
        ${K.line(28, 282, 362, 282, { stroke: '#EFEFEF' })}
        ${K.txt(28, 307, '飞书', { size: 11, weight: 600 })}
        ${K.txt(116, 307, '设计评审群', { size: 9.5, fill: '#666666' })}
        ${K.toggle(326, 293, true)}
        ${K.line(28, 322, 362, 322, { stroke: '#EFEFEF' })}
        ${K.txt(28, 347, '钉钉', { size: 11, fill: '#777777' })}
        ${K.txt(116, 347, '未配置', { size: 9.5, fill: '#999999' })}
        ${K.toggle(326, 333, false)}

        <!-- Message / Email Notification Card -->
        ${K.rect(14, 388, 362, 98, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 412, '消息通知', { size: 11.5, weight: 700 })}
        ${K.rect(112, 396, 250, 28, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 8 })}
        ${K.txt(122, 414, 'ops@kepler.studio', { size: 9.5, mono: true })}
        ${K.line(28, 438, 362, 438, { stroke: '#E5E5E5' })}
        ${K.txt(28, 464, '自动回执邮件', { size: 10.5, weight: 600 })}
        ${K.toggle(326, 450, true)}

        <!-- Google Sheets Card -->
        ${K.rect(14, 502, 362, 136, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 18 })}
        ${K.txt(28, 526, 'Google Sheets', { size: 12, weight: 700 })}
        ${tag(126, 513, '同步中', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 17, size: 7.5, rx: 8 })}
        ${K.toggle(326, 512, true)}
        ${K.txt(28, 550, '1BxiMVs0XRA5nFMdKvBd...ptlbs', { size: 9, fill: '#555555', mono: true })}
        ${K.line(28, 564, 362, 564, { stroke: '#E5E5E5' })}
        ${K.txt(28, 583, '列映射', { size: 8.5, fill: '#777777' })}
        ${K.pill(28, 593, 76, 28, 'A · 姓名', true)}
        ${K.pill(110, 593, 76, 28, 'B · 邮箱', false)}
        ${K.pill(192, 593, 76, 28, 'C · 组别', false)}
        ${K.pill(274, 593, 82, 28, 'D · 总价', false)}

        <!-- Collapsed dashed [DEV] Webhook row -->
        ${K.rect(14, 660, 362, 48, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '4 3', rx: 14 })}
        ${tag(28, 675, 'DEV', { fill: '#EFEFEF', stroke: '#BFBFBF', h: 18, size: 7.5, mono: true, rx: 4, w: 34 })}
        ${K.txt(72, 688, 'Webhook (HMAC)', { size: 10.5, weight: 500, fill: '#555555' })}
        ${K.ico(348, 677, 14, 'chev')}
      `;
      const notes = `
        ${K.note('R', 1, 145, ['顶部通道横滑', '常用通知优先'], 310, 142)}
        ${K.note('L', 2, 286, ['群机器人主卡', '企微飞书钉钉'], 18, 286, { ring: [14, 203, 362, 166] })}
        ${K.note('L', 3, 570, ['表格ID与胶囊', '快速核对列序'], 18, 570)}
        ${K.note('R', 4, 684, ['Webhook 折叠', '开发者模式可见'], 368, 684, { ring: [14, 660, 362, 48] })}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W27 集成与通知 方案B' });
    },

    C(uid) {
      const body = `
        ${K.chromeC({
          back: true,
          title: 'INTEGRATIONS',
          meta: '3 ACTIVE',
          right: '保存',
          rightSolid: true,
          rail: ['编辑', '逻辑', '集成', '数据'],
          railActive: 2,
          miniItems: ['搜索', '+ 机器人', '通知', '表格', '保存'],
          miniActive: 1,
        })}

        <!-- 01 Group Bots Matrix -->
        ${K.rect(0, 118, 390, 24, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(14, 134, '01 / 群机器人', { size: 8.5, weight: 700, fill: '#262626', mono: true })}
        ${K.txt(376, 134, '2 / 3 ON', { size: 8, fill: '#555555', anchor: 'end', mono: true })}
        ${K.line(0, 142, 390, 142, { stroke: '#1A1A1A', sw: 0.9 })}
        ${[
          ['企业微信', '招新通知群', true],
          ['飞书', '设计评审群', true],
          ['钉钉', '未配置', false],
        ]
          .map(([name, desc, on], i) => {
            const ry = 142 + i * 42;
            return `${K.txt(14, ry + 25, name, { size: 10.5, weight: 600 })}
              ${K.txt(130, ry + 25, desc, { size: 9.5, fill: on ? '#555555' : '#999999' })}
              ${K.toggle(338, ry + 11, on)}
              ${K.line(0, ry + 42, 390, ry + 42, { stroke: '#E5E5E5' })}`;
          })
          .join('')}

        <!-- 02 Email & Auto-Receipt -->
        ${K.rect(0, 280, 390, 24, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(14, 296, '02 / 消息通知', { size: 8.5, weight: 700, fill: '#262626', mono: true })}
        ${K.line(0, 304, 390, 304, { stroke: '#1A1A1A', sw: 0.9 })}
        ${K.txt(14, 332, '提醒邮箱', { size: 10, fill: '#555555' })}
        ${K.txt(376, 332, 'ops@kepler.studio', { size: 10, weight: 600, anchor: 'end', mono: true })}
        ${K.line(0, 346, 390, 346, { stroke: '#E5E5E5' })}
        ${K.txt(14, 374, '自动回执邮件', { size: 10, weight: 600 })}
        ${K.toggle(338, 360, true)}
        ${K.line(0, 388, 390, 388, { stroke: '#E5E5E5' })}

        <!-- 03 Google Sheets Mapping Table -->
        ${K.rect(0, 404, 390, 24, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(14, 420, '03 / GOOGLE SHEETS', { size: 8, weight: 700, fill: '#262626', mono: true })}
        ${K.txt(376, 420, 'SYNC ON', { size: 8, weight: 700, anchor: 'end', mono: true })}
        ${K.line(0, 428, 390, 428, { stroke: '#1A1A1A', sw: 0.9 })}

        ${K.txt(14, 452, 'SHEET_ID', { size: 8.5, fill: '#777777', mono: true })}
        ${K.txt(376, 452, '1BxiMVs0XRA5nFMd...ptlbs', { size: 9, weight: 600, anchor: 'end', mono: true })}
        ${K.line(0, 464, 390, 464, { stroke: '#D4D4D4' })}

        ${K.rect(0, 464, 390, 22, { fill: '#FAFAFA', stroke: 'none' })}
        ${K.txt(14, 479, 'FIELD', { size: 7.5, weight: 700, fill: '#777777', mono: true })}
        ${K.txt(170, 479, 'COLUMN', { size: 7.5, weight: 700, fill: '#777777', mono: true })}
        ${K.txt(376, 479, 'SAMPLE', { size: 7.5, weight: 700, fill: '#777777', anchor: 'end', mono: true })}
        ${K.line(0, 486, 390, 486, { stroke: '#D4D4D4' })}
        ${[
          ['姓名', 'COL A', '张三'],
          ['组别', 'COL B', '设计组'],
          ['总价', 'COL C', '297'],
          ['回执码', 'COL D', 'TP-2612-6F5DD'],
        ]
          .map(([f, c, s], i) => {
            const ry = 486 + i * 34;
            return `${K.txt(14, ry + 22, f, { size: 9.5 })}
              ${K.txt(170, ry + 22, c, { size: 9, weight: 700, mono: true })}
              ${K.txt(376, ry + 22, s, { size: 9, fill: '#555555', anchor: 'end', mono: true })}
              ${K.line(0, ry + 34, 390, ry + 34, { stroke: '#E5E5E5' })}`;
          })
          .join('')}

        <!-- Collapsed dashed [DEV] Webhook row -->
        ${K.rect(14, 654, 362, 42, { fill: '#FAFAFA', stroke: '#BFBFBF', dash: '3 2.5', rx: 2 })}
        ${tag(26, 666, 'DEV', { fill: '#EFEFEF', stroke: '#BFBFBF', h: 18, size: 7.5, mono: true, rx: 2, w: 34 })}
        ${K.txt(70, 679, 'Webhook (HMAC)', { size: 10, weight: 500, fill: '#555555', mono: true })}
        ${K.ico(350, 668, 14, 'chev')}
      `;
      const notes = `
        ${K.note('L', 1, 200, ['三类群机器人', '置顶紧凑托管'], 14, 200)}
        ${K.note('R', 2, 340, ['提醒邮箱与', '自动回执开关'], 368, 340)}
        ${K.note('L', 3, 520, ['三列字段映射', '含样例值核对'], 14, 520, { ring: [0, 464, 390, 158] })}
        ${K.note('R', 4, 675, ['Webhook 折叠', '开发者模式可见'], 376, 675, { ring: [14, 654, 362, 42] })}
      `;
      return K.frame(uid, body, notes, { aria: 'W27 集成与通知 方案C' });
    },
  };

  /* ========================================================================
   * W28 · Outbox 队列与投递日志 — /studio/[id]/deliveries
   * ======================================================================== */
  D.W28 = {
    A(uid) {
      const body = `
        ${K.chromeA({ back: true, title: 'Outbox 队列', rightBtn: '刷新', studioTab: 2 })}
        ${tag(132, 62, 'DEV', { dark: true, h: 17, size: 7.5, mono: true, rx: 4, w: 32 })}

        <!-- 3 KPI Badges -->
        ${K.rect(16, 146, 112, 66, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(72, 170, '待投递', { size: 9.5, fill: '#777777', anchor: 'middle' })}
        ${K.txt(72, 198, '1', { size: 24, weight: 800, anchor: 'middle', mono: true })}

        ${K.rect(139, 146, 112, 66, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 12 })}
        ${K.txt(195, 170, '死信 DLQ', { size: 9.5, fill: '#D4D4D4', anchor: 'middle' })}
        ${K.txt(195, 198, '1', { size: 24, weight: 800, fill: '#FFFFFF', anchor: 'middle', mono: true })}

        ${K.rect(262, 146, 112, 66, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(318, 170, '成功', { size: 9.5, fill: '#777777', anchor: 'middle' })}
        ${K.txt(318, 198, '28', { size: 24, weight: 800, anchor: 'middle', mono: true })}

        <!-- Outbox Retry Queue -->
        ${K.txt(20, 236, 'Outbox 队列 (2)', { size: 11, weight: 700, fill: '#555555' })}

        ${K.rect(16, 246, 358, 56, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${tag(28, 258, '待投递', { fill: '#F2F2F2', stroke: '#999999', h: 17, size: 7.5, rx: 8 })}
        ${K.txt(76, 271, 'evt_9831 · Webhook', { size: 11, weight: 700, mono: true })}
        ${K.txt(28, 291, '2/5 · 30s', { size: 9, fill: '#777777', mono: true })}
        ${K.btn(302, 260, 60, 28, '重试', 'outline', 8)}

        ${K.rect(16, 310, 358, 56, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1.2, rx: 12 })}
        ${tag(28, 322, 'DLQ', { dark: true, h: 17, size: 7.5, mono: true, rx: 8 })}
        ${K.txt(68, 335, 'evt_9824 · DLQ', { size: 11, weight: 700, mono: true })}
        ${K.txt(28, 355, '502 · 5/5', { size: 9, fill: '#555555', mono: true })}
        ${K.btn(302, 324, 60, 28, '重试', 'solid', 8)}

        <!-- Delivery Logs List + Expanded Accordion -->
        ${K.txt(20, 392, '投递日志', { size: 11, weight: 700, fill: '#555555' })}
        ${K.chipRow(90, 376, ['全部', '成功', '失败'], 0, 22, 6)}

        <!-- Log 1: 502 ERR (expanded Payload preview accordion) -->
        ${K.rect(16, 406, 358, 198, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 12 })}
        ${tag(28, 419, '502 ERR · 3012ms', { dark: true, h: 19, size: 8, mono: true, rx: 6 })}
        ${tag(138, 419, 'HMAC 已签', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 19, size: 7.5, rx: 6 })}
        ${K.btn(274, 416, 88, 25, '重放 Replay', 'outline', 7)}
        ${K.txt(28, 456, 'POST https://api.studio.com/hook', { size: 9.5, fill: '#333333', mono: true })}
        ${K.txt(28, 471, '14:28:11 · sub_2438 · 收起 Payload ▲', { size: 8.5, fill: '#777777', mono: true })}
        <!-- Payload preview accordion body -->
        ${K.rect(28, 480, 334, 112, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 8 })}
        ${K.wrapTxt(
          38,
          498,
          [
            '{',
            '  "event": "submission.created",',
            '  "subId": "sub_24389c1a",',
            '  "receipt": "TP-2612-6F5DD",',
            '  "x-signature": "sha256=4a9f...c201",',
            '  "error": "502 Upstream Timeout"',
            '}',
          ],
          { size: 8.5, fill: '#262626', mono: true, lh: 14 }
        )}

        <!-- Log 2: 200 OK -->
        ${K.rect(16, 616, 358, 72, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${tag(28, 629, '200 OK · 142ms', { fill: '#F2F2F2', stroke: '#1A1A1A', h: 19, size: 8, mono: true, rx: 6 })}
        ${tag(128, 629, 'HMAC 已签', { fill: '#FAFAFA', stroke: '#D4D4D4', h: 19, size: 7.5, rx: 6 })}
        ${K.btn(274, 626, 88, 25, '重放 Replay', 'soft', 7)}
        ${K.txt(28, 666, 'Webhook · TP-2612-8A1BC · 14:26:04', { size: 9, fill: '#555555', mono: true })}
        ${K.txt(360, 666, 'Payload ▼', { size: 8.5, fill: '#777777', anchor: 'end', mono: true })}

        <!-- Log 3: 200 OK Bot -->
        ${K.rect(16, 700, 358, 72, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${tag(28, 713, '200 OK · 98ms', { fill: '#F2F2F2', stroke: '#999999', h: 19, size: 8, mono: true, rx: 6 })}
        ${tag(122, 713, '飞书机器人', { fill: '#FAFAFA', stroke: '#D4D4D4', h: 19, size: 7.5, rx: 6 })}
        ${K.btn(274, 710, 88, 25, '重放 Replay', 'soft', 7)}
        ${K.txt(28, 750, '设计评审群 · TP-2612-8A1BC · 14:26:03', { size: 9, fill: '#555555', mono: true })}
        ${K.txt(360, 750, 'Payload ▼', { size: 8.5, fill: '#777777', anchor: 'end', mono: true })}
      `;
      const notes = `
        ${K.note('L', 1, 178, ['三态KPI徽章', '反白强调死信'], 139, 178, { ring: [16, 146, 358, 66] })}
        ${K.note('R', 2, 305, ['Outbox队列行', '支持单条重试'], 362, 338)}
        ${K.note('L', 3, 520, ['手风琴展开', 'JSON载荷预览'], 28, 536, { ring: [28, 480, 334, 112] })}
        ${K.note('R', 4, 645, ['每条日志支持', '一键重放'], 362, 638)}
      `;
      return K.frame(uid, body, notes, { aria: 'W28 Outbox队列与投递日志 方案A' });
    },

    B(uid) {
      const body = `
        ${K.chromeB({ back: true, title: '投递队列', statusPill: 'DLQ 1', statusSolid: true, dockMode: 'studio', dockMid: '日志 ⌄' })}
        ${tag(114, 63, 'DEV', { dark: true, h: 17, size: 7.5, mono: true, rx: 4, w: 32 })}

        <!-- Horizontal Swipeable KPI Status Deck -->
        ${K.rect(14, 100, 110, 74, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(26, 122, '待投递', { size: 9, fill: '#777777' })}
        ${K.txt(26, 156, '1', { size: 26, weight: 800, mono: true })}

        ${K.rect(134, 100, 116, 74, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 16 })}
        ${K.txt(146, 122, '死信 DLQ', { size: 9, fill: '#D4D4D4' })}
        ${K.txt(146, 156, '1', { size: 26, weight: 800, fill: '#FFFFFF', mono: true })}

        ${K.rect(260, 100, 102, 74, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(272, 122, '成功', { size: 9, fill: '#777777' })}
        ${K.txt(272, 156, '28', { size: 26, weight: 800, mono: true })}

        <!-- Peeking 4th KPI tile -->
        ${K.rect(372, 100, 56, 74, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 16 })}
        ${K.txt(382, 122, '率', { size: 9, fill: '#777777' })}

        <!-- Outbox Floating Queue Card -->
        ${K.rect(14, 188, 362, 112, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 1.2, rx: 18 })}
        ${K.txt(28, 211, 'Outbox 待重试队列', { size: 11, weight: 700 })}
        ${K.txt(360, 211, '2 条', { size: 9, fill: '#555555', anchor: 'end', mono: true })}
        ${K.rect(26, 222, 338, 32, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 10 })}
        ${K.txt(36, 242, 'evt_9831 · 待投递 (2/5 · 30s)', { size: 9.5, mono: true })}
        ${K.btn(302, 226, 56, 24, '重试', 'outline', 12)}
        ${K.rect(26, 260, 338, 32, { fill: '#FFFFFF', stroke: '#1A1A1A', rx: 10 })}
        ${K.txt(36, 280, 'evt_9824 · 死信 DLQ (502 ERR)', { size: 9.5, weight: 700, mono: true })}
        ${K.btn(302, 264, 56, 24, '重试', 'solid', 12)}

        <!-- Filter pills -->
        ${K.seg(14, 314, 362, 30, ['全部日志 (30)', '仅失败 (1)', 'HMAC 已签'], 0, 15)}

        <!-- Vertical Timeline Delivery Stream -->
        ${K.line(28, 374, 28, 568, { stroke: '#BFBFBF', sw: 1.4 })}

        ${K.circle(28, 384, 5.5, { fill: '#1A1A1A', stroke: '#1A1A1A' })}
        ${K.rect(44, 358, 332, 62, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 14 })}
        ${tag(56, 369, '502 ERR · 3012ms', { dark: true, h: 18, size: 7.5, mono: true, rx: 9 })}
        ${tag(162, 369, 'HMAC 已签', { fill: '#F2F2F2', stroke: '#BFBFBF', h: 18, size: 7.5, rx: 9 })}
        ${K.btn(282, 367, 84, 24, '重放 Replay', 'outline', 12)}
        ${K.txt(56, 405, '14:28 · Webhook · sub_2438 · 已展开', { size: 8.5, fill: '#555555', mono: true })}

        ${K.circle(28, 456, 5, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4 })}
        ${K.rect(44, 430, 332, 58, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 14 })}
        ${tag(56, 441, '200 OK · 142ms', { fill: '#F4F4F4', stroke: '#999999', h: 18, size: 7.5, mono: true, rx: 9 })}
        ${tag(150, 441, 'HMAC 已签', { fill: '#FAFAFA', stroke: '#D4D4D4', h: 18, size: 7.5, rx: 9 })}
        ${K.btn(282, 439, 84, 24, '重放 Replay', 'soft', 12)}
        ${K.txt(56, 474, '14:26 · Webhook · TP-2612-8A1BC', { size: 8.5, fill: '#777777', mono: true })}

        ${K.circle(28, 526, 5, { fill: '#FFFFFF', stroke: '#999999', sw: 1.4 })}
        ${K.rect(44, 500, 332, 58, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 14 })}
        ${tag(56, 511, '200 OK · 98ms', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 18, size: 7.5, mono: true, rx: 9 })}
        ${tag(144, 511, '企微机器人', { fill: '#FAFAFA', stroke: '#D4D4D4', h: 18, size: 7.5, rx: 9 })}
        ${K.btn(282, 509, 84, 24, '重放 Replay', 'soft', 12)}
        ${K.txt(56, 544, '14:21 · 招新群 · TP-2612-4D9EE', { size: 8.5, fill: '#777777', mono: true })}

        <!-- Bottom Thumb-zone Pinned Payload Drawer -->
        ${K.rect(16, 578, 362, 152, { fill: '#E5E5E5', stroke: 'none', rx: 18 })}
        ${K.rect(14, 575, 362, 152, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 18 })}
        ${K.txt(28, 598, 'Payload 预览 · evt_9824 (502)', { size: 10, weight: 700, mono: true })}
        ${K.txt(360, 598, '收起 ⌄', { size: 9, fill: '#555555', anchor: 'end' })}
        ${K.rect(26, 608, 338, 72, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 10 })}
        ${K.wrapTxt(
          36,
          625,
          [
            '{"event":"submission.created",',
            ' "subId":"sub_2438","sig":"hmac=4a9f...",',
            ' "resp":"502 Bad Gateway (3012ms)"}',
          ],
          { size: 8.5, fill: '#262626', mono: true, lh: 16 }
        )}
        ${K.btn(26, 688, 158, 30, '复制 Payload', 'outline', 15)}
        ${K.btn(194, 688, 170, 30, '立即重放 Replay', 'solid', 15)}
      `;
      const notes = `
        ${K.note('R', 1, 138, ['横滑状态卡组', '第4卡露边'], 356, 138)}
        ${K.note('L', 2, 248, ['聚合异常队列', '单手快速重试'], 22, 248)}
        ${K.note('L', 3, 445, ['时间轴串联', '日志成功/失败'], 28, 456)}
        ${K.note('R', 4, 645, ['载荷抽屉停靠', '底部拇指区'], 368, 650, { ring: [14, 575, 362, 152] })}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W28 Outbox队列与投递日志 方案B' });
    },

    C(uid) {
      const body = `
        ${K.chromeC({
          back: true,
          title: 'OUTBOX & LOGS',
          meta: 'DLQ:1',
          right: '全重试',
          rail: ['安全加密', '集成', '投递队列', '设置'],
          railActive: 2,
          miniItems: ['搜索', '重试DLQ', 'Replay', '筛选', '导出'],
          miniActive: 2,
        })}
        ${tag(154, 59, 'DEV', { dark: true, h: 17, size: 7.5, mono: true, rx: 2, w: 32 })}

        <!-- Dense 4-col hairline KPI ticker -->
        ${K.rect(0, 118, 390, 48, { fill: '#FFFFFF', stroke: 'none' })}
        ${[
          ['待投递', '1', false],
          ['死信 DLQ', '1', true],
          ['成功', '28', false],
          ['P95 耗时', '142ms', false],
        ]
          .map(([lbl, val, inv], i) => {
            const cw = 390 / 4;
            const cx = i * cw;
            return `${inv ? K.rect(cx, 118, cw, 48, { fill: '#1A1A1A', stroke: 'none' }) : ''}
              ${i > 0 ? K.line(cx, 118, cx, 166, { stroke: '#D4D4D4' }) : ''}
              ${K.txt(cx + 10, 135, lbl, { size: 8, fill: inv ? '#D4D4D4' : '#777777' })}
              ${K.txt(cx + 10, 156, val, { size: 15, weight: 800, fill: inv ? '#FFFFFF' : '#1A1A1A', mono: true })}`;
          })
          .join('')}
        ${K.line(0, 166, 390, 166, { stroke: '#1A1A1A', sw: 1 })}

        <!-- OUTBOX TABLE -->
        ${K.rect(0, 166, 390, 22, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(12, 181, 'OUTBOX QUEUE (2) · EVENT / STATE / TRY', { size: 7.5, weight: 700, fill: '#333333', mono: true })}
        ${K.line(0, 188, 390, 188, { stroke: '#D4D4D4' })}

        ${K.txt(12, 211, 'evt_9831', { size: 9.5, weight: 600, mono: true })}
        ${tag(92, 198, 'WAIT', { fill: '#F4F4F4', stroke: '#999999', h: 16, size: 7, mono: true, rx: 2 })}
        ${K.txt(148, 211, '2/5 · 30s', { size: 8.5, fill: '#555555', mono: true })}
        ${K.btn(322, 195, 56, 22, '重试', 'outline', 2)}
        ${K.line(0, 224, 390, 224, { stroke: '#E5E5E5' })}

        ${K.rect(0, 224, 390, 36, { fill: '#FAFAFA', stroke: 'none' })}
        ${K.rect(0, 224, 3, 36, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(12, 247, 'evt_9824', { size: 9.5, weight: 700, mono: true })}
        ${tag(92, 234, 'DLQ', { dark: true, h: 16, size: 7, mono: true, rx: 2 })}
        ${K.txt(148, 247, '5/5 · 502', { size: 8.5, fill: '#1A1A1A', mono: true })}
        ${K.btn(322, 231, 56, 22, '重试', 'solid', 2)}
        ${K.line(0, 260, 390, 260, { stroke: '#1A1A1A', sw: 1 })}

        <!-- DELIVERY LOGS TABLE -->
        ${K.rect(0, 260, 390, 24, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(12, 276, 'TIME', { size: 7.5, weight: 700, fill: '#555555', mono: true })}
        ${K.txt(66, 276, 'STATUS', { size: 7.5, weight: 700, fill: '#555555', mono: true })}
        ${K.txt(138, 276, 'LAT', { size: 7.5, weight: 700, fill: '#555555', mono: true })}
        ${K.txt(198, 276, 'SIG', { size: 7.5, weight: 700, fill: '#555555', mono: true })}
        ${K.txt(376, 276, 'ACTION', { size: 7.5, weight: 700, fill: '#555555', anchor: 'end', mono: true })}
        ${K.line(0, 284, 390, 284, { stroke: '#1A1A1A', sw: 0.8 })}

        <!-- Row 1 expanded -->
        ${K.rect(0, 284, 390, 38, { fill: '#EFEFEF', stroke: 'none' })}
        ${K.rect(0, 284, 3, 178, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(12, 307, '14:28', { size: 9, weight: 700, mono: true })}
        ${tag(60, 294, '502 ERR', { dark: true, h: 17, size: 7, mono: true, rx: 2 })}
        ${K.txt(138, 307, '3012ms', { size: 8.5, weight: 700, mono: true })}
        ${K.txt(198, 307, 'HMAC 已签', { size: 8, fill: '#262626' })}
        ${K.btn(304, 291, 74, 22, '重放 Replay', 'solid', 2)}

        <!-- Inline numbered Payload Accordion -->
        ${K.rect(12, 324, 366, 128, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 0.8, rx: 2 })}
        ${K.rect(12, 324, 24, 128, { fill: '#F4F4F4', stroke: 'none' })}
        ${K.line(36, 324, 36, 452, { stroke: '#D4D4D4' })}
        ${[
          ['01', '{'],
          ['02', '  "event": "submission.created",'],
          ['03', '  "endpoint": "https://api.studio.com/hook",'],
          ['04', '  "subId": "sub_24389c1a",'],
          ['05', '  "receipt": "TP-2612-6F5DD",'],
          ['06', '  "hmac": "sha256=4a9f88e1...c201",'],
          ['07', '  "status": "502 Bad Gateway"'],
          ['08', '}'],
        ]
          .map(([ln, code], idx) => {
            const cy = 340 + idx * 14.5;
            return `${K.txt(24, cy, ln, { size: 7.5, fill: '#999999', anchor: 'middle', mono: true })}
              ${K.txt(44, cy, code, { size: 8, fill: '#1A1A1A', mono: true })}`;
          })
          .join('')}
        ${K.line(0, 462, 390, 462, { stroke: '#1A1A1A', sw: 0.8 })}

        <!-- Dense collapsed rows -->
        ${[
          ['14:26', '200 OK', '142ms', 'HMAC 已签'],
          ['14:21', '200 OK', '98ms', '飞书 BOT'],
          ['14:18', '200 OK', '164ms', 'HMAC 已签'],
          ['14:12', '200 OK', '121ms', 'HMAC 已签'],
          ['13:59', '200 OK', '88ms', '企微 BOT'],
          ['13:42', '200 OK', '156ms', 'HMAC 已签'],
          ['13:18', '200 OK', '134ms', 'HMAC 已签'],
        ]
          .map(([tm, code, lat, sig], i) => {
            const ry = 462 + i * 42;
            return `${K.txt(12, ry + 25, tm, { size: 9, fill: '#555555', mono: true })}
              ${tag(60, ry + 13, code, { fill: '#F4F4F4', stroke: '#999999', h: 17, size: 7, mono: true, rx: 2 })}
              ${K.txt(138, ry + 25, lat, { size: 8.5, fill: '#333333', mono: true })}
              ${K.txt(198, ry + 25, sig, { size: 8, fill: '#555555' })}
              ${K.btn(318, ry + 11, 60, 22, 'Replay', 'outline', 2)}
              ${K.line(0, ry + 42, 390, ry + 42, { stroke: '#E5E5E5' })}`;
          })
          .join('')}
      `;
      const notes = `
        ${K.note('L', 1, 145, ['四格等宽指标', '死信反黑标出'], 102, 142)}
        ${K.note('R', 2, 232, ['队列高密度行', '直接触发重试'], 356, 240)}
        ${K.note('L', 3, 390, ['行内带行号', '载荷展开面板'], 12, 388, { ring: [12, 324, 366, 128] })}
        ${K.note('R', 4, 560, ['同屏多条日志', '右齐重放按钮'], 354, 566)}
      `;
      return K.frame(uid, body, notes, { aria: 'W28 Outbox队列与投递日志 方案C' });
    },
  };

  /* ========================================================================
   * W29 · 发布、微信卡片与海报 — Modal: Publish & Poster
   * ======================================================================== */
  D.W29 = {
    A(uid) {
      const sheetBody = `
        ${tag(118, 102, 'v4', { dark: true, h: 18, size: 8.5, mono: true, rx: 9 })}
        <!-- Tabs -->
        ${K.seg(16, 138, 358, 30, ['分享卡片', '分享链接', '版本历史'], 0, 9)}

        <!-- WeChat Square-Card Preview + switch -->
        ${K.txt(18, 190, '微信卡片', { size: 10, weight: 700, fill: '#555555' })}
        ${K.seg(254, 174, 120, 24, ['微信', '宽图'], 0, 12)}

        ${K.rect(16, 204, 358, 92, { fill: '#F7F7F7', stroke: '#BFBFBF', rx: 12 })}
        ${K.rect(28, 214, 240, 72, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 8 })}
        ${tag(38, 222, '招新登记', { fill: '#F2F2F2', stroke: '#999999', h: 15, size: 7, rx: 4 })}
        ${K.txt(38, 251, '开普勒工作室 2026秋季招新', { size: 11, weight: 700 })}
        ${K.txt(38, 267, '报名与作品集投递', { size: 8.5, fill: '#777777' })}
        ${K.txt(38, 280, 'TP Form', { size: 7.5, fill: '#999999', mono: true })}
        <!-- Pure-white clay square thumbnail inside WeChat card -->
        ${K.clayBox(278, 214, 72, 72, '方图', { rx: 8, shape: 'cube' })}

        <!-- Editable Card Fields + Cover Preset Strip -->
        ${K.input(16, 306, 226, '标题', '', { h: 30, value: '开普勒 2026秋季招新', rx: 8 })}
        ${K.input(252, 306, 122, '徽章', '', { h: 30, value: '招新登记', rx: 8 })}
        ${K.input(16, 360, 358, '摘要', '', { h: 28, value: '报名与作品集投递', rx: 8 })}
        ${K.txt(16, 422, '封面', { size: 9.5, weight: 600, fill: '#555555' })}
        ${[0, 1, 2, 3, 4]
          .map((i) => {
            const px = 72 + i * 61;
            const act = i === 0;
            return `${K.rect(px, 408, 53, 30, { fill: act ? '#FFFFFF' : '#F7F7F7', stroke: act ? '#1A1A1A' : '#D4D4D4', sw: act ? 1.6 : 0.9, rx: 6 })}
              ${K.txt(px + 26.5, 426, ['白模', '拱门', '极简', '网格', '相册'][i], { size: 8, fill: act ? '#1A1A1A' : '#777777', anchor: 'middle', weight: act ? 700 : 400 })}`;
          })
          .join('')}

        <!-- QR + 750x1200 Vertical Poster White-Clay Inset -->
        ${K.rect(16, 448, 358, 120, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx: 12 })}
        ${K.clayQr(28, 466, 82)}
        ${posterInset(124, 460, 60, 96)}
        ${K.txt(200, 480, '750×1200 海报', { size: 11, weight: 700 })}
        ${K.btn(200, 496, 160, 28, '生成海报', 'outline', 8)}
        ${K.btn(200, 530, 160, 28, '原生分享', 'solid', 8)}

        <!-- Direct / Short Link Copy (no UTM builder!) -->
        ${K.rect(16, 582, 358, 66, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 10 })}
        ${K.txt(28, 603, '短链', { size: 8.5, fill: '#777777' })}
        ${K.txt(62, 603, 'tp.form/f/kepler26', { size: 9.5, weight: 600, mono: true })}
        ${K.btn(310, 589, 54, 22, '复制', 'solid', 6)}
        ${K.line(28, 616, 362, 616, { stroke: '#E5E5E5' })}
        ${K.txt(28, 636, '直链', { size: 8.5, fill: '#777777' })}
        ${K.txt(62, 636, 'tp.form/f/8f2a9c10', { size: 9.5, fill: '#555555', mono: true })}
        ${K.btn(310, 622, 54, 22, '复制', 'outline', 6)}

        <!-- Compact Version Row -->
        ${K.rect(16, 662, 358, 74, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 10 })}
        ${K.txt(28, 682, '版本历史', { size: 9.5, weight: 700, fill: '#555555' })}
        ${tag(28, 692, 'v4 · 当前线上', { dark: true, h: 30, size: 9, mono: true, rx: 8, w: 106 })}
        ${K.btn(142, 692, 104, 30, 'v3 · 回滚', 'outline', 8)}
        ${K.btn(254, 692, 106, 30, 'v2 · 回滚', 'outline', 8)}

        <!-- Bottom Primary CTA -->
        ${K.btn(16, 750, 358, 44, '发布 v4', 'solid', 12)}
      `;
      const body = `
        ${bgStudioCanvas()}
        ${K.sheet(82, '发布与分享', sheetBody)}
      `;
      const notes = `
        ${K.note('R', 1, 248, ['微信正式方卡', '纯白白模缩略'], 350, 250, { ring: [16, 204, 358, 92] })}
        ${K.note('L', 2, 365, ['内联改标题', '摘要徽章封面'], 16, 365)}
        ${K.note('R', 3, 508, ['QR与750×1200', '竖版海报白模'], 212, 508, { ring: [124, 460, 60, 96] })}
        ${K.note('L', 4, 685, ['短链直链复制', 'v4/v3/v2回滚'], 28, 706)}
      `;
      return K.frame(uid, body, notes, { aria: 'W29 发布微信卡片与海报 方案A' });
    },

    B(uid) {
      const modalBody = `
        ${tag(132, 82, 'v4 · LIVE', { dark: true, h: 17, size: 7.5, mono: true, rx: 8.5 })}
        <!-- Tabs -->
        ${K.seg(24, 118, 342, 28, ['分享卡片', '分享链接', '版本历史'], 0, 14)}

        <!-- 2-Column Visual Studio Preview: WeChat Card + 750x1200 Poster -->
        ${K.rect(24, 156, 214, 156, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 1.1, rx: 14 })}
        ${K.txt(34, 174, '微信卡片', { size: 9, weight: 700 })}
        ${K.seg(138, 161, 90, 20, ['微信', '宽图'], 0, 10)}
        ${K.rect(34, 188, 194, 112, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 10 })}
        ${tag(42, 196, '招新登记', { fill: '#F2F2F2', stroke: '#999999', h: 14, size: 6.5, rx: 4 })}
        ${K.txt(42, 222, '开普勒 2026秋季招新', { size: 10, weight: 700 })}
        ${K.txt(42, 238, '3 分钟完成报名投递', { size: 8, fill: '#777777' })}
        ${K.clayBox(166, 240, 52, 52, '', { rx: 6, shape: 'cube' })}
        ${K.txt(42, 286, 'TP Form', { size: 7.5, fill: '#999999', mono: true })}

        <!-- Tall 750x1200 vertical poster white-clay inset -->
        ${K.rect(248, 156, 118, 156, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 14 })}
        ${posterInset(269, 166, 76, 122)}
        ${K.txt(307, 303, '750×1200 海报', { size: 7.5, fill: '#555555', anchor: 'middle', mono: true })}

        <!-- Editable Title / Summary / Badge + Cover Preset Strip -->
        ${K.input(24, 322, 222, '', '', { h: 30, value: '开普勒 2026秋季招新', rx: 10 })}
        ${K.input(254, 322, 112, '', '', { h: 30, value: '招新登记', rx: 10 })}
        ${K.input(24, 360, 342, '', '', { h: 28, value: '摘要：3 分钟完成报名与作品集投递', rx: 10 })}
        ${[0, 1, 2, 3, 4]
          .map((i) => {
            const px = 24 + i * 70;
            const act = i === 0;
            return `${K.rect(px, 396, 62, 28, { fill: act ? '#1A1A1A' : '#FFFFFF', stroke: act ? '#1A1A1A' : '#BFBFBF', rx: 14 })}
              ${K.txt(px + 31, 414, ['纯白模', '拱门', '极简', '球体', '上传'][i], { size: 8.5, fill: act ? '#FFFFFF' : '#555555', anchor: 'middle', weight: act ? 700 : 400 })}`;
          })
          .join('')}

        <!-- QR + Short & Direct Link (no UTM!) -->
        ${K.rect(24, 436, 342, 102, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 14 })}
        ${K.clayQr(34, 448, 76)}
        ${K.txt(122, 462, '短链', { size: 8.5, fill: '#777777' })}
        ${K.rect(122, 468, 232, 26, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 8 })}
        ${K.txt(130, 485, 'tp.form/f/kepler26', { size: 9.5, weight: 600, mono: true })}
        ${K.btn(302, 471, 48, 20, '复制', 'solid', 6)}
        ${K.rect(122, 500, 232, 26, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 8 })}
        ${K.txt(130, 517, 'tp.form/f/8f2a9c10', { size: 9, fill: '#555555', mono: true })}
        ${K.btn(302, 503, 48, 20, '复制', 'outline', 6)}

        <!-- Version Pills -->
        ${K.txt(24, 560, '版本历史', { size: 9, weight: 700, fill: '#555555' })}
        ${K.pill(24, 570, 106, 30, 'v4 · 当前线上', true)}
        ${K.pill(138, 570, 108, 30, 'v3 · ↩ 回滚', false)}
        ${K.pill(254, 570, 112, 30, 'v2 · ↩ 回滚', false)}

        <!-- Bottom Thumb-zone Action Deck -->
        ${K.line(24, 616, 366, 616, { stroke: '#E5E5E5' })}
        ${K.btn(24, 632, 164, 44, '生成海报', 'outline', 22)}
        ${K.btn(200, 632, 166, 44, '原生分享', 'solid', 22)}
        ${K.btn(24, 686, 342, 34, '✦ AI 优化文案', 'soft', 17)}
        ${K.clayOrb(195, 756, 20)}
      `;
      const body = `
        ${bgStudioCanvas()}
        ${K.floatModal(68, 720, '发布中心', modalBody, { mx: 12 })}
      `;
      const notes = `
        ${K.note('L', 1, 225, ['悬浮卡片弹窗', '微信/宽图切换'], 24, 225)}
        ${K.note('R', 2, 235, ['并排750×1200', '白模海报预览'], 348, 230, { ring: [248, 156, 118, 156] })}
        ${K.note('L', 3, 488, ['QR与短链直链', '单卡紧凑整合'], 34, 488)}
        ${K.note('R', 4, 654, ['双胶囊主按钮', '落于拇指弧区'], 366, 654)}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W29 发布微信卡片与海报 方案B' });
    },

    C(uid) {
      const drawerBody = `
        <!-- Top text rail inside peek drawer -->
        ${K.rect(68, 84, 322, 30, { fill: '#FAFAFA', stroke: 'none' })}
        ${K.txt(116, 103, '分享卡片', { size: 10, weight: 700, anchor: 'middle' })}
        ${K.line(86, 112.5, 146, 112.5, { stroke: '#1A1A1A', sw: 2 })}
        ${K.txt(212, 103, '分享链接', { size: 10, fill: '#777777', anchor: 'middle' })}
        ${K.txt(312, 103, '版本历史', { size: 10, fill: '#777777', anchor: 'middle' })}
        ${K.line(68, 114, 390, 114, { stroke: '#D4D4D4' })}

        <!-- WeChat Square Card Preview -->
        ${K.txt(82, 134, 'WECHAT CARD', { size: 8, weight: 700, fill: '#777777', mono: true })}
        ${K.seg(262, 121, 114, 20, ['微信', '宽图'], 0, 2)}
        ${K.rect(82, 148, 294, 78, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1, rx: 2 })}
        ${tag(92, 158, '招新登记', { fill: '#F2F2F2', stroke: '#999999', h: 15, size: 7, rx: 2 })}
        ${K.txt(92, 187, '开普勒 2026秋季招新', { size: 10.5, weight: 700 })}
        ${K.txt(92, 203, '3 分钟完成报名与作品集投递', { size: 8.5, fill: '#777777' })}
        ${K.clayBox(304, 156, 62, 62, '白模', { rx: 2, shape: 'cube' })}

        <!-- Hairline editable metadata rows -->
        ${K.line(68, 238, 390, 238, { stroke: '#D4D4D4' })}
        ${K.txt(82, 258, '标题', { size: 9, fill: '#777777' })}
        ${K.txt(376, 258, '开普勒 2026秋季招新', { size: 9.5, weight: 600, anchor: 'end' })}
        ${K.line(82, 268, 376, 268, { stroke: '#E5E5E5' })}
        ${K.txt(82, 288, '摘要', { size: 9, fill: '#777777' })}
        ${K.txt(376, 288, '3分钟完成报名与作品集…', { size: 9, fill: '#333333', anchor: 'end' })}
        ${K.line(82, 298, 376, 298, { stroke: '#E5E5E5' })}
        ${K.txt(82, 318, '徽章', { size: 9, fill: '#777777' })}
        ${tag(318, 305, '招新登记', { h: 18, size: 8, rx: 2 })}
        ${K.line(82, 328, 376, 328, { stroke: '#E5E5E5' })}
        ${K.txt(82, 350, '封面', { size: 9, fill: '#777777' })}
        ${[0, 1, 2, 3]
          .map((i) => {
            const cx = 148 + i * 58;
            return `${K.rect(cx, 336, 52, 22, { fill: i === 0 ? '#1A1A1A' : '#FAFAFA', stroke: '#1A1A1A', sw: i === 0 ? 1 : 0.6, rx: 2 })}
              ${K.txt(cx + 26, 350, ['白模', '拱门', '网格', '上传'][i], { size: 8, fill: i === 0 ? '#FFFFFF' : '#555555', anchor: 'middle' })}`;
          })
          .join('')}
        ${K.line(68, 368, 390, 368, { stroke: '#1A1A1A', sw: 0.8 })}

        <!-- QR + 750x1200 Vertical Poster -->
        ${K.clayQr(82, 382, 74)}
        ${posterInset(168, 380, 52, 84)}
        ${K.txt(234, 400, '750×1200 海报', { size: 8.5, weight: 700, mono: true })}
        ${K.btn(234, 415, 142, 23, '生成海报', 'outline', 2)}
        ${K.btn(234, 444, 142, 23, '原生分享', 'solid', 2)}
        ${K.line(68, 480, 390, 480, { stroke: '#1A1A1A', sw: 0.8 })}

        <!-- Short & Direct Link Table (no UTM!) -->
        ${K.txt(82, 502, '短链', { size: 8.5, fill: '#777777' })}
        ${K.txt(312, 502, 'tp.form/f/kepler26', { size: 9, weight: 600, anchor: 'end', mono: true })}
        ${K.btn(322, 488, 54, 21, '复制', 'outline', 2)}
        ${K.line(82, 514, 376, 514, { stroke: '#E5E5E5' })}
        ${K.txt(82, 536, '直链', { size: 8.5, fill: '#777777' })}
        ${K.txt(312, 536, 'tp.form/f/8f2a9c10', { size: 8.5, fill: '#555555', anchor: 'end', mono: true })}
        ${K.btn(322, 522, 54, 21, '复制', 'outline', 2)}
        ${K.line(68, 550, 390, 550, { stroke: '#1A1A1A', sw: 0.8 })}

        <!-- Version History Table -->
        ${K.rect(68, 550, 322, 22, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(82, 565, 'VERSIONS · PUBLISH HISTORY', { size: 7.5, weight: 700, fill: '#555555', mono: true })}
        ${[
          ['v4', '今日 14:20', '当前', true],
          ['v3', '昨日 19:05', '回滚', false],
          ['v2', '11-28 11:40', '回滚', false],
        ]
          .map(([v, dt, act, cur], i) => {
            const ry = 572 + i * 38;
            return `${K.rect(68, ry, 322, 38, { fill: cur ? '#F7F7F7' : '#FFFFFF', stroke: 'none' })}
              ${K.txt(82, ry + 23, v, { size: 10, weight: 700, mono: true })}
              ${K.txt(126, ry + 23, dt, { size: 9, fill: '#555555', mono: true })}
              ${cur ? tag(322, ry + 10, 'LIVE', { dark: true, h: 18, size: 7.5, mono: true, rx: 2, w: 54 }) : K.btn(322, ry + 9, 54, 20, act, 'outline', 2)}
              ${K.line(68, ry + 38, 390, ry + 38, { stroke: '#E5E5E5' })}`;
          })
          .join('')}

        <!-- Pinned Drawer Footer -->
        ${K.line(68, 756, 390, 756, { stroke: '#1A1A1A', sw: 1 })}
        ${K.btn(82, 768, 294, 34, '发布并同步卡片 (v4)', 'solid', 2)}
      `;
      const body = `
        ${bgStudioCanvas()}
        ${K.peekDrawer('PUBLISH · v4', drawerBody, { dx: 68, right: 'LIVE' })}
      `;
      const notes = `
        ${K.note('L', 1, 260, ['保留18%左画布', '侧滑露边对照'], 34, 260, { ring: [0, 44, 68, 790] })}
        ${K.note('R', 2, 185, ['微信方图预览', '含白模缩略块'], 366, 185)}
        ${K.note('R', 3, 425, ['二维码与海报', '等比缩略导出'], 220, 425)}
        ${K.note('R', 4, 625, ['v4/v3/v2表格', '一行直达回滚'], 354, 628)}
      `;
      return K.frame(uid, body, notes, { aria: 'W29 发布微信卡片与海报 方案C' });
    },
  };

  /* ========================================================================
   * W30 · 数据汇总与 AI 洞察 — /studio/[id]/analytics
   * ======================================================================== */
  D.W30 = {
    A(uid) {
      const body = `
        ${K.chromeA({ back: true, title: '数据汇总', rightBtn: '答卷', studioTab: 3 })}

        <!-- Range Selector -->
        ${K.seg(16, 142, 358, 28, ['7天', '30天', '全部'], 1, 9)}

        <!-- Antigravity AI Insight Card (crisp pills & bar, no verbose prose) -->
        ${K.rect(16, 180, 358, 126, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.35, rx: 12 })}
        ${K.clayOrb(38, 204, 13)}
        ${K.txt(58, 208, 'AI 洞察', { size: 11.5, weight: 700 })}
        ${tag(112, 195, 'Antigravity · gemini-4-neon', { dark: true, h: 16, size: 7, mono: true, rx: 8 })}
        ${K.txt(362, 207, '48 份', { size: 8.5, fill: '#777777', anchor: 'end', mono: true })}
        ${K.line(28, 224, 362, 224, { stroke: '#E5E5E5' })}
        ${tag(28, 236, '设计组 54%', { fill: '#F4F4F4', stroke: '#1A1A1A', h: 20, size: 8, rx: 10 })}
        ${tag(104, 236, '高峰 20:00', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 20, size: 8, rx: 10 })}
        ${tag(180, 236, '转化 +8%', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 20, size: 8, rx: 10 })}
        ${tag(252, 236, '上传 48s', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 20, size: 8, rx: 10 })}
        ${K.rect(28, 265, 240, 5, { fill: '#1A1A1A', stroke: 'none', rx: 2.5 })}
        ${K.rect(270, 265, 92, 5, { fill: '#D4D4D4', stroke: 'none', rx: 2.5 })}
        ${tag(28, 278, '操作体验 18 正向', { fill: '#FFFFFF', stroke: '#1A1A1A', h: 18, size: 8, rx: 9 })}
        ${tag(126, 278, '题量适中 12 正向', { fill: '#FFFFFF', stroke: '#999999', h: 18, size: 8, rx: 9 })}
        ${tag(224, 278, '上传耗时 7 负向', { fill: '#F2F2F2', stroke: '#999999', dash: '3 2', h: 18, size: 8, rx: 9 })}

        <!-- 5 KPI Tiles (3 + 2) -->
        ${[
          ['访问', '312'],
          ['开始', '240'],
          ['提交', '186'],
        ]
          .map(([lbl, val], i) => {
            const x = 16 + i * 122;
            return `${K.rect(x, 324, 114, 48, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 10 })}
              ${K.txt(x + 12, 341, lbl, { size: 8.5, fill: '#777777' })}
              ${K.txt(x + 12, 362, val, { size: 16.5, weight: 800, mono: true })}`;
          })
          .join('')}
        ${K.rect(16, 380, 174, 44, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 1, rx: 10 })}
        ${K.txt(28, 397, '完成率', { size: 8.5, fill: '#555555' })}
        ${K.txt(178, 412, '60%', { size: 17, weight: 800, anchor: 'end', mono: true })}

        ${K.rect(200, 380, 174, 44, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 10 })}
        ${K.txt(212, 397, '平均耗时', { size: 8.5, fill: '#777777' })}
        ${K.txt(362, 412, '2分14秒', { size: 14.5, weight: 800, anchor: 'end', mono: true })}

        <!-- Daily Trend Bar Chart -->
        ${K.rect(16, 434, 358, 102, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(28, 452, '每日提交趋势', { size: 10, weight: 700 })}
        ${K.txt(360, 452, '峰值 41 · 周六', { size: 8.5, fill: '#777777', anchor: 'end', mono: true })}
        ${K.barChart(26, 456, 338, 76, [18, 24, 21, 33, 29, 41, 20], ['一', '二', '三', '四', '五', '六', '日'])}

        <!-- Step Conversion Funnel + Question Breakdown -->
        ${K.rect(16, 546, 358, 92, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(28, 563, '步骤转化漏斗', { size: 10, weight: 700 })}
        ${K.hbar(28, 568, 334, 'S01 基本信息', 100, '312 · 100%')}
        ${K.hbar(28, 591, 334, 'S02 作品集', 77, '240 · 77%')}
        ${K.hbar(28, 614, 334, 'S03 隐私提交', 60, '186 · 60%')}

        ${K.rect(16, 646, 358, 86, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(28, 663, '题项分布摘要', { size: 10, weight: 700 })}
        ${K.rect(28, 672, 92, 48, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 8 })}
        ${K.txt(74, 689, '评分均值', { size: 8, fill: '#777777', anchor: 'middle' })}
        ${K.txt(74, 710, '4.6/5', { size: 14, weight: 800, anchor: 'middle', mono: true })}
        ${K.rect(128, 672, 80, 48, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 8 })}
        ${K.txt(168, 689, 'NPS', { size: 8, fill: '#D4D4D4', anchor: 'middle', mono: true })}
        ${K.txt(168, 710, '+52', { size: 14.5, weight: 800, fill: '#FFFFFF', anchor: 'middle', mono: true })}
        ${K.hbar(218, 672, 144, '设计', 54, '54%')}
        ${K.hbar(218, 696, 144, '研发/产品', 46, '46%')}

        <!-- Source / Device Stacked Ratio -->
        ${K.rect(16, 742, 358, 64, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 12 })}
        ${K.txt(28, 760, '来源：微信 68% · 直链 22% · 海报 10%', { size: 8.5, fill: '#333333' })}
        ${K.rect(28, 766, 226, 7, { fill: '#1A1A1A', stroke: 'none', rx: 2 })}
        ${K.rect(256, 766, 72, 7, { fill: '#777777', stroke: 'none', rx: 2 })}
        ${K.rect(330, 766, 32, 7, { fill: '#D4D4D4', stroke: 'none', rx: 2 })}
        ${K.txt(28, 792, '设备：手机 84% · 桌面 16%', { size: 8.5, fill: '#555555' })}
        ${K.txt(362, 792, 'iOS 56% / Android 28%', { size: 8, fill: '#777777', anchor: 'end', mono: true })}
      `;
      const notes = `
        ${K.note('R', 1, 240, ['AI答卷洞察卡', '带模型与情感'], 368, 240, { ring: [16, 180, 358, 134] })}
        ${K.note('L', 2, 370, ['5格核心KPI', '3+2均衡排布'], 16, 375)}
        ${K.note('L', 3, 575, ['每日趋势柱图', '接续转化漏斗'], 20, 585)}
        ${K.note('R', 4, 695, ['评分NPS单选', '底部来源占比'], 368, 692)}
      `;
      return K.frame(uid, body, notes, { aria: 'W30 数据汇总与AI洞察 方案A' });
    },

    B(uid) {
      const body = `
        ${K.chromeB({ back: true, title: 'AI 数据洞察', statusPill: '30天 ⌄', dockMode: 'studio', dockMid: '数据 ⌄' })}

        <!-- Range pills row -->
        ${K.pill(14, 98, 52, 24, '7天', false)}
        ${K.pill(72, 98, 56, 24, '30天', true)}
        ${K.pill(134, 98, 52, 24, '全部', false)}
        ${K.pill(296, 98, 80, 24, '重新分析', false)}

        <!-- Floating Hero Antigravity Insight Card (compact pills & bar) -->
        ${K.rect(16, 134, 362, 130, { fill: '#E5E5E5', stroke: 'none', rx: 18 })}
        ${K.rect(14, 131, 362, 130, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 18 })}
        ${K.clayOrb(40, 158, 15)}
        ${tag(64, 144, 'Antigravity · gemini-4-neon', { dark: true, h: 17, size: 7, mono: true, rx: 8.5 })}
        ${K.txt(64, 173, '48 份样本', { size: 8.5, fill: '#666666', mono: true })}
        ${tag(28, 190, '设计组 54%', { fill: '#F4F4F4', stroke: '#1A1A1A', h: 20, size: 8, rx: 10 })}
        ${tag(104, 190, '高峰 20:00', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 20, size: 8, rx: 10 })}
        ${tag(180, 190, '手机 60%', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 20, size: 8, rx: 10 })}
        ${K.rect(28, 219, 240, 5, { fill: '#1A1A1A', stroke: 'none', rx: 2.5 })}
        ${K.rect(270, 219, 92, 5, { fill: '#D4D4D4', stroke: 'none', rx: 2.5 })}
        ${tag(28, 232, '操作体验 18 正向', { fill: '#FFFFFF', stroke: '#1A1A1A', h: 18, size: 8, rx: 9 })}
        ${tag(128, 232, '上传耗时 7 负向', { fill: '#F2F2F2', stroke: '#999999', dash: '3 2', h: 18, size: 8, rx: 9 })}

        <!-- 5 KPI Horizontal Deck (2 compact rows, right edge peeks) -->
        ${[
          ['访问', '312', false],
          ['开始', '240', false],
          ['提交', '186', true],
        ]
          .map(([l, v, dark], i) => {
            const x = 14 + i * 116;
            return `${K.rect(x, 282, 108, 48, { fill: dark ? '#1A1A1A' : '#FFFFFF', stroke: dark ? '#1A1A1A' : '#BFBFBF', rx: 14 })}
              ${K.txt(x + 12, 299, l, { size: 8, fill: dark ? '#D4D4D4' : '#777777' })}
              ${K.txt(x + 12, 320, v, { size: 16, weight: 800, fill: dark ? '#FFFFFF' : '#1A1A1A', mono: true })}`;
          })
          .join('')}
        ${K.rect(362, 282, 48, 48, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 14 })}
        ${K.rect(14, 338, 176, 36, { fill: '#F7F7F7', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(28, 360, '完成率', { size: 9, fill: '#555555' })}
        ${K.txt(176, 361, '60%', { size: 14, weight: 800, anchor: 'end', mono: true })}
        ${K.rect(200, 338, 176, 36, { fill: '#F7F7F7', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(214, 360, '平均耗时', { size: 9, fill: '#555555' })}
        ${K.txt(362, 361, '2分14秒', { size: 12.5, weight: 800, anchor: 'end', mono: true })}

        <!-- Horizontal Swipeable Chart Deck (Trend + Peeking Funnel!) -->
        ${K.rect(14, 386, 250, 144, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 16 })}
        ${K.txt(28, 408, '每日趋势', { size: 11, weight: 700 })}
        ${K.txt(250, 408, '1 / 2', { size: 8, fill: '#777777', anchor: 'end', mono: true })}
        ${K.barChart(22, 416, 234, 106, [18, 24, 21, 33, 29, 41, 20], ['一', '二', '三', '四', '五', '六', '日'])}

        <!-- Peeking Funnel Card -->
        ${K.rect(274, 386, 134, 144, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(288, 408, '步骤漏斗', { size: 11, weight: 700 })}
        ${K.hbar(288, 422, 92, 'S01 访问', 100, '100%')}
        ${K.hbar(288, 456, 92, 'S02 作品', 77, '77%')}
        ${K.hbar(288, 490, 92, 'S03 提交', 60, '60%')}

        <!-- 2-Column Question Breakdown Grid -->
        ${K.rect(14, 544, 176, 108, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 565, '评分与 NPS', { size: 9.5, weight: 700 })}
        ${K.txt(28, 600, '4.6/5', { size: 22, weight: 800, mono: true })}
        ${K.txt(28, 616, '★ ★ ★ ★ ☆', { size: 10, fill: '#333333' })}
        ${tag(118, 578, 'NPS +52', { dark: true, h: 24, size: 8.5, mono: true, rx: 12 })}
        ${K.txt(28, 638, '样本 186 份', { size: 8, fill: '#777777' })}

        ${K.rect(200, 544, 176, 108, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(214, 565, '组别单选分布', { size: 9.5, weight: 700 })}
        ${K.hbar(214, 574, 148, '设计组', 54, '54%')}
        ${K.hbar(214, 600, 148, '研发组', 31, '31%')}
        ${K.hbar(214, 626, 148, '产品组', 15, '15%')}

        <!-- Source / Device Strip -->
        ${K.rect(14, 666, 362, 64, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 16 })}
        ${K.txt(28, 687, '来源', { size: 9, weight: 700 })}
        ${K.txt(362, 687, '微信 68% · 直链 22% · 其他 10%', { size: 8.5, fill: '#333333', anchor: 'end' })}
        ${K.rect(28, 694, 226, 6, { fill: '#1A1A1A', stroke: 'none', rx: 3 })}
        ${K.rect(256, 694, 72, 6, { fill: '#777777', stroke: 'none', rx: 3 })}
        ${K.rect(330, 694, 32, 6, { fill: '#D4D4D4', stroke: 'none', rx: 3 })}
        ${K.txt(28, 718, '设备：手机 84% / 桌面 16%', { size: 8.5, fill: '#555555' })}
      `;
      const notes = `
        ${K.note('L', 1, 195, ['置顶AI洞察卡', '带Orb与情感词'], 18, 195, { ring: [14, 131, 362, 138] })}
        ${K.note('R', 2, 315, ['KPI横滑卡组', '5项全量可见'], 356, 310)}
        ${K.note('R', 3, 465, ['趋势与漏斗', '双图横滑露边'], 300, 456, { ring: [274, 386, 114, 144] })}
        ${K.note('L', 4, 600, ['双列题项卡片', '评分NPS并排'], 18, 600)}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W30 数据汇总与AI洞察 方案B' });
    },

    C(uid) {
      const body = `
        ${K.chromeC({
          back: true,
          title: 'ANALYTICS',
          meta: 'N=186',
          right: '导出',
          rail: ['数据汇总', '答卷明细'],
          railActive: 0,
          miniItems: ['搜索', 'AI 洞察', '30天', '答卷', 'CSV'],
          miniActive: 1,
        })}

        <!-- Range hairline strip -->
        ${K.rect(0, 118, 390, 28, { fill: '#F4F4F4', stroke: 'none' })}
        ${K.txt(12, 136, 'RANGE:', { size: 7.5, weight: 700, fill: '#777777', mono: true })}
        ${tag(52, 123, '7天', { fill: '#FFFFFF', stroke: '#BFBFBF', h: 18, size: 7.5, rx: 2 })}
        ${tag(88, 123, '30天', { dark: true, h: 18, size: 7.5, rx: 2 })}
        ${tag(128, 123, '全部', { fill: '#FFFFFF', stroke: '#BFBFBF', h: 18, size: 7.5, rx: 2 })}
        ${K.txt(376, 136, 'SYNC 14:30', { size: 7.5, fill: '#777777', anchor: 'end', mono: true })}
        ${K.line(0, 146, 390, 146, { stroke: '#1A1A1A', sw: 1 })}

        <!-- 5-Column Dense Swiss KPI Ticker -->
        ${[
          ['访问', '312'],
          ['开始', '240'],
          ['提交', '186'],
          ['完成率', '60%'],
          ['耗时', '2分14秒'],
        ]
          .map(([lbl, val], i) => {
            const cw = 390 / 5;
            const x = i * cw;
            return `${i > 0 ? K.line(x, 146, x, 200, { stroke: '#D4D4D4' }) : ''}
              ${K.txt(x + 7, 164, lbl, { size: 8, fill: '#777777' })}
              ${K.txt(x + 7, 187, val, { size: i === 4 ? 11.5 : 14.5, weight: 800, mono: true })}`;
          })
          .join('')}
        ${K.line(0, 200, 390, 200, { stroke: '#1A1A1A', sw: 1 })}

        <!-- Editorial Antigravity AI Brief (compact pills & sentiment bar) -->
        ${K.rect(12, 212, 366, 98, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 0.9, rx: 2 })}
        ${K.rect(12, 212, 4, 98, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(24, 230, 'ANTIGRAVITY · gemini-4-neon', { size: 8.5, weight: 800, mono: true })}
        ${K.txt(368, 230, 'N=48', { size: 8, fill: '#555555', anchor: 'end', mono: true })}
        ${K.line(24, 237, 368, 237, { stroke: '#D4D4D4' })}
        ${tag(24, 247, '设计 54%', { fill: '#FFFFFF', stroke: '#1A1A1A', h: 18, size: 7.5, rx: 2 })}
        ${tag(84, 247, '高峰 20:00', { fill: '#FFFFFF', stroke: '#999999', h: 18, size: 7.5, rx: 2 })}
        ${tag(154, 247, '上传 48s', { fill: '#FFFFFF', stroke: '#999999', h: 18, size: 7.5, rx: 2 })}
        ${tag(218, 247, '流失 17%', { fill: '#FFFFFF', stroke: '#999999', h: 18, size: 7.5, rx: 2 })}
        ${K.rect(24, 273, 246, 5, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.rect(272, 273, 96, 5, { fill: '#D4D4D4', stroke: 'none' })}
        ${tag(24, 285, '操作体验 18 正向', { dark: true, h: 16, size: 7.5, rx: 2 })}
        ${tag(118, 285, '上传耗时 7 负向', { fill: '#FFFFFF', stroke: '#999999', dash: '2 2', h: 16, size: 7.5, rx: 2 })}
        ${K.txt(368, 297, '刷新', { size: 7.5, fill: '#555555', anchor: 'end', mono: true })}

        <!-- Daily Trend Chart -->
        ${K.txt(12, 335, '01 / DAILY SUBMISSIONS', { size: 8, weight: 700, fill: '#333333', mono: true })}
        ${K.txt(376, 335, 'PEAK 41 (SAT)', { size: 8, fill: '#777777', anchor: 'end', mono: true })}
        ${K.rect(12, 342, 366, 94, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 2 })}
        ${K.barChart(20, 348, 350, 84, [18, 24, 21, 33, 29, 41, 20], ['M', 'T', 'W', 'T', 'F', 'S', 'S'])}

        <!-- Split 2-Col Swiss Data Grid: Funnel | Breakdown -->
        ${K.line(0, 448, 390, 448, { stroke: '#1A1A1A', sw: 0.9 })}
        ${K.line(195, 448, 195, 622, { stroke: '#D4D4D4' })}

        ${K.txt(12, 468, '02 / FUNNEL', { size: 8, weight: 700, mono: true })}
        ${K.hbar(12, 478, 170, 'S01 基本信息', 100, '312')}
        ${K.hbar(12, 514, 170, 'S02 作品集', 77, '240')}
        ${K.hbar(12, 550, 170, 'S03 隐私提交', 60, '186')}
        ${K.txt(12, 604, 'DROP: -40% TOTAL', { size: 7.5, fill: '#777777', mono: true })}

        ${K.txt(208, 468, '03 / QUESTIONS', { size: 8, weight: 700, mono: true })}
        ${K.txt(208, 492, '评分', { size: 8.5, fill: '#777777' })}
        ${K.txt(284, 492, '4.6/5', { size: 11, weight: 800, anchor: 'end', mono: true })}
        ${K.txt(302, 492, 'NPS', { size: 8.5, fill: '#777777', mono: true })}
        ${K.txt(376, 492, '+52', { size: 11, weight: 800, anchor: 'end', mono: true })}
        ${K.line(208, 502, 376, 502, { stroke: '#E5E5E5' })}
        ${K.hbar(208, 510, 168, '设计组', 54, '54%')}
        ${K.hbar(208, 542, 168, '研发组', 31, '31%')}
        ${K.hbar(208, 574, 168, '产品组', 15, '15%')}

        <!-- Source / Device Table -->
        ${K.line(0, 622, 390, 622, { stroke: '#1A1A1A', sw: 0.9 })}
        ${K.rect(0, 622, 390, 22, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(12, 637, '04 / 来源与设备', { size: 7.5, weight: 700, mono: true })}
        ${K.txt(250, 637, 'CNT', { size: 7.5, weight: 700, fill: '#777777', anchor: 'end', mono: true })}
        ${K.txt(376, 637, 'SHARE', { size: 7.5, weight: 700, fill: '#777777', anchor: 'end', mono: true })}
        ${[
          ['微信卡片 (WeChat)', '126', '68%'],
          ['短链直达 (Direct)', '41', '22%'],
          ['竖版海报 (Poster)', '19', '10%'],
          ['设备：手机 / 桌面', '156 / 30', '84% / 16%'],
        ]
          .map(([s, c, p], i) => {
            const ry = 644 + i * 31;
            return `${K.txt(12, ry + 20, s, { size: 9 })}
              ${K.txt(250, ry + 20, c, { size: 8.5, fill: '#555555', anchor: 'end', mono: true })}
              ${K.txt(376, ry + 20, p, { size: 8.5, weight: 700, anchor: 'end', mono: true })}
              ${K.line(0, ry + 31, 390, ry + 31, { stroke: '#E5E5E5' })}`;
          })
          .join('')}
      `;
      const notes = `
        ${K.note('L', 1, 172, ['5列等宽KPI带', '一屏全量扫描'], 36, 172, { ring: [0, 146, 390, 54] })}
        ${K.note('R', 2, 260, ['左黑杠AI简报', '情感标签紧排'], 372, 260)}
        ${K.note('L', 3, 520, ['左右双栏网格', '漏斗对照题项'], 18, 520)}
        ${K.note('R', 4, 690, ['来源设备明细', '等宽数字右齐'], 372, 690)}
      `;
      return K.frame(uid, body, notes, { aria: 'W30 数据汇总与AI洞察 方案C' });
    },
  };

  /* ========================================================================
   * W31 · 答卷明细与批量操作 — /studio/[id]/responses
   * ======================================================================== */
  D.W31 = {
    A(uid) {
      const rows = [
        { code: 'TP-2612-6F5DD', name: '张三', status: '已通过', sub: 'zhang@studio.cn · 297 · 14:22', sel: true, enc: false },
        { code: 'TP-2612-8A1BC', name: '周宁', status: '待审核', sub: 'zhou@lab.io · 199 · 13:45', sel: true, enc: false },
        { code: 'TP-2612-4D9EE', name: '林晓', status: '新提交', sub: 'lin@design.io · 199 · 12:18', sel: false, enc: false },
        { code: 'TP-2612-2C7FA', name: '王明', status: '已拒绝', sub: 'wang@dev.cn · 99 · 昨日', sel: false, enc: false },
        { code: 'TP-2612-9K3PQ', name: '陈思', status: '已通过', sub: 'chen@uni.edu · 297 · 昨日', sel: false, enc: false },
      ];
      const body = `
        ${K.chromeA({ back: true, title: '答卷明细', rightBtn: '导出', studioTab: 3 })}

        <!-- Search bar + Column picker -->
        ${K.input(16, 144, 266, '', '邮箱 / 回执码 / 备注', { h: 34, icon: 'search', rx: 10 })}
        ${K.btn(290, 144, 84, 34, '列 (8/11)', 'outline', 10)}

        <!-- Status Filter Pills -->
        ${K.pill(16, 188, 52, 24, '全部', true)}
        ${K.pill(74, 188, 62, 24, '新提交', false)}
        ${K.pill(142, 188, 62, 24, '待审核', false)}
        ${K.pill(210, 188, 62, 24, '已通过', false)}
        ${K.pill(278, 188, 62, 24, '已拒绝', false)}

        <!-- Single-column Multi-select Response Cards -->
        ${rows
          .map((r, i) => {
            const ry = 224 + i * 86;
            const stDark = r.status === '已通过';
            return `${K.rect(16, ry, 358, 76, { fill: r.sel ? '#FAFAFA' : '#FFFFFF', stroke: r.sel ? '#1A1A1A' : '#BFBFBF', sw: r.sel ? 1.5 : 1, rx: 12 })}
              ${K.checkbox(28, ry + 31, '', r.sel)}
              ${K.txt(52, ry + 26, r.code, { size: 9.5, weight: 700, fill: '#555555', mono: true })}
              ${r.enc ? K.ico(52, ry + 34, 13, 'lock') : ''}
              ${K.txt(r.enc ? 69 : 52, ry + 45, r.name, { size: 12.5, weight: 700 })}
              ${K.txt(52, ry + 62, r.sub, { size: 8.5, fill: '#777777', mono: !r.enc })}
              ${tag(296, ry + 18, r.status, { dark: stDark, fill: r.status === '已拒绝' ? '#EFEFEF' : '#F4F4F4', stroke: stDark ? '#1A1A1A' : '#999999', h: 20, size: 8, rx: 10, w: 54 })}
              ${K.ico(354, ry + 46, 13, 'chev')}`;
          })
          .join('')}

        <!-- Pagination -->
        ${K.rect(16, 662, 358, 36, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 10 })}
        ${K.txt(36, 684, '‹ 上一页', { size: 9.5, fill: '#999999' })}
        ${K.txt(195, 684, '1 / 8 页 · 共 186 条', { size: 9.5, weight: 600, anchor: 'middle', mono: true })}
        ${K.txt(354, 684, '下一页 ›', { size: 9.5, weight: 600, anchor: 'end' })}

        <!-- Sticky Bulk Action Bar -->
        ${K.rect(16, 718, 358, 56, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 14 })}
        ${K.txt(32, 750, '已选 2 项', { size: 11.5, weight: 700, fill: '#FFFFFF' })}
        ${K.txt(94, 750, '取消', { size: 9.5, fill: '#BFBFBF' })}
        ${K.rect(182, 731, 86, 30, { fill: '#333333', stroke: '#777777', rx: 9 })}
        ${K.txt(225, 750, '批量删除', { size: 10, weight: 600, fill: '#FFFFFF', anchor: 'middle' })}
        ${K.rect(276, 731, 86, 30, { fill: '#FFFFFF', stroke: '#FFFFFF', rx: 9 })}
        ${K.txt(319, 750, '导出 CSV', { size: 10, weight: 700, fill: '#1A1A1A', anchor: 'middle' })}
      `;
      const notes = `
        ${K.note('R', 1, 160, ['自定义列选择', '控制8/11字段'], 332, 160)}
        ${K.note('L', 2, 265, ['多选框激活态', '粗黑框标已选'], 28, 260, { ring: [16, 224, 358, 162] })}
        ${K.note('R', 3, 350, ['四态审核徽章', '加密解密归DEV'], 323, 338)}
        ${K.note('L', 4, 742, ['底部吸底批量条', '删除与导出CSV'], 32, 746, { ring: [16, 718, 358, 56] })}
      `;
      return K.frame(uid, body, notes, { aria: 'W31 答卷明细与批量操作 方案A' });
    },

    B(uid) {
      const cards = [
        { code: 'TP-2612-6F5DD', name: '张三', status: '已通过', meta: '设计 · 297', sel: true, enc: false },
        { code: 'TP-2612-8A1BC', name: '周宁', status: '待审核', meta: '产品 · 199', sel: true, enc: false },
        { code: 'TP-2612-4D9EE', name: '林晓', status: '新提交', meta: '研发 · 199', sel: false, enc: false },
        { code: 'TP-2612-2C7FA', name: '王明', status: '已拒绝', meta: '运营 · 99', sel: false, enc: false },
        { code: 'TP-2612-9K3PQ', name: '陈思', status: '已通过', meta: '设计 · 297', sel: false, enc: false },
        { code: 'TP-2612-5M2XY', name: '苏禾', status: '新提交', meta: '设计 · 297', sel: false, enc: false },
      ];
      const body = `
        ${K.chromeB({ back: true, title: '答卷明细', statusPill: '186 条', dock: false })}

        <!-- Top Status Filter Strip + Column picker -->
        ${K.pill(14, 98, 46, 24, '全部', true)}
        ${K.pill(65, 98, 56, 24, '新提交', false)}
        ${K.pill(126, 98, 56, 24, '待审核', false)}
        ${K.pill(187, 98, 56, 24, '已通过', false)}
        ${K.pill(248, 98, 52, 24, '已拒绝', false)}
        ${K.pill(306, 98, 70, 24, '列(8/11)', false)}

        <!-- 2-Column Response Card Grid -->
        ${cards
          .map((c, i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const cx = 14 + col * 186;
            const cy = 136 + row * 150;
            const stDark = c.status === '已通过';
            return `${c.sel ? K.rect(cx + 2, cy + 3, 176, 138, { fill: '#E5E5E5', stroke: 'none', rx: 16 }) : ''}
              ${K.rect(cx, cy, 176, 138, { fill: c.sel ? '#FAFAFA' : '#FFFFFF', stroke: c.sel ? '#1A1A1A' : '#BFBFBF', sw: c.sel ? 1.6 : 1, rx: 16 })}
              ${K.checkbox(cx + 12, cy + 12, '', c.sel)}
              ${tag(cx + 114, cy + 10, c.status, { dark: stDark, fill: '#F2F2F2', stroke: stDark ? '#1A1A1A' : '#999999', h: 18, size: 7.5, rx: 9, w: 50 })}
              ${c.enc ? K.ico(cx + 12, cy + 44, 15, 'lock') : ''}
              ${K.txt(cx + (c.enc ? 32 : 12), cy + 57, c.name, { size: 13.5, weight: 700 })}
              ${K.txt(cx + 12, cy + 77, c.code, { size: 8.5, fill: '#555555', mono: true })}
              ${K.line(cx + 12, cy + 92, cx + 164, cy + 92, { stroke: '#E5E5E5' })}
              ${K.txt(cx + 12, cy + 112, c.meta, { size: 9, fill: '#555555' })}
              ${K.txt(cx + 164, cy + 112, '详情 ›', { size: 8.5, fill: '#777777', anchor: 'end' })}`;
          })
          .join('')}

        <!-- Thumb-zone Pagination + Search Bar -->
        ${K.pill(14, 598, 72, 28, '‹ 上页', false)}
        ${K.pill(138, 598, 114, 28, '1 / 8 页', false)}
        ${K.pill(304, 598, 72, 28, '下页 ›', false)}
        ${K.input(14, 638, 362, '', '邮箱 / 回执码 / 备注', { h: 38, icon: 'search', rx: 19 })}

        <!-- Contextual Thumb-Zone Floating Bulk Capsule Dock -->
        ${K.rect(18, 744, 354, 56, { fill: '#D4D4D4', stroke: 'none', rx: 28 })}
        ${K.rect(14, 740, 362, 56, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 28 })}
        ${K.txt(32, 772, '已选 2 项', { size: 10.5, weight: 700, fill: '#FFFFFF' })}
        ${K.rect(100, 753, 74, 30, { fill: '#333333', stroke: '#777777', rx: 15 })}
        ${K.txt(137, 772, '批量删除', { size: 9.5, weight: 600, fill: '#FFFFFF', anchor: 'middle' })}
        ${K.clayOrb(198, 768, 20)}
        ${K.rect(228, 753, 80, 30, { fill: '#FFFFFF', stroke: '#FFFFFF', rx: 15 })}
        ${K.txt(268, 772, '导出 CSV', { size: 9.5, weight: 700, fill: '#1A1A1A', anchor: 'middle' })}
        ${K.txt(342, 772, '完成', { size: 9.5, fill: '#BFBFBF', anchor: 'middle' })}
      `;
      const notes = `
        ${K.note('L', 1, 200, ['2列答卷网格', '多选粗框高亮'], 18, 200, { ring: [14, 136, 362, 138] })}
        ${K.note('R', 2, 230, ['状态胶囊徽章', '加密解密归DEV'], 370, 205)}
        ${K.note('L', 3, 654, ['搜索栏与翻页', '下沉拇指热区'], 18, 656)}
        ${K.note('R', 4, 758, ['底部Dock切换', '为批量操作囊'], 368, 766, { ring: [14, 740, 362, 56] })}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W31 答卷明细与批量操作 方案B' });
    },

    C(uid) {
      const rows = [
        ['6F5DD', '张三', '设计', '297', '已通过', true, false],
        ['8A1BC', '周宁', '产品', '199', '待审核', true, false],
        ['4D9EE', '林晓', '研发', '199', '新提交', false, false],
        ['2C7FA', '王明', '运营', '99', '已拒绝', false, false],
        ['9K3PQ', '陈思', '设计', '297', '已通过', false, false],
        ['5M2XY', '苏禾', '设计', '297', '新提交', false, false],
        ['7H4RN', '赵悦', '产品', '199', '已通过', false, false],
        ['3B8WT', '周杰', '研发', '297', '待审核', false, false],
        ['1P6KL', '吴桐', '设计', '199', '已通过', false, false],
        ['8N5VZ', '郑阳', '研发', '99', '已通过', false, false],
      ];
      const body = `
        ${K.chromeC({
          back: true,
          title: 'RESPONSES',
          meta: '186 ROWS',
          right: '列8/11',
          rail: ['数据汇总', '答卷明细'],
          railActive: 1,
          miniBar: false,
        })}

        <!-- Compact Search + Column Picker -->
        ${K.input(10, 126, 286, '', '邮箱 / 回执码 / 备注', { h: 28, icon: 'search', rx: 2 })}
        ${K.btn(302, 126, 78, 28, '列 (8/11)', 'outline', 2)}

        <!-- Hairline status filter tabs -->
        ${K.rect(0, 162, 390, 26, { fill: '#FAFAFA', stroke: 'none' })}
        ${[
          ['全部 186', true, 10],
          ['新提交 14', false, 78],
          ['待审核 9', false, 150],
          ['已通过 148', false, 218],
          ['已拒绝 15', false, 298],
        ]
          .map(([lbl, act, x]) => `${K.txt(x, 179, lbl, { size: 8.5, weight: act ? 800 : 400, fill: act ? '#1A1A1A' : '#777777', mono: true })}${act ? K.line(x, 186.5, x + 50, 186.5, { stroke: '#1A1A1A', sw: 2 }) : ''}`)
          .join('')}
        ${K.line(0, 188, 390, 188, { stroke: '#1A1A1A', sw: 1 })}

        <!-- Spreadsheet Table Header -->
        ${K.rect(0, 188, 390, 26, { fill: '#EFEFEF', stroke: 'none' })}
        ${K.rect(10, 195, 12, 12, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 2 })}
        ${K.line(13, 201, 19, 201, { stroke: '#FFFFFF', sw: 1.5 })}
        ${K.txt(30, 205, '回执码', { size: 8, weight: 700, mono: true })}
        ${K.txt(118, 205, '姓名', { size: 8, weight: 700 })}
        ${K.txt(214, 205, '组别', { size: 8, weight: 700 })}
        ${K.txt(288, 205, '总价', { size: 8, weight: 700, anchor: 'end', mono: true })}
        ${K.txt(378, 205, '状态 →', { size: 8, weight: 700, anchor: 'end' })}
        ${K.line(0, 214, 390, 214, { stroke: '#1A1A1A', sw: 0.9 })}

        <!-- 10 High-Density Hairline Rows -->
        ${rows
          .map(([code, name, role, total, st, sel, enc], i) => {
            const ry = 214 + i * 48;
            return `${K.rect(0, ry, 390, 48, { fill: sel ? '#F2F2F2' : '#FFFFFF', stroke: 'none' })}
              ${sel ? K.rect(0, ry, 3, 48, { fill: '#1A1A1A', stroke: 'none' }) : ''}
              ${K.checkbox(10, ry + 17, '', sel)}
              ${K.txt(30, ry + 21, 'TP-2612-', { size: 7, fill: '#777777', mono: true })}
              ${K.txt(30, ry + 34, code, { size: 9, weight: 700, mono: true })}
              ${enc ? K.ico(118, ry + 18, 11, 'lock') : ''}
              ${K.txt(enc ? 132 : 118, ry + 28, name, { size: 9.5, weight: sel ? 700 : 500 })}
              ${K.txt(214, ry + 28, role, { size: 9, fill: '#555555' })}
              ${K.txt(288, ry + 28, total, { size: 9.5, weight: 600, anchor: 'end', mono: true })}
              ${tag(322, ry + 15, st, { dark: st === '已通过', fill: '#FFFFFF', stroke: '#999999', h: 18, size: 7.5, rx: 2, w: 56 })}
              ${K.line(0, ry + 48, 390, ry + 48, { stroke: '#E5E5E5' })}`;
          })
          .join('')}

        <!-- Hairline Pagination Row -->
        ${K.line(0, 694, 390, 694, { stroke: '#1A1A1A', sw: 0.8 })}
        ${K.rect(0, 694, 390, 42, { fill: '#FAFAFA', stroke: 'none' })}
        ${K.txt(12, 719, 'SHOW 1–25 / 186', { size: 8.5, fill: '#555555', mono: true })}
        ${K.btn(214, 704, 34, 22, '‹', 'outline', 2)}
        ${K.txt(296, 719, '1 / 8 页', { size: 9, weight: 700, anchor: 'middle', mono: true })}
        ${K.btn(344, 704, 34, 22, '›', 'outline', 2)}

        <!-- Pinned Full-Bleed Sharp Bulk Action Bar -->
        ${K.rect(0, 744, 390, 64, { fill: '#1A1A1A', stroke: '#1A1A1A' })}
        ${K.txt(14, 780, '×  已选 2 项', { size: 10.5, weight: 700, fill: '#FFFFFF', mono: true })}
        ${K.rect(198, 761, 86, 30, { fill: '#262626', stroke: '#999999', rx: 2 })}
        ${K.txt(241, 780, '批量删除', { size: 9.5, weight: 600, fill: '#FFFFFF', anchor: 'middle' })}
        ${K.rect(292, 761, 86, 30, { fill: '#FFFFFF', stroke: '#FFFFFF', rx: 2 })}
        ${K.txt(335, 780, '导出 CSV', { size: 9.5, weight: 700, fill: '#1A1A1A', anchor: 'middle' })}
      `;
      const notes = `
        ${K.note('R', 1, 140, ['列选择器与', '计数状态轨道'], 340, 140)}
        ${K.note('L', 2, 260, ['同屏10行表格', '密度提升60%'], 16, 260, { ring: [0, 214, 390, 96] })}
        ${K.note('R', 3, 470, ['等宽总价右齐', '支持横向滑列'], 288, 470)}
        ${K.note('L', 4, 760, ['通栏锐角黑条', '常驻批量操作'], 30, 774)}
      `;
      return K.frame(uid, body, notes, { aria: 'W31 答卷明细与批量操作 方案C' });
    },
  };

  /* ========================================================================
   * W32 · 答卷详情与审核工作流 — /studio/[id]/responses/[subId]
   * ======================================================================== */
  D.W32 = {
    A(uid) {
      const body = `
        ${K.chromeA({ back: true, title: '答卷详情', rightBtn: '编辑' })}

        <!-- Metadata Card (receipt code only — no raw sub_ UUID) -->
        ${K.rect(16, 106, 358, 82, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx: 12 })}
        ${K.txt(30, 132, 'TP-2612-6F5DD', { size: 15, weight: 800, mono: true })}
        ${tag(296, 117, '已通过', { dark: true, h: 20, size: 8.5, rx: 10, w: 64 })}
        ${K.line(30, 146, 360, 146, { stroke: '#E5E5E5' })}
        ${K.txt(30, 169, '1m 42s', { size: 9, weight: 600, mono: true })}
        ${K.txt(126, 169, '微信 · 手机', { size: 9, fill: '#555555' })}
        ${K.txt(360, 169, '2026-12-06 14:22', { size: 8.5, fill: '#777777', anchor: 'end', mono: true })}

        <!-- Audit Status Pill Row -->
        ${K.rect(16, 200, 358, 58, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(30, 219, '审核状态', { size: 9.5, weight: 700, fill: '#555555' })}
        ${K.pill(30, 226, 76, 24, '新提交', false)}
        ${K.pill(112, 226, 76, 24, '待审核', false)}
        ${K.pill(194, 226, 80, 24, '已通过 ✓', true)}
        ${K.pill(280, 226, 78, 24, '已拒绝', false)}

        <!-- Internal Review Note Textarea + Save -->
        ${K.rect(16, 270, 358, 100, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}
        ${K.txt(30, 290, '审核备注', { size: 9.5, weight: 700, fill: '#555555' })}
        ${K.rect(30, 298, 330, 34, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 8 })}
        ${K.txt(40, 319, '作品集排版规范，建议安排本周一面。', { size: 10, fill: '#1A1A1A' })}
        ${K.txt(30, 352, 'Tyler · 刚刚', { size: 8.5, fill: '#777777' })}
        ${K.btn(274, 338, 86, 24, '保存', 'solid', 7)}

        <!-- Answer Key-Value Rows -->
        ${K.txt(20, 394, '答卷内容', { size: 10.5, weight: 700, fill: '#555555' })}
        ${K.rect(16, 402, 358, 342, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 12 })}

        ${K.txt(30, 424, '姓名', { size: 9, fill: '#777777' })}
        ${K.txt(30, 442, '张三', { size: 12, weight: 700 })}
        ${K.line(30, 452, 360, 452, { stroke: '#E5E5E5' })}

        ${K.txt(30, 472, '组别 / 数量', { size: 9, fill: '#777777' })}
        ${K.txt(30, 490, '设计组 (UI/UX) · 3 份', { size: 11, weight: 500 })}
        ${K.line(30, 500, 360, 500, { stroke: '#E5E5E5' })}

        ${K.txt(30, 520, '总价', { size: 9, fill: '#777777' })}
        ${K.txt(30, 540, '297', { size: 15, weight: 800, mono: true })}
        ${tag(72, 526, '99 × 3', { fill: '#F4F4F4', stroke: '#D4D4D4', h: 17, size: 7.5, mono: true, rx: 6 })}
        ${K.line(30, 552, 360, 552, { stroke: '#E5E5E5' })}

        ${K.txt(30, 572, '附件', { size: 9, fill: '#777777' })}
        ${K.rect(30, 580, 330, 38, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 8 })}
        ${K.ico(40, 591, 15, 'doc')}
        ${K.txt(60, 602, 'resume.pdf', { size: 10.5, weight: 600, mono: true })}
        ${K.txt(144, 602, '2.1 MB', { size: 9, fill: '#777777', mono: true })}
        ${K.btn(296, 587, 56, 24, '下载', 'outline', 6)}
        ${K.line(30, 628, 360, 628, { stroke: '#E5E5E5' })}

        ${K.txt(30, 648, '签名', { size: 9, fill: '#777777' })}
        ${K.sigPad(30, 656, 330, 62)}
        ${K.txt(30, 734, '隐私同意 · v2026.1', { size: 8.5, fill: '#555555' })}

        <!-- Bottom Admin Edit Action -->
        ${K.btn(16, 760, 224, 42, '编辑答卷', 'outline', 12)}
        ${K.btn(248, 760, 126, 42, '下一份 ›', 'solid', 12)}
      `;
      const notes = `
        ${K.note('L', 1, 152, ['元数据汇总卡', '回执耗时来源'], 16, 152)}
        ${K.note('R', 2, 245, ['四态审核胶囊', '即点即更新'], 358, 250, { ring: [16, 212, 358, 58] })}
        ${K.note('L', 3, 340, ['内部备注框', '支持独立保存'], 24, 330)}
        ${K.note('R', 4, 645, ['附件一键下载', '与手写签名预览'], 354, 605)}
      `;
      return K.frame(uid, body, notes, { aria: 'W32 答卷详情与审核工作流 方案A' });
    },

    B(uid) {
      const body = `
        ${K.chromeB({ back: true, title: 'TP-2612-6F5DD', statusPill: '已通过', statusSolid: true, dock: false })}

        <!-- 2x2 Compact Metadata Grid (no raw sub_ UUID) -->
        ${[
          ['提交时间', '12-06 14:22'],
          ['耗时', '1m 42s'],
          ['来源', '微信 · 手机'],
          ['协议', 'v2026.1'],
        ]
          .map(([k, v], i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const x = 14 + col * 186;
            const y = 98 + row * 46;
            return `${K.rect(x, y, 176, 38, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 12 })}
              ${K.txt(x + 12, y + 14, k, { size: 7.5, fill: '#777777', mono: true })}
              ${K.txt(x + 12, y + 30, v, { size: 10, weight: 700, mono: i !== 2 })}`;
          })
          .join('')}

        <!-- Answers Floating Card Deck -->
        ${K.rect(14, 198, 176, 66, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 219, '姓名', { size: 8.5, fill: '#777777' })}
        ${K.txt(28, 244, '张三', { size: 15, weight: 800 })}
        ${K.txt(176, 244, '设计组', { size: 9, fill: '#555555', anchor: 'end' })}

        ${K.rect(200, 198, 176, 66, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 16 })}
        ${K.txt(214, 219, '总价', { size: 8.5, fill: '#D4D4D4' })}
        ${K.txt(214, 246, '297', { size: 20, weight: 800, fill: '#FFFFFF', mono: true })}
        ${K.txt(362, 244, '×3', { size: 9, fill: '#BFBFBF', anchor: 'end', mono: true })}

        <!-- Attachment Card -->
        ${K.rect(14, 276, 362, 56, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.rect(26, 288, 32, 32, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 8 })}
        ${K.ico(34, 296, 16, 'doc')}
        ${K.txt(68, 302, 'resume.pdf', { size: 11, weight: 700, mono: true })}
        ${K.txt(68, 317, '2.1 MB', { size: 8.5, fill: '#777777', mono: true })}
        ${K.btn(296, 290, 68, 28, '下载', 'solid', 14)}

        <!-- Signature Card -->
        ${K.rect(14, 344, 362, 92, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 364, '签名', { size: 9, weight: 600, fill: '#555555' })}
        ${K.sigPad(28, 372, 334, 54)}

        <!-- Internal Note Floating Card -->
        ${K.rect(14, 448, 362, 90, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 468, '审核备注', { size: 9, weight: 700, fill: '#555555' })}
        ${K.rect(28, 476, 240, 48, { fill: '#FFFFFF', stroke: '#D4D4D4', rx: 10 })}
        ${K.wrapTxt(36, 495, ['作品集排版规范，', '建议安排一面。'], { size: 9.5, fill: '#1A1A1A', lh: 15 })}
        ${K.btn(276, 482, 86, 36, '保存', 'outline', 14)}

        <!-- Bottom Thumb-Zone Audit Workflow Panel -->
        ${K.rect(16, 564, 362, 224, { fill: '#E5E5E5', stroke: 'none', rx: 24 })}
        ${K.rect(14, 560, 362, 224, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 24 })}
        ${K.txt(30, 586, '审核状态', { size: 11.5, weight: 700 })}
        ${K.txt(360, 586, '1 / 186', { size: 9, fill: '#777777', anchor: 'end', mono: true })}

        <!-- 2x2 oversized touch audit buttons -->
        ${K.btn(28, 602, 160, 38, '新提交', 'outline', 19)}
        ${K.btn(200, 602, 162, 38, '待审核', 'outline', 19)}
        ${K.btn(28, 650, 160, 40, '✓ 已通过', 'solid', 20)}
        ${K.btn(200, 650, 162, 40, '已拒绝', 'soft', 20)}

        ${K.line(28, 706, 362, 706, { stroke: '#E5E5E5' })}
        ${K.btn(28, 724, 108, 34, '编辑', 'outline', 17)}
        ${K.clayOrb(195, 742, 20)}
        ${K.btn(232, 724, 60, 34, '‹ 上条', 'soft', 17)}
        ${K.btn(298, 724, 64, 34, '下条 ›', 'solid', 17)}
      `;
      const notes = `
        ${K.note('L', 1, 140, ['2×2元数据格', '紧贴顶部展示'], 18, 140)}
        ${K.note('R', 2, 298, ['附件下载与', '手写签名独立卡'], 370, 304)}
        ${K.note('L', 3, 492, ['备注框内联', '右侧一键保存'], 24, 492)}
        ${K.note('R', 4, 645, ['审核状态大键', '沉底拇指批审'], 368, 645, { ring: [14, 554, 362, 238] })}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W32 答卷详情与审核工作流 方案B' });
    },

    C(uid) {
      const drawerBody = `
        <!-- Dense Metadata Spec Block -->
        ${K.rect(68, 84, 322, 66, { fill: '#F7F7F7', stroke: 'none' })}
        ${K.txt(82, 104, 'TP-2612-6F5DD', { size: 12.5, weight: 800, mono: true })}
        ${tag(322, 91, '已通过', { dark: true, h: 17, size: 7.5, rx: 2, w: 54 })}
        ${K.txt(82, 122, '2026-12-06 14:22 · 1m 42s', { size: 8.5, fill: '#555555', mono: true })}
        ${K.txt(82, 138, '微信 · 手机', { size: 8.5, fill: '#555555' })}
        ${K.line(68, 150, 390, 150, { stroke: '#1A1A1A', sw: 0.9 })}

        <!-- 4-cell sharp audit segmented strip -->
        ${K.txt(82, 169, 'AUDIT STATUS', { size: 7.5, weight: 700, fill: '#777777', mono: true })}
        ${K.seg(82, 176, 294, 28, ['新提交', '待审核', '已通过', '已拒绝'], 2, 2)}
        ${K.line(68, 214, 390, 214, { stroke: '#D4D4D4' })}

        <!-- Internal Note -->
        ${K.txt(82, 232, 'INTERNAL NOTE', { size: 7.5, weight: 700, fill: '#777777', mono: true })}
        ${K.rect(82, 239, 294, 42, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 0.8, rx: 2 })}
        ${K.txt(90, 257, '作品集排版规范，建议安排一面。', { size: 9.5 })}
        ${K.txt(90, 273, 'by Tyler · 14:25', { size: 7.5, fill: '#777777', mono: true })}
        ${K.btn(302, 286, 74, 22, '保存备注', 'solid', 2)}
        ${K.line(68, 318, 390, 318, { stroke: '#1A1A1A', sw: 0.9 })}

        <!-- Answers Hairline Key-Value Table -->
        ${K.rect(68, 318, 322, 22, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(82, 333, 'ANSWERS · KEY / VALUE', { size: 7.5, weight: 700, fill: '#333333', mono: true })}
        ${[
          ['01 姓名', '张三', false],
          ['02 邮箱', 'zhang@studio.cn', true],
          ['03 组别', '设计组 (UI/UX)', false],
          ['04 数量', '3', true],
          ['05 总价', '297  [CALC]', true],
        ]
          .map(([k, v, m], i) => {
            const ry = 340 + i * 38;
            return `${K.txt(82, ry + 23, k, { size: 9, fill: '#555555', mono: true })}
              ${K.txt(376, ry + 23, v, { size: 10, weight: i === 4 || i === 0 ? 700 : 500, anchor: 'end', mono: m })}
              ${K.line(82, ry + 38, 376, ry + 38, { stroke: '#E5E5E5' })}`;
          })
          .join('')}

        <!-- File Row -->
        ${K.txt(82, 550, '06 附件', { size: 9, fill: '#555555', mono: true })}
        ${K.rect(144, 534, 174, 26, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 2 })}
        ${K.txt(152, 550, 'resume.pdf · 2.1 MB', { size: 8.5, weight: 600, mono: true })}
        ${K.btn(324, 534, 52, 26, '下载', 'outline', 2)}
        ${K.line(82, 568, 376, 568, { stroke: '#E5E5E5' })}

        <!-- Signature Preview -->
        ${K.txt(82, 588, '07 手写签名', { size: 9, fill: '#555555', mono: true })}
        ${K.sigPad(82, 596, 294, 62)}

        ${K.txt(82, 682, '08 GDPR', { size: 9, fill: '#555555', mono: true })}
        ${K.txt(376, 682, 'SIGNED · v2026.1', { size: 8.5, weight: 600, anchor: 'end', mono: true })}
        ${K.line(68, 698, 390, 698, { stroke: '#E5E5E5' })}

        <!-- Bottom Pinned Drawer Strip -->
        ${K.line(68, 756, 390, 756, { stroke: '#1A1A1A', sw: 1 })}
        ${K.btn(82, 768, 128, 34, '编辑答卷', 'outline', 2)}
        ${K.btn(218, 768, 74, 34, '‹ 上条', 'soft', 2)}
        ${K.btn(300, 768, 76, 34, '下条 ›', 'solid', 2)}
      `;
      const body = `
        ${bgResponsesCanvas(false)}
        ${K.peekDrawer('SUB · 6F5DD', drawerBody, { dx: 68, right: '编辑' })}
      `;
      const notes = `
        ${K.note('L', 1, 240, ['左18%答卷列表', '保留审核上下文'], 34, 240, { ring: [0, 44, 68, 790] })}
        ${K.note('R', 2, 190, ['锐角四态审核', '紧接备注保存'], 370, 190)}
        ${K.note('R', 3, 545, ['编号键值明细', '含附件下载'], 368, 546)}
        ${K.note('R', 4, 725, ['底部管理员编辑', '快速切上下条'], 340, 782)}
      `;
      return K.frame(uid, body, notes, { aria: 'W32 答卷详情与审核工作流 方案C' });
    },
  };

  /* ========================================================================
   * W33 · DSAR 合规与私钥解密 — Sheet: DsarAndDecrypt
   * ======================================================================== */
  D.W33 = {
    A(uid) {
      const sheetBody = `
        <!-- Top DEV badge inside sheet bar -->
        ${tag(142, 112, 'DEV', { dark: true, h: 17, size: 7.5, mono: true, rx: 4, w: 32 })}
        <!-- Top Section: DSAR Data Subject Rights -->
        ${tag(16, 154, '01 · DSAR', { dark: true, h: 17, size: 7.5, mono: true, rx: 8 })}
        ${K.txt(80, 167, '数据主体权利', { size: 12, weight: 700 })}
        ${K.input(16, 178, 286, '', '邮箱 / 回执码', { h: 36, icon: 'search', value: 'zhang@studio.cn', mono: true, rx: 10 })}
        ${K.btn(310, 178, 64, 36, '检索', 'solid', 10)}

        <!-- Matched Count Box -->
        ${K.rect(16, 224, 358, 56, { fill: '#F7F7F7', stroke: '#BFBFBF', rx: 10 })}
        ${K.txt(28, 245, '匹配', { size: 9.5, fill: '#555555' })}
        ${tag(60, 232, '2 条', { dark: true, h: 18, size: 8.5, mono: true, rx: 9 })}
        ${K.txt(28, 268, '• TP-2612-6F5DD (12-06)   • TP-2611-1C8AA (11-19)', { size: 8.5, fill: '#262626', mono: true })}

        ${K.btn(16, 294, 174, 38, '导出 JSON', 'outline', 10)}
        ${K.btn(198, 294, 176, 38, '硬删除', 'solid', 10)}

        <!-- Secondary Confirmation Box -->
        ${K.rect(16, 346, 358, 72, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1.1, dash: '5 3', rx: 10 })}
        ${warnTri(28, 357, 14)}
        ${K.txt(48, 368, '确认硬删除 2 条记录', { size: 9.5, weight: 700 })}
        ${K.input(28, 378, 224, '', 'DELETE', { h: 30, value: 'DELETE', mono: true, rx: 6 })}
        ${K.btn(260, 378, 102, 30, '确认删除', 'solid', 6)}

        ${K.line(0, 442, 390, 442, { stroke: '#1A1A1A', sw: 1 })}

        <!-- Bottom Section: E2EE Private Key Local Decrypt -->
        ${tag(16, 458, '02 · E2EE', { dark: true, h: 17, size: 7.5, mono: true, rx: 8 })}
        ${K.txt(80, 471, '私钥本地解密', { size: 12, weight: 700 })}
        ${tag(302, 458, '仅本地', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 17, size: 7.5, rx: 8, w: 72 })}

        <!-- Dashed .json file picker -->
        ${K.rect(16, 496, 358, 86, { fill: '#FFFFFF', stroke: '#555555', sw: 1.2, dash: '6 4', rx: 12 })}
        ${K.ico(187, 514, 18, 'key')}
        ${K.txt(195, 546, '选择私钥 .json', { size: 11, weight: 600, anchor: 'middle' })}
        ${K.txt(195, 564, 'SHA256: 9F4A...C812', { size: 8.5, fill: '#777777', anchor: 'middle', mono: true })}

        <!-- Paste JWK area -->
        ${K.txt(18, 608, 'JWK JSON', { size: 9, fill: '#555555', mono: true })}
        ${K.rect(16, 616, 358, 70, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 8 })}
        ${K.wrapTxt(
          26,
          636,
          [
            '{ "kty": "RSA", "alg": "RSA-OAEP-256",',
            '  "n": "0vx7agoebGcQSuuPiLJXZptN9nndrQ...",',
            '  "d": "X4cTteJY_gn4FYPsXB8rdXix5vwsg..." }',
          ],
          { size: 8, fill: '#555555', mono: true, lh: 14.5 }
        )}

        ${K.txt(18, 722, '12 份 · 指纹匹配 ✓', { size: 9, weight: 600, mono: true })}
        ${K.btn(16, 738, 358, 46, '本地解密 (12)', 'solid', 12)}
      `;
      const body = `
        ${bgResponsesCanvas(true)}
        ${K.sheet(92, 'DSAR 与本地解密', sheetBody)}
      `;
      const notes = `
        ${K.note('L', 1, 235, ['邮箱/回执检索', '实时显示2条'], 20, 240)}
        ${K.note('R', 2, 385, ['硬删除强制', '输入DELETE确认'], 368, 386, { ring: [16, 350, 358, 72] })}
        ${K.note('L', 3, 565, ['虚线.json选取', '与JWK粘贴区'], 18, 570)}
        ${K.note('R', 4, 755, ['纯本地内存解密', '私钥绝不上云'], 368, 764)}
      `;
      return K.frame(uid, body, notes, { aria: 'W33 DSAR合规与私钥解密 方案A' });
    },

    B(uid) {
      const modalBody = `
        ${tag(142, 82, 'DEV', { dark: true, h: 17, size: 7.5, mono: true, rx: 4, w: 32 })}
        <!-- Dual Stacked Floating Module Cards -->
        ${K.rect(24, 118, 342, 286, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1.1, rx: 16 })}
        ${K.txt(36, 140, 'DSAR', { size: 11.5, weight: 700, mono: true })}
        ${tag(294, 126, '2 条', { dark: true, h: 18, size: 7.5, mono: true, rx: 9, w: 60 })}

        ${K.input(36, 150, 318, '', '邮箱 / 回执码', { h: 34, icon: 'search', value: 'zhang@studio.cn', mono: true, rx: 17 })}
        ${K.pill(36, 194, 144, 24, 'TP-2612-6F5DD', false)}
        ${K.pill(188, 194, 144, 24, 'TP-2611-1C8AA', false)}

        <!-- 2-col Action Grid -->
        ${K.btn(36, 230, 154, 42, '导出 JSON', 'outline', 14)}
        ${K.btn(200, 230, 154, 42, '硬删除', 'solid', 14)}

        <!-- Nested Secondary Confirmation Card -->
        ${K.rect(36, 284, 318, 108, { fill: '#FFFFFF', stroke: '#1A1A1A', dash: '4 3', rx: 12 })}
        ${warnTri(48, 296, 14)}
        ${K.txt(68, 307, '确认硬删除', { size: 9.5, weight: 700 })}
        ${K.checkbox(48, 319, '永久删除 2 条记录', true)}
        ${K.btn(48, 348, 142, 32, '取消', 'soft', 16)}
        ${K.btn(198, 348, 144, 32, '确认删除', 'solid', 16)}

        <!-- Bottom Floating Module: E2EE Local Decrypt -->
        ${K.rect(24, 418, 342, 304, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 16 })}
        ${K.txt(36, 442, '私钥本地解密', { size: 11.5, weight: 700 })}
        ${K.rect(272, 427, 82, 20, { fill: '#F4F4F4', stroke: '#999999', rx: 10 })}
        ${K.ico(280, 431, 11, 'lock')}
        ${K.txt(296, 440, '仅本地', { size: 7.5, weight: 600 })}

        ${K.seg(36, 456, 318, 28, ['.json 文件', '粘贴 JWK'], 0, 14)}

        <!-- Dashed Dropzone -->
        ${K.rect(36, 496, 318, 84, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '5 3', rx: 14 })}
        ${K.circle(195, 526, 16, { fill: '#FFFFFF', stroke: '#999999' })}
        ${K.ico(187, 518, 16, 'key')}
        ${K.txt(195, 558, 'kepler-private-key.json', { size: 10, weight: 600, anchor: 'middle', mono: true })}
        ${K.txt(195, 572, '9F4A...C812 ✓', { size: 8, fill: '#555555', anchor: 'middle', mono: true })}

        <!-- Paste preview line -->
        ${K.rect(36, 592, 318, 46, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 10 })}
        ${K.wrapTxt(46, 610, ['{"kty":"RSA","alg":"RSA-OAEP-256",', ' "n":"0vx7agoebGcQSuuPiLJX..."}'], { size: 8, fill: '#555555', mono: true, lh: 14 })}

        <!-- Giant Thumb-zone CTA -->
        ${K.btn(36, 654, 318, 48, '本地解密 12 份答卷', 'solid', 24)}
        ${K.clayOrb(195, 756, 18)}
      `;
      const body = `
        ${bgResponsesCanvas(true)}
        ${K.floatModal(68, 720, 'DSAR · 私钥解密', modalBody, { mx: 12 })}
      `;
      const notes = `
        ${K.note('L', 1, 200, ['上下双模块浮卡', 'DSAR独立分组'], 24, 200)}
        ${K.note('R', 2, 335, ['内嵌二次确认', '勾选后方可执行'], 354, 336, { ring: [36, 284, 318, 108] })}
        ${K.note('R', 3, 520, ['文件导入/JWK', '分段一键切换'], 354, 470)}
        ${K.note('L', 4, 678, ['大胶囊解密键', '置于底部拇指区'], 36, 678)}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W33 DSAR合规与私钥解密 方案B' });
    },

    C(uid) {
      const drawerBody = `
        ${tag(208, 59, 'DEV', { dark: true, h: 17, size: 7.5, mono: true, rx: 2, w: 32 })}
        <!-- 01 DSAR Section -->
        ${K.rect(68, 84, 322, 24, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(82, 100, '01 / DSAR', { size: 8, weight: 700, mono: true })}
        ${K.txt(376, 100, '2 条', { size: 8, weight: 700, anchor: 'end', mono: true })}
        ${K.line(68, 108, 390, 108, { stroke: '#1A1A1A', sw: 0.9 })}

        ${K.input(82, 118, 240, '', '邮箱 / 回执码', { h: 30, value: 'zhang@studio.cn', mono: true, rx: 2 })}
        ${K.btn(328, 118, 48, 30, '查', 'solid', 2)}

        <!-- Match Hairline Table -->
        ${K.txt(82, 170, 'TP-2612-6F5DD', { size: 9, weight: 700, mono: true })}
        ${K.txt(250, 170, '2026-12-06', { size: 8.5, fill: '#555555', mono: true })}
        ${K.txt(376, 170, '已通过', { size: 8, anchor: 'end' })}
        ${K.line(82, 180, 376, 180, { stroke: '#E5E5E5' })}
        ${K.txt(82, 202, 'TP-2611-1C8AA', { size: 9, weight: 700, mono: true })}
        ${K.txt(250, 202, '2026-11-19', { size: 8.5, fill: '#555555', mono: true })}
        ${K.txt(376, 202, '已通过', { size: 8, anchor: 'end' })}
        ${K.line(82, 212, 376, 212, { stroke: '#D4D4D4' })}

        ${K.btn(82, 224, 142, 32, '导出 JSON', 'outline', 2)}
        ${K.btn(232, 224, 144, 32, '不可逆硬删除', 'solid', 2)}

        <!-- Hatched Secondary Confirmation Strip -->
        ${K.rect(82, 268, 294, 72, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 1, rx: 2 })}
        ${K.rect(82, 268, 4, 72, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(94, 287, '[!] 确认硬删除 2 条', { size: 9, weight: 700, mono: true })}
        ${K.input(94, 300, 184, '', 'DELETE', { h: 28, value: 'DELETE', mono: true, rx: 2 })}
        ${K.btn(286, 300, 78, 28, '确认销毁', 'solid', 2)}

        <!-- Thick Divider -->
        ${K.line(68, 382, 390, 382, { stroke: '#1A1A1A', sw: 1.8 })}

        <!-- 02 E2EE Private Key Decrypt Section -->
        ${K.rect(68, 383, 322, 24, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.txt(82, 399, '02 / E2EE 本地解密', { size: 8, weight: 700, mono: true })}
        ${K.txt(376, 399, '12 LOCKED', { size: 8, weight: 700, anchor: 'end', mono: true })}
        ${K.line(68, 407, 390, 407, { stroke: '#1A1A1A', sw: 0.9 })}

        <!-- Local-only lock tag -->
        ${K.rect(82, 419, 294, 28, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 0.8, rx: 2 })}
        ${K.ico(90, 426, 13, 'lock')}
        ${K.txt(109, 437, 'LOCAL-ONLY · 仅本地', { size: 8, weight: 700, mono: true })}

        <!-- Sharp dashed .json picker -->
        ${K.rect(82, 462, 294, 78, { fill: '#FFFFFF', stroke: '#1A1A1A', dash: '5 3', rx: 2 })}
        ${K.ico(221, 476, 16, 'key')}
        ${K.txt(229, 506, '+ 导入私钥 .json', { size: 10, weight: 700, anchor: 'middle' })}
        ${K.txt(229, 524, 'RSA-OAEP-256 · JWK', { size: 7.5, fill: '#777777', anchor: 'middle', mono: true })}

        <!-- JWK Paste Textarea -->
        ${K.txt(82, 560, 'PASTE JWK JSON:', { size: 7.5, weight: 700, fill: '#777777', mono: true })}
        ${K.rect(82, 567, 294, 96, { fill: '#F7F7F7', stroke: '#BFBFBF', rx: 2 })}
        ${K.wrapTxt(
          92,
          585,
          [
            '{',
            '  "kty": "RSA",',
            '  "alg": "RSA-OAEP-256",',
            '  "n": "0vx7agoebGcQSuuPiLJX...",',
            '  "d": "X4cTteJY_gn4FYPsXB8r..."',
            '}',
          ],
          { size: 8, fill: '#262626', mono: true, lh: 13.5 }
        )}

        ${K.txt(82, 686, 'KEY MATCH', { size: 8, fill: '#777777', mono: true })}
        ${K.txt(376, 686, 'SHA256: 9F4A...C812 [OK]', { size: 8.5, weight: 700, anchor: 'end', mono: true })}
        ${K.line(82, 698, 376, 698, { stroke: '#E5E5E5' })}
        ${K.txt(82, 718, 'TARGET ROWS', { size: 8, fill: '#777777', mono: true })}
        ${K.txt(376, 718, '12 份密文答卷', { size: 8.5, weight: 700, anchor: 'end', mono: true })}

        ${K.line(68, 756, 390, 756, { stroke: '#1A1A1A', sw: 1 })}
        ${K.btn(82, 768, 294, 34, '本地解密 12 份答卷', 'solid', 2)}
      `;
      const body = `
        ${bgResponsesCanvas(true)}
        ${K.peekDrawer('DSAR & DECRYPT', drawerBody, { dx: 68, right: 'LOCAL' })}
      `;
      const notes = `
        ${K.note('L', 1, 210, ['左侧露边对照', '加密锁图标行'], 34, 200, { ring: [0, 44, 68, 790] })}
        ${K.note('R', 2, 310, ['左黑杠二次确认', '防误删硬销毁'], 376, 310)}
        ${K.note('R', 3, 500, ['虚线导入json', '与JWK粘贴框'], 376, 500)}
        ${K.note('R', 4, 720, ['指纹实时校验', '一键本地解密'], 370, 780)}
      `;
      return K.frame(uid, body, notes, { aria: 'W33 DSAR合规与私钥解密 方案C' });
    },
  };

  /* ========================================================================
   * W34 · 公开填表 · 经典分页 — /f/[id] (classic)
   * ======================================================================== */
  D.W34 = {
    A(uid) {
      const body = `
        <!-- Top Thin Progress Bar -->
        ${K.rect(0, 46, 390, 4, { fill: '#EFEFEF', stroke: 'none' })}
        ${K.rect(0, 46, 156, 4, { fill: '#1A1A1A', stroke: 'none' })}

        <!-- Pure-White Clay Cover Strip (label omitted so KP badge won't cover it) + Overlapping Logo Badge -->
        ${K.clayBox(16, 58, 358, 72, '', { rx: 12, shape: 'arch' })}
        ${K.rect(175, 110, 40, 40, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 10 })}
        ${K.txt(195, 134, 'KP', { size: 12.5, weight: 800, anchor: 'middle', mono: true })}

        <!-- Compact Local Draft Restored Badge -->
        ${K.rect(152, 158, 86, 22, { fill: '#F4F4F4', stroke: '#D4D4D4', rx: 11 })}
        ${K.txt(195, 172.5, '已恢复草稿', { size: 8.5, fill: '#333333', anchor: 'middle' })}

        <!-- Form Title + Answer Piping Greeting -->
        ${K.txt(195, 206, '开普勒工作室 2026秋季招新', { size: 16.5, weight: 800, anchor: 'middle' })}
        ${K.rect(18, 218, 354, 28, { fill: '#FAFAFA', stroke: '#D4D4D4', rx: 8 })}
        ${K.txt(195, 236, '你好，Tyler', { size: 10.5, weight: 600, anchor: 'middle' })}

        <!-- Single-column Classic Form Fields -->
        ${K.input(18, 256, 354, '姓名', '', { h: 34, req: true, value: 'Tyler', rx: 8 })}

        <!-- Quantity + Auto-computed Total -->
        ${K.txt(18, 322, '周边数量', { size: 10, weight: 600, fill: '#262626' })}
        ${K.rect(18, 328, 168, 34, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 8 })}
        ${K.txt(38, 349, '−', { size: 13, weight: 700, anchor: 'middle' })}
        ${K.txt(102, 349, '3', { size: 12, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(166, 349, '+', { size: 13, weight: 700, anchor: 'middle' })}

        ${K.txt(202, 322, '总价', { size: 10, weight: 600, fill: '#262626' })}
        ${K.rect(202, 328, 170, 34, { fill: '#F4F4F4', stroke: '#1A1A1A', sw: 1, rx: 8 })}
        ${K.txt(214, 349, '¥297', { size: 12, weight: 800, mono: true })}
        ${K.txt(360, 348, '¥99×3', { size: 8, fill: '#777777', anchor: 'end', mono: true })}

        <!-- Group Radio -->
        ${K.txt(18, 384, '意向组别 *', { size: 10, weight: 600, fill: '#262626' })}
        ${K.radio(18, 393, '设计组', true)}
        ${K.radio(124, 393, '研发组', false)}
        ${K.radio(230, 393, '产品组', false)}

        <!-- Dashed File Upload (uploaded resume.pdf) -->
        ${K.txt(18, 432, '附件', { size: 10, weight: 600, fill: '#262626' })}
        ${K.rect(18, 438, 354, 52, { fill: '#FAFAFA', stroke: '#777777', dash: '5 3', rx: 10 })}
        ${K.rect(28, 448, 334, 32, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 0.9, rx: 6 })}
        ${K.ico(36, 456, 15, 'doc')}
        ${K.txt(56, 468, 'resume.pdf (248 KB)', { size: 10, weight: 600, mono: true })}
        ${K.txt(312, 468, '✓', { size: 9, weight: 700, anchor: 'end' })}
        ${K.ico(336, 457, 13, 'close')}

        <!-- Hand-drawn Signature -->
        ${K.txt(18, 510, '签名 *', { size: 10, weight: 600, fill: '#262626' })}
        ${K.sigPad(18, 517, 354, 56)}

        <!-- Mock Payment Box (clean, no helper sentence) -->
        ${K.rect(18, 588, 354, 44, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1, rx: 10 })}
        ${tag(30, 602, '演示', { fill: '#F2F2F2', stroke: '#999999', h: 16, size: 7.5, rx: 4 })}
        ${K.txt(66, 614, '模拟收款', { size: 11, weight: 700 })}
        ${K.txt(358, 615, '¥199', { size: 14, weight: 800, anchor: 'end', mono: true })}

        <!-- GDPR Checkbox -->
        ${K.rect(18, 648, 354, 44, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 8 })}
        ${K.checkbox(30, 663, '同意隐私条款 (v2026.1)', true)}

        <!-- Submit Button -->
        ${K.btn(18, 712, 354, 44, '提交表单', 'solid', 12)}
        ${K.txt(195, 778, '1 / 3', { size: 8.5, fill: '#999999', anchor: 'middle', mono: true })}
      `;
      const notes = `
        ${K.note('L', 1, 130, ['顶部细进度条', '白模封面+Logo'], 175, 130)}
        ${K.note('R', 2, 232, ['答案管道引用', 'URL自动预填'], 356, 232, { ring: [18, 214, 354, 28] })}
        ${K.note('L', 3, 344, ['数量联动公式', '自动算总价297'], 18, 342)}
        ${K.note('R', 4, 540, ['已传PDF回显', '与手写签名板'], 368, 540)}
      `;
      return K.frame(uid, body, notes, { aria: 'W34 公开填表经典分页 方案A' });
    },

    B(uid) {
      const body = `
        <!-- Top Thin Progress Capsule + Draft Restored Toast -->
        ${K.rect(14, 52, 210, 6, { fill: '#EFEFEF', stroke: 'none', rx: 3 })}
        ${K.rect(14, 52, 88, 6, { fill: '#1A1A1A', stroke: 'none', rx: 3 })}
        ${K.txt(234, 58, 'P1/3', { size: 8, weight: 700, mono: true })}
        ${tag(282, 46, '已恢复草稿', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 18, size: 7.5, rx: 9 })}

        <!-- Asymmetric Side-Logo + Cover + Piping Header Card -->
        ${K.rect(14, 72, 362, 102, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 18 })}
        ${K.clayBox(24, 82, 92, 54, '', { rx: 10, shape: 'cube' })}
        ${K.circle(40, 126, 13, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3 })}
        ${K.txt(40, 130, 'KP', { size: 8, weight: 800, anchor: 'middle', mono: true })}
        ${K.txt(128, 103, '开普勒工作室', { size: 11, fill: '#555555', weight: 600 })}
        ${K.txt(128, 124, '2026秋季招新', { size: 16, weight: 800 })}
        ${K.rect(24, 144, 342, 22, { fill: '#F7F7F7', stroke: '#D4D4D4', rx: 11 })}
        ${K.txt(36, 159, '你好，Tyler', { size: 8.5, weight: 600 })}

        <!-- Card 1: Prefilled Name -->
        ${K.rect(14, 184, 362, 62, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 203, '姓名 *', { size: 9.5, weight: 700 })}
        ${K.txt(28, 231, 'Tyler', { size: 13.5, weight: 700 })}

        <!-- Card 2: 2-Column Quantity & Auto-Computed Total -->
        ${K.rect(14, 256, 176, 66, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 276, '数量', { size: 9, fill: '#777777' })}
        ${K.circle(42, 302, 12, { fill: '#F4F4F4', stroke: '#BFBFBF' })}
        ${K.txt(42, 306, '−', { size: 12, weight: 700, anchor: 'middle' })}
        ${K.txt(102, 307, '3', { size: 17, weight: 800, anchor: 'middle', mono: true })}
        ${K.circle(162, 302, 12, { fill: '#1A1A1A', stroke: '#1A1A1A' })}
        ${K.txt(162, 306, '+', { size: 12, weight: 700, fill: '#FFFFFF', anchor: 'middle' })}

        ${K.rect(200, 256, 176, 66, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 16 })}
        ${K.txt(214, 276, '总价', { size: 8.5, fill: '#BFBFBF' })}
        ${K.txt(214, 306, '¥297', { size: 17, weight: 800, fill: '#FFFFFF', mono: true })}

        <!-- Card 3: Group Touch Radio Pills -->
        ${K.rect(14, 332, 362, 62, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 351, '组别 *', { size: 9.5, weight: 700 })}
        ${K.pill(28, 359, 106, 26, '● 设计组', true)}
        ${K.pill(142, 359, 106, 26, '○ 研发组', false)}
        ${K.pill(256, 359, 106, 26, '○ 产品组', false)}

        <!-- Card 4: Dashed File Upload -->
        ${K.rect(14, 404, 362, 62, { fill: '#FAFAFA', stroke: '#555555', dash: '5 3', rx: 16 })}
        ${K.ico(28, 427, 16, 'doc')}
        ${K.txt(50, 431, 'resume.pdf', { size: 11, weight: 700, mono: true })}
        ${K.txt(50, 446, '248 KB ✓', { size: 8.5, fill: '#555555', mono: true })}
        ${K.pill(302, 422, 60, 26, '更换', false)}

        <!-- Card 5: Hand-drawn Signature -->
        ${K.rect(14, 476, 362, 86, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 494, '签名', { size: 9, weight: 700 })}
        ${K.sigPad(28, 501, 334, 52)}

        <!-- Card 6: Mock Payment + GDPR Consent -->
        ${K.rect(14, 576, 362, 100, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 16 })}
        ${K.txt(28, 606, '模拟收款 ¥199', { size: 11.5, weight: 700 })}
        ${tag(306, 593, '演示', { fill: '#F2F2F2', stroke: '#999999', h: 17, size: 7.5, rx: 8, w: 56 })}
        ${K.line(28, 624, 362, 624, { stroke: '#E5E5E5' })}
        ${K.checkbox(28, 644, '同意隐私条款 (v2026.1)', true)}

        <!-- Thumb-Zone Floating Submit Capsule -->
        ${K.rect(18, 744, 354, 56, { fill: '#D4D4D4', stroke: 'none', rx: 28 })}
        ${K.rect(14, 740, 362, 56, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 28 })}
        ${K.pill(26, 753, 74, 30, '存草稿', false)}
        ${K.txt(138, 772, '¥199', { size: 12.5, weight: 800, anchor: 'middle', mono: true })}
        ${K.btn(178, 749, 188, 38, '提交表单 →', 'solid', 19)}
      `;
      const notes = `
        ${K.note('L', 1, 125, ['左白模右标题', '内置管道问候'], 24, 122)}
        ${K.note('R', 2, 290, ['双列数量步进', '反黑总价297'], 372, 290)}
        ${K.note('L', 3, 435, ['虚线附件卡片', '胶囊式单选组'], 18, 435)}
        ${K.note('R', 4, 760, ['悬浮提交胶囊', '拇指直达操作'], 368, 768, { ring: [14, 740, 362, 56] })}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W34 公开填表经典分页 方案B' });
    },

    C(uid) {
      const body = `
        <!-- Top 2px full-bleed progress rule -->
        ${K.rect(0, 44, 390, 3, { fill: '#E5E5E5', stroke: 'none' })}
        ${K.rect(0, 44, 150, 3, { fill: '#1A1A1A', stroke: 'none' })}

        <!-- Full-bleed 21:9 architectural white-clay cover strip -->
        ${K.clayBox(0, 47, 390, 56, '21:9 通栏白模封面', { rx: 0, shape: 'cards' })}
        ${K.rect(12, 62, 26, 26, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 2 })}
        ${K.txt(25, 79, 'KP', { size: 8.5, weight: 800, anchor: 'middle', mono: true })}

        <!-- Hairline Draft Restored Strip -->
        ${K.rect(0, 103, 390, 22, { fill: '#F4F4F4', stroke: 'none' })}
        ${K.txt(12, 117.5, '已恢复草稿', { size: 8, weight: 600 })}
        ${K.txt(378, 117.5, '清空', { size: 7.5, fill: '#555555', anchor: 'end' })}
        ${K.line(0, 125, 390, 125, { stroke: '#1A1A1A', sw: 1 })}

        <!-- Editorial Title + Piping Block -->
        ${K.txt(12, 152, '开普勒工作室 2026秋季招新', { size: 16, weight: 800 })}
        ${K.txt(12, 171, '你好，Tyler', { size: 9.5, fill: '#333333' })}
        ${K.line(0, 184, 390, 184, { stroke: '#1A1A1A', sw: 1 })}

        <!-- Left Index Rail (x=0..44) / Right Content Grid (x=44..390) -->
        ${K.rect(0, 184, 44, 578, { fill: '#F7F7F7', stroke: 'none' })}
        ${K.line(44, 184, 44, 762, { stroke: '#1A1A1A', sw: 0.8 })}

        <!-- 01 Name -->
        ${K.txt(22, 218, '01', { size: 10, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(56, 206, '姓名 *', { size: 9.5, weight: 700 })}
        ${K.rect(56, 214, 320, 30, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 0.9, rx: 2 })}
        ${K.txt(66, 233, 'Tyler', { size: 11, weight: 600 })}
        ${K.line(0, 256, 390, 256, { stroke: '#D4D4D4' })}

        <!-- 02 Qty & Auto-Total -->
        ${K.txt(22, 292, '02', { size: 10, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(56, 278, '数量与总价', { size: 9.5, weight: 700 })}
        ${K.rect(56, 286, 130, 30, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 2 })}
        ${K.txt(72, 305, '−', { size: 11, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(121, 305, '3', { size: 11, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(170, 305, '+', { size: 11, weight: 700, anchor: 'middle', mono: true })}
        ${K.rect(198, 286, 178, 30, { fill: '#EFEFEF', stroke: '#1A1A1A', rx: 2 })}
        ${K.txt(208, 305, '¥297', { size: 11, weight: 800, mono: true })}
        ${K.txt(368, 305, '¥99×3', { size: 7.5, fill: '#555555', anchor: 'end', mono: true })}
        ${K.line(0, 328, 390, 328, { stroke: '#D4D4D4' })}

        <!-- 03 Group Radio -->
        ${K.txt(22, 360, '03', { size: 10, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(56, 349, '组别 *', { size: 9.5, weight: 700 })}
        ${K.radio(56, 358, '设计组', true)}
        ${K.radio(154, 358, '研发组', false)}
        ${K.radio(252, 358, '产品组', false)}
        ${K.line(0, 388, 390, 388, { stroke: '#D4D4D4' })}

        <!-- 04 File Upload -->
        ${K.txt(22, 428, '04', { size: 10, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(56, 410, '附件上传', { size: 9.5, weight: 700 })}
        ${K.rect(56, 418, 320, 42, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '4 3', rx: 2 })}
        ${K.ico(66, 431, 14, 'doc')}
        ${K.txt(86, 443, 'resume.pdf (248 KB)', { size: 9.5, weight: 600, mono: true })}
        ${K.txt(366, 443, '[✓] [×]', { size: 8, fill: '#333333', anchor: 'end', mono: true })}
        ${K.line(0, 472, 390, 472, { stroke: '#D4D4D4' })}

        <!-- 05 Signature -->
        ${K.txt(22, 522, '05', { size: 10, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(56, 493, '手写签名 *', { size: 9.5, weight: 700 })}
        ${K.sigPad(56, 501, 320, 58)}
        ${K.line(0, 572, 390, 572, { stroke: '#D4D4D4' })}

        <!-- 06 Mock Payment -->
        ${K.txt(22, 608, '06', { size: 10, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(56, 607, '模拟收款 ¥199', { size: 10.5, weight: 700 })}
        ${tag(326, 594, '演示', { dark: true, h: 18, size: 7.5, rx: 2, w: 50 })}
        ${K.line(0, 628, 390, 628, { stroke: '#D4D4D4' })}

        <!-- 07 GDPR Consent -->
        ${K.txt(22, 668, '07', { size: 10, weight: 700, anchor: 'middle', mono: true })}
        ${K.checkbox(56, 658, '同意隐私条款 (v2026.1)', true)}
        ${K.line(0, 698, 390, 698, { stroke: '#D4D4D4' })}

        <!-- Bottom Pinned Swiss Submit Bar -->
        ${K.line(0, 762, 390, 762, { stroke: '#1A1A1A', sw: 1.2 })}
        ${K.rect(0, 763, 390, 58, { fill: '#FFFFFF', stroke: 'none' })}
        ${K.txt(14, 795, '01 / 03', { size: 9, weight: 600, mono: true })}
        ${K.btn(244, 773, 134, 34, '提交表单 →', 'solid', 2)}
      `;
      const notes = `
        ${K.note('R', 1, 128, ['通栏21:9封面', '草稿恢复横条'], 368, 112)}
        ${K.note('L', 2, 290, ['左题序标尺轨', '右内容网格流'], 22, 290, { ring: [0, 184, 44, 578] })}
        ${K.note('R', 3, 440, ['虚线附件与', '签名锐角嵌排'], 370, 440)}
        ${K.note('L', 4, 754, ['极薄底部提交', '附页码完成度'], 24, 785)}
      `;
      return K.frame(uid, body, notes, { aria: 'W34 公开填表经典分页 方案C' });
    },
  };

  /* ========================================================================
   * W35 · 公开填表 · 单题与密码锁 — /f/[id] (card / gate)
   * ======================================================================== */
  D.W35 = {
    A(uid) {
      const body = `
        <!-- Top Inset Card: Password Gate & Closed Pills -->
        ${K.rect(16, 56, 358, 182, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1, dash: '5 3', rx: 14 })}
        ${tag(28, 68, '密码门禁', { dark: true, h: 17, size: 7.5, rx: 8 })}
        ${tag(242, 68, '已暂停', { fill: '#FFFFFF', stroke: '#999999', h: 17, size: 7.5, rx: 8 })}
        ${tag(294, 68, '名额已满', { fill: '#FFFFFF', stroke: '#999999', h: 17, size: 7.5, rx: 8 })}

        ${K.circle(195, 118, 22, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.25 })}
        ${K.ico(186, 109, 18, 'lock')}
        ${K.txt(195, 158, '访问密码', { size: 12.5, weight: 700, anchor: 'middle' })}
        ${K.txt(195, 173, '开普勒 2026秋季招新', { size: 8.5, fill: '#777777', anchor: 'middle' })}
        ${K.input(32, 184, 228, '', '', { h: 36, value: '••••••••', mono: true, rx: 10 })}
        ${K.btn(268, 184, 90, 36, '解锁', 'solid', 10)}

        <!-- Divider between Gate Inset and Main Card Mode -->
        ${K.line(16, 256, 148, 256, { stroke: '#D4D4D4' })}
        ${K.txt(195, 260, '单题卡片', { size: 9, weight: 700, fill: '#555555', anchor: 'middle' })}
        ${K.line(242, 256, 374, 256, { stroke: '#D4D4D4' })}

        <!-- Main View: Single-Question Card Mode -->
        ${K.txt(24, 294, '03 / 08', { size: 10, weight: 700, mono: true })}
        ${K.txt(366, 294, '38%', { size: 9.5, fill: '#777777', anchor: 'end', mono: true })}
        ${K.rect(24, 302, 342, 5, { fill: '#EFEFEF', stroke: 'none', rx: 2.5 })}
        ${K.rect(24, 302, 130, 5, { fill: '#1A1A1A', stroke: 'none', rx: 2.5 })}

        <!-- Generous white space + Large Question Title -->
        ${K.txt(24, 378, '03 *', { size: 9.5, fill: '#777777', mono: true })}
        ${K.txt(24, 412, '你的参赛方向？', { size: 22, weight: 800 })}

        <!-- Oversized 48pt+ (56px) Touch Radio Cards -->
        ${K.rect(24, 464, 342, 56, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 1.8, rx: 14 })}
        ${K.rect(38, 479, 26, 26, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 6 })}
        ${K.txt(51, 496, 'A', { size: 11, weight: 700, fill: '#FFFFFF', anchor: 'middle', mono: true })}
        ${K.txt(76, 497, '交互与视觉设计', { size: 13.5, weight: 700 })}
        ${K.circle(344, 492, 9, { fill: '#1A1A1A', stroke: '#1A1A1A' })}
        ${K.circle(344, 492, 3.5, { fill: '#FFFFFF', stroke: 'none' })}

        ${K.rect(24, 534, 342, 56, { fill: '#FFFFFF', stroke: '#BFBFBF', sw: 1.1, rx: 14 })}
        ${K.rect(38, 549, 26, 26, { fill: '#F4F4F4', stroke: '#BFBFBF', rx: 6 })}
        ${K.txt(51, 566, 'B', { size: 11, weight: 600, anchor: 'middle', mono: true })}
        ${K.txt(76, 567, '移动端与全栈工程', { size: 13, weight: 500 })}
        ${K.circle(344, 562, 9, { fill: '#FFFFFF', stroke: '#BFBFBF' })}

        ${K.rect(24, 602, 342, 56, { fill: '#FFFFFF', stroke: '#BFBFBF', sw: 1.1, rx: 14 })}
        ${K.rect(38, 617, 26, 26, { fill: '#F4F4F4', stroke: '#BFBFBF', rx: 6 })}
        ${K.txt(51, 634, 'C', { size: 11, weight: 600, anchor: 'middle', mono: true })}
        ${K.txt(76, 635, '产品策划与数据增长', { size: 13, weight: 500 })}
        ${K.circle(344, 630, 9, { fill: '#FFFFFF', stroke: '#BFBFBF' })}

        <!-- Bottom Navigation -->
        ${K.btn(24, 728, 118, 46, '上一题', 'outline', 12)}
        ${K.btn(152, 728, 214, 46, '下一步 →', 'solid', 12)}
      `;
      const notes = `
        ${K.note('L', 1, 145, ['顶部密码门禁态', '含暂停/满额标'], 18, 145, { ring: [16, 56, 358, 182] })}
        ${K.note('R', 2, 385, ['大留白单题聚焦', '03/08进度条'], 360, 304)}
        ${K.note('L', 3, 555, ['56pt超大触控卡', '选中粗框反黑'], 24, 492)}
        ${K.note('R', 4, 745, ['底栏上下题键', '快速切换步骤'], 362, 750)}
      `;
      return K.frame(uid, body, notes, { aria: 'W35 公开填表单题与密码锁 方案A' });
    },

    B(uid) {
      const body = `
        <!-- Top step progress dots + 03 / 08 -->
        ${K.txt(18, 62, '03 / 08', { size: 10.5, weight: 800, mono: true })}
        ${[0, 1, 2, 3, 4, 5, 6, 7]
          .map((i) => K.rect(90 + i * 26, 56, i === 2 ? 22 : 16, 4.5, { fill: i <= 2 ? '#1A1A1A' : '#E5E5E5', stroke: 'none', rx: 2.25 }))
          .join('')}
        ${tag(316, 49, '单题模式', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 18, size: 7.5, rx: 9 })}

        <!-- Elevated Floating Password Gate Inset Card (top zone) -->
        ${K.rect(18, 86, 356, 122, { fill: '#E5E5E5', stroke: 'none', rx: 20 })}
        ${K.rect(14, 82, 356, 122, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.35, rx: 20 })}
        ${K.rect(28, 96, 36, 36, { fill: '#F7F7F7', stroke: '#1A1A1A', rx: 12 })}
        ${K.ico(37, 105, 18, 'lock')}
        ${K.txt(74, 118, '访问密码', { size: 12, weight: 700 })}
        ${tag(246, 104, '已暂停', { fill: '#F2F2F2', stroke: '#BFBFBF', h: 17, size: 7, rx: 8.5 })}
        ${tag(294, 104, '名额已满', { fill: '#F2F2F2', stroke: '#BFBFBF', h: 17, size: 7, rx: 8.5 })}
        ${K.input(28, 148, 224, '', '', { h: 36, value: '••••••••', mono: true, rx: 18 })}
        ${K.btn(260, 148, 96, 36, '解锁', 'solid', 18)}

        <!-- Generous Center Breathing Space -> Thumb-Biased Single Question -->
        ${K.txt(195, 348, '03 / 08', { size: 9.5, fill: '#777777', anchor: 'middle', mono: true })}
        ${K.txt(195, 386, '你的参赛方向？', { size: 24, weight: 800, anchor: 'middle' })}

        <!-- 2x2 Oversized 86pt Thumb Radio Cards (>48pt!) -->
        ${K.rect(18, 456, 174, 96, { fill: '#D4D4D4', stroke: 'none', rx: 18 })}
        ${K.rect(14, 452, 174, 96, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 18 })}
        ${tag(28, 466, 'A', { fill: '#333333', stroke: '#777777', color: '#FFFFFF', h: 20, size: 9, mono: true, rx: 10, w: 26 })}
        ${K.circle(166, 476, 8, { fill: '#FFFFFF', stroke: '#FFFFFF' })}
        ${K.circle(166, 476, 3.2, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(28, 514, '交互设计', { size: 14.5, weight: 700, fill: '#FFFFFF' })}
        ${K.txt(28, 532, 'UI / UX · 作品集', { size: 8.5, fill: '#BFBFBF' })}

        ${K.rect(202, 452, 174, 96, { fill: '#FFFFFF', stroke: '#BFBFBF', sw: 1.2, rx: 18 })}
        ${tag(216, 466, 'B', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 20, size: 9, mono: true, rx: 10, w: 26 })}
        ${K.circle(354, 476, 8, { fill: '#FFFFFF', stroke: '#BFBFBF' })}
        ${K.txt(216, 514, '全栈工程', { size: 14.5, weight: 700 })}
        ${K.txt(216, 532, 'Expo / Web / API', { size: 8.5, fill: '#777777' })}

        ${K.rect(14, 562, 174, 96, { fill: '#FFFFFF', stroke: '#BFBFBF', sw: 1.2, rx: 18 })}
        ${tag(28, 576, 'C', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 20, size: 9, mono: true, rx: 10, w: 26 })}
        ${K.circle(166, 586, 8, { fill: '#FFFFFF', stroke: '#BFBFBF' })}
        ${K.txt(28, 624, '产品策划', { size: 14.5, weight: 700 })}
        ${K.txt(28, 642, '需求 / 增长分析', { size: 8.5, fill: '#777777' })}

        ${K.rect(202, 562, 174, 96, { fill: '#FFFFFF', stroke: '#BFBFBF', sw: 1.2, rx: 18 })}
        ${tag(216, 576, 'D', { fill: '#F4F4F4', stroke: '#BFBFBF', h: 20, size: 9, mono: true, rx: 10, w: 26 })}
        ${K.circle(354, 586, 8, { fill: '#FFFFFF', stroke: '#BFBFBF' })}
        ${K.txt(216, 624, '动效 3D', { size: 14.5, weight: 700 })}
        ${K.txt(216, 642, 'Motion / Shader', { size: 8.5, fill: '#777777' })}

        <!-- Bottom Floating Capsule Nav -->
        ${K.rect(18, 740, 354, 56, { fill: '#D4D4D4', stroke: 'none', rx: 28 })}
        ${K.rect(14, 736, 362, 56, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 28 })}
        ${K.btn(26, 746, 134, 36, '‹ 上一题', 'outline', 18)}
        ${K.btn(170, 746, 194, 36, '下一步 →', 'solid', 18)}
      `;
      const notes = `
        ${K.note('R', 1, 145, ['顶部悬浮插卡', '密码门禁与闭站'], 368, 145, { ring: [14, 82, 356, 122] })}
        ${K.note('L', 2, 370, ['中心大幅留白', '题干居中下移'], 96, 378)}
        ${K.note('L', 3, 550, ['2×2超大拇指卡', '96pt极易点选'], 18, 550)}
        ${K.note('R', 4, 756, ['悬浮胶囊翻页', '支持手势上滑'], 368, 764)}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W35 公开填表单题与密码锁 方案B' });
    },

    C(uid) {
      const body = `
        <!-- Top Sharp Progress Rule + Header -->
        ${K.rect(0, 44, 390, 3, { fill: '#E5E5E5', stroke: 'none' })}
        ${K.rect(0, 44, 146, 3, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(14, 72, 'CARD MODE · 03 / 08', { size: 10, weight: 800, mono: true })}
        ${K.txt(376, 72, '37.5%', { size: 9.5, fill: '#555555', anchor: 'end', mono: true })}
        ${K.line(0, 84, 390, 84, { stroke: '#1A1A1A', sw: 1 })}

        <!-- Upper Editorial Single-Question Stage -->
        ${K.txt(16, 182, '03', { size: 36, weight: 800, mono: true })}
        ${K.line(74, 146, 74, 194, { stroke: '#1A1A1A', sw: 1 })}
        ${K.txt(88, 160, '单选 *', { size: 8.5, fill: '#777777' })}
        ${K.txt(88, 188, '你的参赛方向？', { size: 21, weight: 800 })}

        <!-- 3 Crisp Sharp 54pt Option Rows (rx=2) -->
        ${K.rect(16, 254, 358, 56, { fill: '#F4F4F4', stroke: '#1A1A1A', sw: 1.8, rx: 2 })}
        ${K.rect(16, 254, 46, 56, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(39, 287, 'A', { size: 13, weight: 800, fill: '#FFFFFF', anchor: 'middle', mono: true })}
        ${K.txt(76, 287, '交互与视觉设计', { size: 13.5, weight: 700 })}
        ${K.txt(358, 287, '[●]', { size: 10, weight: 700, anchor: 'end', mono: true })}

        ${K.rect(16, 322, 358, 56, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 0.9, rx: 2 })}
        ${K.rect(16, 322, 46, 56, { fill: '#F7F7F7', stroke: '#D4D4D4', sw: 0.7 })}
        ${K.txt(39, 355, 'B', { size: 13, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(76, 355, '移动端与全栈工程', { size: 13, weight: 500 })}
        ${K.txt(358, 355, '[ ]', { size: 10, fill: '#777777', anchor: 'end', mono: true })}

        ${K.rect(16, 390, 358, 56, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 0.9, rx: 2 })}
        ${K.rect(16, 390, 46, 56, { fill: '#F7F7F7', stroke: '#D4D4D4', sw: 0.7 })}
        ${K.txt(39, 423, 'C', { size: 13, weight: 700, anchor: 'middle', mono: true })}
        ${K.txt(76, 423, '产品策划与数据增长', { size: 13, weight: 500 })}
        ${K.txt(358, 423, '[ ]', { size: 10, fill: '#777777', anchor: 'end', mono: true })}

        <!-- Footer inside Card Mode -->
        ${K.line(16, 476, 374, 476, { stroke: '#D4D4D4' })}
        ${K.btn(16, 488, 136, 38, '← 上一题', 'outline', 2)}
        ${K.btn(162, 488, 212, 38, '下一步 →', 'solid', 2)}

        <!-- Thick Split Bar to Alt State Sheet -->
        ${K.rect(0, 548, 390, 26, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(14, 565, '密码门禁', { size: 8.5, weight: 700, fill: '#FFFFFF' })}

        <!-- Lower Password Gate Blueprint Panel -->
        ${K.rect(16, 592, 358, 182, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1, rx: 2 })}
        ${K.rect(16, 592, 358, 32, { fill: '#F2F2F2', stroke: 'none' })}
        ${K.ico(28, 600, 15, 'lock')}
        ${K.txt(50, 612, '访问密码', { size: 9.5, weight: 700 })}
        ${K.line(16, 624, 374, 624, { stroke: '#D4D4D4' })}

        ${K.input(30, 646, 224, '', '', { h: 36, value: '••••••••', mono: true, rx: 2 })}
        ${K.btn(262, 646, 98, 36, '解锁', 'solid', 2)}

        ${K.line(30, 706, 360, 706, { stroke: '#D4D4D4', dash: '3 2' })}
        ${tag(30, 728, '已暂停', { fill: '#FFFFFF', stroke: '#1A1A1A', h: 24, size: 8.5, rx: 2 })}
        ${tag(92, 728, '名额已满 200/200', { fill: '#FFFFFF', stroke: '#1A1A1A', h: 24, size: 8.5, mono: true, rx: 2 })}
        ${tag(226, 728, '未开放', { fill: '#EFEFEF', stroke: '#999999', h: 24, size: 8.5, rx: 2 })}
      `;
      const notes = `
        ${K.note('L', 1, 175, ['瑞士大号题序', '左索引右题干'], 40, 175)}
        ${K.note('R', 2, 285, ['56pt键帽行', '选中粗框反黑'], 374, 282)}
        ${K.note('R', 3, 505, ['底栏上下题', '锐角切换按钮'], 348, 507)}
        ${K.note('L', 4, 680, ['下栏分屏展示', '密码锁与闭站态'], 20, 680, { ring: [16, 592, 358, 182] })}
      `;
      return K.frame(uid, body, notes, { aria: 'W35 公开填表单题与密码锁 方案C' });
    },
  };

  /* ========================================================================
   * W36 · 回执、二次修改与反馈 — /f/[id]?edit= & Feedback
   * ======================================================================== */
  D.W36 = {
    A(uid) {
      const body = `
        <!-- Top Secondary Edit Banner Inset (no ?edit= jargon) -->
        ${K.rect(16, 58, 358, 34, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 1, dash: '4 3', rx: 10 })}
        ${tag(26, 66, '修改模式', { dark: true, h: 18, size: 7.5, rx: 6 })}
        ${K.txt(88, 79, 'TP-2612-6F5DD', { size: 9, weight: 600, fill: '#333333', mono: true })}

        <!-- Centered Symmetric Success Stage -->
        ${medallionClay(195, 166, 39)}
        ${K.txt(195, 248, '提交成功', { size: 22, weight: 800, anchor: 'middle' })}
        ${K.txt(195, 269, '开普勒 2026秋季招新', { size: 10, fill: '#555555', anchor: 'middle' })}

        <!-- Receipt Number Box -->
        ${K.rect(24, 294, 342, 62, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 1.1, rx: 12 })}
        ${K.txt(40, 314, '回执码', { size: 8.5, fill: '#777777' })}
        ${K.txt(40, 340, 'TP-2612-6F5DD', { size: 16, weight: 800, mono: true })}
        ${K.btn(288, 313, 64, 30, '复制', 'solid', 8)}

        <!-- Primary & Secondary Actions -->
        ${K.btn(24, 370, 214, 42, '修改已提交内容', 'solid', 12)}
        ${K.btn(246, 370, 120, 42, '再填一份', 'outline', 12)}

        <!-- Divider to Floating Feedback Modal Inset -->
        ${K.line(24, 456, 152, 456, { stroke: '#D4D4D4', dash: '3 2' })}
        ${K.txt(195, 460, '体验反馈', { size: 8.5, weight: 700, fill: '#555555', anchor: 'middle' })}
        ${K.line(238, 456, 366, 456, { stroke: '#D4D4D4', dash: '3 2' })}

        <!-- Clean Floating Product Feedback Modal Inset -->
        ${K.rect(24, 484, 346, 308, { fill: '#E5E5E5', stroke: 'none', rx: 18 })}
        ${K.rect(20, 480, 346, 308, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 18 })}
        ${K.txt(36, 508, '产品反馈', { size: 13.5, weight: 700 })}
        ${K.ico(336, 496, 15, 'close')}
        ${K.line(20, 520, 366, 520, { stroke: '#E5E5E5' })}

        ${K.txt(193, 548, '体验评分', { size: 11, weight: 600, anchor: 'middle' })}
        ${K.stars(95, 562, 4, 5, 34)}
        ${K.txt(193, 613, '4 / 5', { size: 9.5, fill: '#555555', anchor: 'middle', mono: true })}

        ${K.txt(36, 636, '建议', { size: 9.5, weight: 600, fill: '#555555' })}
        ${K.rect(36, 644, 314, 68, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 10 })}
        ${K.wrapTxt(46, 664, ['页面加载很快，手写签名顺滑，', '希望后续支持微信一键预填邮箱。'], { size: 10, fill: '#262626', lh: 16 })}

        ${K.btn(36, 728, 314, 42, '提交反馈', 'solid', 12)}
      `;
      const notes = `
        ${K.note('L', 1, 145, ['居中纯白白模', '成功确认徽章'], 156, 166)}
        ${K.note('R', 2, 124, ['二次修改横幅', '支持覆盖原卷'], 368, 75)}
        ${K.note('L', 3, 330, ['等宽回执码盒', '一键复制修改'], 24, 325, { ring: [24, 294, 342, 62] })}
        ${K.note('R', 4, 625, ['悬浮反馈弹窗', '5星评分+意见'], 366, 625, { ring: [20, 480, 346, 308] })}
      `;
      return K.frame(uid, body, notes, { aria: 'W36 回执二次修改与反馈 方案A' });
    },

    B(uid) {
      const body = `
        <!-- Upper Asymmetric Success Receipt Card -->
        ${K.rect(14, 58, 362, 294, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.2, rx: 20 })}
        ${medallionClay(66, 114, 29)}
        ${tag(112, 84, '已提交', { dark: true, h: 17, size: 7.5, rx: 8.5 })}
        ${K.txt(112, 120, '提交成功', { size: 22, weight: 800 })}
        ${K.txt(112, 139, '开普勒 2026秋季招新', { size: 10, fill: '#555555' })}

        <!-- Receipt Capsule -->
        ${K.rect(28, 166, 334, 54, { fill: '#F7F7F7', stroke: '#BFBFBF', rx: 14 })}
        ${K.txt(42, 185, '回执码', { size: 8, fill: '#777777' })}
        ${K.txt(42, 207, 'TP-2612-6F5DD', { size: 15, weight: 800, mono: true })}
        ${K.btn(288, 179, 62, 28, '复制', 'solid', 14)}

        <!-- Secondary Edit Inset Pill (no ?edit= jargon) -->
        ${K.rect(28, 236, 334, 34, { fill: '#FAFAFA', stroke: '#1A1A1A', dash: '4 3', rx: 12 })}
        ${tag(38, 245, '修改中', { dark: true, h: 16, size: 7, rx: 8 })}
        ${K.txt(92, 257, 'TP-2612-6F5DD', { size: 9, weight: 700, mono: true })}

        <!-- 2-Column Action Buttons -->
        ${K.btn(28, 288, 186, 44, '修改已提交内容', 'solid', 22)}
        ${K.btn(224, 288, 138, 44, '再填一份', 'outline', 22)}

        <!-- Lower Thumb-Zone Floating Feedback Modal -->
        ${K.rect(18, 384, 360, 326, { fill: '#D4D4D4', stroke: 'none', rx: 22 })}
        ${K.rect(14, 380, 360, 326, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.5, rx: 22 })}
        ${K.clayOrb(40, 412, 14)}
        ${K.txt(62, 416, '产品反馈', { size: 13, weight: 700 })}
        ${K.ico(344, 402, 15, 'close')}
        ${K.line(28, 438, 360, 438, { stroke: '#E5E5E5' })}

        ${K.stars(91, 456, 4, 5, 36)}
        <!-- Quick Sentiment Pills -->
        ${K.pill(46, 506, 72, 24, '填写顺滑', true)}
        ${K.pill(124, 506, 72, 24, '排版清晰', true)}
        ${K.pill(202, 506, 68, 24, '签名好用', false)}
        ${K.pill(276, 506, 66, 24, '略长', false)}

        ${K.rect(28, 544, 332, 82, { fill: '#FAFAFA', stroke: '#BFBFBF', rx: 14 })}
        ${K.wrapTxt(40, 566, ['整体非常流畅，白模视觉克制舒服，', '期待后续支持导出 PDF 回执！'], { size: 10, fill: '#262626', lh: 16 })}
        ${K.txt(348, 616, '31 / 200', { size: 7.5, fill: '#999999', anchor: 'end', mono: true })}

        ${K.btn(28, 642, 332, 46, '提交反馈', 'solid', 23)}

        <!-- Bottom Floating Utility Mini-Capsule -->
        ${K.rect(42, 738, 306, 52, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.3, rx: 26 })}
        ${K.pill(52, 749, 88, 30, '分享表单', false)}
        ${K.pill(148, 749, 94, 30, '★ 反馈', true)}
        ${K.pill(250, 749, 88, 30, '存回执', false)}
      `;
      const notes = `
        ${K.note('L', 1, 130, ['非对称成功卡', '左白模右标题'], 24, 120)}
        ${K.note('R', 2, 252, ['内嵌修改横幅', '支持双键操作'], 362, 252)}
        ${K.note('L', 3, 515, ['拇指区悬浮弹窗', '含快捷标签与星'], 20, 515, { ring: [14, 380, 360, 326] })}
        ${K.note('R', 4, 760, ['底部三项胶囊', '随手唤起反馈'], 348, 764)}
      `;
      return K.frame(uid, body, notes, { showThumb: true, aria: 'W36 回执二次修改与反馈 方案B' });
    },

    C(uid) {
      const body = `
        <!-- Swiss Editorial Receipt Top Bar -->
        ${K.txt(14, 72, 'RECEIPT', { size: 11.5, weight: 800, mono: true })}
        ${K.txt(376, 72, '2026-12-06 14:22', { size: 8.5, fill: '#777777', anchor: 'end', mono: true })}
        ${K.line(0, 84, 390, 84, { stroke: '#1A1A1A', sw: 1.2 })}

        <!-- Left-text / Right-clay Success Header -->
        ${K.txt(16, 120, 'SUBMITTED', { size: 8, weight: 700, fill: '#555555', mono: true })}
        ${K.txt(16, 152, '提交成功', { size: 24, weight: 800 })}
        ${K.txt(16, 174, '开普勒 2026秋季招新', { size: 10, fill: '#333333' })}

        ${K.rect(282, 96, 94, 96, { fill: '#FFFFFF', stroke: '#999999', rx: 2 })}
        ${medallionClay(329, 144, 27)}
        ${K.line(0, 206, 390, 206, { stroke: '#1A1A1A', sw: 1 })}

        <!-- Hairline Receipt Spec Table -->
        ${K.txt(14, 238, '回执码', { size: 9, fill: '#777777' })}
        ${K.txt(312, 238, 'TP-2612-6F5DD', { size: 12, weight: 800, anchor: 'end', mono: true })}
        ${K.btn(322, 223, 54, 22, '复制', 'solid', 2)}
        ${K.line(0, 256, 390, 256, { stroke: '#E5E5E5' })}

        ${K.btn(14, 276, 216, 36, '修改已提交内容', 'solid', 2)}
        ${K.btn(238, 276, 138, 36, '再填一份', 'outline', 2)}

        <!-- Dashed Secondary Edit Mode Banner Preview (no ?edit= jargon) -->
        ${K.rect(14, 336, 362, 38, { fill: '#F7F7F7', stroke: '#1A1A1A', sw: 0.9, dash: '4 2.5', rx: 2 })}
        ${K.rect(14, 336, 4, 38, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(26, 359, '修改模式 · TP-2612-6F5DD', { size: 9, weight: 700, mono: true })}

        <!-- Sharp Floating Feedback Modal Inset (Overlay) -->
        ${K.rect(19, 428, 358, 358, { fill: '#D4D4D4', stroke: 'none', rx: 2 })}
        ${K.rect(14, 422, 358, 358, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.6, rx: 2 })}
        ${K.rect(14, 422, 358, 34, { fill: '#1A1A1A', stroke: 'none' })}
        ${K.txt(28, 443, '产品反馈', { size: 9.5, weight: 700, fill: '#FFFFFF' })}
        ${K.txt(356, 443, '[×]', { size: 9, fill: '#FFFFFF', anchor: 'end', mono: true })}

        ${K.txt(28, 482, '01 / 整体评分', { size: 8.5, weight: 700, fill: '#555555', mono: true })}
        ${K.txt(356, 482, '4.0 / 5.0', { size: 9.5, weight: 800, anchor: 'end', mono: true })}
        ${K.stars(28, 492, 4, 5, 32)}
        ${K.line(28, 538, 356, 538, { stroke: '#E5E5E5' })}

        ${K.txt(28, 558, '02 / 意见与建议', { size: 8.5, weight: 700, fill: '#555555', mono: true })}
        ${K.rect(28, 566, 328, 84, { fill: '#FAFAFA', stroke: '#1A1A1A', sw: 0.8, rx: 2 })}
        ${K.wrapTxt(38, 586, ['签名板响应迅速，题序标尺很清晰，', '希望后续支持 PDF 回执一键下载。'], { size: 9.5, fill: '#262626', lh: 16 })}
        ${K.line(28, 664, 356, 664, { stroke: '#E5E5E5' })}

        ${K.txt(28, 682, '03 / 联系邮箱 (选填)', { size: 8.5, fill: '#777777', mono: true })}
        ${K.rect(28, 690, 328, 28, { fill: '#FFFFFF', stroke: '#BFBFBF', rx: 2 })}
        ${K.txt(38, 708, 'tyler@studio.cn', { size: 9.5, mono: true })}

        ${K.line(14, 730, 372, 730, { stroke: '#1A1A1A', sw: 0.9 })}
        ${K.btn(28, 740, 126, 30, '暂不反馈', 'outline', 2)}
        ${K.btn(162, 740, 194, 30, '提交反馈', 'solid', 2)}
      `;
      const notes = `
        ${K.note('R', 1, 145, ['左文右图凭证', '方框白模徽章'], 372, 145)}
        ${K.note('L', 2, 220, ['表格线回执码', '复制与双操作'], 14, 232)}
        ${K.note('L', 3, 382, ['左黑杠横幅', '二次修改状态'], 14, 355)}
        ${K.note('R', 4, 595, ['硬阴影锐角窗', '5星+编号意见'], 372, 595, { ring: [14, 422, 358, 358] })}
      `;
      return K.frame(uid, body, notes, { aria: 'W36 回执二次修改与反馈 方案C' });
    },
  };
})();
