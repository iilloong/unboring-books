/* c3w1/labs.js — 《机器学习策略（1）（§1.1–§1.12）》5 套交互式策略实验室 + 6 道自动判题实算 */
'use strict';

(() => {
  const C = {
    paper: '#faf8f4',
    bg: '#fcfbf8',
    ink: '#1c2330',
    ink2: '#334155',
    soft: '#64748b',
    grid: '#e7e2d8',
    border: '#d6cfc2',
    blue: '#1d4ed8',
    blueSoft: 'rgba(29, 78, 216, 0.12)',
    amber: '#d97706',
    amberDark: '#b45309',
    amberSoft: 'rgba(217, 119, 6, 0.14)',
    green: '#059669',
    greenDark: '#047857',
    greenSoft: 'rgba(5, 150, 105, 0.14)',
    red: '#dc2626',
    redSoft: 'rgba(220, 38, 38, 0.13)',
    purple: '#7c3aed',
    purpleSoft: 'rgba(124, 58, 237, 0.12)'
  };
  const F_UI = '"PingFang SC", "Microsoft YaHei UI", "Noto Sans SC", sans-serif';
  const F_MONO = '"Cascadia Code", "JetBrains Mono", "Consolas", monospace';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function prepCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.dataset.lw ? +canvas.dataset.lw : canvas.width;
    const h = canvas.dataset.lh ? +canvas.dataset.lh : canvas.height;
    if (!canvas.dataset.lw) { canvas.dataset.lw = w; canvas.dataset.lh = h; }
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function rrect(ctx, x, y, w, h, r = 6) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function txt(ctx, str, x, y, { size = 12, font = F_UI, weight = 500, fill = C.ink, align = 'left', base = 'middle' } = {}) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = base;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function setMetrics(id, list) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = list.map(([k, v, cls = '']) =>
      `<div class="metric ${cls}"><div class="m-k">${k}</div><div class="m-v">${v}</div></div>`
    ).join('');
  }

  /* ==================== Reading Progress & TOC Scroll-Spy ==================== */
  const readBar = document.getElementById('read-bar');
  const tocLinks = [...document.querySelectorAll('#toc-list a')];
  const mods = tocLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);

  function onScroll() {
    const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (readBar) readBar.style.transform = `scaleX(${clamp(window.scrollY / maxY, 0, 1)})`;
    let active = 0;
    const probe = window.scrollY + 130;
    mods.forEach((m, i) => { if (m.offsetTop <= probe) active = i; });
    tocLinks.forEach((a, i) => a.classList.toggle('active', i === active));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ==================== LAB 1: Orthogonalization 4-Stage Console ==================== */
  (() => {
    const cv = document.getElementById('cv-ortho');
    const slCap = document.getElementById('or-cap');
    const slReg = document.getElementById('or-reg');
    const slDev = document.getElementById('or-devsz');
    const slMet = document.getElementById('or-metric');
    const slEs = document.getElementById('or-es');
    const vCap = document.getElementById('or-cap-v');
    const vReg = document.getElementById('or-reg-v');
    const vDev = document.getElementById('or-devsz-v');
    const vMet = document.getElementById('or-metric-v');
    const vEs = document.getElementById('or-es-v');
    const capTxt = document.getElementById('or-cap-txt');

    const PRESETS = {
      underfit:   { cap: 22, reg: 80, devsz: 84, metric: 88, es: 0, label: '场景① 训练集欠拟合：增大「旋钮① 网络容量/Adam」可单独修复第 1 关并带动全链路。' },
      highvar:    { cap: 92, reg: 16, devsz: 84, metric: 88, es: 0, label: '场景② 开发集高方差：调高「旋钮② 正则化/训练数据」可正交压缩方差；若改拖红色 Early Stopping，训练集拟合将被同步破坏！' },
      devoverfit: { cap: 92, reg: 85, devsz: 15, metric: 88, es: 0, label: '场景③ 对开发集过拟合：Train/Dev 都很高但同分布 Test 骤降，应调高「旋钮③ 扩充 Dev 集规模」。' },
      realworld:  { cap: 92, reg: 86, devsz: 86, metric: 18, es: 0, label: '场景④ 线上体验崩坏：测试集分数漂亮却漏放违规图/画质不符，应调高「旋钮④ 修正 Dev 分布或代价指标」。' }
    };
    let curPreset = 'underfit';

    function applyPreset(key) {
      curPreset = key;
      const p = PRESETS[key];
      slCap.value = p.cap;
      slReg.value = p.reg;
      slDev.value = p.devsz;
      slMet.value = p.metric;
      slEs.value = p.es;
      draw();
    }

    function draw() {
      const cap = +slCap.value, reg = +slReg.value, devsz = +slDev.value, met = +slMet.value, es = +slEs.value;
      vCap.textContent = cap; vReg.textContent = reg; vDev.textContent = devsz; vMet.textContent = met; vEs.textContent = es;

      // 四步正交链模型：Early Stopping 既伤害 Train 拟合 (-0.18*es)，又压缩 Dev 方差 (-0.25*es)
      const esTrainHurt = 0.18 * es;
      const train = clamp(66 + 0.33 * cap - esTrainHurt, 45, 99.0);
      const rawVarGap = 22 * (1 - reg / 100);
      const esVarHelp = Math.min(rawVarGap, 0.25 * es);
      const varGap = Math.max(0.6, rawVarGap - esVarHelp);
      const dev = clamp(train - varGap, 40, train);
      const devOverGap = Math.max(0.5, 16 * (1 - devsz / 100));
      const test = clamp(dev - devOverGap, 35, dev);
      const alignGap = Math.max(0.6, 28 * (1 - met / 100));
      const real = clamp(test - alignGap, 30, test);

      // 定位当前最大瓶颈关卡
      const gaps = [96 - train, varGap, devOverGap, alignGap];
      let worstIdx = 0;
      for (let i = 1; i < 4; i++) if (gaps[i] > gaps[worstIdx]) worstIdx = i;
      const allPass = train >= 90 && dev >= 88 && test >= 86 && real >= 85;

      const stages = [
        { title: '① 拟合训练集', sub: 'Fit Train Set', val: train, knob: '旋钮① 大网络/Adam', col: C.blue, drop: `距目标 −${Math.max(0, 96 - train).toFixed(1)}%` },
        { title: '② 泛化开发集', sub: 'Fit Dev Set', val: dev, knob: '旋钮② 正则化/多数据', col: C.green, drop: `方差差 −${varGap.toFixed(1)}%` },
        { title: '③ 通过测试集', sub: 'Fit Test Set', val: test, knob: '旋钮③ 更大 Dev 集', col: C.amberDark, drop: `Dev过拟合 −${devOverGap.toFixed(1)}%` },
        { title: '④ 现实好体验', sub: 'Real World', val: real, knob: '旋钮④ 改分布/指标', col: C.purple, drop: `目标偏移 −${alignGap.toFixed(1)}%` }
      ];

      const { ctx, w, h } = prepCanvas(cv);
      const padX = 18, gapX = 22;
      const cardW = (w - padX * 2 - gapX * 3) / 4;
      const cardY = 22, cardH = 128;

      stages.forEach((st, i) => {
        const x = padX + i * (cardW + gapX);
        const isWorst = !allPass && i === worstIdx;
        const okCol = st.val >= 90 ? C.green : st.val >= 82 ? C.amberDark : C.red;

        rrect(ctx, x, cardY, cardW, cardH, 10);
        ctx.fillStyle = isWorst ? '#fffbeb' : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = isWorst ? C.amber : C.border;
        ctx.lineWidth = isWorst ? 2.2 : 1.3;
        ctx.stroke();

        // Top badge
        if (isWorst) {
          rrect(ctx, x + cardW - 62, cardY - 10, 56, 20, 10);
          ctx.fillStyle = C.red; ctx.fill();
          txt(ctx, '主瓶颈!', x + cardW - 34, cardY, { size: 10.5, weight: 700, fill: '#fff', align: 'center' });
        } else if (st.val >= 90) {
          rrect(ctx, x + cardW - 48, cardY - 10, 42, 20, 10);
          ctx.fillStyle = C.green; ctx.fill();
          txt(ctx, '达标', x + cardW - 27, cardY, { size: 10.5, weight: 700, fill: '#fff', align: 'center' });
        }

        txt(ctx, st.title, x + 12, cardY + 22, { size: 13, weight: 700, fill: C.ink });
        txt(ctx, st.sub, x + 12, cardY + 39, { size: 10.5, font: F_MONO, fill: C.soft });
        txt(ctx, `${st.val.toFixed(1)}%`, x + 12, cardY + 70, { size: 22, font: F_MONO, weight: 700, fill: okCol });

        // Progress bar
        const bx = x + 12, by = cardY + 91, bw = cardW - 24, bh = 10;
        rrect(ctx, bx, by, bw, bh, 5);
        ctx.fillStyle = '#ece7dd'; ctx.fill();
        rrect(ctx, bx, by, bw * clamp(st.val / 100, 0.05, 1), bh, 5);
        ctx.fillStyle = okCol; ctx.fill();

        txt(ctx, st.drop, x + 12, cardY + 114, { size: 10.8, font: F_MONO, fill: C.soft });

        // Chain arrow to next stage
        if (i < 3) {
          const ax1 = x + cardW + 3, ax2 = x + cardW + gapX - 3, ay = cardY + cardH / 2;
          ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ax1, ay); ctx.lineTo(ax2 - 4, ay); ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath(); ctx.moveTo(ax2, ay); ctx.lineTo(ax2 - 7, ay - 5); ctx.lineTo(ax2 - 7, ay + 5); ctx.closePath(); ctx.fill();
        }
      });

      // Lower wiring panel: Orthogonal 1-to-1 Knobs vs Coupled Early Stopping
      const ky = 205;
      stages.forEach((st, i) => {
        const cx = padX + i * (cardW + gapX) + cardW / 2;
        // Orthogonal vertical arrow upward
        ctx.strokeStyle = st.col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx, ky - 4); ctx.lineTo(cx, cardY + cardH + 6); ctx.stroke();
        ctx.fillStyle = st.col;
        ctx.beginPath(); ctx.moveTo(cx, cardY + cardH + 2); ctx.lineTo(cx - 5, cardY + cardH + 11); ctx.lineTo(cx + 5, cardY + cardH + 11); ctx.closePath(); ctx.fill();

        // Knob pill
        rrect(ctx, cx - cardW * 0.48, ky, cardW * 0.96, 30, 7);
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.strokeStyle = st.col; ctx.lineWidth = 1.5; ctx.stroke();
        txt(ctx, st.knob, cx, ky + 15, { size: 11.2, weight: 700, fill: st.col, align: 'center' });
      });

      // Non-orthogonal Early Stopping box at bottom
      const esX = padX + 18, esY = 256, esW = cardW * 2 + gapX - 36, esH = 38;
      rrect(ctx, esX, esY, esW, esH, 8);
      ctx.fillStyle = es > 0 ? C.redSoft : '#f5f2eb'; ctx.fill();
      ctx.strokeStyle = es > 0 ? C.red : C.border; ctx.lineWidth = es > 0 ? 2 : 1.2; ctx.stroke();
      txt(ctx, es > 0
        ? `⚠ Early Stopping = ${es}：非正交耦合（Train −${esTrainHurt.toFixed(1)}% ⇄ 方差 −${esVarHelp.toFixed(1)}%）`
        : 'Early Stopping = 0（未启用；拖动上方红色滑块可观察非正交耦合效应）',
        esX + esW / 2, esY + esH / 2, { size: 11.2, weight: es > 0 ? 700 : 500, fill: es > 0 ? C.red : C.soft, align: 'center' });

      // Right info badge
      const infoX = padX + 2 * (cardW + gapX), infoW = cardW * 2 + gapX;
      rrect(ctx, infoX, esY, infoW, esH, 8);
      ctx.fillStyle = allPass ? C.greenSoft : C.blueSoft; ctx.fill();
      ctx.strokeStyle = allPass ? C.green : C.blue; ctx.lineWidth = 1.3; ctx.stroke();
      txt(ctx, allPass
        ? '✓ 全四关均已达标！正交调优链路健康闭环'
        : `诊断建议：当前最先应调 ${stages[worstIdx].knob}`,
        infoX + infoW / 2, esY + esH / 2, { size: 11.8, weight: 700, fill: allPass ? C.greenDark : C.blue, align: 'center' });

      // Red dashed coupled lines when Early Stopping > 0
      if (es > 0) {
        const c0 = padX + cardW / 2;
        const c1 = padX + cardW + gapX + cardW / 2;
        const mid = (c0 + c1) / 2;
        ctx.save();
        ctx.strokeStyle = C.red; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(mid, esY); ctx.quadraticCurveTo(mid - 30, 185, c0 + 24, cardY + cardH + 6);
        ctx.moveTo(mid, esY); ctx.quadraticCurveTo(mid + 30, 185, c1 - 24, cardY + cardH + 6);
        ctx.stroke();
        ctx.restore();
        txt(ctx, '伤害拟合 ↓', c0 + 46, 176, { size: 10.5, weight: 700, fill: C.red, align: 'center' });
        txt(ctx, '压低方差 ↑', c1 - 46, 176, { size: 10.5, weight: 700, fill: C.red, align: 'center' });
      }

      capTxt.textContent = es > 0
        ? `警告：启用 Early Stopping (${es}) 后，它在压低开发集方差 ${esVarHelp.toFixed(1)}% 的同时，强行拉低了训练集拟合 ${esTrainHurt.toFixed(1)}%——这正是吴恩达称其“不够正交、难以分析”的原因！`
        : PRESETS[curPreset].label;

      setMetrics('or-metrics', [
        ['训练集表现', `${train.toFixed(1)}%`, train >= 90 ? 'green' : 'red'],
        ['开发集表现', `${dev.toFixed(1)}%`, dev >= 88 ? 'green' : 'amber'],
        ['测试集表现', `${test.toFixed(1)}%`, test >= 86 ? 'green' : 'amber'],
        ['现实世界满意度', `${real.toFixed(1)}%`, real >= 85 ? 'green' : 'red']
      ]);
    }

    [slCap, slReg, slDev, slMet, slEs].forEach(el => el.addEventListener('input', draw));
    document.querySelectorAll('[data-ortho-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-ortho-preset]').forEach(b => b.classList.remove('active-btn'));
        btn.classList.add('active-btn');
        applyPreset(btn.dataset.orthoPreset);
      });
    });
    document.getElementById('or-reset').addEventListener('click', () => applyPreset(curPreset));
    applyPreset('underfit');
  })();

  /* ==================== LAB 2: F1 Score & Satisficing/Optimizing Filter ==================== */
  (() => {
    // Mode switcher
    const panelF1 = document.getElementById('m2-panel-f1');
    const panelSat = document.getElementById('m2-panel-sat');
    document.querySelectorAll('#m2-tabs .lab-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#m2-tabs .lab-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const isF1 = tab.dataset.mode === 'f1';
        panelF1.style.display = isF1 ? '' : 'none';
        panelSat.style.display = isF1 ? 'none' : '';
        if (isF1) drawF1(); else drawSat();
      });
    });

    // ---- Panel 1: F1 Score vs Arithmetic Mean ----
    const cvMap = document.getElementById('cv-f1-map');
    const cvBar = document.getElementById('cv-f1-bar');
    const slPA = document.getElementById('f1-pa'), slRA = document.getElementById('f1-ra');
    const slPB = document.getElementById('f1-pb'), slRB = document.getElementById('f1-rb');
    const vPA = document.getElementById('f1-pa-v'), vRA = document.getElementById('f1-ra-v');
    const vPB = document.getElementById('f1-pb-v'), vRB = document.getElementById('f1-rb-v');

    const calcF1 = (p, r) => (p + r > 0 ? (2 * p * r) / (p + r) : 0);

    function drawF1() {
      const pa = +slPA.value / 100, ra = +slRA.value / 100;
      const pb = +slPB.value / 100, rb = +slRB.value / 100;
      vPA.textContent = `${slPA.value}%`; vRA.textContent = `${slRA.value}%`;
      vPB.textContent = `${slPB.value}%`; vRB.textContent = `${slRB.value}%`;

      const f1A = calcF1(pa, ra), amA = (pa + ra) / 2;
      const f1B = calcF1(pb, rb), amB = (pb + rb) / 2;

      // Left: F1 Contour Heatmap
      const { ctx: g, w, h } = prepCanvas(cvMap);
      const pad = 38, pw = w - pad * 2, ph = h - pad * 2;
      const toX = p => pad + p * pw;
      const toY = r => pad + (1 - r) * ph;

      const step = 6;
      for (let gx = 0; gx < pw; gx += step) {
        for (let gy = 0; gy < ph; gy += step) {
          const p = (gx + step / 2) / pw;
          const r = 1 - (gy + step / 2) / ph;
          const f = calcF1(p, r);
          const alpha = (0.04 + f * 0.30).toFixed(3);
          g.fillStyle = f >= 0.7 ? `rgba(5,150,105,${alpha})` : `rgba(29,78,216,${alpha})`;
          g.fillRect(pad + gx, pad + gy, step, step);
        }
      }

      // Iso-F1 contour curves: R = (F*P)/(2P - F)
      [0.3, 0.5, 0.7, 0.85, 0.92].forEach(lv => {
        g.save();
        g.strokeStyle = 'rgba(28,35,48,0.28)'; g.lineWidth = 1.1; g.setLineDash([3, 3]);
        g.beginPath();
        let started = false;
        for (let i = 1; i <= 120; i++) {
          const p = i / 120;
          if (2 * p <= lv) continue;
          const r = (lv * p) / (2 * p - lv);
          if (r < 0 || r > 1) continue;
          if (!started) { g.moveTo(toX(p), toY(r)); started = true; } else g.lineTo(toX(p), toY(r));
        }
        g.stroke();
        g.restore();
        txt(g, lv.toFixed(2), toX(lv) + 3, toY(lv) - 7, { size: 9.5, font: F_MONO, fill: C.ink2 });
      });

      // Diagonal P = R
      g.save(); g.strokeStyle = 'rgba(100,116,139,0.45)'; g.lineWidth = 1; g.setLineDash([4, 4]);
      g.beginPath(); g.moveTo(toX(0), toY(0)); g.lineTo(toX(1), toY(1)); g.stroke(); g.restore();

      g.strokeStyle = C.border; g.lineWidth = 1.2; g.strokeRect(pad, pad, pw, ph);
      [0, 0.5, 1].forEach(t => {
        txt(g, `${Math.round(t * 100)}%`, toX(t), pad + ph + 14, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
        txt(g, `${Math.round(t * 100)}%`, pad - 6, toY(t), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      txt(g, '查准率 Precision (P)', pad + pw / 2, h - 8, { size: 11, weight: 600, fill: C.ink2, align: 'center' });
      txt(g, '查全率 R', 8, 16, { size: 11, weight: 600, fill: C.ink2 });

      // Plot A & B
      const plotPt = (p, r, col, tag) => {
        const px = toX(p), py = toY(r);
        g.fillStyle = col; g.beginPath(); g.arc(px, py, 7, 0, 7); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
        txt(g, tag, px + (p > 0.78 ? -12 : 12), py + (r > 0.85 ? 14 : -12), { size: 11.5, font: F_MONO, weight: 700, fill: col, align: p > 0.78 ? 'right' : 'left' });
      };
      plotPt(pa, ra, C.blue, `A (${(f1A * 100).toFixed(1)}%)`);
      plotPt(pb, rb, C.amberDark, `B (${(f1B * 100).toFixed(1)}%)`);

      // Right: Grouped Bar Chart (Arithmetic Mean vs Harmonic F1)
      const { ctx: b, w: bw, h: bh } = prepCanvas(cvBar);
      const bpad = 36, bpw = bw - bpad * 2, bph = bh - bpad * 2 - 14;
      const by = v => bpad + 14 + (1 - clamp(v, 0, 1)) * bph;

      b.strokeStyle = C.grid; b.lineWidth = 1;
      [0, 0.25, 0.5, 0.75, 1.0].forEach(tv => {
        b.beginPath(); b.moveTo(bpad, by(tv)); b.lineTo(bpad + bpw, by(tv)); b.stroke();
        txt(b, `${Math.round(tv * 100)}%`, bpad - 6, by(tv), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      b.strokeStyle = C.border; b.strokeRect(bpad, bpad + 14, bpw, bph);

      const bars = [
        { label: 'A 算术', val: amA, fill: C.blueSoft, stroke: C.blue, x: bpad + bpw * 0.14 },
        { label: 'A 调和F1', val: f1A, fill: C.blue, stroke: C.blue, x: bpad + bpw * 0.34 },
        { label: 'B 算术', val: amB, fill: C.amberSoft, stroke: C.amberDark, x: bpad + bpw * 0.64 },
        { label: 'B 调和F1', val: f1B, fill: C.amberDark, stroke: C.amberDark, x: bpad + bpw * 0.84 }
      ];
      const barW = 42;
      bars.forEach(it => {
        const top = by(it.val), hBar = by(0) - top;
        rrect(b, it.x - barW / 2, top, barW, Math.max(2, hBar), 5);
        b.fillStyle = it.fill; b.fill();
        b.strokeStyle = it.stroke; b.lineWidth = 1.6; b.stroke();
        txt(b, `${(it.val * 100).toFixed(1)}%`, it.x, top - 9, { size: 10.5, font: F_MONO, weight: 700, fill: it.stroke, align: 'center' });
        txt(b, it.label, it.x, by(0) + 14, { size: 10.5, weight: 600, fill: C.ink2, align: 'center' });
      });

      const winF1 = Math.abs(f1A - f1B) < 0.0005 ? '平手' : (f1A > f1B ? '分类器 A 胜出' : '分类器 B 胜出');
      const winAM = Math.abs(amA - amB) < 0.0005 ? '平手' : (amA > amB ? 'A' : 'B');
      const flipNote = (winAM !== '平手' && ((amA > amB && f1B > f1A) || (amB > amA && f1A > f1B))) ? '（与算术平均相反！）' : '';
      txt(b, `F1 单指标裁决：${winF1}${flipNote}`, bpad + bpw / 2, 18, { size: 12, weight: 700, fill: f1A >= f1B ? C.blue : C.amberDark, align: 'center' });

      setMetrics('f1-metrics', [
        ['分类器 A · F1 (算术)', `${(f1A * 100).toFixed(1)}% (${(amA * 100).toFixed(1)}%)`, 'blue'],
        ['分类器 B · F1 (算术)', `${(f1B * 100).toFixed(1)}% (${(amB * 100).toFixed(1)}%)`, 'amber'],
        ['A 偏科惩罚 (AM−F1)', `−${((amA - f1A) * 100).toFixed(1)}%`, amA - f1A > 0.05 ? 'red' : ''],
        ['单实数 F1 胜出者', winF1, 'green']
      ]);
    }

    [slPA, slRA, slPB, slRB].forEach(el => el.addEventListener('input', drawF1));
    document.querySelectorAll('[data-f1-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-f1-preset]').forEach(b => b.classList.remove('active-btn'));
        btn.classList.add('active-btn');
        const k = btn.dataset.f1Preset;
        if (k === 'ng') { slPA.value = 95; slRA.value = 90; slPB.value = 98; slRB.value = 85; }
        else if (k === 'extreme') { slPA.value = 99; slRA.value = 25; slPB.value = 58; slRB.value = 58; }
        else { slPA.value = 90; slRA.value = 60; slPB.value = 75; slRB.value = 75; }
        drawF1();
      });
    });

    // ---- Panel 2: Satisficing & Optimizing Filter ----
    const cvSat = document.getElementById('cv-sat');
    const slTh = document.getElementById('sat-th');
    const vTh = document.getElementById('sat-th-v');
    const lblTh = document.getElementById('sat-th-lbl');
    const satCap = document.getElementById('sat-cap');

    const SAT_SCENES = {
      cat: {
        thLbl: '运行时间上限 T_max：', unit: 'ms', min: 60, max: 1600, step: 10, def: 100, logX: true,
        xMin: 50, xMax: 1850, yMin: 86, yMax: 97, xTitle: '单图推理运行时间（毫秒 ms，对数坐标 · 满足指标）',
        models: [
          { name: 'D (超轻量)', x: 65, acc: 88.2 },
          { name: 'A (原书)', x: 80, acc: 90.0 },
          { name: 'B (原书)', x: 95, acc: 92.0 },
          { name: 'E (中等网)', x: 240, acc: 93.6 },
          { name: 'C (原书大模型)', x: 1500, acc: 95.0 }
        ]
      },
      wake: {
        thLbl: '24h 假阳性上限 FP_max：', unit: '次/24h', min: 0, max: 5, step: 0.2, def: 1.0, logX: false,
        xMin: 0, xMax: 5.2, yMin: 90, yMax: 99.5, xTitle: '每 24 小时误唤醒假阳性次数（满足指标）',
        models: [
          { name: 'M1 (极保守)', x: 0.2, acc: 91.5 },
          { name: 'M2 (平衡最优)', x: 0.8, acc: 94.8 },
          { name: 'M3 (略激进)', x: 1.6, acc: 96.4 },
          { name: 'M4 (灵敏)', x: 3.2, acc: 97.6 },
          { name: 'M5 (超灵敏)', x: 4.8, acc: 98.3 }
        ]
      }
    };
    let satKey = 'cat';

    function loadSatScene(k) {
      satKey = k;
      const sc = SAT_SCENES[k];
      lblTh.textContent = sc.thLbl;
      slTh.min = sc.min; slTh.max = sc.max; slTh.step = sc.step; slTh.value = sc.def;
      drawSat();
    }

    function drawSat() {
      const sc = SAT_SCENES[satKey];
      const th = +slTh.value;
      vTh.textContent = `${sc.logX ? Math.round(th) : th.toFixed(1)} ${sc.unit}`;

      const qualified = sc.models.filter(m => m.x <= th);
      let best = null;
      qualified.forEach(m => { if (!best || m.acc > best.acc) best = m; });

      const { ctx, w, h } = prepCanvas(cvSat);
      const padL = 58, padR = 24, padT = 32, padB = 42;
      const pw = w - padL - padR, ph = h - padT - padB;
      const toX = x => sc.logX
        ? padL + (Math.log10(x) - Math.log10(sc.xMin)) / (Math.log10(sc.xMax) - Math.log10(sc.xMin)) * pw
        : padL + (x - sc.xMin) / (sc.xMax - sc.xMin) * pw;
      const toY = y => padT + (sc.yMax - y) / (sc.yMax - sc.yMin) * ph;

      const thX = clamp(toX(Math.max(sc.xMin, th)), padL, padL + pw);

      // Feasible (green) & Forbidden (red) shaded regions
      ctx.fillStyle = 'rgba(5,150,105,0.08)';
      ctx.fillRect(padL, padT, thX - padL, ph);
      ctx.fillStyle = 'rgba(220,38,38,0.07)';
      ctx.fillRect(thX, padT, padL + pw - thX, ph);

      // Grid
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      const yTicks = sc.logX ? [88, 90, 92, 94, 96] : [91, 93, 95, 97, 99];
      yTicks.forEach(yv => {
        ctx.beginPath(); ctx.moveTo(padL, toY(yv)); ctx.lineTo(padL + pw, toY(yv)); ctx.stroke();
        txt(ctx, `${yv}%`, padL - 8, toY(yv), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      const xTicks = sc.logX ? [60, 100, 200, 500, 1000, 1500] : [0, 1, 2, 3, 4, 5];
      xTicks.forEach(xv => {
        const px = toX(xv);
        ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke();
        txt(ctx, sc.logX ? `${xv}ms` : `${xv}`, px, padT + ph + 14, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
      });
      ctx.strokeStyle = C.border; ctx.strokeRect(padL, padT, pw, ph);

      // Threshold line
      ctx.save(); ctx.strokeStyle = C.red; ctx.lineWidth = 2.2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(thX, padT); ctx.lineTo(thX, padT + ph); ctx.stroke(); ctx.restore();
      txt(ctx, `满足阈值 ≤ ${vTh.textContent}`, clamp(thX, padL + 75, padL + pw - 75), padT - 13, { size: 11.5, font: F_MONO, weight: 700, fill: C.red, align: 'center' });
      if (thX - padL > 90) txt(ctx, '✓ 满足可行域', padL + 10, padT + 14, { size: 11, weight: 700, fill: C.greenDark });
      if (padL + pw - thX > 90) txt(ctx, '✕ 超标淘汰区', padL + pw - 10, padT + 14, { size: 11, weight: 700, fill: C.red, align: 'right' });

      // Plot models
      sc.models.forEach(m => {
        const px = toX(m.x), py = toY(m.acc);
        const ok = m.x <= th, isBest = best === m;
        if (isBest) {
          ctx.fillStyle = 'rgba(5,150,105,0.22)'; ctx.beginPath(); ctx.arc(px, py, 15, 0, 7); ctx.fill();
        }
        ctx.fillStyle = isBest ? C.green : (ok ? C.blue : '#cbd5e1');
        ctx.beginPath(); ctx.arc(px, py, isBest ? 8 : 6.5, 0, 7); ctx.fill();
        ctx.strokeStyle = ok ? '#fff' : C.red; ctx.lineWidth = 2; ctx.stroke();

        const lbl = `${m.name} (${m.acc.toFixed(1)}%)`;
        const rightSide = px > padL + pw - 135;
        txt(ctx, isBest ? `★ ${lbl}` : lbl, px + (rightSide ? -12 : 12), py + (isBest ? -12 : 13), {
          size: 11.2, font: F_UI, weight: isBest ? 700 : 500,
          fill: isBest ? C.greenDark : (ok ? C.ink : C.soft), align: rightSide ? 'right' : 'left'
        });
      });

      txt(ctx, sc.xTitle, padL + pw / 2, h - 10, { size: 11.2, weight: 600, fill: C.ink2, align: 'center' });
      txt(ctx, '优化指标：准确率', 10, 14, { size: 11, weight: 600, fill: C.blue });

      satCap.textContent = best
        ? `自动裁决：共 ${qualified.length}/${sc.models.length} 个模型通过满足指标（≤ ${vTh.textContent}），其中「${best.name}」准确率最高（${best.acc.toFixed(1)}%），自动当选最优模型！`
        : `当前满足指标门槛（≤ ${vTh.textContent}）过于严苛，没有任何候选模型达标——请适当放宽阈值或研发更低成本的模型。`;

      setMetrics('sat-metrics', [
        ['满足指标阈值', `≤ ${vTh.textContent}`, 'amber'],
        ['达标候选数', `${qualified.length} / ${sc.models.length}`, qualified.length ? 'blue' : 'red'],
        ['自动选出最优模型', best ? best.name : '无模型达标', best ? 'green' : 'red'],
        ['最优准确率', best ? `${best.acc.toFixed(1)}%` : '—', best ? 'green' : 'red']
      ]);
    }

    slTh.addEventListener('input', drawSat);
    document.querySelectorAll('[data-sat-sc]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-sat-sc]').forEach(b => b.classList.remove('active-btn'));
        btn.classList.add('active-btn');
        loadSatScene(btn.dataset.satSc);
      });
    });

    drawF1();
    loadSatScene('cat');
  })();

  /* ==================== LAB 3: Weighted Cat Error Metric Flip ==================== */
  (() => {
    const cvC = document.getElementById('cv-wt-curve');
    const cvB = document.getElementById('cv-wt-bar');
    const slW = document.getElementById('wt-w');
    const slAP = document.getElementById('wt-aporn');
    const slBE = document.getElementById('wt-berr');
    const vW = document.getElementById('wt-w-v');
    const vAP = document.getElementById('wt-aporn-v');
    const vBE = document.getElementById('wt-berr-v');
    const btnNorm = document.getElementById('wt-norm-btn');
    const cap = document.getElementById('wt-cap');

    let useNorm = true;
    const M_DEV = 1000;

    function compute(w, aPorn, bErrPct) {
      const aNorm = 30 - aPorn; // A 总常规错分固定维持 3.0% (30/1000)
      const bNorm = Math.round(bErrPct * 10);
      const sumW = (M_DEV - aPorn) * 1 + aPorn * w;
      const denom = useNorm ? sumW : M_DEV;
      const errA_norm = (aNorm * 1) / denom;
      const errA_porn = (aPorn * w) / denom;
      const errA = errA_norm + errA_porn;
      const errB = (bNorm * 1) / denom;
      const wFlip = 1 + (bNorm - 30) / aPorn;
      return { aNorm, bNorm, sumW, denom, errA_norm, errA_porn, errA, errB, wFlip };
    }

    function draw() {
      const wVal = +slW.value, aPorn = +slAP.value, bErrPct = +slBE.value;
      vW.textContent = wVal.toFixed(1);
      vAP.textContent = `${aPorn} 张`;
      vBE.textContent = `${bErrPct.toFixed(1)}%`;
      btnNorm.textContent = useNorm ? '分母：已归一化 ∑w^(i)' : '分母：未归一化 m_dev';

      const cur = compute(wVal, aPorn, bErrPct);
      const maxCur = compute(20, aPorn, bErrPct);
      const yMaxPct = Math.max(12, Math.ceil((Math.max(maxCur.errA, maxCur.errB) * 100) / 5) * 5 + 2);

      // Left Canvas: Error vs w_porn curve
      const { ctx: c, w, h } = prepCanvas(cvC);
      const pad = 42, pw = w - pad - 18, ph = h - pad - 28;
      const toX = x => pad + ((x - 1) / 19) * pw;
      const toY = pct => 24 + (1 - clamp(pct, 0, yMaxPct) / yMaxPct) * ph;

      // Flip background tint
      const flipX = clamp(toX(cur.wFlip), pad, pad + pw);
      c.fillStyle = 'rgba(220,38,38,0.06)';
      c.fillRect(pad, 24, flipX - pad, ph);
      c.fillStyle = 'rgba(5,150,105,0.06)';
      c.fillRect(flipX, 24, pad + pw - flipX, ph);

      c.strokeStyle = C.grid; c.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const yv = (yMaxPct * i) / 4;
        c.beginPath(); c.moveTo(pad, toY(yv)); c.lineTo(pad + pw, toY(yv)); c.stroke();
        txt(c, `${yv.toFixed(0)}%`, pad - 6, toY(yv), { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      }
      [1, 5, 10, 15, 20].forEach(wv => {
        txt(c, `w=${wv}`, toX(wv), 24 + ph + 14, { size: 9.5, font: F_MONO, fill: C.soft, align: 'center' });
      });
      c.strokeStyle = C.border; c.strokeRect(pad, 24, pw, ph);

      // Flip line w*
      if (cur.wFlip >= 1 && cur.wFlip <= 20) {
        c.save(); c.strokeStyle = C.amberDark; c.setLineDash([4, 3]); c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(flipX, 24); c.lineTo(flipX, 24 + ph); c.stroke(); c.restore();
        txt(c, `翻转点 w*=${cur.wFlip.toFixed(1)}`, clamp(flipX + 4, pad + 6, pad + pw - 80), 36, { size: 10.5, font: F_MONO, weight: 700, fill: C.amberDark });
      }

      // Curves A & B
      const drawCurve = (fn, col) => {
        c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath();
        for (let i = 0; i <= 76; i++) {
          const wv = 1 + (19 * i) / 76;
          const pct = fn(wv) * 100;
          i ? c.lineTo(toX(wv), toY(pct)) : c.moveTo(toX(wv), toY(pct));
        }
        c.stroke();
      };
      drawCurve(wv => compute(wv, aPorn, bErrPct).errA, C.red);
      drawCurve(wv => compute(wv, aPorn, bErrPct).errB, C.green);

      // Current w marker
      const cx = toX(wVal);
      c.save(); c.strokeStyle = C.ink2; c.lineWidth = 1.2; c.setLineDash([2, 2]);
      c.beginPath(); c.moveTo(cx, 24); c.lineTo(cx, 24 + ph); c.stroke(); c.restore();
      c.fillStyle = C.red; c.beginPath(); c.arc(cx, toY(cur.errA * 100), 5, 0, 7); c.fill();
      c.fillStyle = C.green; c.beginPath(); c.arc(cx, toY(cur.errB * 100), 5, 0, 7); c.fill();

      txt(c, '红线：分类器 A (含违规图)  ·  绿线：分类器 B (零违规)', pad + pw / 2, 12, { size: 10.5, weight: 700, fill: C.ink2, align: 'center' });

      // Right Canvas: Stacked Penalty Bar Breakdown
      const { ctx: b, w: bw, h: bh } = prepCanvas(cvB);
      const bpL = 44, bpT = 36, bpw = bw - bpL - 22, bph = bh - bpT - 40;
      const barMax = Math.max(12, Math.ceil(Math.max(cur.errA, cur.errB) * 100 / 2) * 2 + 2);
      const bY = pct => bpT + (1 - clamp(pct, 0, barMax) / barMax) * bph;

      b.strokeStyle = C.grid; b.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const yv = (barMax * i) / 4;
        b.beginPath(); b.moveTo(bpL, bY(yv)); b.lineTo(bpL + bpw, bY(yv)); b.stroke();
        txt(b, `${yv.toFixed(0)}%`, bpL - 6, bY(yv), { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      }
      b.strokeStyle = C.border; b.strokeRect(bpL, bpT, bpw, bph);

      const xA = bpL + bpw * 0.28, xB = bpL + bpw * 0.72, barW = 68;
      // Bar A: bottom = normal errors, top = porn penalty
      const aNormH = bY(0) - bY(cur.errA_norm * 100);
      const aPornH = bY(cur.errA_norm * 100) - bY(cur.errA * 100);
      b.fillStyle = '#fca5a5';
      b.fillRect(xA - barW / 2, bY(cur.errA_norm * 100), barW, aNormH);
      b.fillStyle = C.red;
      b.fillRect(xA - barW / 2, bY(cur.errA * 100), barW, aPornH);
      b.strokeStyle = '#991b1b'; b.lineWidth = 1.5;
      b.strokeRect(xA - barW / 2, bY(cur.errA * 100), barW, aNormH + aPornH);
      txt(b, `${(cur.errA * 100).toFixed(2)}%`, xA, bY(cur.errA * 100) - 10, { size: 12, font: F_MONO, weight: 700, fill: C.red, align: 'center' });
      txt(b, '分类器 A', xA, bY(0) + 15, { size: 12, weight: 700, fill: C.ink, align: 'center' });
      txt(b, `违规重罚占 ${((cur.errA_porn / cur.errA) * 100).toFixed(0)}%`, xA, bY(0) + 30, { size: 10, font: F_MONO, fill: C.red, align: 'center' });

      // Bar B: pure normal errors
      const bNormH = bY(0) - bY(cur.errB * 100);
      b.fillStyle = C.green;
      b.fillRect(xB - barW / 2, bY(cur.errB * 100), barW, bNormH);
      b.strokeStyle = C.greenDark; b.lineWidth = 1.5;
      b.strokeRect(xB - barW / 2, bY(cur.errB * 100), barW, bNormH);
      txt(b, `${(cur.errB * 100).toFixed(2)}%`, xB, bY(cur.errB * 100) - 10, { size: 12, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });
      txt(b, '分类器 B', xB, bY(0) + 15, { size: 12, weight: 700, fill: C.ink, align: 'center' });
      txt(b, '0 违规图（安全）', xB, bY(0) + 30, { size: 10, font: F_MONO, fill: C.greenDark, align: 'center' });

      const bWins = cur.errB < cur.errA - 1e-6;
      const isTie = Math.abs(cur.errA - cur.errB) <= 1e-6;
      txt(b, isTie ? '临界打平（w = w*）' : (bWins ? '✓ 新指标正确选出：分类器 B 胜！' : '✕ 指标失灵：仍错选漏放违规图的 A！'),
        bpL + bpw / 2, 18, { size: 12, weight: 700, fill: bWins ? C.greenDark : C.red, align: 'center' });

      cap.textContent = `代入公式：分母 = ${cur.denom.toFixed(0)}；A 加权分子 = ${cur.aNorm}×1 + ${aPorn}×${wVal.toFixed(1)} = ${(cur.aNorm + aPorn * wVal).toFixed(1)} → ${(cur.errA * 100).toFixed(2)}%；B 加权分子 = ${cur.bNorm}×1 → ${(cur.errB * 100).toFixed(2)}%。当 w_porn 跨过 ${cur.wFlip.toFixed(2)} 时，优劣排名立即翻转！`;

      setMetrics('wt-metrics', [
        ['A 加权错误率', `${(cur.errA * 100).toFixed(2)}%`, bWins ? 'red' : 'blue'],
        ['B 加权错误率', `${(cur.errB * 100).toFixed(2)}%`, bWins ? 'green' : 'amber'],
        ['临界翻转权重 w*', `${cur.wFlip.toFixed(2)}`, 'amber'],
        ['当前指标选出', isTie ? '平手' : (bWins ? 'B（符合业务 ✓）' : 'A（违背业务 ✕）'), bWins ? 'green' : 'red']
      ]);
    }

    [slW, slAP, slBE].forEach(el => el.addEventListener('input', draw));
    btnNorm.addEventListener('click', () => { useNorm = !useNorm; draw(); });
    document.querySelectorAll('[data-wt-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-wt-preset]').forEach(b => b.classList.remove('active-btn'));
        btn.classList.add('active-btn');
        slW.value = btn.dataset.wtPreset;
        draw();
      });
    });
    draw();
  })();

  /* ==================== LAB 4: Human-Level Proxy & Avoidable Bias / Variance ==================== */
  (() => {
    const cv = document.getElementById('cv-bv');
    const slH = document.getElementById('bv-h'), slTr = document.getElementById('bv-tr'), slDev = document.getElementById('bv-dev');
    const vH = document.getElementById('bv-h-v'), vTr = document.getElementById('bv-tr-v'), vDev = document.getElementById('bv-dev-v');
    const cap = document.getElementById('bv-cap');
    const advice = document.getElementById('bv-advice');

    const SCENES = {
      cat_clear: { h: 1.0, tr: 8.0, dev: 10.0 },
      cat_blur:  { h: 7.5, tr: 8.0, dev: 10.0 },
      med_bias:  { h: 0.5, tr: 5.0, dev: 6.0 },
      med_var:   { h: 0.5, tr: 1.0, dev: 5.0 },
      med_near:  { h: 0.5, tr: 0.7, dev: 0.8 },
      surpass:   { h: 0.5, tr: 0.3, dev: 0.4 }
    };

    function draw() {
      const hVal = +slH.value, tr = +slTr.value, dev = +slDev.value;
      vH.textContent = `${hVal.toFixed(1)}%`;
      vTr.textContent = `${tr.toFixed(1)}%`;
      vDev.textContent = `${dev.toFixed(1)}%`;

      const surpassed = tr < hVal;
      const avoidBias = tr - hVal;
      const variance = dev - tr;

      const { ctx, w, h } = prepCanvas(cv);
      const padL = 52, padR = 32, barW = w - padL - padR;
      const maxScale = Math.max(2.0, Math.ceil(Math.max(hVal, tr, dev) * 1.22));
      const toX = pct => padL + (clamp(pct, 0, maxScale) / maxScale) * barW;

      // Top ruler ticks
      const rulerY = 42;
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(padL, rulerY); ctx.lineTo(padL + barW, rulerY); ctx.stroke();
      const stepTick = maxScale <= 3 ? 0.5 : maxScale <= 8 ? 1 : 2;
      for (let t = 0; t <= maxScale + 1e-6; t += stepTick) {
        const px = toX(t);
        ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(px, rulerY); ctx.lineTo(px, 198); ctx.stroke();
        txt(ctx, `${t.toFixed(stepTick < 1 ? 1 : 0)}%`, px, rulerY - 14, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
      }

      const barY = 74, barH = 56;

      if (!surpassed) {
        // Segment 1: Bayes Proxy (Unavoidable Error)
        const x0 = toX(0), xH = toX(hVal), xTr = toX(tr), xDev = toX(Math.max(tr, dev));
        if (xH > x0) {
          ctx.fillStyle = C.purpleSoft; ctx.fillRect(x0, barY, xH - x0, barH);
          ctx.strokeStyle = C.purple; ctx.lineWidth = 1.6; ctx.strokeRect(x0, barY, xH - x0, barH);
          if (xH - x0 > 54) txt(ctx, `底噪 ${hVal.toFixed(1)}%`, (x0 + xH) / 2, barY + barH / 2, { size: 11, font: F_MONO, weight: 700, fill: C.purple, align: 'center' });
        }
        // Segment 2: Avoidable Bias
        if (xTr > xH) {
          ctx.fillStyle = C.amberSoft; ctx.fillRect(xH, barY, xTr - xH, barH);
          ctx.strokeStyle = C.amberDark; ctx.lineWidth = 1.8; ctx.strokeRect(xH, barY, xTr - xH, barH);
          if (xTr - xH > 62) txt(ctx, `可避免偏差 ${avoidBias.toFixed(1)}%`, (xH + xTr) / 2, barY + barH / 2, { size: 11, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });
        }
        // Segment 3: Variance
        if (xDev > xTr) {
          ctx.fillStyle = C.blueSoft; ctx.fillRect(xTr, barY, xDev - xTr, barH);
          ctx.strokeStyle = C.blue; ctx.lineWidth = 1.8; ctx.strokeRect(xTr, barY, xDev - xTr, barH);
          if (xDev - xTr > 54) txt(ctx, `方差 ${variance.toFixed(1)}%`, (xTr + xDev) / 2, barY + barH / 2, { size: 11, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
        }
      } else {
        // Surpassed human-level proxy! Draw mystery zone [0, hVal] and model bars inside
        const x0 = toX(0), xH = toX(hVal), xTr = toX(tr), xDev = toX(dev);
        ctx.fillStyle = C.purpleSoft; ctx.fillRect(x0, barY, xH - x0, barH);
        ctx.save(); ctx.strokeStyle = C.purple; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.8;
        ctx.strokeRect(x0, barY, xH - x0, barH); ctx.restore();
        txt(ctx, `人类代理上限 ${hVal.toFixed(1)}%（真实贝叶斯底线未知！）`, (x0 + xH) / 2, barY - 12, { size: 10.8, font: F_MONO, weight: 700, fill: C.purple, align: 'center' });

        // Train bar & Dev bar inside
        ctx.fillStyle = C.green; ctx.fillRect(x0, barY + 10, Math.max(2, xTr - x0), 16);
        ctx.fillStyle = C.blue; ctx.fillRect(x0, barY + 32, Math.max(2, xDev - x0), 16);
        txt(ctx, `Train ${tr.toFixed(1)}%`, xTr + 6, barY + 18, { size: 10.5, font: F_MONO, weight: 700, fill: C.greenDark });
        txt(ctx, `Dev ${dev.toFixed(1)}%`, xDev + 6, barY + 40, { size: 10.5, font: F_MONO, weight: 700, fill: C.blue });
      }

      // Vertical pins for Human, Train, Dev
      const pins = [
        { v: hVal, col: C.purple, lbl: `人类代理 ${hVal.toFixed(1)}%`, row: 0 },
        { v: tr,   col: C.amberDark, lbl: `训练误差 ${tr.toFixed(1)}%`, row: 1 },
        { v: dev,  col: C.blue, lbl: `开发误差 ${dev.toFixed(1)}%`, row: 2 }
      ];
      pins.forEach(p => {
        const px = toX(p.v);
        ctx.strokeStyle = p.col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, barY + barH); ctx.lineTo(px, 150 + p.row * 22); ctx.stroke();
        ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(px, barY + barH, 4, 0, 7); ctx.fill();
        const right = px > w - 140;
        txt(ctx, p.lbl, px + (right ? -8 : 8), 150 + p.row * 22, { size: 11, font: F_MONO, weight: 700, fill: p.col, align: right ? 'right' : 'left' });
      });

      // Legend at bottom
      const legY = 236;
      const legends = [
        [C.purple, '■ 不可避免误差（贝叶斯代理）'],
        [C.amberDark, '■ 可避免偏差 (Train − Human)'],
        [C.blue, '■ 方差 (Dev − Train)']
      ];
      legends.forEach(([col, l], i) => {
        txt(ctx, l, padL + i * 226, legY, { size: 11.2, weight: 600, fill: col });
      });

      // Advice callout & metrics
      let title = '', body = '', cls = 'info', nextFocus = '';
      if (surpassed) {
        cls = 'danger';
        nextFocus = '贝叶斯底线未知（盲区）';
        title = '⚠ 已超越当前人类水平代理（§1.11 超越人类困境）';
        body = `训练误差 (${tr.toFixed(1)}%) 已低于人类水平代理 (${hVal.toFixed(1)}%)！此时无法判断这是过拟合了 ${(hVal - tr).toFixed(1)}%，还是实际贝叶斯最优错误率更低（例如 ${(tr * 0.5).toFixed(1)}%）。偏差/方差诊断工具失去明确锚点——建议先检查是否有更强专家团队代理，再结合系统化实验探索。`;
      } else if (variance < 0) {
        cls = 'warn';
        nextFocus = '核查 Dev 分布/样本量';
        title = 'ℹ 异常信号：开发误差低于训练误差';
        body = `Dev (${dev.toFixed(1)}%) < Train (${tr.toFixed(1)}%) 通常发生在开发集样本偏简单、过小或与训练集分布不同时；若排除数据异常，仍应先关注可避免偏差 ${avoidBias.toFixed(1)}%。`;
      } else if (avoidBias > variance * 1.15 && avoidBias >= 0.15) {
        cls = 'warn';
        nextFocus = '优先减少可避免偏差';
        title = `🎯 最高杠杆策略：主攻减少「可避免偏差」（${avoidBias.toFixed(1)}% > 方差 ${variance.toFixed(1)}%）`;
        body = '模型对训练集拟合还远未逼近贝叶斯极限！优先旋钮：① 训练规模更大的模型；② 训练更久或换用 Momentum / RMSprop / Adam；③ 搜索更优网络架构与超参数（层数、激活函数、CNN/RNN）。';
      } else if (variance > avoidBias * 1.15 && variance >= 0.15) {
        cls = 'info';
        nextFocus = '优先减少方差（过拟合）';
        title = `🎯 最高杠杆策略：主攻减少「方差」（${variance.toFixed(1)}% > 可避免偏差 ${avoidBias.toFixed(1)}%）`;
        body = '训练集已逼近人类水平，主要损失出在从训练集向开发集的泛化上！优先旋钮：① 收集更多训练数据；② 正则化（L2、Dropout、数据增强 Data Augmentation）；③ 尝试更适合该数据分布的网络架构。';
      } else {
        cls = 'good';
        nextFocus = '偏差与方差并重';
        title = `⚖ 偏差与方差相当（可避免偏差 ${avoidBias.toFixed(1)}% ≈ 方差 ${variance.toFixed(1)}%）`;
        body = '两段误差空隙处于同一量级：可结合正交化思路先适度增强模型/优化器压低偏差，再配合正则化与数据扩充同步收窄方差。若已逼近 0.5% 级别，务必确保人类代理取自最强专家团队！';
      }

      advice.className = `callout ${cls}`;
      advice.innerHTML = `<div class="callout-title">${title}</div><p>${body}</p>`;
      cap.textContent = surpassed
        ? `当前处于超越人类代理区域：Train (${tr.toFixed(1)}%) < Human Proxy (${hVal.toFixed(1)}%)，无法直接算出可避免偏差。`
        : `总开发误差 ${dev.toFixed(1)}% = 不可避免代理 ${hVal.toFixed(1)}% + 可避免偏差 ${avoidBias.toFixed(1)}% + 方差 ${variance.toFixed(1)}%。`;

      setMetrics('bv-metrics', [
        ['贝叶斯代理 (Human)', `${hVal.toFixed(1)}%`, ''],
        ['可避免偏差', surpassed ? '未知 (Tr < H)' : `${avoidBias.toFixed(1)}%`, surpassed ? 'red' : (avoidBias > variance ? 'amber' : 'green')],
        ['方差 (Dev − Train)', `${variance.toFixed(1)}%`, variance > Math.max(0, avoidBias) ? 'blue' : 'green'],
        ['最高杠杆方向', nextFocus, surpassed ? 'red' : 'blue']
      ]);
    }

    [slH, slTr, slDev].forEach(el => el.addEventListener('input', draw));
    document.querySelectorAll('[data-h-proxy]').forEach(btn => {
      btn.addEventListener('click', () => { slH.value = btn.dataset.hProxy; draw(); });
    });
    document.querySelectorAll('[data-bv-sc]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-bv-sc]').forEach(b => b.classList.remove('active-btn'));
        btn.classList.add('active-btn');
        const sc = SCENES[btn.dataset.bvSc];
        slH.value = sc.h; slTr.value = sc.tr; slDev.value = sc.dev;
        draw();
      });
    });
    draw();
  })();

  /* ==================== LAB 5: Progress Speed Curve & Surpassing Human Level ==================== */
  (() => {
    const cv = document.getElementById('cv-prog');
    const slT = document.getElementById('pg-t'), vT = document.getElementById('pg-t-v');
    const btnPlay = document.getElementById('pg-play');
    const cap = document.getElementById('pg-cap');

    const DOMAINS = {
      vision:    { name: '猫图 / 自然视觉识别', kind: '自然感知任务', start: 54, human: 98.6, bayes: 99.5, crossT: 58, note: '人眼极擅长视觉识别，人类水平已紧贴贝叶斯上限（余量仅 0.9%），超越人类后提升极其缓慢。' },
      speech:    { name: '嘈杂环境语音识别', kind: '自然感知任务', start: 48, human: 94.5, bayes: 96.0, crossT: 60, note: '受背景极端噪声限制，贝叶斯最优并非 100%；超越人类听写水平后人工纠错已很难提供新洞见。' },
      medical:   { name: '放射科 / 皮肤癌 / ECG 读图', kind: '自然感知任务（医疗）', start: 60, human: 99.0, bayes: 99.6, crossT: 66, note: '资深医生团队已接近理论极限；深度学习在特定单项读图任务中正逐步追平并小幅超越单名医生。' },
      ads:       { name: '在线广告点击率预测 (CTR)', kind: '结构化大数据', start: 46, human: 64.0, bayes: 88.5, crossT: 24, note: '结构化行为数据库 + 远超人类能阅览的亿级样本，ML 很早就大幅甩开人类水平！' },
      recsys:    { name: '电影 / 书籍 / 商品推荐', kind: '结构化大数据', start: 44, human: 67.0, bayes: 91.0, crossT: 26, note: '推荐引擎基于海量交互矩阵挖掘统计规律，准确率早已超过你最亲近的朋友。' },
      logistics: { name: '物流 A→B 通行耗时预测', kind: '结构化大数据', start: 50, human: 71.0, bayes: 93.5, crossT: 28, note: '结合海量历史路况与配送记录，结构化预测模型轻松远超人工经验估算。' },
      loan:      { name: '银行贷款还款能力预测', kind: '结构化大数据', start: 48, human: 68.5, bayes: 89.0, crossT: 27, note: '结构化信贷历史表格并非人类自然感知强项，大数据模型显著超越单个人类信贷员。' }
    };

    let domKey = 'vision', anim = null;

    function curveAcc(dom, t) {
      if (t <= dom.crossT) {
        const u = t / dom.crossT;
        // Steep concave climb to human level
        return dom.start + (dom.human - dom.start) * (1 - Math.pow(1 - u, 1.85));
      }
      const u = (t - dom.crossT) / (100 - dom.crossT);
      // Flat plateau approaching Bayes optimal, never crossing it
      return dom.human + (dom.bayes - dom.human) * 0.86 * (1 - Math.exp(-2.6 * u));
    }

    function draw() {
      const dom = DOMAINS[domKey];
      const tNow = +slT.value;
      vT.textContent = `第 ${tNow}% 阶段`;

      const accNow = curveAcc(dom, tNow);
      const dt = 2;
      const slope = (curveAcc(dom, Math.min(100, tNow + dt)) - curveAcc(dom, Math.max(0, tNow - dt))) / (Math.min(100, tNow + dt) - Math.max(0, tNow - dt));
      const passed = tNow >= dom.crossT;
      const headroom = Math.max(0, dom.bayes - accNow);

      const { ctx, w, h } = prepCanvas(cv);
      // Left plot area (64% width), Right tool status panel (36% width)
      const pL = 50, pT = 32, pW = 452, pH = h - pT - 40;
      const yMin = 40, yMax = 102;
      const toX = t => pL + (t / 100) * pW;
      const toY = a => pT + (yMax - clamp(a, yMin, yMax)) / (yMax - yMin) * pH;

      // Post-human plateau shading
      const cxCross = toX(dom.crossT);
      ctx.fillStyle = 'rgba(124,58,237,0.05)';
      ctx.fillRect(cxCross, pT, pL + pW - cxCross, pH);

      // Grid
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [50, 60, 70, 80, 90, 100].forEach(av => {
        ctx.beginPath(); ctx.moveTo(pL, toY(av)); ctx.lineTo(pL + pW, toY(av)); ctx.stroke();
        txt(ctx, `${av}%`, pL - 7, toY(av), { size: 9.8, font: F_MONO, fill: C.soft, align: 'right' });
      });
      ctx.strokeStyle = C.border; ctx.strokeRect(pL, pT, pW, pH);

      // Bayes optimal horizontal dashed line (purple)
      ctx.save(); ctx.strokeStyle = C.purple; ctx.lineWidth = 1.8; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(pL, toY(dom.bayes)); ctx.lineTo(pL + pW, toY(dom.bayes)); ctx.stroke(); ctx.restore();
      txt(ctx, `贝叶斯最优上限 ${dom.bayes.toFixed(1)}%（永不可逾越）`, pL + pW - 6, toY(dom.bayes) - 10, { size: 10.5, font: F_MONO, weight: 700, fill: C.purple, align: 'right' });

      // Human-level horizontal dashed line (amber)
      ctx.save(); ctx.strokeStyle = C.amberDark; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(pL, toY(dom.human)); ctx.lineTo(pL + pW, toY(dom.human)); ctx.stroke(); ctx.restore();
      txt(ctx, `人类水平表现 ${dom.human.toFixed(1)}%`, pL + 8, toY(dom.human) + (dom.bayes - dom.human < 5 ? 12 : -10), { size: 10.5, font: F_MONO, weight: 700, fill: C.amberDark });

      // Crossing vertical marker
      ctx.save(); ctx.strokeStyle = 'rgba(180,83,9,0.35)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(cxCross, pT); ctx.lineTo(cxCross, pT + pH); ctx.stroke(); ctx.restore();
      txt(ctx, '超越人类拐点', cxCross, pT + pH + 14, { size: 10, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });

      // Progress curve: steep blue before human, slow green after human
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = C.blue; ctx.beginPath();
      for (let t = 0; t <= dom.crossT; t++) {
        const px = toX(t), py = toY(curveAcc(dom, t));
        t === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = C.green; ctx.beginPath();
      for (let t = dom.crossT; t <= 100; t++) {
        const px = toX(t), py = toY(curveAcc(dom, t));
        t === dom.crossT ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Current progress dot
      const dx = toX(tNow), dy = toY(accNow);
      ctx.fillStyle = passed ? C.green : C.blue;
      ctx.beginPath(); ctx.arc(dx, dy, 6.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      txt(ctx, `${accNow.toFixed(1)}%`, dx + (tNow > 78 ? -10 : 10), dy + (dy < pT + 26 ? 16 : -12), {
        size: 11.5, font: F_MONO, weight: 700, fill: passed ? C.greenDark : C.blue, align: tNow > 78 ? 'right' : 'left'
      });

      txt(ctx, `${dom.name}（${dom.kind}）`, pL, 14, { size: 12, weight: 700, fill: C.ink });
      txt(ctx, '研发投入时间（月 / 年） →', pL + pW / 2, h - 10, { size: 11, weight: 600, fill: C.ink2, align: 'center' });

      // Right Panel: 3 Human-Assisted Workflow Tools Status
      const rX = pL + pW + 18, rW = w - rX - 14;
      rrect(ctx, rX, pT, rW, pH, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = passed ? C.amber : C.blue; ctx.lineWidth = 1.5; ctx.stroke();

      txt(ctx, passed ? '⚠ 已超越人类：三大工具受限' : '✓ 追赶阶段：三大工具全速生效', rX + 12, pT + 20, {
        size: 12, weight: 700, fill: passed ? C.amberDark : C.blue
      });

      const tools = [
        { name: '① 人类标注更多数据', okTxt: '高效：请人标注即可稳定涨点', limTxt: '受限：人类标注错误率高于模型' },
        { name: '② 人工错误分析找灵感', okTxt: '高效：易看出人为何对、机为何错', limTxt: '受限：机器比人强，人难给直觉' },
        { name: '③ 精准拆解偏差/方差', okTxt: '高效：人类代理紧锁贝叶斯底线', limTxt: '受限：贝叶斯未知，方向难辨' }
      ];
      tools.forEach((tl, i) => {
        const ty = pT + 42 + i * 58;
        rrect(ctx, rX + 10, ty, rW - 20, 48, 7);
        ctx.fillStyle = passed ? C.amberSoft : C.greenSoft; ctx.fill();
        ctx.strokeStyle = passed ? C.amber : C.green; ctx.lineWidth = 1; ctx.stroke();
        txt(ctx, tl.name, rX + 18, ty + 16, { size: 11.5, weight: 700, fill: C.ink });
        txt(ctx, passed ? tl.limTxt : tl.okTxt, rX + 18, ty + 34, { size: 10.3, fill: passed ? C.amberDark : C.greenDark });
      });

      cap.textContent = `${dom.note} 当前推进至 ${tNow}%：准确率 ${accNow.toFixed(1)}%，即时斜率 ${slope.toFixed(2)}%/单位时间。`;

      setMetrics('pg-metrics', [
        ['当前任务类型', dom.kind, dom.kind.includes('结构化') ? 'green' : 'blue'],
        ['模型当前准确率', `${accNow.toFixed(1)}%`, passed ? 'green' : 'blue'],
        ['距贝叶斯剩余空间', `${headroom.toFixed(1)}%`, headroom < 1.5 ? 'red' : 'amber'],
        ['当前所处阶段', passed ? '已超越人类（增速趋缓）' : '逼近人类（高速爬升）', passed ? 'amber' : 'blue']
      ]);
    }

    function stopPlay() { if (anim) { clearInterval(anim); anim = null; btnPlay.textContent = '▶ 演示跨越人类水平全过程'; } }

    slT.addEventListener('input', () => { stopPlay(); draw(); });
    btnPlay.addEventListener('click', () => {
      if (anim) { stopPlay(); return; }
      if (+slT.value >= 98) slT.value = 0;
      btnPlay.textContent = '❚❚ 暂停演示';
      anim = setInterval(() => {
        const nxt = +slT.value + 1;
        if (nxt > 100) { stopPlay(); return; }
        slT.value = nxt;
        draw();
      }, 45);
    });
    document.querySelectorAll('[data-dom]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopPlay();
        document.querySelectorAll('[data-dom]').forEach(b => b.classList.remove('active-btn'));
        btn.classList.add('active-btn');
        domKey = btn.dataset.dom;
        draw();
      });
    });
    draw();
  })();

  /* ==================== 6 Auto-Graded Exercises ==================== */
  (() => {
    const solved = new Set();
    const chosen = {};
    const updateMastery = () => {
      document.getElementById('mastery-count').textContent = `${solved.size} / 6`;
      document.getElementById('mastery-fill').style.width = `${(solved.size / 6) * 100}%`;
    };
    const parseNum = id => {
      const raw = document.getElementById(id).value.trim().replace(/−/g, '-').replace(/%/g, '');
      return raw === '' ? NaN : Number(raw);
    };
    const near = (v, t, tol = 0.02) => Number.isFinite(v) && Math.abs(v - t) <= tol;
    const nearRatioOrPct = (id, targetRatio, tolRatio = 0.005) => {
      const rawStr = document.getElementById(id).value.trim().replace(/−/g, '-');
      if (rawStr === '') return false;
      const hasPct = rawStr.includes('%');
      const num = Number(rawStr.replace(/%/g, ''));
      if (!Number.isFinite(num)) return false;
      if (hasPct || num > 1.5) return Math.abs(num / 100 - targetRatio) <= tolRatio;
      return Math.abs(num - targetRatio) <= tolRatio;
    };

    ['ex1', 'ex3', 'ex4'].forEach(exId => {
      const wrap = document.getElementById(`ch-${exId}`);
      if (!wrap) return;
      wrap.querySelectorAll('.ex-choice').forEach(btn => {
        btn.addEventListener('click', () => {
          wrap.querySelectorAll('.ex-choice').forEach(b => b.classList.remove('selected', 'right', 'wrong'));
          btn.classList.add('selected');
          chosen[exId] = +btn.dataset.val;
        });
      });
    });

    const SPECS = {
      ex1: {
        hint: '回顾 §1.2 四步假设链：训练集 99% 与开发集 98% 都已过关，故障出在第 3 关（开发集好、同分布测试集骤降）——这意味着反复调参已对小开发集过拟合。',
        check: () => {
          const v = chosen.ex1; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex1 .ex-choice'); btns[2].classList.add('right');
          if (v === 2) return [true, '完全正确！开发集高、同分布测试集显著偏低是典型的“对开发集过拟合”，正交化对应的专用旋钮就是退回一步扩充更大规模的开发集（顺便牢记：Early Stopping 是非正交旋钮）。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 C：训练集和开发集都已经达标，无需改网络或换指标；同分布测试集落后说明开发集太小导致调参过拟合，应增大开发集。'];
        }
      },
      ex2: {
        hint: '算术平均 = (0.90 + 0.60) / 2 = 0.75；调和平均 F1 = (2 × 0.90 × 0.60) / (0.90 + 0.60) = 1.08 / 1.50。',
        check: () => {
          const okAM = nearRatioOrPct('in-ex2-am', 0.75, 0.005);
          const okF1 = nearRatioOrPct('in-ex2-f1', 0.72, 0.005);
          if (okAM && okF1) {
            return [true, '计算精准！算术平均为 0.75（75%），而调和平均 F1 = 1.08 / 1.50 = 0.72（72%）。可以看到 F1 比算术平均更低，对查全率 60% 的短板给出了更严厉惩罚。'];
          }
          const errs = [];
          if (!okAM) errs.push('算术平均应为 0.75（或 75%）');
          if (!okF1) errs.push('F1 = 2×0.9×0.6 / (0.9+0.6) = 0.72（或 72%）');
          return [false, `核对以下计算：${errs.join('；')}。`];
        }
      },
      ex3: {
        hint: '先用两个满足指标（误唤醒 ≤ 1 次/24h 且延迟 ≤ 100 ms）淘汰违规模型，再在余下的合规模型中挑出唤醒准确率最高者。',
        check: () => {
          const v = chosen.ex3; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex3 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！模型 1 误唤醒 2.4 次超标被淘汰，模型 4 延迟 180 ms 超标被淘汰；在均达标的模型 2（95.8%）与模型 3（94.2%）之间，按优化指标直接选出准确率更高的模型 2（无需苛求模型 3 更低的 40 ms）。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：模型 1（误唤醒超标）和模型 4（延迟超标）不满足约束；达标模型中模型 2 的 95.8% 优于模型 3 的 94.2%。'];
        }
      },
      ex4: {
        hint: '牢记 §1.5–1.6 两条铁律：① Dev 与 Test 必须随机洗牌来自同一分布且贴合未来真实用户；② 百万级大数据不必浪费 20% 做 Dev/Test，1%（2 万条）已完全够用。',
        check: () => {
          const v = chosen.ex4; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex4 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！10 省实拍数据充分洗牌保证 Dev 与 Test 同分布且贴近上线场景，200 万样本按 98%/1%/1% 留出各 2 万条已具备极高统计置信度，把 196 万条留给深度网络训练。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：A 违背同分布且浪费海量训练数据；C 制造了 Dev/Test 分布错配（移动靶心）；D 把测试集当成开发集反复调参，失去无偏评估意义。'];
        }
      },
      ex5: {
        hint: '做偏差/方差诊断时，用最顶尖的人类群体（专家团队 0.5%）代理贝叶斯错误率；可避免偏差 = Train − 代理；方差 = Dev − Train。',
        check: () => {
          const h = parseNum('in-ex5-h'), ab = parseNum('in-ex5-ab'), vr = parseNum('in-ex5-var');
          if (near(h, 0.5, 0.02) && near(ab, 1.3, 0.02) && near(vr, 0.4, 0.02)) {
            return [true, '全对！采用专家团队 0.5% 作为贝叶斯错误率代理，算得可避免偏差 = 1.8% − 0.5% = 1.3%，方差 = 2.2% − 1.8% = 0.4%。可避免偏差超过方差 3 倍，下一步应优先减少偏差（增大模型、Adam/更久训练或改架构）！'];
          }
          const errs = [];
          if (!near(h, 0.5, 0.02)) errs.push('估计贝叶斯错误率应选最优专家团队 0.5%');
          if (!near(ab, 1.3, 0.02)) errs.push('可避免偏差 = 1.8 − 0.5 = 1.3%');
          if (!near(vr, 0.4, 0.02)) errs.push('方差 = 2.2 − 1.8 = 0.4%');
          return [false, `核对以下数值：${errs.join('；')}。`];
        }
      },
      ex6: {
        hint: '总权重 ∑w = 990×1 + 10×10 = 1090；分类器 A 分子 = 20×1 + 10×10 = 120，除以 1090 得 11.01%；分类器 B 分子 = 50×1 = 50，除以 1090 得 4.59%。',
        check: () => {
          const sw = parseNum('in-ex6-sumw');
          const okA = nearRatioOrPct('in-ex6-erra', 120 / 1090, 0.0015);
          const okB = nearRatioOrPct('in-ex6-errb', 50 / 1090, 0.0015);
          if (near(sw, 1090, 0.5) && okA && okB) {
            return [true, '全章通关！总权重 1090；分类器 A 加权错误率从 3.0% 飙升至 120/1090 ≈ 11.01%，分类器 B 为 50/1090 ≈ 4.59%——新指标成功将排名翻转，准确淘汰漏放色情图的 A、选出安全的 B！'];
          }
          const errs = [];
          if (!near(sw, 1090, 0.5)) errs.push('总权重 ∑w = 990×1 + 10×10 = 1090');
          if (!okA) errs.push('分类器 A = (20 + 10×10)/1090 ≈ 11.01%（填 11.0 或 11.01）');
          if (!okB) errs.push('分类器 B = 50/1090 ≈ 4.59%（填 4.6 或 4.59）');
          return [false, `核对以下计算：${errs.join('；')}。`];
        }
      }
    };

    document.querySelectorAll('[data-check]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.check;
        const [ok, msg] = SPECS[id].check();
        const fb = document.getElementById(`fb-${id}`);
        fb.textContent = msg;
        fb.className = `ex-fb show ${ok ? 'ok' : 'no'}`;
        if (ok) {
          solved.add(id);
          const st = document.getElementById(`st-${id}`);
          if (st) { st.textContent = '已掌握 ✓'; st.classList.add('done'); }
          updateMastery();
        }
      });
    });

    document.querySelectorAll('[data-hint]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.hint;
        const fb = document.getElementById(`fb-${id}`);
        fb.textContent = '提示：' + SPECS[id].hint;
        fb.className = 'ex-fb show hint';
      });
    });
  })();
})();
