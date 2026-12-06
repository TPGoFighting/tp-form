/* TP Form Expo Wireframe Board Controller */
(function () {
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const state = {
    view: 'compare', // 'compare' | 'A' | 'B' | 'C' | 'matrix'
    group: 'all',
    query: '',
    showNotes: true,
    showGrid: true,
    devMode: false,
    density: 'normal', // 'compact' | 'normal' | 'large'
    lightbox: null, // { id: 'W01', scheme: 'A' }
  };

  // Support URL query params for direct bookmarking / screenshot scripting
  function parseParams() {
    const p = new URLSearchParams(window.location.search);
    if (['compare', 'A', 'B', 'C', 'matrix'].includes(p.get('view'))) state.view = p.get('view');
    if (p.get('group')) state.group = p.get('group');
    if (p.get('notes') === '0') state.showNotes = false;
    if (p.get('grid') === '0') state.showGrid = false;
    if (p.get('dev') === '1') state.devMode = true;
    if (['compact', 'normal', 'large'].includes(p.get('density'))) state.density = p.get('density');
    if (p.get('open')) {
      const [id, sc] = p.get('open').split('-');
      if (id && ['A', 'B', 'C'].includes(sc)) {
        const target = window.WF_SCREENS.find((s) => s.id === id);
        if (target?.devOnly) state.devMode = true;
        state.lightbox = { id, scheme: sc };
      }
    }
  }

  function activeScreens() {
    return state.devMode ? window.WF_SCREENS : window.WF_SCREENS.filter((s) => !s.devOnly);
  }

  function devCount() {
    return window.WF_SCREENS.filter((s) => s.devOnly).length;
  }

  function devTagHtml(screen) {
    return screen.devOnly ? '<span class="dev-badge">DEV</span>' : '';
  }

  function filteredScreens() {
    const q = state.query.trim().toLowerCase();
    return activeScreens().filter((s) => {
      if (state.group !== 'all' && s.group !== state.group) return false;
      if (!q) return true;
      return [s.id, s.title, s.route, s.hero, s.primaryAction, s.api].some((v) =>
        String(v).toLowerCase().includes(q)
      );
    });
  }

  function drawSvg(screenId, scheme, suffix = '') {
    const drawer = window.WF_DRAWERS?.[screenId]?.[scheme];
    const uid = `${screenId}-${scheme}${suffix ? '-' + suffix : ''}`;
    if (typeof drawer === 'function') return drawer(uid);
    return window.WF_KIT.frame(
      uid,
      window.WF_KIT.txt(195, 420, `${screenId} · 方案 ${scheme} 缺失`, { anchor: 'middle', size: 14, fill: '#999' }),
      ''
    );
  }

  function syncBodyFlags() {
    document.body.classList.toggle('hide-notes', !state.showNotes);
    document.body.classList.toggle('hide-grid', !state.showGrid);
    document.body.classList.remove('density-compact', 'density-large');
    if (state.density === 'compact') document.body.classList.add('density-compact');
    if (state.density === 'large') document.body.classList.add('density-large');
  }

  function renderToolbar() {
    const visible = activeScreens();
    const perScheme = visible.length;
    const totalDrafts = perScheme * 3;
    const dc = devCount();

    document.title = `TP Form · Expo 移动端线框草稿 (3 × ${perScheme} = ${totalDrafts} 页)`;
    const subEl = document.getElementById('brand-sub');
    if (subEl) {
      subEl.textContent = `3 SCHEMES × ${perScheme} SCREENS = ${totalDrafts} DRAFTS${state.devMode ? ' · DEV' : ''} · 390×844pt`;
    }

    document.querySelectorAll('[data-view]').forEach((btn) => {
      const v = btn.dataset.view;
      if (['A', 'B', 'C'].includes(v)) {
        btn.textContent = `方案 ${v} (${perScheme})`;
      }
      const isActive = v === state.view;
      btn.classList.toggle('active', isActive);
      if (isActive && btn.scrollIntoView) {
        btn.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      }
    });

    const devBtn = document.getElementById('btn-dev');
    if (devBtn) {
      devBtn.classList.toggle('dev-on', state.devMode);
      devBtn.setAttribute('aria-pressed', String(state.devMode));
      devBtn.innerHTML = state.devMode
        ? `<span class="dot-check"></span> 开发者模式 (+${dc})`
        : `开发者模式 (+${dc})`;
    }

    const noteBtn = document.getElementById('btn-notes');
    noteBtn.classList.toggle('blue-on', state.showNotes);
    noteBtn.setAttribute('aria-pressed', String(state.showNotes));

    const gridBtn = document.getElementById('btn-grid');
    gridBtn.classList.toggle('on', state.showGrid);
    gridBtn.setAttribute('aria-pressed', String(state.showGrid));

    const densBtn = document.getElementById('btn-density');
    const labels = { compact: '4 列紧凑', normal: '3 列标准', large: '2 列大图' };
    densBtn.textContent = labels[state.density];
    densBtn.style.display = ['A', 'B', 'C'].includes(state.view) ? '' : 'none';

    const filterRow = document.getElementById('filter-row');
    filterRow.innerHTML = window.WF_GROUPS.map((g) => {
      const count = g.id === 'all' ? perScheme : visible.filter((s) => s.group === g.id).length;
      const label = g.id === 'all' ? (state.devMode ? '全部' : '普通') : g.label;
      return `<button type="button" class="filter-chip ${state.group === g.id ? 'active' : ''}" data-group="${g.id}">${esc(label)}<span class="cnt">${count}</span></button>`;
    }).join('');
    filterRow.querySelectorAll('[data-group]').forEach((b) => {
      b.addEventListener('click', () => {
        state.group = b.dataset.group;
        renderBoard();
        renderToolbar();
      });
    });
  }

  function renderLegend() {
    const perScheme = activeScreens().length;
    const total = perScheme * 3;
    const dc = devCount();
    const devMeta = state.devMode ? ` · 含 ${dc} DEV` : '';
    return `<div class="legend-strip">
      <span class="legend-swatch"><span class="sw-box"></span> 黑白线框</span>
      <span class="legend-swatch"><span class="sw-clay"></span> 白模占位</span>
      <span class="legend-swatch"><span class="sw-blue">① 蓝色批注</span></span>
      ${state.devMode ? '<span class="legend-swatch"><span class="dev-badge">DEV</span> 开发者</span>' : ''}
      <span class="legend-meta">3 × ${perScheme} = <strong>${total} 页</strong>${devMeta} · 390×844pt</span>
    </div>`;
  }

  function renderSchemeBanner(schemeId) {
    const sc = window.WF_SCHEMES[schemeId];
    return `<section class="scheme-banner">
      <div>
        <div class="scheme-code">
          <span>${esc(sc.code)} · ${esc(sc.en)}</span>
          ${sc.recommended ? '<span class="rec-tag">★ 推荐首选</span>' : ''}
        </div>
        <h1 class="scheme-name">方案 ${schemeId} · ${esc(sc.name)}</h1>
        <p class="scheme-tagline">${esc(sc.tagline)}</p>
      </div>
      <div class="scheme-specs">
        <div class="spec-item"><strong>一级导航骨架</strong><span>${esc(sc.nav)}</span></div>
        <div class="spec-item"><strong>编辑器构图</strong><span>${esc(sc.editor)}</span></div>
        <div class="spec-item"><strong>主视觉白模摆法</strong><span>${esc(sc.hero)}</span></div>
        <div class="spec-item"><strong>弹窗与检查器</strong><span>${esc(sc.modal)}</span></div>
        <div class="spec-item"><strong>信息密度</strong><span>${esc(sc.density)}</span></div>
        <div class="spec-item"><strong>核心适配人群</strong><span>${esc(sc.audience)}</span></div>
      </div>
    </section>`;
  }

  function renderSingleScheme(schemeId, list) {
    const badgeCls = schemeId === 'B' ? 'scheme-b' : schemeId === 'C' ? 'scheme-c' : '';
    const groups = window.WF_GROUPS.filter((g) => g.id !== 'all');
    let html = renderLegend() + renderSchemeBanner(schemeId);

    for (const g of groups) {
      const items = list.filter((s) => s.group === g.id);
      if (!items.length) continue;
      html += `<section class="group-section" id="grp-${g.id}">
        <div class="group-heading">
          <h2>${esc(g.label)}</h2>
          <span class="meta">SCHEME ${schemeId} · ${items.length} SCREENS</span>
        </div>
        <div class="wf-grid">
          ${items
            .map(
              (s) => `<article class="wf-card${s.devOnly ? ' is-dev' : ''}" data-open-id="${s.id}" data-open-scheme="${schemeId}">
                <div class="wf-card-head">
                  <span class="wf-card-id ${badgeCls}">${s.id}-${schemeId}</span>
                  ${devTagHtml(s)}
                  <span class="wf-card-title">${esc(s.title)}</span>
                  <span class="wf-card-route" title="${esc(s.route)}">${esc(s.route)}</span>
                </div>
                <div class="wf-stage">${drawSvg(s.id, schemeId)}</div>
                <div class="wf-card-foot">
                  <span class="act">${esc(s.primaryAction)}</span>
                  <span class="hand-hint">1:1 ↗</span>
                </div>
              </article>`
            )
            .join('')}
        </div>
      </section>`;
    }
    return html;
  }

  function renderCompare(list) {
    let html =
      renderLegend() +
      `<div class="scheme-summary-grid">
        ${['A', 'B', 'C']
          .map((id) => {
            const sc = window.WF_SCHEMES[id];
            return `<div class="scheme-summary-card" data-jump-view="${id}">
              <div class="scheme-code"><span>方案 ${id} · ${esc(sc.en)}</span>${sc.recommended ? '<span class="rec-tag">★ 推荐</span>' : ''}</div>
              <div class="scheme-summary-name">${esc(sc.name)}</div>
              <div class="scheme-summary-tag">${esc(sc.tagline)}</div>
            </div>`;
          })
          .join('')}
      </div>`;

    for (const s of list) {
      const grp = window.WF_GROUPS.find((g) => g.id === s.group)?.label || '';
      html += `<section class="compare-row${s.devOnly ? ' is-dev' : ''}" id="cmp-${s.id}">
        <div class="compare-row-head">
          <div class="compare-row-left">
            <span class="wf-card-id">${s.id}</span>
            ${devTagHtml(s)}
            <span class="compare-row-title">${esc(s.title)}</span>
            <span class="compare-row-meta">${esc(grp)} · ${esc(s.route)}</span>
          </div>
          <div class="compare-row-meta compare-row-api">${esc(s.api)}</div>
          <div class="compare-mobile-tabs" role="tablist" aria-label="切换 ${s.id} 方案">
            <button type="button" class="cmt-tab active" data-snap="0">A</button>
            <button type="button" class="cmt-tab" data-snap="1">B</button>
            <button type="button" class="cmt-tab" data-snap="2">C</button>
          </div>
        </div>
        <div class="compare-cols">
          ${['A', 'B', 'C']
            .map((sc) => {
              const meta = window.WF_SCHEMES[sc];
              return `<div class="compare-col" data-open-id="${s.id}" data-open-scheme="${sc}">
                <div class="compare-col-tag">
                  <span>方案 ${sc} · ${esc(meta.name)}</span>
                  <span class="en">${s.id}-${sc}</span>
                </div>
                ${drawSvg(s.id, sc, 'cmp')}
              </div>`;
            })
            .join('')}
        </div>
      </section>`;
    }
    return html;
  }

  function renderMatrix(list) {
    const sA = window.WF_SCHEMES.A;
    const sB = window.WF_SCHEMES.B;
    const sC = window.WF_SCHEMES.C;
    const dims = [
      ['核心隐喻 / 定位', sA.tagline, sB.tagline, sC.tagline],
      ['一级导航骨架', sA.nav, sB.nav, sC.nav],
      ['编辑器空间分配', sA.editor, sB.editor, sC.editor],
      ['主视觉白模摆法', sA.hero, sB.hero, sC.hero],
      ['信息密度与列表', sA.density, sB.density, sC.density],
      ['弹窗 / 检查器形态', sA.modal, sB.modal, sC.modal],
      ['核心优势', sA.pros.join('；'), sB.pros.join('；'), sC.pros.join('；')],
      ['主要取舍', sA.tradeoffs.join('；'), sB.tradeoffs.join('；'), sC.tradeoffs.join('；')],
      ['适用人群', sA.audience, sB.audience, sC.audience],
    ];
    return `${renderLegend()}
      <h2 style="font-size:15px;font-weight:800;margin:0 0 10px;">一、三套构图方案架构对比</h2>
      <div class="matrix-card">
        <table class="matrix-table">
          <thead>
            <tr>
              <th style="width:150px;">对比维度</th>
              <th>方案 A · 经典底栏文档流 <span class="rec-tag">★ 推荐</span></th>
              <th>方案 B · AI 悬浮中枢</th>
              <th>方案 C · 极简编辑台</th>
            </tr>
          </thead>
          <tbody>
            ${dims
              .map(
                ([k, a, b, c]) =>
                  `<tr><th>${esc(k)}</th><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>

      <h2 style="font-size:15px;font-weight:800;line-height:1.4;margin:22px 0 10px;">二、${state.devMode ? '全部' : '普通'} ${activeScreens().length} 页路由清单（${activeScreens().length * 3} 张）</h2>
      <div class="matrix-card">
        <table class="matrix-table">
          <thead>
            <tr>
              <th style="width:58px;">编号</th>
              <th style="width:130px;">所属模块</th>
              <th style="width:180px;">页面名称</th>
              <th>Expo Router 路由</th>
              <th>主视觉</th>
              <th>主动作</th>
              <th>接口</th>
              <th style="width:110px;">打开</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map((s) => {
                const gl = window.WF_GROUPS.find((g) => g.id === s.group)?.label || '';
                return `<tr class="click-row" data-open-id="${s.id}" data-open-scheme="A">
                  <td class="mono"><strong>${s.id}</strong></td>
                  <td>${esc(gl)}</td>
                  <td><strong>${esc(s.title)}</strong> ${devTagHtml(s)}</td>
                  <td class="mono">${esc(s.route)}</td>
                  <td>${esc(s.hero)}</td>
                  <td>${esc(s.primaryAction)}</td>
                  <td class="mono">${esc(s.api)}</td>
                  <td>
                    <span class="hand-note-inline">A / B / C ↗</span>
                  </td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderBoard() {
    syncBodyFlags();
    const board = document.getElementById('board');
    const list = filteredScreens();
    if (!list.length) {
      board.innerHTML = `<div style="background:#fff;border:1px solid #d4d4d4;border-radius:10px;padding:48px;text-align:center;color:#777;">无匹配页面</div>`;
      return;
    }
    if (state.view === 'compare') board.innerHTML = renderCompare(list);
    else if (state.view === 'matrix') board.innerHTML = renderMatrix(list);
    else board.innerHTML = renderSingleScheme(state.view, list);

    board.querySelectorAll('[data-open-id]').forEach((el) => {
      el.addEventListener('click', () => {
        openLightbox(el.dataset.openId, el.dataset.openScheme || 'A');
      });
    });

    // Tap overview scheme card to jump directly into that scheme
    board.querySelectorAll('[data-jump-view]').forEach((el) => {
      el.addEventListener('click', () => {
        state.view = el.dataset.jumpView;
        renderToolbar();
        renderBoard();
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
    });

    // Sync mobile compare-row horizontal swipe carousel <-> A/B/C pills
    board.querySelectorAll('.compare-row').forEach((row) => {
      const scroller = row.querySelector('.compare-cols');
      const tabs = row.querySelectorAll('.cmt-tab');
      if (!scroller || !tabs.length) return;
      tabs.forEach((tab) => {
        tab.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(tab.dataset.snap);
          const col = scroller.children[idx];
          if (col) scroller.scrollTo({ left: col.offsetLeft, behavior: 'smooth' });
          tabs.forEach((t, i) => t.classList.toggle('active', i === idx));
        });
      });
      let raf = 0;
      scroller.addEventListener(
        'scroll',
        () => {
          if (raf) return;
          raf = requestAnimationFrame(() => {
            raf = 0;
            const w = scroller.firstElementChild?.getBoundingClientRect().width || 1;
            const idx = Math.max(0, Math.min(2, Math.round(scroller.scrollLeft / w)));
            tabs.forEach((t, i) => t.classList.toggle('active', i === idx));
          });
        },
        { passive: true }
      );
    });
  }

  function openLightbox(id, scheme) {
    state.lightbox = { id, scheme };
    const lb = document.getElementById('lightbox');
    const screen = window.WF_SCREENS.find((s) => s.id === id);
    if (!screen) return;
    const sc = window.WF_SCHEMES[scheme];
    const grp = window.WF_GROUPS.find((g) => g.id === screen.group)?.label || '';

    document.getElementById('lb-title').innerHTML = `${esc(screen.id)} · ${esc(screen.title)} ${devTagHtml(screen)}`;
    document.getElementById('lb-sub').textContent = `${grp} · 方案 ${scheme}（${sc.name}）`;
    document.getElementById('lb-stage').innerHTML = drawSvg(id, scheme, 'lb');
    document.getElementById('lb-side').innerHTML = `
      <div class="lb-kv"><strong>方案</strong><div>方案 ${scheme} · ${esc(sc.name)}</div></div>
      <div class="lb-kv"><strong>路由</strong><code>${esc(screen.route)}</code></div>
      <div class="lb-kv"><strong>主视觉</strong><div>${esc(screen.hero)}</div></div>
      <div class="lb-kv"><strong>主动作</strong><div>${esc(screen.primaryAction)}</div></div>
      <div class="lb-kv"><strong>接口</strong><code>${esc(screen.api)}</code></div>
      <div class="lb-kv"><strong>导航</strong><div>${esc(sc.nav)}</div></div>
      <div class="lb-kv"><strong>弹窗</strong><div>${esc(sc.modal)}</div></div>
      <div class="lb-tip">←/→ 切页 · A/B/C 方案<br>N 批注 · D 开发者 · Esc 关闭</div>
    `;
    document.querySelectorAll('[data-lb-scheme]').forEach((b) => {
      b.classList.toggle('active', b.dataset.lbScheme === scheme);
    });
    lb.classList.add('open');
    document.body.classList.add('lb-open');
    const lbBody = lb.querySelector('.lb-body');
    if (lbBody) lbBody.scrollTop = 0;
  }

  function closeLightbox() {
    state.lightbox = null;
    document.getElementById('lightbox').classList.remove('open');
    document.body.classList.remove('lb-open');
  }

  function stepLightbox(delta) {
    if (!state.lightbox) return;
    const pool = activeScreens();
    if (!pool.length) return;
    const idx = pool.findIndex((s) => s.id === state.lightbox.id);
    const base = idx < 0 ? 0 : idx;
    const next = pool[(base + delta + pool.length) % pool.length];
    openLightbox(next.id, state.lightbox.scheme);
  }

  function toggleDevMode() {
    state.devMode = !state.devMode;
    if (!state.devMode && state.lightbox) {
      const cur = window.WF_SCREENS.find((s) => s.id === state.lightbox.id);
      if (cur?.devOnly) closeLightbox();
    }
    renderToolbar();
    renderBoard();
  }

  function init() {
    parseParams();
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.view = btn.dataset.view;
        renderToolbar();
        renderBoard();
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
    });
    const devBtn = document.getElementById('btn-dev');
    if (devBtn) devBtn.addEventListener('click', toggleDevMode);
    document.getElementById('btn-notes').addEventListener('click', () => {
      state.showNotes = !state.showNotes;
      syncBodyFlags();
      renderToolbar();
    });
    document.getElementById('btn-grid').addEventListener('click', () => {
      state.showGrid = !state.showGrid;
      syncBodyFlags();
      renderToolbar();
    });
    document.getElementById('btn-density').addEventListener('click', () => {
      const order = ['normal', 'compact', 'large'];
      state.density = order[(order.indexOf(state.density) + 1) % order.length];
      syncBodyFlags();
      renderToolbar();
    });
    document.getElementById('btn-print').addEventListener('click', () => window.print());
    document.getElementById('search-input').addEventListener('input', (e) => {
      state.query = e.target.value;
      renderBoard();
    });

    // Lightbox controls
    document.getElementById('lb-close').addEventListener('click', closeLightbox);
    document.getElementById('lb-prev').addEventListener('click', () => stepLightbox(-1));
    document.getElementById('lb-next').addEventListener('click', () => stepLightbox(1));
    document.getElementById('lightbox').addEventListener('click', (e) => {
      if (e.target.id === 'lightbox') closeLightbox();
    });
    document.querySelectorAll('[data-lb-scheme]').forEach((b) => {
      b.addEventListener('click', () => {
        if (state.lightbox) openLightbox(state.lightbox.id, b.dataset.lbScheme);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'n' || e.key === 'N') {
        state.showNotes = !state.showNotes;
        syncBodyFlags();
        renderToolbar();
      } else if (e.key === 'd' || e.key === 'D') {
        toggleDevMode();
      }
      if (!state.lightbox) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      else if (e.key === 'ArrowRight') stepLightbox(1);
      else if (['a', 'A', 'b', 'B', 'c', 'C'].includes(e.key)) {
        openLightbox(state.lightbox.id, e.key.toUpperCase());
      }
    });

    renderToolbar();
    renderBoard();
    if (state.lightbox) openLightbox(state.lightbox.id, state.lightbox.scheme);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
