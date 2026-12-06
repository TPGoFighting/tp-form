/* TP Form Expo Wireframe Vector Kit — Pure Monochrome Black/White/Gray + Pure White Clay + Blue Handwritten Notes */
(function () {
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // ViewBox: 680 x 884 — Phone 390x844 centered at x=145, y=20
  // Left margin for blue notes: x=8..136 (128px); Right margin: x=544..672 (128px)
  const PX = 145;
  const PY = 20;
  const PW = 390;
  const PH = 844;

  const FONT_UI = "-apple-system, 'PingFang SC', 'Helvetica Neue', sans-serif";
  const FONT_MONO = "'SF Mono', 'Menlo', 'Monaco', monospace";
  const FONT_HAND = "'Hannotate SC', 'HanziPen SC', 'Bradley Hand', 'Noteworthy', 'Kaiti SC', cursive";
  const BLUE = '#1D4ED8';
  const BLUE_SOFT = 'rgba(29, 78, 216, 0.22)';

  const K = {
    PW,
    PH,
    esc,
    FONT_UI,
    FONT_MONO,
    FONT_HAND,
    BLUE,

    /* Basic Shapes */
    rect(x, y, w, h, opts = {}) {
      const {
        fill = '#FFFFFF',
        stroke = '#1A1A1A',
        sw = 1,
        rx = 0,
        dash = '',
        op = 1,
      } = opts;
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}${op < 1 ? ` opacity="${op}"` : ''} />`;
    },

    line(x1, y1, x2, y2, opts = {}) {
      const { stroke = '#D4D4D4', sw = 1, dash = '' } = opts;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''} />`;
    },

    circle(cx, cy, r, opts = {}) {
      const { fill = '#FFFFFF', stroke = '#1A1A1A', sw = 1, dash = '' } = opts;
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''} />`;
    },

    txt(x, y, text, opts = {}) {
      const {
        size = 12,
        weight = 400,
        fill = '#1A1A1A',
        anchor = 'start',
        mono = false,
        ls = 0,
      } = opts;
      return `<text x="${x}" y="${y}" font-family="${mono ? FONT_MONO : FONT_UI}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${ls ? ` letter-spacing="${ls}"` : ''}>${esc(text)}</text>`;
    },

    /* Multi-line text inside phone */
    wrapTxt(x, y, lines, opts = {}) {
      const lh = opts.lh ?? (opts.size ?? 11) + 5;
      return lines.map((ln, i) => K.txt(x, y + i * lh, ln, opts)).join('');
    },

    /* Skeleton text line bars */
    skel(x, y, w, h = 6, fill = '#E2E2E2') {
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" />`;
    },

    /* Simple monochrome icon placeholder */
    ico(x, y, s = 16, kind = 'box') {
      const cx = x + s / 2;
      const cy = y + s / 2;
      if (kind === 'back') {
        return `<path d="M${x + s * 0.65} ${y + s * 0.2} L${x + s * 0.3} ${cy} L${x + s * 0.65} ${y + s * 0.8}" fill="none" stroke="#1A1A1A" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      if (kind === 'plus') {
        return `<path d="M${cx} ${y + 3} V${y + s - 3} M${x + 3} ${cy} H${x + s - 3}" stroke="#1A1A1A" stroke-width="1.6" stroke-linecap="round"/>`;
      }
      if (kind === 'close') {
        return `<path d="M${x + 3.5} ${y + 3.5} L${x + s - 3.5} ${y + s - 3.5} M${x + s - 3.5} ${y + 3.5} L${x + 3.5} ${y + s - 3.5}" stroke="#1A1A1A" stroke-width="1.5" stroke-linecap="round"/>`;
      }
      if (kind === 'search') {
        return `<circle cx="${cx - 1.5}" cy="${cy - 1.5}" r="${s * 0.28}" fill="none" stroke="#555" stroke-width="1.4"/><line x1="${cx + s * 0.1}" y1="${cy + s * 0.1}" x2="${x + s - 2}" y2="${y + s - 2}" stroke="#555" stroke-width="1.4" stroke-linecap="round"/>`;
      }
      if (kind === 'menu') {
        return `<path d="M${x + 2} ${y + 4} H${x + s - 2} M${x + 2} ${cy} H${x + s - 2} M${x + 2} ${y + s - 4} H${x + s - 2}" stroke="#1A1A1A" stroke-width="1.4" stroke-linecap="round"/>`;
      }
      if (kind === 'dots') {
        return `<circle cx="${x + 4}" cy="${cy}" r="1.4" fill="#555"/><circle cx="${cx}" cy="${cy}" r="1.4" fill="#555"/><circle cx="${x + s - 4}" cy="${cy}" r="1.4" fill="#555"/>`;
      }
      if (kind === 'grip') {
        let g = '';
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 2; c++) {
            g += `<circle cx="${x + 5 + c * 5}" cy="${y + 3 + r * 5}" r="1.2" fill="#888"/>`;
          }
        }
        return g;
      }
      if (kind === 'chev') {
        return `<path d="M${x + s * 0.35} ${y + s * 0.25} L${x + s * 0.65} ${cy} L${x + s * 0.35} ${y + s * 0.75}" fill="none" stroke="#888" stroke-width="1.3" stroke-linecap="round"/>`;
      }
      if (kind === 'check') {
        return `<path d="M${x + 3} ${cy} L${cx - 1} ${y + s - 4} L${x + s - 3} ${y + 4}" fill="none" stroke="#1A1A1A" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      if (kind === 'lock') {
        return `<rect x="${x + 3}" y="${cy - 1}" width="${s - 6}" height="${s * 0.48}" rx="2" fill="none" stroke="#1A1A1A" stroke-width="1.3"/><path d="M${x + 5} ${cy - 1} V${y + 5} A3 3 0 0 1 ${x + s - 5} ${y + 5} V${cy - 1}" fill="none" stroke="#1A1A1A" stroke-width="1.3"/>`;
      }
      if (kind === 'spark') {
        return `<path d="M${cx} ${y + 1.5} L${cx + 2} ${cy - 2} L${x + s - 1.5} ${cy} L${cx + 2} ${cy + 2} L${cx} ${y + s - 1.5} L${cx - 2} ${cy + 2} L${x + 1.5} ${cy} L${cx - 2} ${cy - 2} Z" fill="none" stroke="#1A1A1A" stroke-width="1.2"/>`;
      }
      if (kind === 'send') {
        return `<path d="M${cx} ${y + s - 3} V${y + 3.5} M${cx - 4} ${y + 7.5} L${cx} ${y + 3} L${cx + 4} ${y + 7.5}" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      if (kind === 'undo') {
        return `<path d="M${x + 4} ${cy - 1} H${x + s - 4} A3.5 3.5 0 0 1 ${x + s - 4} ${cy + 5} H${x + 7} M${x + 6.5} ${cy - 4} L${x + 3.5} ${cy - 1} L${x + 6.5} ${cy + 2}" fill="none" stroke="#333" stroke-width="1.3" stroke-linecap="round"/>`;
      }
      if (kind === 'redo') {
        return `<path d="M${x + s - 4} ${cy - 1} H${x + 4} A3.5 3.5 0 0 0 ${x + 4} ${cy + 5} H${x + s - 7} M${x + s - 6.5} ${cy - 4} L${x + s - 3.5} ${cy - 1} L${x + s - 6.5} ${cy + 2}" fill="none" stroke="#888" stroke-width="1.3" stroke-linecap="round"/>`;
      }
      if (kind === 'trash') {
        return `<path d="M${x + 3} ${y + 4.5} H${x + s - 3} M${x + 5} ${y + 4.5} V${y + s - 3} H${x + s - 5} V${y + 4.5} M${x + 6.5} ${y + 2.5} H${x + s - 6.5}" fill="none" stroke="#555" stroke-width="1.2" stroke-linecap="round"/>`;
      }
      if (kind === 'share') {
        return `<path d="M${cx} ${y + 10} V${y + 2.5} M${cx - 3.5} ${y + 5.5} L${cx} ${y + 2} L${cx + 3.5} ${y + 5.5} M${x + 3.5} ${y + 9} V${y + s - 2.5} H${x + s - 3.5} V${y + 9}" fill="none" stroke="#1A1A1A" stroke-width="1.25" stroke-linecap="round"/>`;
      }
      if (kind === 'copy') {
        return `<rect x="${x + 5}" y="${y + 5}" width="${s - 8}" height="${s - 8}" rx="1.5" fill="#FFF" stroke="#555" stroke-width="1.2"/><path d="M${x + 3} ${y + s - 5} V${y + 3} H${x + s - 5}" fill="none" stroke="#555" stroke-width="1.2"/>`;
      }
      if (kind === 'eye') {
        return `<path d="M${x + 2} ${cy} Q${cx} ${y + 3} ${x + s - 2} ${cy} Q${cx} ${y + s - 3} ${x + 2} ${cy} Z" fill="none" stroke="#1A1A1A" stroke-width="1.2"/><circle cx="${cx}" cy="${cy}" r="2" fill="none" stroke="#1A1A1A" stroke-width="1.2"/>`;
      }
      if (kind === 'gear') {
        return `<circle cx="${cx}" cy="${cy}" r="${s * 0.28}" fill="none" stroke="#333" stroke-width="1.3" stroke-dasharray="2.5 1.5"/><circle cx="${cx}" cy="${cy}" r="1.8" fill="#333"/>`;
      }
      if (kind === 'key') {
        return `<circle cx="${x + 6}" cy="${cy}" r="3.2" fill="none" stroke="#1A1A1A" stroke-width="1.25"/><path d="M${x + 9.2} ${cy} H${x + s - 2} M${x + s - 4} ${cy} V${cy + 2.8}" stroke="#1A1A1A" stroke-width="1.25" stroke-linecap="round"/>`;
      }
      if (kind === 'folder') {
        return `<path d="M${x + 2} ${y + 4.5} H${x + 7} L${x + 9} ${y + 6.5} H${x + s - 2} V${y + s - 3} H${x + 2} Z" fill="none" stroke="#333" stroke-width="1.2" stroke-linejoin="round"/>`;
      }
      if (kind === 'chart') {
        return `<rect x="${x + 2.5}" y="${y + 9}" width="3" height="${s - 11.5}" fill="none" stroke="#333" stroke-width="1.1"/><rect x="${x + 6.5}" y="${y + 5}" width="3" height="${s - 7.5}" fill="none" stroke="#333" stroke-width="1.1"/><rect x="${x + 10.5}" y="${y + 3}" width="3" height="${s - 5.5}" fill="none" stroke="#333" stroke-width="1.1"/>`;
      }
      if (kind === 'doc') {
        return `<rect x="${x + 3}" y="${y + 2}" width="${s - 6}" height="${s - 4}" rx="1.5" fill="none" stroke="#333" stroke-width="1.2"/><line x1="${x + 5.5}" y1="${y + 6}" x2="${x + s - 5.5}" y2="${y + 6}" stroke="#333" stroke-width="1"/><line x1="${x + 5.5}" y1="${y + 9.5}" x2="${x + s - 7}" y2="${y + 9.5}" stroke="#333" stroke-width="1"/>`;
      }
      if (kind === 'user') {
        return `<circle cx="${cx}" cy="${y + 6}" r="3" fill="none" stroke="#333" stroke-width="1.2"/><path d="M${x + 3} ${y + s - 2.5} Q${cx} ${y + s - 7} ${x + s - 3} ${y + s - 2.5}" fill="none" stroke="#333" stroke-width="1.2"/>`;
      }
      if (kind === 'grid') {
        return `<rect x="${x + 2.5}" y="${y + 2.5}" width="4.5" height="4.5" fill="none" stroke="#333" stroke-width="1.1"/><rect x="${x + 9}" y="${y + 2.5}" width="4.5" height="4.5" fill="none" stroke="#333" stroke-width="1.1"/><rect x="${x + 2.5}" y="${y + 9}" width="4.5" height="4.5" fill="none" stroke="#333" stroke-width="1.1"/><rect x="${x + 9}" y="${y + 9}" width="4.5" height="4.5" fill="none" stroke="#333" stroke-width="1.1"/>`;
      }
      return `<rect x="${x + 2}" y="${y + 2}" width="${s - 4}" height="${s - 4}" rx="2" fill="none" stroke="#666" stroke-width="1.1"/><line x1="${x + 2}" y1="${y + 2}" x2="${x + s - 2}" y2="${y + s - 2}" stroke="#CCC" stroke-width="0.8"/>`;
    },

    /* === PURE WHITE CLAY MOCKUP PLACEHOLDERS (纯白白模占位) === */
    clayBox(x, y, w, h, label = '纯白白模占位', opts = {}) {
      const rx = opts.rx ?? 12;
      const shape = opts.shape ?? 'cube'; // 'cube' | 'arch' | 'cards' | 'sphere' | 'poster' | 'flat'
      const cx = x + w / 2;
      const cy = y + h / 2 - (label ? 7 : 0);
      const u = Math.min(w, h) * 0.34;

      let fig = '';
      if (shape === 'cube' && h >= 58) {
        // Pure white isometric cube sculpture silhouette
        const top = `${cx},${cy - u * 0.85} ${cx + u * 0.9},${cy - u * 0.35} ${cx},${cy + u * 0.15} ${cx - u * 0.9},${cy - u * 0.35}`;
        const left = `${cx - u * 0.9},${cy - u * 0.35} ${cx},${cy + u * 0.15} ${cx},${cy + u * 1.05} ${cx - u * 0.9},${cy + u * 0.55}`;
        const right = `${cx + u * 0.9},${cy - u * 0.35} ${cx},${cy + u * 0.15} ${cx},${cy + u * 1.05} ${cx + u * 0.9},${cy + u * 0.55}`;
        fig = `
          <ellipse cx="${cx}" cy="${cy + u * 1.18}" rx="${u * 0.95}" ry="${u * 0.22}" fill="#EFEFEF" />
          <polygon points="${left}" fill="#FFFFFF" stroke="#BDBDBD" stroke-width="1" stroke-linejoin="round"/>
          <polygon points="${right}" fill="#F7F7F7" stroke="#BDBDBD" stroke-width="1" stroke-linejoin="round"/>
          <polygon points="${top}" fill="#FFFFFF" stroke="#8C8C8C" stroke-width="1.1" stroke-linejoin="round"/>
          <text x="${cx}" y="${cy - u * 0.28}" font-family="${FONT_MONO}" font-size="${Math.max(8, Math.min(12, u * 0.45))}" font-weight="700" fill="#B0B0B0" text-anchor="middle">TP</text>`;
      } else if (shape === 'arch' && h >= 54) {
        // Pure white minimal gallery arch clay model
        const aw = Math.min(w * 0.42, 86);
        const ah = Math.min(h * 0.58, 66);
        const ax = cx - aw / 2;
        const ay = cy - ah / 2 + 4;
        fig = `
          <rect x="${ax - 12}" y="${ay + ah - 6}" width="${aw + 24}" height="6" rx="2" fill="#F0F0F0" stroke="#D4D4D4" stroke-width="0.8"/>
          <path d="M${ax} ${ay + ah - 6} V${ay + aw * 0.45} A${aw / 2} ${aw * 0.45} 0 0 1 ${ax + aw} ${ay + aw * 0.45} V${ay + ah - 6} Z" fill="#FFFFFF" stroke="#999" stroke-width="1.1"/>
          <path d="M${ax + 12} ${ay + ah - 6} V${ay + aw * 0.46} A${aw / 2 - 12} ${aw * 0.34} 0 0 1 ${ax + aw - 12} ${ay + aw * 0.46} V${ay + ah - 6} Z" fill="#FAFAFA" stroke="#CFCFCF" stroke-width="0.9"/>
          <rect x="${cx - 10}" y="${ay + ah * 0.38}" width="20" height="20" rx="4" fill="#FFFFFF" stroke="#A3A3A3" stroke-width="1"/>`;
      } else if (shape === 'cards' && h >= 52) {
        const cw = Math.min(w * 0.46, 88);
        const ch = Math.min(h * 0.5, 52);
        fig = `
          <rect x="${cx - cw / 2 + 12}" y="${cy - ch / 2 - 5}" width="${cw}" height="${ch}" rx="8" fill="#FAFAFA" stroke="#CFCFCF" stroke-width="1"/>
          <rect x="${cx - cw / 2}" y="${cy - ch / 2 + 3}" width="${cw}" height="${ch}" rx="8" fill="#FFFFFF" stroke="#9A9A9A" stroke-width="1.1"/>
          <line x1="${cx - cw / 2 + 10}" y1="${cy - ch / 2 + 18}" x2="${cx + cw / 2 - 16}" y2="${cy - ch / 2 + 18}" stroke="#D8D8D8" stroke-width="3" stroke-linecap="round"/>
          <line x1="${cx - cw / 2 + 10}" y1="${cy - ch / 2 + 29}" x2="${cx + cw / 2 - 28}" y2="${cy - ch / 2 + 29}" stroke="#E8E8E8" stroke-width="2.5" stroke-linecap="round"/>`;
      } else if (shape === 'sphere' && h >= 44) {
        const r = Math.min(u * 0.95, 34);
        fig = `
          <ellipse cx="${cx}" cy="${cy + r + 5}" rx="${r * 0.85}" ry="${r * 0.2}" fill="#EFEFEF"/>
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFFFFF" stroke="#8C8C8C" stroke-width="1.2"/>
          <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * 0.34}" fill="none" stroke="#D8D8D8" stroke-width="0.8" stroke-dasharray="3 2"/>
          <ellipse cx="${cx - r * 0.26}" cy="${cy - r * 0.28}" rx="${r * 0.22}" ry="${r * 0.12}" fill="#FFFFFF" stroke="#D4D4D4" stroke-width="0.7" transform="rotate(-25 ${cx - r * 0.26} ${cy - r * 0.28})"/>`;
      }

      return `
        <g>
          <!-- Subtle neutral clay drop offset -->
          <rect x="${x + 2}" y="${y + 3}" width="${w}" height="${h}" rx="${rx}" fill="#EFEFEF"/>
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="#FFFFFF" stroke="#B5B5B5" stroke-width="1.1"/>
          <!-- Drafting corner crop ticks -->
          <line x1="${x + 6}" y1="${y + 6}" x2="${x + 14}" y2="${y + 6}" stroke="#DCDCDC" stroke-width="0.8"/>
          <line x1="${x + 6}" y1="${y + 6}" x2="${x + 6}" y2="${y + 14}" stroke="#DCDCDC" stroke-width="0.8"/>
          <line x1="${x + w - 6}" y1="${y + h - 6}" x2="${x + w - 14}" y2="${y + h - 6}" stroke="#DCDCDC" stroke-width="0.8"/>
          <line x1="${x + w - 6}" y1="${y + h - 6}" x2="${x + w - 6}" y2="${y + h - 14}" stroke="#DCDCDC" stroke-width="0.8"/>
          ${fig}
          ${label ? `<text x="${cx}" y="${y + h - 10}" font-family="${FONT_MONO}" font-size="9" fill="#8C8C8C" text-anchor="middle">[ ${esc(label)} ]</text>` : ''}
        </g>`;
    },

    clayOrb(cx, cy, r = 24, tag = '') {
      // Pure white clay blinking robot Orb placeholder
      return `
        <g>
          <circle cx="${cx + 1.5}" cy="${cy + 2.5}" r="${r}" fill="#E6E6E6"/>
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.35"/>
          <circle cx="${cx}" cy="${cy}" r="${r * 0.72}" fill="#FFFFFF" stroke="#BDBDBD" stroke-width="0.9" stroke-dasharray="2.5 2"/>
          <!-- Blinking dot eyes in monochrome -->
          <rect x="${cx - r * 0.28}" y="${cy - r * 0.14}" width="${r * 0.14}" height="${r * 0.28}" rx="${r * 0.07}" fill="#1A1A1A"/>
          <rect x="${cx + r * 0.14}" y="${cy - r * 0.14}" width="${r * 0.14}" height="${r * 0.28}" rx="${r * 0.07}" fill="#1A1A1A"/>
          ${tag ? K.txt(cx, cy + r + 13, tag, { size: 8.5, fill: '#777', anchor: 'middle', mono: true }) : ''}
        </g>`;
    },

    clayQr(x, y, s = 84) {
      const cells = 7;
      const cw = (s - 14) / cells;
      let dots = '';
      const pat = [
        '1110111',
        '1010101',
        '1110111',
        '0001010',
        '1011001',
        '1000101',
        '1110110',
      ];
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          if (pat[r][c] === '1') {
            dots += `<rect x="${x + 7 + c * cw}" y="${y + 7 + r * cw}" width="${cw - 1.2}" height="${cw - 1.2}" fill="#262626"/>`;
          }
        }
      }
      return `<g>${K.rect(x, y, s, s, { fill: '#FFFFFF', stroke: '#999', rx: 8 })}${dots}</g>`;
    },

    /* === WIREFRAME UI PRIMITIVES === */
    btn(x, y, w, h, label, variant = 'solid', rx = 10) {
      if (variant === 'solid') {
        return `<g>${K.rect(x, y, w, h, { fill: '#1A1A1A', stroke: '#1A1A1A', rx })}${K.txt(x + w / 2, y + h / 2 + 4, label, { size: 11.5, weight: 600, fill: '#FFFFFF', anchor: 'middle' })}</g>`;
      }
      if (variant === 'dashed') {
        return `<g>${K.rect(x, y, w, h, { fill: '#FFFFFF', stroke: '#888888', dash: '4 3', rx })}${K.txt(x + w / 2, y + h / 2 + 4, label, { size: 11, weight: 500, fill: '#444444', anchor: 'middle' })}</g>`;
      }
      if (variant === 'soft') {
        return `<g>${K.rect(x, y, w, h, { fill: '#F2F2F2', stroke: '#D4D4D4', rx })}${K.txt(x + w / 2, y + h / 2 + 4, label, { size: 11, weight: 500, fill: '#1A1A1A', anchor: 'middle' })}</g>`;
      }
      return `<g>${K.rect(x, y, w, h, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.1, rx })}${K.txt(x + w / 2, y + h / 2 + 4, label, { size: 11, weight: 500, fill: '#1A1A1A', anchor: 'middle' })}</g>`;
    },

    pill(x, y, w, h, label, active = false) {
      return `<g>${K.rect(x, y, w, h, {
        fill: active ? '#1A1A1A' : '#FFFFFF',
        stroke: active ? '#1A1A1A' : '#C8C8C8',
        rx: h / 2,
      })}${K.txt(x + w / 2, y + h / 2 + 3.5, label, {
        size: 10,
        weight: active ? 600 : 400,
        fill: active ? '#FFFFFF' : '#444444',
        anchor: 'middle',
      })}</g>`;
    },

    chipRow(x, y, items, activeIdx = 0, h = 26, gap = 6) {
      let cx = x;
      let out = '';
      items.forEach((lbl, idx) => {
        const w = Math.max(42, lbl.length * 10.5 + 18);
        if (cx + w <= 382) {
          out += K.pill(cx, y, w, h, lbl, idx === activeIdx);
        }
        cx += w + gap;
      });
      return out;
    },

    seg(x, y, w, h, items, activeIdx = 0, rx = 10) {
      const sw = (w - 6) / items.length;
      let out = K.rect(x, y, w, h, { fill: '#F1F1F1', stroke: '#D4D4D4', rx });
      items.forEach((lbl, i) => {
        const sx = x + 3 + i * sw;
        if (i === activeIdx) {
          out += K.rect(sx, y + 3, sw, h - 6, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1, rx: Math.max(4, rx - 3) });
        }
        out += K.txt(sx + sw / 2, y + h / 2 + 3.5, lbl, {
          size: 10.5,
          weight: i === activeIdx ? 600 : 400,
          fill: i === activeIdx ? '#1A1A1A' : '#666666',
          anchor: 'middle',
        });
      });
      return out;
    },

    input(x, y, w, label, placeholder = '', opts = {}) {
      const h = opts.h ?? 38;
      const req = opts.req ? ' *' : '';
      const filled = opts.value !== undefined;
      const ly = label ? y + 12 : y;
      const by = label ? y + 18 : y;
      return `<g>
        ${label ? K.txt(x, ly, label + req, { size: 10.5, weight: 600, fill: '#262626' }) : ''}
        ${K.rect(x, by, w, h, { fill: opts.fill ?? '#FFFFFF', stroke: opts.focused ? '#1A1A1A' : '#BFBFBF', sw: opts.focused ? 1.5 : 1, rx: opts.rx ?? 8, dash: opts.dash ?? '' })}
        ${opts.icon ? K.ico(x + 9, by + (h - 14) / 2, 14, opts.icon) : ''}
        ${K.txt(x + (opts.icon ? 28 : 11), by + h / 2 + 3.8, filled ? opts.value : placeholder, { size: 11, fill: filled ? '#1A1A1A' : '#999999', mono: opts.mono })}
        ${opts.right ? K.txt(x + w - 10, by + h / 2 + 3.5, opts.right, { size: 9.5, fill: '#777', anchor: 'end', mono: true }) : ''}
      </g>`;
    },

    toggle(x, y, on = true) {
      return `<g>
        ${K.rect(x, y, 36, 20, { fill: on ? '#1A1A1A' : '#E5E5E5', stroke: on ? '#1A1A1A' : '#BFBFBF', rx: 10 })}
        <circle cx="${on ? x + 26 : x + 10}" cy="${y + 10}" r="7.2" fill="#FFFFFF" stroke="#888" stroke-width="0.6"/>
      </g>`;
    },

    radio(x, y, label, checked = false) {
      return `<g>
        <circle cx="${x + 7}" cy="${y + 7}" r="6.5" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="${checked ? 1.6 : 1}"/>
        ${checked ? `<circle cx="${x + 7}" cy="${y + 7}" r="3.2" fill="#1A1A1A"/>` : ''}
        ${K.txt(x + 20, y + 11, label, { size: 11, fill: '#1A1A1A', weight: checked ? 600 : 400 })}
      </g>`;
    },

    checkbox(x, y, label, checked = false) {
      return `<g>
        ${K.rect(x, y, 14, 14, { fill: checked ? '#1A1A1A' : '#FFFFFF', stroke: '#1A1A1A', rx: 3 })}
        ${checked ? `<path d="M${x + 3} ${y + 7} L${x + 6} ${y + 10} L${x + 11} ${y + 4}" fill="none" stroke="#FFF" stroke-width="1.5" stroke-linecap="round"/>` : ''}
        ${K.txt(x + 21, y + 11, label, { size: 11, fill: '#1A1A1A' })}
      </g>`;
    },

    stars(x, y, filled = 4, total = 5, size = 24) {
      let out = '';
      for (let i = 0; i < total; i++) {
        const bx = x + i * (size + 7);
        out += K.rect(bx, y, size, size, { fill: i < filled ? '#262626' : '#FFFFFF', stroke: '#888', rx: 6 });
        out += K.txt(bx + size / 2, y + size / 2 + 4, '★', { size: 11, fill: i < filled ? '#FFFFFF' : '#999', anchor: 'middle' });
      }
      return out;
    },

    nps(x, y, w, selected = 9) {
      const gap = 3;
      const bw = (w - gap * 10) / 11;
      let out = '';
      for (let i = 0; i <= 10; i++) {
        const bx = x + i * (bw + gap);
        const act = i === selected;
        out += K.rect(bx, y, bw, 28, { fill: act ? '#1A1A1A' : '#FFFFFF', stroke: act ? '#1A1A1A' : '#BDBDBD', rx: 6 });
        out += K.txt(bx + bw / 2, y + 18, String(i), { size: 9.5, weight: act ? 700 : 500, fill: act ? '#FFFFFF' : '#333', anchor: 'middle', mono: true });
      }
      return out;
    },

    sigPad(x, y, w, h = 64) {
      return `<g>
        ${K.rect(x, y, w, h, { fill: '#FFFFFF', stroke: '#999', dash: '4 3', rx: 8 })}
        <path d="M${x + 24} ${y + h * 0.62} C${x + 48} ${y + h * 0.18}, ${x + 66} ${y + h * 0.78}, ${x + 98} ${y + h * 0.42} S${x + 148} ${y + h * 0.72}, ${x + 190} ${y + h * 0.38} T${x + Math.min(w - 28, 250)} ${y + h * 0.52}" fill="none" stroke="#1A1A1A" stroke-width="1.8" stroke-linecap="round"/>
        ${K.line(x + 16, y + h - 14, x + w - 16, y + h - 14, { stroke: '#E0E0E0', dash: '2 2' })}
        ${K.txt(x + w - 12, y + 13, '重签', { size: 9, fill: '#777', anchor: 'end' })}
      </g>`;
    },

    hbar(x, y, w, label, pct, countStr = '') {
      const fillW = Math.max(4, Math.round((w * pct) / 100));
      return `<g>
        ${K.txt(x, y + 10, label, { size: 10, fill: '#262626', weight: 500 })}
        ${K.txt(x + w, y + 10, countStr || `${pct}%`, { size: 9.5, fill: '#666', anchor: 'end', mono: true })}
        ${K.rect(x, y + 15, w, 6, { fill: '#EBEBEB', stroke: 'none', rx: 3 })}
        ${K.rect(x, y + 15, fillW, 6, { fill: '#262626', stroke: 'none', rx: 3 })}
      </g>`;
    },

    barChart(x, y, w, h, vals = [25, 40, 32, 68, 52, 85, 62], labels = ['一', '二', '三', '四', '五', '六', '日']) {
      const max = Math.max(...vals, 1);
      const bw = (w - 16) / vals.length;
      let out = K.line(x, y + h - 18, x + w, y + h - 18, { stroke: '#CCCCCC' });
      out += K.line(x, y + (h - 24) * 0.5, x + w, y + (h - 24) * 0.5, { stroke: '#EAEAEA', dash: '3 3' });
      vals.forEach((v, i) => {
        const bh = Math.max(4, ((h - 28) * v) / max);
        const bx = x + 8 + i * bw + bw * 0.2;
        out += K.rect(bx, y + h - 18 - bh, bw * 0.6, bh, { fill: i === vals.length - 2 ? '#1A1A1A' : '#C6C6C6', stroke: '#777', sw: 0.6, rx: 2 });
        if (labels[i]) out += K.txt(bx + bw * 0.3, y + h - 5, labels[i], { size: 8.5, fill: '#777', anchor: 'middle', mono: true });
      });
      return out;
    },

    listRow(x, y, w, h, title, sub = '', opts = {}) {
      return `<g>
        ${opts.card ? K.rect(x, y, w, h, { fill: '#FFFFFF', stroke: '#C8C8C8', rx: opts.rx ?? 10 }) : K.line(x, y + h, x + w, y + h, { stroke: '#E5E5E5' })}
        ${opts.bar ? K.rect(x, y + 6, 3, h - 12, { fill: opts.bar, stroke: 'none', rx: 1.5 }) : ''}
        ${opts.ico ? K.ico(x + (opts.card ? 12 : 6), y + (h - 16) / 2, 16, opts.ico) : ''}
        ${K.txt(x + (opts.ico ? (opts.card ? 34 : 28) : (opts.card ? 12 : 8)), y + (sub ? h / 2 - 2 : h / 2 + 4), title, { size: 11.5, weight: 600, fill: '#1A1A1A' })}
        ${sub ? K.txt(x + (opts.ico ? (opts.card ? 34 : 28) : (opts.card ? 12 : 8)), y + h / 2 + 13, sub, { size: 9.5, fill: '#777777', mono: opts.monoSub }) : ''}
        ${opts.right ? K.txt(x + w - (opts.chev ? 24 : 10), y + h / 2 + 3.5, opts.right, { size: 9.5, fill: '#666', anchor: 'end', mono: true }) : ''}
        ${opts.toggle !== undefined ? K.toggle(x + w - 44, y + (h - 20) / 2, opts.toggle) : ''}
        ${opts.chev ? K.ico(x + w - 20, y + (h - 14) / 2, 14, 'chev') : ''}
      </g>`;
    },

    /* Authentic hatched drafting scrim (zero color / zero blur!) */
    scrim(y = 0, h = PH) {
      return `<rect x="0" y="${y}" width="${PW}" height="${h}" fill="url(#wf-hatch)" opacity="0.55"/>`;
    },

    /* Scheme A: iOS Bottom Sheet */
    sheet(topY, title, bodyHtml, opts = {}) {
      const h = PH - topY;
      return `<g>
        ${K.scrim(0, PH)}
        <rect x="0" y="${topY}" width="${PW}" height="${h}" rx="22" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.35"/>
        <rect x="${PW / 2 - 20}" y="${topY + 9}" width="40" height="4" rx="2" fill="#BDBDBD"/>
        ${title ? K.txt(opts.center ? PW / 2 : 18, topY + 34, title, { size: 13.5, weight: 700, anchor: opts.center ? 'middle' : 'start' }) : ''}
        ${opts.right ? K.txt(PW - 18, topY + 33, opts.right, { size: 10.5, weight: 600, fill: '#444', anchor: 'end' }) : (title ? K.ico(PW - 34, topY + 21, 16, 'close') : '')}
        ${title ? K.line(0, topY + 46, PW, topY + 46, { stroke: '#E5E5E5' }) : ''}
        ${bodyHtml}
      </g>`;
    },

    /* Scheme B: Floating Centered Card Modal */
    floatModal(y, h, title, bodyHtml, opts = {}) {
      const mx = opts.mx ?? 14;
      const mw = PW - mx * 2;
      return `<g>
        ${K.scrim(0, PH)}
        <rect x="${mx + 3}" y="${y + 4}" width="${mw}" height="${h}" rx="20" fill="#CFCFCF"/>
        <rect x="${mx}" y="${y}" width="${mw}" height="${h}" rx="20" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.4"/>
        ${title ? K.txt(mx + 16, y + 28, title, { size: 13, weight: 700 }) : ''}
        ${title ? K.ico(mx + mw - 30, y + 16, 15, 'close') : ''}
        ${title ? K.line(mx, y + 40, mx + mw, y + 40, { stroke: '#E5E5E5' }) : ''}
        ${bodyHtml}
      </g>`;
    },

    /* Scheme C: Right-side 82% Peek Drawer (keeps left 18% canvas visible!) */
    peekDrawer(title, bodyHtml, opts = {}) {
      const dx = opts.dx ?? 68;
      const dw = PW - dx;
      return `<g>
        <rect x="0" y="0" width="${dx}" height="${PH}" fill="url(#wf-hatch)" opacity="0.4"/>
        <rect x="${dx}" y="44" width="${dw}" height="${PH - 44}" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.35"/>
        <rect x="${dx + 6}" y="${PH / 2 - 22}" width="3.5" height="44" rx="2" fill="#BFBFBF"/>
        ${K.txt(dx + 18, 72, title, { size: 13, weight: 700 })}
        ${opts.right ? K.txt(PW - 14, 71, opts.right, { size: 10, fill: '#555', anchor: 'end', mono: true }) : K.ico(PW - 28, 59, 15, 'close')}
        ${K.line(dx, 84, PW, 84, { stroke: '#1A1A1A', sw: 1 })}
        ${bodyHtml}
      </g>`;
    },

    /* Compact Monochrome iOS Keyboard Wireframe */
    keyboard(y = 638) {
      let out = K.rect(0, y, PW, PH - y, { fill: '#EDEDED', stroke: '#CFCFCF' });
      const rows = [10, 9, 7];
      rows.forEach((cnt, r) => {
        const kw = (PW - 24 - (cnt - 1) * 5) / (r === 2 ? 9.5 : cnt);
        const startX = (PW - (cnt * kw + (cnt - 1) * 5)) / 2;
        for (let i = 0; i < cnt; i++) {
          out += K.rect(startX + i * (kw + 5), y + 10 + r * 42, kw, 34, { fill: '#FFFFFF', stroke: '#C8C8C8', rx: 5 });
        }
      });
      out += K.rect(12, y + 136, 78, 32, { fill: '#DCDCDC', stroke: '#BFBFBF', rx: 5 });
      out += K.rect(96, y + 136, 198, 32, { fill: '#FFFFFF', stroke: '#C8C8C8', rx: 5 });
      out += K.rect(300, y + 136, 78, 32, { fill: '#1A1A1A', stroke: '#1A1A1A', rx: 5 });
      out += K.txt(339, y + 156, '完成', { size: 10.5, fill: '#FFFFFF', anchor: 'middle', weight: 600 });
      return out;
    },

    /* === SCHEME CHROME SKELETONS === */
    // Scheme A: Classic iOS Top Bar + Bottom 4-Tab Bar (or studio segmented bar)
    chromeA(opts = {}) {
      let out = '';
      if (opts.nav !== false) {
        if (opts.back) out += K.ico(14, 62, 18, 'back');
        if (opts.largeTitle) {
          out += K.txt(18, 86, opts.title || '', { size: 22, weight: 800 });
        } else {
          out += K.txt(opts.back ? 38 : 18, 76, opts.title || '', { size: 14.5, weight: 700 });
        }
        if (opts.badge) {
          const bw = opts.badge.length * 8.5 + 14;
          out += K.pill(opts.back ? 164 : 112, 62, bw, 20, opts.badge, false);
        }
        if (opts.rightBtn) {
          const rw = Math.max(48, opts.rightBtn.length * 10 + 18);
          out += K.btn(PW - 16 - rw, 58, rw, 28, opts.rightBtn, opts.rightSolid ? 'solid' : 'outline', 14);
        }
        if (opts.rightIcons) {
          opts.rightIcons.forEach((ic, idx) => {
            const rx = PW - 28 - (opts.rightBtn ? 64 : 0) - idx * 30;
            out += K.ico(rx, 63, 16, ic);
          });
        }
        out += K.line(0, opts.largeTitle ? 98 : 94, PW, opts.largeTitle ? 98 : 94, { stroke: '#E5E5E5' });
      }
      if (opts.studioTab !== undefined) {
        out += K.seg(16, 102, PW - 32, 32, ['编辑', '逻辑', '集成', '数据'], opts.studioTab, 9);
      }
      if (opts.tabs !== undefined) {
        const ty = 762;
        out += K.rect(0, ty, PW, PH - ty, { fill: '#FFFFFF', stroke: '#D4D4D4' });
        const tabs = [
          { lbl: '工作台', ic: 'doc' },
          { lbl: '模板', ic: 'grid' },
          { lbl: '数据', ic: 'chart' },
          { lbl: '我的', ic: 'user' },
        ];
        const tw = PW / 4;
        tabs.forEach((t, i) => {
          const cx = i * tw + tw / 2;
          const act = i === opts.tabs;
          if (act) out += K.rect(cx - 22, ty + 6, 44, 24, { fill: '#EFEFEF', stroke: '#1A1A1A', sw: 1, rx: 12 });
          out += K.ico(cx - 8, ty + 10, 16, t.ic);
          out += K.txt(cx, ty + 43, t.lbl, { size: 9.5, weight: act ? 700 : 400, fill: act ? '#1A1A1A' : '#777', anchor: 'middle' });
        });
      }
      if (opts.orb) {
        out += K.clayOrb(PW - 30, opts.orbY ?? 672, 22);
      }
      return out;
    },

    // Scheme B: Floating AI Hub & Thumb-Zone Capsule Dock
    chromeB(opts = {}) {
      let out = '';
      if (opts.top !== false) {
        if (opts.back) {
          out += K.circle(28, 72, 14, { fill: '#FFFFFF', stroke: '#BFBFBF' });
          out += K.ico(20, 64, 16, 'back');
        }
        out += K.txt(opts.back ? 50 : 18, 76, opts.title || '', { size: 14, weight: 700 });
        if (opts.statusPill) {
          const pw = opts.statusPill.length * 7.5 + 18;
          out += K.pill(PW - 16 - pw, 60, pw, 24, opts.statusPill, opts.statusSolid);
        }
        if (opts.subDots) {
          // Swipeable deck dot indicator at top center
          for (let i = 0; i < 4; i++) {
            out += K.rect(PW / 2 - 22 + i * 12, 92, i === opts.subDots ? 16 : 6, 3.5, { fill: i === opts.subDots ? '#1A1A1A' : '#D4D4D4', stroke: 'none', rx: 2 });
          }
        }
      }
      if (opts.dock !== false) {
        const dy = 748;
        // Double-bezel monochrome floating capsule dock
        out += K.rect(18, dy + 3, PW - 36, 56, { fill: '#E2E2E2', stroke: 'none', rx: 28 });
        out += K.rect(16, dy, PW - 32, 56, { fill: '#FFFFFF', stroke: '#1A1A1A', sw: 1.4, rx: 28 });
        if (opts.dockMode === 'studio') {
          out += K.pill(26, dy + 13, 62, 30, '+ 题型', false);
          out += K.pill(94, dy + 13, 56, 30, opts.dockMid || '视图 ⌄', false);
          out += K.clayOrb(PW / 2 + 12, dy + 28, 22);
          out += K.pill(PW - 134, dy + 13, 46, 30, '预览', false);
          out += K.btn(PW - 82, dy + 13, 58, 30, '发布', 'solid', 15);
        } else {
          out += K.ico(32, dy + 20, 16, 'search');
          out += K.txt(54, dy + 32, opts.dockHint || '向 Antigravity 下指令…', { size: 11, fill: '#777' });
          out += K.clayOrb(PW - 88, dy + 28, 20);
          out += K.circle(PW - 40, dy + 28, 17, { fill: '#1A1A1A', stroke: '#1A1A1A' });
          out += K.ico(PW - 48, dy + 20, 16, opts.dockRight === 'send' ? 'send' : 'grid');
          if (opts.dockRight !== 'send') {
            out += `<rect x="${PW - 46}" y="${dy + 22}" width="12" height="12" fill="none" stroke="#FFF" stroke-width="1.3"/>`;
          }
        }
      }
      return out;
    },

    // Scheme C: Editorial Swiss Grid Top Rail + Left Ruler + Ultra-Thin Bottom Mini-Bar
    chromeC(opts = {}) {
      let out = '';
      if (opts.top !== false) {
        out += K.ico(14, 60, 16, opts.back ? 'back' : 'menu');
        out += K.txt(38, 72, (opts.title || '').toUpperCase(), { size: 12.5, weight: 800, ls: 0.4 });
        if (opts.meta) out += K.txt(PW - (opts.right ? 72 : 14), 72, opts.meta, { size: 9.5, fill: '#777', anchor: 'end', mono: true });
        if (opts.right) out += K.btn(PW - 64, 56, 52, 24, opts.right, opts.rightSolid ? 'solid' : 'outline', 4);
        out += K.line(0, 86, PW, 86, { stroke: '#1A1A1A', sw: 1 });
      }
      if (opts.rail) {
        let rx = 14;
        const ry = 86;
        out += K.rect(0, ry, PW, 32, { fill: '#FAFAFA', stroke: 'none' });
        opts.rail.forEach((lbl, i) => {
          const act = i === (opts.railActive ?? 0);
          const w = lbl.length * 11 + 14;
          out += K.txt(rx + w / 2, ry + 20, lbl, { size: 10.5, weight: act ? 700 : 400, fill: act ? '#1A1A1A' : '#777', anchor: 'middle' });
          if (act) out += K.line(rx + 2, ry + 30.5, rx + w - 2, ry + 30.5, { stroke: '#1A1A1A', sw: 2.2 });
          rx += w + 8;
        });
        out += K.line(0, ry + 32, PW, ry + 32, { stroke: '#D4D4D4' });
      }
      if (opts.ruler) {
        const top = opts.rail ? 118 : 86;
        const bot = opts.miniBar !== false ? 774 : 824;
        out += K.rect(0, top, 28, bot - top, { fill: '#F7F7F7', stroke: 'none' });
        out += K.line(28, top, 28, bot, { stroke: '#D4D4D4' });
        const ticks = opts.rulerLabels || ['P1', '01', '02', '03', '04', '05', 'P2', '06'];
        ticks.forEach((tk, i) => {
          const ty = top + 24 + i * 68;
          if (ty < bot - 16) {
            out += K.txt(14, ty, tk, { size: 8.5, weight: tk.startsWith('P') ? 700 : 400, fill: tk.startsWith('P') ? '#1A1A1A' : '#888', anchor: 'middle', mono: true });
            out += K.line(22, ty - 3, 28, ty - 3, { stroke: '#BDBDBD' });
          }
        });
      }
      if (opts.miniBar !== false) {
        const my = 774;
        out += K.line(0, my, PW, my, { stroke: '#1A1A1A', sw: 1 });
        out += K.rect(0, my + 0.5, PW, PH - my, { fill: '#FFFFFF', stroke: 'none' });
        const items = opts.miniItems || ['搜索', '+ 插入', '✦ AI', '外观', '预览'];
        const iw = PW / items.length;
        items.forEach((lbl, i) => {
          if (i > 0) out += K.line(i * iw, my + 8, i * iw, my + 34, { stroke: '#E5E5E5' });
          out += K.txt(i * iw + iw / 2, my + 25, lbl, { size: 10, weight: i === opts.miniActive ? 700 : 500, fill: i === opts.miniActive ? '#1A1A1A' : '#555', anchor: 'middle' });
        });
      }
      return out;
    },

    /* === BLUE HANDWRITTEN ANNOTATIONS (外边距蓝色手写批注 + 曲线引线箭头) === */
    // side: 'L' | 'R'; ny: y position in phone coords (60..790); tx,ty: target point inside phone (0..390, 0..844)
    note(side, num, ny, lines, tx, ty, opts = {}) {
      const isL = side === 'L';
      const ax = isL ? PX - 12 : PX + PW + 12;
      const ay = PY + ny;
      const targetX = PX + tx;
      const targetY = PY + ty;
      const rot = opts.rot ?? (isL ? (num % 2 === 0 ? -1.3 : 0.9) : (num % 2 === 0 ? 1.2 : -0.9));

      // Hand-drawn curved cubic Bezier from margin note to phone target
      const c1x = isL ? ax + (targetX - ax) * 0.45 : ax - (ax - targetX) * 0.45;
      const c1y = ay + (opts.bend ?? (targetY > ay ? -12 : 12));
      const c2x = isL ? targetX - 24 : targetX + 24;
      const c2y = targetY + (opts.bend2 ?? 0);

      // Compute slight dashed highlight ring/box on target if requested
      let highlight = '';
      if (opts.ring) {
        const [rx, ry, rw, rh] = opts.ring;
        highlight = `<rect x="${PX + rx}" y="${PY + ry}" width="${rw}" height="${rh}" rx="${opts.ringRx ?? 8}" fill="none" stroke="${BLUE}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.72"/>`;
      } else {
        highlight = `<circle cx="${targetX}" cy="${targetY}" r="3.2" fill="${BLUE}" opacity="0.88"/>
          <circle cx="${targetX}" cy="${targetY}" r="7.5" fill="none" stroke="${BLUE}" stroke-width="0.9" stroke-dasharray="2.5 2" opacity="0.55"/>`;
      }

      const arr = Array.isArray(lines) ? lines : String(lines).split('\n');
      const textX = isL ? PX - 16 : PX + PW + 16;
      const badgeCx = isL ? textX - 2 : textX + 2;
      const badgeLine = `
        <g transform="rotate(${rot} ${textX} ${ay})">
          <circle cx="${isL ? textX - 9 : textX + 9}" cy="${ay - 15}" r="8.5" fill="#FFFFFF" stroke="${BLUE}" stroke-width="1.25"/>
          <text x="${isL ? textX - 9 : textX + 9}" y="${ay - 11.3}" font-family="${FONT_HAND}" font-size="10.5" font-weight="700" fill="${BLUE}" text-anchor="middle">${num}</text>
          ${arr
            .map(
              (ln, i) =>
                `<text x="${textX}" y="${ay + 3 + i * 16.5}" font-family="${FONT_HAND}" font-size="12.5" font-weight="500" fill="${BLUE}" text-anchor="${isL ? 'end' : 'start'}">${esc(ln)}</text>`
            )
            .join('')}
          <path d="M${isL ? textX - Math.min(116, arr[0].length * 12) : textX} ${ay + 6 + (arr.length - 1) * 16.5} Q${isL ? textX - 42 : textX + 42} ${ay + 8.5 + (arr.length - 1) * 16.5} ${isL ? textX : textX + Math.min(116, arr[0].length * 12)} ${ay + 5.5 + (arr.length - 1) * 16.5}" fill="none" stroke="${BLUE_SOFT}" stroke-width="1.3" stroke-linecap="round"/>
        </g>`;

      return `<g class="wf-note">
        ${highlight}
        <path d="M${ax} ${ay - 1} C${c1x} ${c1y}, ${c2x} ${c2y}, ${targetX} ${targetY}" fill="none" stroke="${BLUE}" stroke-width="1.25" stroke-linecap="round" marker-end="url(#wf-arrow-blue)" opacity="0.88"/>
        ${badgeLine}
      </g>`;
    },

    /* Vertical dimension bracket in left/right margin */
    dim(side, y1, y2, label) {
      const x = side === 'L' ? PX - 7 : PX + PW + 7;
      const tick = side === 'L' ? -5 : 5;
      const my = PY + (y1 + y2) / 2;
      return `<g class="wf-note" opacity="0.78">
        <path d="M${x} ${PY + y1} H${x + tick} V${PY + y2} H${x}" fill="none" stroke="${BLUE}" stroke-width="1" stroke-dasharray="2.5 2"/>
        <text x="${x + tick * 2.2}" y="${my + 3}" font-family="${FONT_HAND}" font-size="9.5" fill="${BLUE}" text-anchor="${side === 'L' ? 'end' : 'start'}">${esc(label)}</text>
      </g>`;
    },

    /* Render complete annotated 680x884 wireframe SVG */
    frame(uid, screenBody, notesHtml = '', opts = {}) {
      const clipId = `clip-${uid}`;
      const thumbZone = opts.showThumb
        ? `<path d="M0 844 Q195 510 390 844" fill="none" stroke="${BLUE}" stroke-width="1" stroke-dasharray="5 4" opacity="0.28"/>`
        : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 884" class="wf-svg" role="img" aria-label="${esc(opts.aria || uid)}">
        <defs>
          <clipPath id="${clipId}">
            <rect x="0" y="0" width="${PW}" height="${PH}" rx="38"/>
          </clipPath>
        </defs>

        <!-- Drafting corner registration ticks around phone -->
        <g class="wf-grid-layer" opacity="0.65">
          <line x1="${PX - 8}" y1="${PY}" x2="${PX - 2}" y2="${PY}" stroke="#BDBDBD" stroke-width="0.8"/>
          <line x1="${PX}" y1="${PY - 8}" x2="${PX}" y2="${PY - 2}" stroke="#BDBDBD" stroke-width="0.8"/>
          <line x1="${PX + PW + 2}" y1="${PY}" x2="${PX + PW + 8}" y2="${PY}" stroke="#BDBDBD" stroke-width="0.8"/>
          <line x1="${PX + PW}" y1="${PY - 8}" x2="${PX + PW}" y2="${PY - 2}" stroke="#BDBDBD" stroke-width="0.8"/>
          <text x="${PX + PW / 2}" y="${PY - 7}" font-family="${FONT_MONO}" font-size="8.5" fill="#999" text-anchor="middle">390 × 844 pt · 4-COL GRID</text>
        </g>

        <!-- Outer iPhone Wireframe Shell (pure neutral monochrome) -->
        <rect x="${PX - 3}" y="${PY - 3}" width="${PW + 6}" height="${PH + 6}" rx="42" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>
        <!-- Subtle side hardware ticks -->
        <rect x="${PX - 5.5}" y="${PY + 150}" width="2.5" height="32" rx="1" fill="#666"/>
        <rect x="${PX - 5.5}" y="${PY + 194}" width="2.5" height="52" rx="1" fill="#666"/>
        <rect x="${PX + PW + 3}" y="${PY + 178}" width="2.5" height="64" rx="1" fill="#666"/>

        <!-- Clipped 390x844 Screen Content -->
        <g transform="translate(${PX}, ${PY})" clip-path="url(#${clipId})">
          <rect x="0" y="0" width="${PW}" height="${PH}" fill="#FFFFFF"/>

          <!-- Toggleable architectural 8px/32px + 4-col grid -->
          <g class="wf-grid-layer">
            <rect x="0" y="0" width="${PW}" height="${PH}" fill="url(#wf-grid32)"/>
            <rect x="16" y="0" width="80.5" height="${PH}" fill="#000" opacity="0.018"/>
            <rect x="108.5" y="0" width="80.5" height="${PH}" fill="#000" opacity="0.018"/>
            <rect x="201" y="0" width="80.5" height="${PH}" fill="#000" opacity="0.018"/>
            <rect x="293.5" y="0" width="80.5" height="${PH}" fill="#000" opacity="0.018"/>
            ${thumbZone}
          </g>

          <!-- Screen Specific Wireframe Body -->
          ${screenBody}

          <!-- iOS Status Bar & Dynamic Island -->
          <g pointer-events="none">
            <text x="30" y="29" font-family="${FONT_UI}" font-size="11.5" font-weight="700" fill="#1A1A1A">9:41</text>
            <rect x="142" y="13" width="106" height="25" rx="12.5" fill="#1A1A1A"/>
            <!-- Signal, Wifi, Battery monochrome schematic -->
            <rect x="316" y="23" width="2.5" height="5" rx="0.6" fill="#1A1A1A"/>
            <rect x="320" y="21" width="2.5" height="7" rx="0.6" fill="#1A1A1A"/>
            <rect x="324" y="19" width="2.5" height="9" rx="0.6" fill="#1A1A1A"/>
            <rect x="328" y="17" width="2.5" height="11" rx="0.6" fill="#1A1A1A"/>
            <path d="M337 22 Q342 17 347 22 M339.2 24.6 Q342 22 344.8 24.6" fill="none" stroke="#1A1A1A" stroke-width="1.3" stroke-linecap="round"/>
            <circle cx="342" cy="27.2" r="1" fill="#1A1A1A"/>
            <rect x="352" y="19.5" width="20" height="9" rx="2.5" fill="none" stroke="#1A1A1A" stroke-width="1.1"/>
            <rect x="354" y="21.5" width="14" height="5" rx="1" fill="#1A1A1A"/>
            <rect x="373" y="22.3" width="1.6" height="3.4" rx="0.6" fill="#1A1A1A"/>
          </g>

          <!-- iOS Home Indicator -->
          <rect x="128" y="830" width="134" height="4.5" rx="2.25" fill="#1A1A1A" opacity="0.82"/>
        </g>

        <!-- Toggleable Blue Handwritten Margin Annotations -->
        <g class="wf-notes-layer">
          ${notesHtml}
        </g>
      </svg>`;
    },
  };

  window.WF_KIT = K;
})();
