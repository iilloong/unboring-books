/* c2w2/labs.js — 《第二门课·第2周 优化算法（§2.1–§2.10）》5 套交互实验室 + 实时优化器竞速引擎 + 6 题自动判题 */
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

  function makeRng(seed) {
    let s = seed >>> 0;
    const u = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
    return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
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

  /* ==================== LAB 1: Batch GD vs Mini-batch GD vs SGD ==================== */
  (() => {
    const cvC = document.getElementById('cv-mb-contour');
    const cvL = document.getElementById('cv-mb-cost');
    const slLr = document.getElementById('mb-lr'), vLr = document.getElementById('mb-lr-v');
    const btnPlay = document.getElementById('mb-play');

    // 生成真实 m = 512 样本二次回归数据集，保证精确等高线与真实批次噪声
    const M = 512;
    const g = makeRng(202602);
    const data = [];
    let s11 = 0, s12 = 0, s22 = 0, s1y = 0, s2y = 0, syy = 0;
    for (let i = 0; i < M; i++) {
      const x1 = clamp(g() * 0.72, -1.9, 1.9);
      const x2 = clamp(g() * 1.35, -2.0, 2.0);
      const y = g() * 0.75; // 真实均值最优在 (0, 0) 附近
      data.push([x1, x2, y]);
      s11 += x1 * x1; s12 += x1 * x2; s22 += x2 * x2;
      s1y += x1 * y; s2y += x2 * y; syy += y * y;
    }
    // 精确经验最优点 w* = (X^T X)^{-1} X^T y
    const det = s11 * s22 - s12 * s12;
    const wStar = [(s22 * s1y - s12 * s2y) / det, (-s12 * s1y + s11 * s2y) / det];
    const fullLoss = (w1, w2) => (0.5 / M) * (
      s11 * w1 * w1 + 2 * s12 * w1 * w2 + s22 * w2 * w2 - 2 * s1y * w1 - 2 * s2y * w2 + syy
    );

    const START = [-2.55, 1.75];
    const MAX_STEPS = 72;
    let mode = 'mini';
    let timer = null;
    let runs = {};

    function initRuns() {
      const makeRun = (bs, col, label) => ({
        bs, col, label,
        pts: [[...START]],
        costs: [fullLoss(START[0], START[1])],
        ptr: 0
      });
      runs = {
        batch: makeRun(M, C.blue, 'Batch GD (B=512)'),
        mini: makeRun(64, C.green, 'Mini-batch (B=64)'),
        sgd: makeRun(1, C.red, 'SGD (B=1)')
      };
    }

    function stepOneRun(R, lr) {
      const [w1, w2] = R.pts[R.pts.length - 1];
      let g1 = 0, g2 = 0, loss = 0;
      for (let k = 0; k < R.bs; k++) {
        const [x1, x2, y] = data[(R.ptr + k) % M];
        const err = w1 * x1 + w2 * x2 - y;
        loss += 0.5 * err * err;
        g1 += err * x1;
        g2 += err * x2;
      }
      R.ptr = (R.ptr + R.bs) % M;
      // SGD 保持真实单样本噪声，同时略微防护极端单点步长
      const effLr = R.bs === 1 ? lr * 0.72 : lr;
      const nw1 = clamp(w1 - effLr * g1 / R.bs, -3.1, 3.1);
      const nw2 = clamp(w2 - effLr * g2 / R.bs, -2.4, 2.4);
      R.pts.push([nw1, nw2]);
      R.costs.push(loss / R.bs);
    }

    function stepAll(n = 1) {
      const lr = +slLr.value;
      for (let i = 0; i < n; i++) {
        if (runs.batch.pts.length - 1 >= MAX_STEPS) break;
        stepOneRun(runs.batch, lr);
        stepOneRun(runs.mini, lr);
        stepOneRun(runs.sgd, lr);
      }
    }

    function draw() {
      vLr.textContent = (+slLr.value).toFixed(2);
      const keys = mode === 'all' ? ['sgd', 'mini', 'batch'] : [mode];

      // Left: 2D Contour
      const { ctx, w, h } = prepCanvas(cvC);
      const pad = 34, pw = w - pad * 2, ph = h - pad * 2;
      const XMIN = -3.0, XMAX = 1.6, YMIN = -2.2, YMAX = 2.2;
      const sx = x => pad + (x - XMIN) / (XMAX - XMIN) * pw;
      const sy = y => pad + (YMAX - y) / (YMAX - YMIN) * ph;

      // 背景等高线着色网格
      const stepPx = 7;
      for (let gx = 0; gx < pw; gx += stepPx) {
        for (let gy = 0; gy < ph; gy += stepPx) {
          const x = XMIN + (gx + stepPx / 2) / pw * (XMAX - XMIN);
          const y = YMAX - (gy + stepPx / 2) / ph * (YMAX - YMIN);
          const L = fullLoss(x, y);
          const t = clamp(Math.log1p(L) / 2.2, 0, 1);
          ctx.fillStyle = `rgba(29, 78, 216, ${(0.03 + t * 0.14).toFixed(3)})`;
          ctx.fillRect(pad + gx, pad + gy, stepPx, stepPx);
        }
      }

      // 等高椭圆线（近似主轴）
      ctx.strokeStyle = 'rgba(100,116,139,0.28)';
      ctx.lineWidth = 1;
      const levels = [0.45, 0.85, 1.5, 2.4, 3.6, 5.2];
      levels.forEach(lv => {
        const dJ = Math.max(0.05, lv - fullLoss(wStar[0], wStar[1]));
        const rx = Math.sqrt(2 * dJ / (s11 / M));
        const ry = Math.sqrt(2 * dJ / (s22 / M));
        ctx.beginPath();
        ctx.ellipse(sx(wStar[0]), sy(wStar[1]), rx / (XMAX - XMIN) * pw, ry / (YMAX - YMIN) * ph, 0, 0, Math.PI * 2);
        ctx.stroke();
      });

      ctx.strokeStyle = C.border; ctx.strokeRect(pad, pad, pw, ph);
      txt(ctx, 'w₁', pad + pw - 6, pad + ph - 10, { size: 11, font: F_MONO, weight: 700, fill: C.soft, align: 'right' });
      txt(ctx, 'w₂', pad + 8, pad + 12, { size: 11, font: F_MONO, weight: 700, fill: C.soft });

      // 最优点星标
      ctx.fillStyle = C.amber;
      ctx.beginPath(); ctx.arc(sx(wStar[0]), sy(wStar[1]), 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
      txt(ctx, 'w* 最优', sx(wStar[0]) + 9, sy(wStar[1]) - 9, { size: 10.5, font: F_MONO, weight: 700, fill: C.amberDark });

      // 起点标
      ctx.fillStyle = C.ink;
      ctx.beginPath(); ctx.arc(sx(START[0]), sy(START[1]), 4, 0, Math.PI * 2); ctx.fill();
      txt(ctx, '起点', sx(START[0]) + 7, sy(START[1]) - 8, { size: 10.5, font: F_UI, weight: 600, fill: C.ink });

      keys.forEach(k => {
        const R = runs[k];
        ctx.strokeStyle = R.col;
        ctx.lineWidth = k === 'sgd' ? 1.6 : 2.5;
        ctx.globalAlpha = k === 'sgd' && mode === 'all' ? 0.72 : 0.95;
        ctx.beginPath();
        R.pts.forEach(([x, y], i) => { i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y)); });
        ctx.stroke();
        ctx.globalAlpha = 1;

        const [lx, ly] = R.pts[R.pts.length - 1];
        ctx.fillStyle = R.col;
        ctx.beginPath(); ctx.arc(sx(lx), sy(ly), 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
      });

      // Right: Cost Curve J^{t}
      const { ctx: c, w: lw, h: lh } = prepCanvas(cvL);
      const lpad = 40, lpw = lw - lpad - 18, lph = lh - 56;
      const YHI = 6.2;
      const cx = i => lpad + (i / MAX_STEPS) * lpw;
      const cy = v => 22 + (1 - clamp(v, 0, YHI) / YHI) * lph;

      c.strokeStyle = C.grid; c.lineWidth = 1;
      [0, 1.5, 3.0, 4.5, 6.0].forEach(v => {
        c.beginPath(); c.moveTo(lpad, cy(v)); c.lineTo(lpad + lpw, cy(v)); c.stroke();
        txt(c, v.toFixed(1), lpad - 6, cy(v), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      c.strokeStyle = C.border; c.strokeRect(lpad, 22, lpw, lph);
      txt(c, '迭代步数 t', lpad + lpw / 2, lh - 12, { size: 11, font: F_UI, fill: C.soft, align: 'center' });
      txt(c, 'J^{t}', lpad + 6, 12, { size: 11, font: F_MONO, weight: 700, fill: C.ink });

      keys.forEach(k => {
        const R = runs[k];
        c.strokeStyle = R.col;
        c.lineWidth = k === 'sgd' ? 1.5 : 2.3;
        c.globalAlpha = k === 'sgd' && mode === 'all' ? 0.65 : 0.96;
        c.beginPath();
        R.costs.forEach((v, i) => { i ? c.lineTo(cx(i), cy(v)) : c.moveTo(cx(i), cy(v)); });
        c.stroke();
        c.globalAlpha = 1;
      });

      // Legend
      let ly = 34;
      keys.forEach(k => {
        const R = runs[k];
        c.fillStyle = R.col; c.fillRect(lpad + lpw - 132, ly - 4, 12, 3);
        txt(c, R.label, lpad + lpw - 114, ly - 2, { size: 10.5, font: F_MONO, weight: 600, fill: R.col });
        ly += 16;
      });

      const step = runs.batch.pts.length - 1;
      const focusKey = mode === 'all' ? 'mini' : mode;
      const FR = runs[focusKey];
      const [fw1, fw2] = FR.pts[FR.pts.length - 1];
      const dist = Math.hypot(fw1 - wStar[0], fw2 - wStar[1]);
      const epochsDone = (step * FR.bs / M).toFixed(2);
      setMetrics('mb-metrics', [
        ['当前模式 / 批大小', mode === 'all' ? '三者同屏 (聚焦 Mini=64)' : FR.label, focusKey === 'mini' ? 'green' : focusKey === 'batch' ? 'blue' : 'red'],
        ['迭代步数 t / 等效 Epoch', `${step} 步 / ${epochsDone} epoch`, ''],
        ['最新批次代价 J^{t}', FR.costs[FR.costs.length - 1].toFixed(3), 'amber'],
        ['距最优点 w* 距离', dist.toFixed(3), dist < 0.25 ? 'green' : 'red']
      ]);
    }

    function stopPlay() {
      if (timer) { clearInterval(timer); timer = null; }
      btnPlay.textContent = '播放动画';
    }

    btnPlay.addEventListener('click', () => {
      if (timer) { stopPlay(); return; }
      if (runs.batch.pts.length - 1 >= MAX_STEPS) initRuns();
      btnPlay.textContent = '暂停动画';
      timer = setInterval(() => {
        stepAll(1);
        draw();
        if (runs.batch.pts.length - 1 >= MAX_STEPS) stopPlay();
      }, 65);
    });
    document.getElementById('mb-step').addEventListener('click', () => { stopPlay(); stepAll(1); draw(); });
    document.getElementById('mb-reset').addEventListener('click', () => { stopPlay(); initRuns(); draw(); });
    slLr.addEventListener('input', () => { stopPlay(); initRuns(); stepAll(24); draw(); });
    document.querySelectorAll('#mb-mode-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#mb-mode-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); mode = b.dataset.mode; draw();
    }));

    initRuns();
    stepAll(26);
    draw();
  })();

  /* ==================== LAB 2: London Temperature EWMA & Bias Correction ==================== */
  (() => {
    const cv = document.getElementById('cv-ewma');
    const slBeta = document.getElementById('ewma-beta'), vBeta = document.getElementById('ewma-beta-v');
    const btnBC = document.getElementById('ewma-bc');
    const btnZoom = document.getElementById('ewma-zoom');
    const cap = document.getElementById('ewma-cap');

    // 生成逼真的 365 天伦敦日气温 (°F)，第 1 天对齐原书 40°F
    const DAYS = 365;
    const rng = makeRng(198807);
    const temps = [];
    let weather = 0;
    for (let d = 1; d <= DAYS; d++) {
      const seasonal = 55.5 - 15.5 * Math.cos(2 * Math.PI * (d - 16) / 365);
      weather = 0.55 * weather + rng() * 4.2;
      const val = d === 1 ? 40.0 : (d === 2 ? 48.0 : clamp(seasonal + weather, 28, 86));
      temps.push(val);
    }

    let useBC = true;
    let zoomCold = false;
    let probeDay = 100;

    function computeSeries(beta) {
      const raw = [], corr = [];
      let v = 0;
      for (let t = 1; t <= DAYS; t++) {
        v = beta * v + (1 - beta) * temps[t - 1];
        raw.push(v);
        corr.push(v / (1 - Math.pow(beta, t)));
      }
      return { raw, corr };
    }

    function draw() {
      const beta = +slBeta.value;
      vBeta.textContent = beta.toFixed(2);
      const { raw, corr } = computeSeries(beta);
      const maxD = zoomCold ? 35 : DAYS;
      probeDay = clamp(probeDay, 1, maxD);

      const { ctx, w, h } = prepCanvas(cv);
      const padL = 46, padR = 20, padT = 26, padB = 38;
      const pw = w - padL - padR, ph = h - padT - padB;
      const YMIN = 0, YMAX = 90;
      const sx = d => padL + ((d - 1) / (maxD - 1)) * pw;
      const sy = y => padT + (1 - clamp(y, YMIN, YMAX) / (YMAX - YMIN)) * ph;

      // Grid
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [0, 20, 40, 60, 80].forEach(tv => {
        ctx.beginPath(); ctx.moveTo(padL, sy(tv)); ctx.lineTo(padL + pw, sy(tv)); ctx.stroke();
        txt(ctx, `${tv}°F`, padL - 6, sy(tv), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      const xTicks = zoomCold ? [1, 5, 10, 15, 20, 25, 30, 35] : [1, 60, 120, 180, 240, 300, 365];
      xTicks.forEach(d => {
        ctx.beginPath(); ctx.moveTo(sx(d), padT); ctx.lineTo(sx(d), padT + ph); ctx.stroke();
        const lbl = zoomCold ? `第${d}天` : (d === 1 ? '1月1日' : d === 180 ? '第180天(夏)' : d === 365 ? '12月末' : `d=${d}`);
        txt(ctx, lbl, sx(d), padT + ph + 16, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
      });
      ctx.strokeStyle = C.border; ctx.strokeRect(padL, padT, pw, ph);

      // 原始每日气温散点
      for (let d = 1; d <= maxD; d++) {
        ctx.fillStyle = zoomCold ? 'rgba(51,65,85,0.55)' : 'rgba(51,65,85,0.28)';
        ctx.beginPath();
        ctx.arc(sx(d), sy(temps[d - 1]), zoomCold ? 3.5 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // 原始未修正曲线 v_t（紫线：开启偏差修正时画虚线对照，关闭时画粗实线）
      ctx.save();
      ctx.strokeStyle = C.purple;
      ctx.lineWidth = useBC ? 2.1 : 2.8;
      ctx.setLineDash(useBC ? [6, 4] : []);
      ctx.beginPath();
      for (let d = 1; d <= maxD; d++) {
        const x = sx(d), y = sy(raw[d - 1]);
        d === 1 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // 偏差修正曲线 v_t / (1 - beta^t)
      if (useBC) {
        ctx.strokeStyle = C.green;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let d = 1; d <= maxD; d++) {
          const x = sx(d), y = sy(corr[d - 1]);
          d === 1 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // 探针竖线与标注
      const px = sx(probeDay);
      ctx.save();
      ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke();
      ctx.restore();

      ctx.fillStyle = C.purple;
      ctx.beginPath(); ctx.arc(px, sy(raw[probeDay - 1]), 4.8, 0, Math.PI * 2); ctx.fill();
      if (useBC) {
        ctx.fillStyle = C.green;
        ctx.beginPath(); ctx.arc(px, sy(corr[probeDay - 1]), 5.2, 0, Math.PI * 2); ctx.fill();
      }

      // 右上角图例
      const lx = padL + pw - 215, ly = padT + 10;
      rrect(ctx, lx, ly, 206, useBC ? 52 : 34, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
      ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = C.purple; ctx.fillRect(lx + 10, ly + 13, 16, 3);
      txt(ctx, `未修正 v_t (冷启动从 0 起步)`, lx + 32, ly + 15, { size: 11, font: F_UI, weight: 600, fill: C.purple });
      if (useBC) {
        ctx.fillStyle = C.green; ctx.fillRect(lx + 10, ly + 33, 16, 3);
        txt(ctx, `偏差修正 v_t / (1−β^t)`, lx + 32, ly + 35, { size: 11, font: F_UI, weight: 600, fill: C.greenDark });
      }

      // 底部指标
      const winDays = 1 / (1 - beta);
      const denomP = 1 - Math.pow(beta, probeDay);
      const diag = beta >= 0.96 ? '极平滑但明显右移延迟' : (beta <= 0.65 ? '响应敏捷但波动噪声大' : '平滑与响应较为均衡');
      setMetrics('ewma-metrics', [
        ['等效平均窗口 1/(1−β)', `${winDays.toFixed(1)} 天`, 'blue'],
        ['第 1 天冷启动 (θ₁=40°F)', `v₁=${raw[0].toFixed(2)} → 修正=${corr[0].toFixed(1)}`, useBC ? 'green' : 'red'],
        [`探针第 ${probeDay} 天 (1−β^t=${denomP.toFixed(3)})`, `原=${raw[probeDay - 1].toFixed(1)}°F | 修=${corr[probeDay - 1].toFixed(1)}°F`, 'amber'],
        ['曲线特性诊断', diag, '']
      ]);
      cap.textContent = `当前探针：第 ${probeDay} 天，原始气温 θ_${probeDay} = ${temps[probeDay - 1].toFixed(1)}°F；未修正 v_${probeDay} = ${raw[probeDay - 1].toFixed(2)}°F，偏差修正后 = ${corr[probeDay - 1].toFixed(2)}°F（修正分母 1 − ${beta.toFixed(2)}^${probeDay} = ${denomP.toFixed(4)}）。`;
    }

    slBeta.addEventListener('input', draw);
    document.querySelectorAll('[data-eb]').forEach(b => b.addEventListener('click', () => {
      slBeta.value = b.dataset.eb;
      if (+b.dataset.eb >= 0.98) { zoomCold = true; btnZoom.textContent = '返回全年 365 天'; btnZoom.classList.add('active-btn'); probeDay = 2; }
      draw();
    }));
    btnBC.addEventListener('click', () => {
      useBC = !useBC;
      btnBC.textContent = useBC ? '偏差修正：已开启' : '偏差修正：已关闭';
      btnBC.classList.toggle('green', useBC);
      draw();
    });
    btnZoom.addEventListener('click', () => {
      zoomCold = !zoomCold;
      btnZoom.textContent = zoomCold ? '返回全年 365 天' : '放大前 35 天冷启动';
      btnZoom.classList.toggle('active-btn', zoomCold);
      probeDay = zoomCold ? 2 : 100;
      draw();
    });
    cv.addEventListener('mousemove', e => {
      const r = cv.getBoundingClientRect();
      const sx = (e.clientX - r.left) * (+cv.dataset.lw / r.width);
      const maxD = zoomCold ? 35 : DAYS;
      const t = (sx - 46) / (+cv.dataset.lw - 66);
      if (t >= 0 && t <= 1) {
        probeDay = Math.round(1 + t * (maxD - 1));
        draw();
      }
    });

    draw();
  })();

  /* ==================== LAB 3: 4-Optimizer Canyon Race (GD vs Momentum vs RMSprop vs Adam) ==================== */
  (() => {
    const cv2D = document.getElementById('cv-race-2d');
    const cvLoss = document.getElementById('cv-race-loss');
    const slA = document.getElementById('race-a'), vA = document.getElementById('race-a-v');
    const slB1 = document.getElementById('race-b1'), vB1 = document.getElementById('race-b1-v');
    const slB2 = document.getElementById('race-b2'), vB2 = document.getElementById('race-b2-v');
    const stepLbl = document.getElementById('race-step-lbl');
    const btnPlay = document.getElementById('race-play');

    const J = (w, b) => 0.08 * w * w + 3.2 * b * b;
    const grad = (w, b) => [0.16 * w, 6.4 * b];
    const START = [-8.0, 2.2];
    const EPS = 1e-8;
    const MAX_T = 100;
    const CONV_THRESH = 0.01;

    let step = 0, timer = null, opts = {};

    function resetRace() {
      const mk = (name, col) => ({
        name, col,
        w: START[0], b: START[1],
        vw: 0, vb: 0, sw: 0, sb: 0,
        pts: [[START[0], START[1]]],
        losses: [J(START[0], START[1])],
        hitStep: null,
        diverged: false
      });
      opts = {
        gd: mk('Standard GD', C.red),
        mo: mk('Momentum', C.amber),
        rm: mk('RMSprop', C.blue),
        ad: mk('Adam', C.green)
      };
      step = 0;
    }

    function stepOnce() {
      if (step >= MAX_T) return;
      step++;
      const a = +slA.value, b1 = +slB1.value, b2 = +slB2.value;

      // 1. Standard GD
      const gd = opts.gd;
      if (!gd.diverged) {
        const [dw, db] = grad(gd.w, gd.b);
        gd.w -= a * dw; gd.b -= a * db;
        if (!Number.isFinite(gd.w) || !Number.isFinite(gd.b) || Math.abs(gd.b) > 22 || Math.abs(gd.w) > 35) {
          gd.diverged = true;
        } else {
          gd.pts.push([gd.w, gd.b]);
          const lv = J(gd.w, gd.b); gd.losses.push(lv);
          if (!gd.hitStep && lv < CONV_THRESH) gd.hitStep = step;
        }
      }

      // 2. Momentum
      const mo = opts.mo;
      if (!mo.diverged) {
        const [dw, db] = grad(mo.w, mo.b);
        mo.vw = b1 * mo.vw + (1 - b1) * dw;
        mo.vb = b1 * mo.vb + (1 - b1) * db;
        mo.w -= a * mo.vw; mo.b -= a * mo.vb;
        if (Math.abs(mo.b) > 22 || Math.abs(mo.w) > 35) mo.diverged = true;
        else {
          mo.pts.push([mo.w, mo.b]);
          const lv = J(mo.w, mo.b); mo.losses.push(lv);
          if (!mo.hitStep && lv < CONV_THRESH) mo.hitStep = step;
        }
      }

      // 3. RMSprop (with S bias correction so sharing b2=0.999 is numerically clean)
      const rm = opts.rm;
      if (!rm.diverged) {
        const [dw, db] = grad(rm.w, rm.b);
        rm.sw = b2 * rm.sw + (1 - b2) * dw * dw;
        rm.sb = b2 * rm.sb + (1 - b2) * db * db;
        const swC = rm.sw / (1 - Math.pow(b2, step));
        const sbC = rm.sb / (1 - Math.pow(b2, step));
        rm.w -= a * dw / (Math.sqrt(swC) + EPS);
        rm.b -= a * db / (Math.sqrt(sbC) + EPS);
        rm.pts.push([rm.w, rm.b]);
        const lv = J(rm.w, rm.b); rm.losses.push(lv);
        if (!rm.hitStep && lv < CONV_THRESH) rm.hitStep = step;
      }

      // 4. Adam (1st moment + 2nd moment + bias correction)
      const ad = opts.ad;
      if (!ad.diverged) {
        const [dw, db] = grad(ad.w, ad.b);
        ad.vw = b1 * ad.vw + (1 - b1) * dw;
        ad.vb = b1 * ad.vb + (1 - b1) * db;
        ad.sw = b2 * ad.sw + (1 - b2) * dw * dw;
        ad.sb = b2 * ad.sb + (1 - b2) * db * db;
        const vwC = ad.vw / (1 - Math.pow(b1, step));
        const vbC = ad.vb / (1 - Math.pow(b1, step));
        const swC = ad.sw / (1 - Math.pow(b2, step));
        const sbC = ad.sb / (1 - Math.pow(b2, step));
        ad.w -= a * vwC / (Math.sqrt(swC) + EPS);
        ad.b -= a * vbC / (Math.sqrt(sbC) + EPS);
        ad.pts.push([ad.w, ad.b]);
        const lv = J(ad.w, ad.b); ad.losses.push(lv);
        if (!ad.hitStep && lv < CONV_THRESH) ad.hitStep = step;
      }
    }

    function draw() {
      vA.textContent = (+slA.value).toFixed(2);
      vB1.textContent = (+slB1.value).toFixed(2);
      vB2.textContent = (+slB2.value).toFixed(3);
      stepLbl.textContent = `当前步数 t = ${step} / ${MAX_T}`;

      // Left: 2D Elongated Canyon Contour
      const { ctx, w, h } = prepCanvas(cv2D);
      const pad = 34, pw = w - pad * 2, ph = h - pad * 2;
      const WMIN = -9.0, WMAX = 2.6, BMIN = -2.8, BMAX = 2.8;
      const sx = v => pad + (v - WMIN) / (WMAX - WMIN) * pw;
      const sy = v => pad + (BMAX - v) / (BMAX - BMIN) * ph;

      // Contour ellipses of 0.08 w^2 + 3.2 b^2 = L
      [0.2, 1.0, 3.0, 7.0, 14.0, 22.0].forEach((lv, i) => {
        const rw = Math.sqrt(lv / 0.08);
        const rb = Math.sqrt(lv / 3.2);
        ctx.fillStyle = `rgba(29, 78, 216, ${(0.03 + i * 0.014).toFixed(3)})`;
        ctx.strokeStyle = 'rgba(100,116,139,0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(sx(0), sy(0), rw / (WMAX - WMIN) * pw, rb / (BMAX - BMIN) * ph, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      });

      // Axes through (0, 0)
      ctx.strokeStyle = C.border; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad, sy(0)); ctx.lineTo(pad + pw, sy(0));
      ctx.moveTo(sx(0), pad); ctx.lineTo(sx(0), pad + ph);
      ctx.stroke();
      ctx.strokeRect(pad, pad, pw, ph);
      txt(ctx, 'w (平缓轴 0.08w²)', pad + pw - 4, sy(0) + 12, { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      txt(ctx, 'b (陡峭轴 3.2b²)', sx(0) + 6, pad + 11, { size: 10, font: F_MONO, fill: C.soft });

      // Global minimum (0,0)
      ctx.fillStyle = C.amber;
      ctx.beginPath(); ctx.arc(sx(0), sy(0), 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();

      // Trajectories
      ['gd', 'mo', 'rm', 'ad'].forEach(k => {
        const O = opts[k];
        ctx.save();
        ctx.beginPath(); ctx.rect(pad, pad, pw, ph); ctx.clip();
        ctx.strokeStyle = O.col;
        ctx.lineWidth = k === 'ad' ? 2.6 : 2.0;
        ctx.beginPath();
        O.pts.forEach(([px, py], i) => { i ? ctx.lineTo(sx(px), sy(py)) : ctx.moveTo(sx(px), sy(py)); });
        ctx.stroke();
        const last = O.pts[O.pts.length - 1];
        ctx.fillStyle = O.col;
        ctx.beginPath(); ctx.arc(sx(last[0]), sy(last[1]), 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.restore();
      });

      // Start label
      txt(ctx, '起点 (-8, 2.2)', sx(START[0]) + 4, sy(START[1]) - 11, { size: 10, font: F_MONO, weight: 700, fill: C.ink });

      // Right: Log10 Cost Curve
      const { ctx: c, w: lw, h: lh } = prepCanvas(cvLoss);
      const lpad = 44, lpw = lw - lpad - 16, lph = lh - 56;
      const YMIN = -4, YMAX = 2; // 10^-4 to 10^2
      const cx = t => lpad + (t / MAX_T) * lpw;
      const cy = lv => 22 + (1 - (clamp(Math.log10(Math.max(lv, 1e-5)), YMIN, YMAX) - YMIN) / (YMAX - YMIN)) * lph;

      c.strokeStyle = C.grid; c.lineWidth = 1;
      [-4, -3, -2, -1, 0, 1, 2].forEach(p => {
        const y = 22 + (1 - (p - YMIN) / (YMAX - YMIN)) * lph;
        c.beginPath(); c.moveTo(lpad, y); c.lineTo(lpad + lpw, y); c.stroke();
        txt(c, `10^${p}`, lpad - 5, y, { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      });

      // Threshold line J = 0.01 (10^-2)
      const yThr = cy(CONV_THRESH);
      c.save(); c.strokeStyle = C.greenDark; c.setLineDash([4, 3]); c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(lpad, yThr); c.lineTo(lpad + lpw, yThr); c.stroke(); c.restore();
      txt(c, '达标线 J=0.01', lpad + lpw - 4, yThr - 9, { size: 10, font: F_MONO, weight: 700, fill: C.greenDark, align: 'right' });

      c.strokeStyle = C.border; c.strokeRect(lpad, 22, lpw, lph);
      txt(c, '迭代步数 t', lpad + lpw / 2, lh - 12, { size: 11, font: F_UI, fill: C.soft, align: 'center' });

      ['gd', 'mo', 'rm', 'ad'].forEach(k => {
        const O = opts[k];
        c.strokeStyle = O.col; c.lineWidth = k === 'ad' ? 2.6 : 2.0;
        c.beginPath();
        O.losses.forEach((lv, i) => { i ? c.lineTo(cx(i), cy(lv)) : c.moveTo(cx(i), cy(lv)); });
        c.stroke();
      });

      // Legend
      let ly = 34;
      ['gd', 'mo', 'rm', 'ad'].forEach(k => {
        const O = opts[k];
        c.fillStyle = O.col; c.fillRect(lpad + lpw - 110, ly - 4, 12, 3);
        const tag = O.diverged ? `${O.name} 💥` : (O.hitStep ? `${O.name} (${O.hitStep}步)` : O.name);
        txt(c, tag, lpad + lpw - 93, ly - 2, { size: 10, font: F_MONO, weight: 700, fill: O.col });
        ly += 15;
      });

      const fmtOpt = (O, cls) => {
        if (O.diverged) return [O.name, '发散爆炸 💥', 'red'];
        const lv = O.losses[O.losses.length - 1];
        const status = O.hitStep ? `✓${O.hitStep}步 | J=${lv.toFixed(4)}` : `J=${lv.toFixed(3)} (${O.w.toFixed(2)},${O.b.toFixed(2)})`;
        return [O.name, status, cls];
      };
      setMetrics('race-metrics', [
        fmtOpt(opts.gd, opts.gd.hitStep ? '' : 'red'),
        fmtOpt(opts.mo, 'amber'),
        fmtOpt(opts.rm, 'blue'),
        fmtOpt(opts.ad, 'green')
      ]);
    }

    function stopPlay() {
      if (timer) { clearInterval(timer); timer = null; }
      btnPlay.textContent = '开始竞速';
    }

    btnPlay.addEventListener('click', () => {
      if (timer) { stopPlay(); return; }
      if (step >= MAX_T) resetRace();
      btnPlay.textContent = '暂停竞速';
      timer = setInterval(() => {
        stepOnce();
        draw();
        if (step >= MAX_T) stopPlay();
      }, 55);
    });
    document.getElementById('race-step').addEventListener('click', () => { stopPlay(); stepOnce(); draw(); });
    document.getElementById('race-fast').addEventListener('click', () => {
      stopPlay();
      for (let i = 0; i < 15; i++) stepOnce();
      draw();
    });
    document.getElementById('race-reset').addEventListener('click', () => { stopPlay(); resetRace(); draw(); });
    document.getElementById('race-div').addEventListener('click', () => {
      stopPlay();
      slA.value = '0.35'; slB1.value = '0.90'; slB2.value = '0.999';
      resetRace();
      for (let i = 0; i < 65; i++) stepOnce();
      draw();
    });
    [slA, slB1, slB2].forEach(el => el.addEventListener('input', () => {
      stopPlay();
      const target = Math.max(25, step);
      resetRace();
      for (let i = 0; i < target; i++) stepOnce();
      draw();
    }));

    resetRace();
    for (let i = 0; i < 45; i++) stepOnce();
    draw();
  })();

  /* ==================== LAB 4: Learning Rate Decay Schedulers ==================== */
  (() => {
    const cvC = document.getElementById('cv-lr-curve');
    const cvO = document.getElementById('cv-lr-orbit');
    const slA0 = document.getElementById('lr-a0'), vA0 = document.getElementById('lr-a0-v');
    const slD = document.getElementById('lr-decay'), vD = document.getElementById('lr-decay-v');
    const slE = document.getElementById('lr-ep'), vE = document.getElementById('lr-ep-v');

    let probeT = 4;

    function draw() {
      const a0 = +slA0.value, d = +slD.value, E = +slE.value;
      vA0.textContent = a0.toFixed(2);
      vD.textContent = d.toFixed(2);
      vE.textContent = E;
      probeT = clamp(probeT, 0, E);
      const stairStep = Math.max(4, Math.round(E / 4));

      const scheds = [
        { name: 'Constant 固定', col: '#64748b', dash: [5, 4], f: () => a0 },
        { name: '1/(1+d·t) 反比例', col: C.blue, dash: [], f: t => a0 / (1 + d * t) },
        { name: '0.95^t 指数衰减', col: C.green, dash: [], f: t => Math.pow(0.95, t) * a0 },
        { name: 'k/√t 平方根(k=1)', col: C.amber, dash: [], f: t => t < 1 ? a0 : a0 / Math.sqrt(t) },
        { name: '离散阶梯折半', col: C.purple, dash: [], f: t => a0 * Math.pow(0.5, Math.floor(t / stairStep)) }
      ];

      // Left: LR Curves
      const { ctx, w, h } = prepCanvas(cvC);
      const padL = 44, padR = 16, padT = 22, padB = 34;
      const pw = w - padL - padR, ph = h - padT - padB;
      const sx = t => padL + (t / E) * pw;
      const sy = v => padT + (1 - clamp(v, 0, a0 * 1.08) / (a0 * 1.08)) * ph;

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const val = a0 * i / 4;
        ctx.beginPath(); ctx.moveTo(padL, sy(val)); ctx.lineTo(padL + pw, sy(val)); ctx.stroke();
        txt(ctx, val.toFixed(2), padL - 6, sy(val), { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      }
      ctx.strokeStyle = C.border; ctx.strokeRect(padL, padT, pw, ph);
      txt(ctx, `训练代数 epoch (0 → ${E})`, padL + pw / 2, h - 12, { size: 10.5, font: F_UI, fill: C.soft, align: 'center' });

      // Probe vertical line
      ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(sx(probeT), padT); ctx.lineTo(sx(probeT), padT + ph); ctx.stroke(); ctx.restore();
      txt(ctx, `epoch=${probeT}`, sx(probeT), padT - 9, { size: 10, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

      scheds.forEach(S => {
        ctx.save();
        ctx.strokeStyle = S.col; ctx.lineWidth = 2.2; ctx.setLineDash(S.dash);
        ctx.beginPath();
        const N = 160;
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * E;
          const v = S.f(t);
          i ? ctx.lineTo(sx(t), sy(v)) : ctx.moveTo(sx(t), sy(v));
        }
        ctx.stroke();
        ctx.restore();

        const vp = S.f(probeT);
        ctx.fillStyle = S.col;
        ctx.beginPath(); ctx.arc(sx(probeT), sy(vp), 4.2, 0, Math.PI * 2); ctx.fill();
      });

      // Right: 2D Orbit tightening comparison (Constant α0 vs Inverse Decay)
      const { ctx: c, w: ow, h: oh } = prepCanvas(cvO);
      const opad = 28, opw = ow - opad * 2, oph = oh - opad * 2;
      const XMIN = -2.2, XMAX = 2.2;
      const ox = v => opad + (v - XMIN) / (XMAX - XMIN) * opw;
      const oy = v => opad + (XMAX - v) / (XMAX - XMIN) * oph;

      // Concentric contours
      [0.35, 0.75, 1.25, 1.85].forEach(rad => {
        c.strokeStyle = 'rgba(100,116,139,0.22)'; c.lineWidth = 1;
        c.beginPath();
        c.ellipse(ox(0), oy(0), rad / (XMAX - XMIN) * opw, (rad * 0.72) / (XMAX - XMIN) * oph, 0, 0, Math.PI * 2);
        c.stroke();
      });
      c.strokeStyle = C.border; c.strokeRect(opad, opad, opw, oph);

      // Simulate noisy mini-batch GD with fixed α0 vs decayed α(t)
      const rng = makeRng(7741);
      const noiseSeq = Array.from({ length: 140 }, () => [rng() * 1.45, rng() * 1.25]);
      function simOrbit(useDecay) {
        let x = -1.85, y = 1.45;
        const pts = [[x, y]];
        for (let step = 1; step <= 120; step++) {
          const ep = (step / 120) * E;
          const lr = useDecay ? a0 / (1 + d * ep) : a0;
          const [nx, ny] = noiseSeq[step - 1];
          const gx = 1.15 * x + nx;
          const gy = 1.85 * y + ny;
          x = clamp(x - lr * 0.65 * gx, -2.15, 2.15);
          y = clamp(y - lr * 0.65 * gy, -2.15, 2.15);
          pts.push([x, y]);
        }
        return pts;
      }
      const pConst = simOrbit(false);
      const pDecay = simOrbit(true);

      // Draw constant path (red)
      c.strokeStyle = 'rgba(220, 38, 38, 0.55)'; c.lineWidth = 1.5;
      c.beginPath();
      pConst.forEach(([x, y], i) => { i ? c.lineTo(ox(x), oy(y)) : c.moveTo(ox(x), oy(y)); });
      c.stroke();
      // Draw decayed path (green)
      c.strokeStyle = C.green; c.lineWidth = 2.2;
      c.beginPath();
      pDecay.forEach(([x, y], i) => { i ? c.lineTo(ox(x), oy(y)) : c.moveTo(ox(x), oy(y)); });
      c.stroke();

      // Minimum marker
      c.fillStyle = C.amber;
      c.beginPath(); c.arc(ox(0), oy(0), 5.5, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();

      // End dots
      const ec = pConst[pConst.length - 1], ed = pDecay[pDecay.length - 1];
      c.fillStyle = C.red; c.beginPath(); c.arc(ox(ec[0]), oy(ec[1]), 4.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = C.greenDark; c.beginPath(); c.arc(ox(ed[0]), oy(ed[1]), 5.2, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.stroke();

      txt(c, '红：固定 α₀（大范围摆动）', opad + 8, opad + 13, { size: 10.5, font: F_UI, weight: 600, fill: C.red });
      txt(c, '绿：衰减 α(t)（紧贴最优解）', opad + 8, opad + 29, { size: 10.5, font: F_UI, weight: 600, fill: C.greenDark });

      setMetrics('lr-metrics', [
        [`epoch=${probeT} 反比例 1/(1+d·t)`, scheds[1].f(probeT).toFixed(4), 'blue'],
        [`epoch=${probeT} 指数 0.95^t`, scheds[2].f(probeT).toFixed(4), 'green'],
        [`epoch=${probeT} 平方根 1/√t`, scheds[3].f(probeT).toFixed(4), 'amber'],
        [`epoch=${probeT} 离散阶梯(每${stairStep}代折半)`, scheds[4].f(probeT).toFixed(4), '']
      ]);
    }

    [slA0, slD, slE].forEach(el => el.addEventListener('input', draw));
    document.getElementById('lr-preset-ng').addEventListener('click', () => {
      slA0.value = '0.20'; slD.value = '1.00'; slE.value = '24'; probeT = 4; draw();
    });
    cvC.addEventListener('mousemove', e => {
      const r = cvC.getBoundingClientRect();
      const sx = (e.clientX - r.left) * (+cvC.dataset.lw / r.width);
      const t = (sx - 44) / (+cvC.dataset.lw - 60);
      if (t >= 0 && t <= 1) {
        probeT = Math.round(t * (+slE.value));
        draw();
      }
    });

    draw();
  })();

  /* ==================== LAB 5: 3D Saddle Point & High-Dim Probability Calculator ==================== */
  (() => {
    const cv3 = document.getElementById('cv-saddle-3d');
    const cvP = document.getElementById('cv-saddle-prob');
    const slYaw = document.getElementById('sd-yaw'), vYaw = document.getElementById('sd-yaw-v');
    const slPitch = document.getElementById('sd-pitch'), vPitch = document.getElementById('sd-pitch-v');
    const slDimLog = document.getElementById('sd-dim-log'), vDim = document.getElementById('sd-dim-v');

    let dimN = 20;
    let dropTimer = null;
    let gdBall = null, moBall = null;

    function project(x, y, z, yawRad, pitchRad, cx, cy, scale) {
      const cyw = Math.cos(yawRad), syw = Math.sin(yawRad);
      const cp = Math.cos(pitchRad), sp = Math.sin(pitchRad);
      const xr = x * cyw - y * syw;
      const yr = x * syw + y * cyw;
      const px = cx + xr * scale;
      const py = cy - (z * cp - yr * sp) * scale;
      const depth = yr * cp + z * sp;
      return { px, py, depth };
    }

    function fmtPow2Neg(n) {
      if (n <= 12) return `${(Math.pow(2, -n) * 100).toFixed(3)}% (1/${Math.pow(2, n)})`;
      const log10 = -n * Math.LOG10E * Math.LN2;
      const exp = Math.floor(log10);
      const mant = Math.pow(10, log10 - exp);
      return `${mant.toFixed(2)} × 10^${exp}`;
    }

    function draw3D() {
      const yawDeg = +slYaw.value, pitchDeg = +slPitch.value;
      vYaw.textContent = `${yawDeg}°`;
      vPitch.textContent = `${pitchDeg}°`;
      const yaw = yawDeg * Math.PI / 180;
      const pitch = pitchDeg * Math.PI / 180;

      const { ctx, w, h } = prepCanvas(cv3);
      const cx = w / 2, cy = h / 2 + 8, scale = 96;
      const N = 16, R = 1.25;
      const zScale = 0.52;

      // Build quads sorted back-to-front
      const quads = [];
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const x0 = -R + (2 * R * i) / N, x1 = -R + (2 * R * (i + 1)) / N;
          const y0 = -R + (2 * R * j) / N, y1 = -R + (2 * R * (j + 1)) / N;
          const pts = [
            [x0, y0, (x0 * x0 - y0 * y0) * zScale],
            [x1, y0, (x1 * x1 - y0 * y0) * zScale],
            [x1, y1, (x1 * x1 - y1 * y1) * zScale],
            [x0, y1, (x0 * x0 - y1 * y1) * zScale]
          ].map(([x, y, z]) => project(x, y, z, yaw, pitch, cx, cy, scale));
          const depth = (pts[0].depth + pts[1].depth + pts[2].depth + pts[3].depth) / 4;
          const zMid = (((x0 + x1) / 2) ** 2 - ((y0 + y1) / 2) ** 2);
          quads.push({ pts, depth, zMid });
        }
      }
      quads.sort((a, b) => a.depth - b.depth);

      quads.forEach(q => {
        ctx.beginPath();
        ctx.moveTo(q.pts[0].px, q.pts[0].py);
        ctx.lineTo(q.pts[1].px, q.pts[1].py);
        ctx.lineTo(q.pts[2].px, q.pts[2].py);
        ctx.lineTo(q.pts[3].px, q.pts[3].py);
        ctx.closePath();
        const t = clamp(q.zMid / 1.5, -1, 1);
        if (t >= 0) {
          ctx.fillStyle = `rgba(29, 78, 216, ${(0.08 + t * 0.24).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(217, 119, 6, ${(0.08 + (-t) * 0.28).toFixed(3)})`;
        }
        ctx.fill();
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.26)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      });

      // Principal curve 1: y = 0, z = +x^2 (upward blue)
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.8; ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const x = -R + (2 * R * i) / 40;
        const p = project(x, 0, x * x * zScale, yaw, pitch, cx, cy, scale);
        i ? ctx.lineTo(p.px, p.py) : ctx.moveTo(p.px, p.py);
      }
      ctx.stroke();

      // Principal curve 2: x = 0, z = -y^2 (downward red)
      ctx.strokeStyle = C.red; ctx.lineWidth = 2.8; ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const y = -R + (2 * R * i) / 40;
        const p = project(0, y, -y * y * zScale, yaw, pitch, cx, cy, scale);
        i ? ctx.lineTo(p.px, p.py) : ctx.moveTo(p.px, p.py);
      }
      ctx.stroke();

      // Saddle point marker (0,0,0)
      const o = project(0, 0, 0, yaw, pitch, cx, cy, scale);
      ctx.fillStyle = C.amber;
      ctx.beginPath(); ctx.arc(o.px, o.py, 6.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke();
      txt(ctx, '鞍点 (0,0,0)', o.px + 9, o.py - 11, { size: 11, font: F_UI, weight: 700, fill: C.ink });

      // Animated balls escaping plateau (GD vs Momentum)
      const drawBall = (ball, col, lbl) => {
        if (!ball) return;
        ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath();
        ball.pts.forEach(([x, y], i) => {
          const p = project(x, y, (x * x - y * y) * zScale + 0.03, yaw, pitch, cx, cy, scale);
          i ? ctx.lineTo(p.px, p.py) : ctx.moveTo(p.px, p.py);
        });
        ctx.stroke();
        const [bx, by] = ball.pts[ball.pts.length - 1];
        const bp = project(bx, by, (bx * bx - by * by) * zScale + 0.04, yaw, pitch, cx, cy, scale);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(bp.px, bp.py, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
        txt(ctx, lbl, bp.px + 8, bp.py - 8, { size: 10.5, font: F_MONO, weight: 700, fill: col });
      };
      drawBall(gdBall, C.red, 'GD(滞留)');
      drawBall(moBall, C.greenDark, 'Adam(冲出)');

      txt(ctx, '拖拽画面可自由 3D 旋转', 12, 16, { size: 10.5, font: F_UI, fill: C.soft });
    }

    function drawProb() {
      vDim.textContent = dimN.toLocaleString('en-US');
      const { ctx, w, h } = prepCanvas(cvP);
      const padL = 38, padR = 18, padT = 36, padB = 46;
      const pw = w - padL - padR, ph = h - padT - padB;

      txt(ctx, `维度 n = ${dimN.toLocaleString('en-US')}：零梯度点向上弯曲方向占比分布`, w / 2, 16, { size: 11.5, font: F_UI, weight: 700, fill: C.ink, align: 'center' });

      // 使用正态近似(大 n)或精确二项分布(小 n <= 30)绘制向上弯曲方向占比 f = k/n ∈ [0, 1]
      const bins = dimN <= 24 ? dimN + 1 : 41;
      const probs = [];
      let maxP = 0;

      if (dimN <= 24) {
        let comb = 1;
        for (let k = 0; k <= dimN; k++) {
          if (k > 0) comb = comb * (dimN - k + 1) / k;
          const p = comb * Math.pow(0.5, dimN);
          probs.push({ frac: k / dimN, p, isMin: k === dimN, isMax: k === 0 });
          if (p > maxP) maxP = p;
        }
      } else {
        const sigma = 0.5 / Math.sqrt(dimN);
        for (let i = 0; i < bins; i++) {
          const frac = i / (bins - 1);
          const z = (frac - 0.5) / sigma;
          const p = Math.exp(-0.5 * z * z);
          probs.push({ frac, p, isMin: i === bins - 1, isMax: i === 0 });
          if (p > maxP) maxP = p;
        }
      }

      ctx.strokeStyle = C.border; ctx.strokeRect(padL, padT, pw, ph);
      const barW = Math.max(3, (pw - 8) / bins - 2);
      probs.forEach((b, i) => {
        const x = padL + 4 + (i / Math.max(1, bins - 1)) * (pw - 8 - barW);
        const bh = Math.max(b.isMin || b.isMax ? 2 : 0, (b.p / (maxP || 1)) * (ph - 16));
        ctx.fillStyle = b.isMin ? C.blue : (b.isMax ? C.red : C.amber);
        ctx.fillRect(x, padT + ph - bh, barW, bh);
      });

      txt(ctx, '0% (全向下=局部极大)', padL, padT + ph + 15, { size: 9.5, font: F_MONO, fill: C.red });
      txt(ctx, '50% (典型鞍点区)', padL + pw / 2, padT + ph + 15, { size: 10, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });
      txt(ctx, '100% (全向上=局部极小)', padL + pw, padT + ph + 15, { size: 9.5, font: F_MONO, fill: C.blue, align: 'right' });

      // Callout badge inside chart
      const bx = padL + 10, by = padT + 10;
      rrect(ctx, bx, by, 198, 46, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.93)'; ctx.fill();
      ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `局部极小概率 2^(-n):`, bx + 10, by + 15, { size: 10.5, font: F_UI, weight: 600, fill: C.soft });
      txt(ctx, fmtPow2Neg(dimN), bx + 10, by + 33, { size: 12, font: F_MONO, weight: 700, fill: C.blue });

      const saddlePct = dimN <= 16 ? `${((1 - Math.pow(2, -(dimN - 1))) * 100).toFixed(3)}%` : '99.999999…% ≈ 100%';
      setMetrics('sd-metrics', [
        ['参数空间维度 n', dimN.toLocaleString('en-US'), 'blue'],
        ['真局部极小概率 2^(-n)', fmtPow2Neg(dimN), dimN >= 100 ? 'green' : 'amber'],
        ['落入鞍点概率 1−2^(1−n)', saddlePct, 'amber'],
        ['真正训练瓶颈', '梯度近零的平稳段（Plateau）', 'red']
      ]);
    }

    function stopDrop() { if (dropTimer) { clearInterval(dropTimer); dropTimer = null; } }
    document.getElementById('sd-drop').addEventListener('click', () => {
      stopDrop();
      gdBall = { x: 0.92, y: 0.025, pts: [[0.92, 0.025]] };
      moBall = { x: 0.92, y: 0.025, vx: 0, vy: 0, sx: 0, sy: 0, t: 0, pts: [[0.92, 0.025]] };
      let ticks = 0;
      dropTimer = setInterval(() => {
        ticks++;
        // GD on z = x^2 - y^2: gx = 2x, gy = -2y -> near y=0.025, gy is tiny!
        if (Math.abs(gdBall.y) < 1.2) {
          gdBall.x -= 0.08 * (2 * gdBall.x);
          gdBall.y -= 0.08 * (-2 * gdBall.y);
          gdBall.pts.push([gdBall.x, gdBall.y]);
        }
        // Adam quickly scales tiny gy via RMSprop and glides off the saddle cliff!
        if (Math.abs(moBall.y) < 1.2) {
          moBall.t++;
          const gx = 2 * moBall.x, gy = -2 * moBall.y;
          moBall.vx = 0.85 * moBall.vx + 0.15 * gx;
          moBall.vy = 0.85 * moBall.vy + 0.15 * gy;
          moBall.sx = 0.98 * moBall.sx + 0.02 * gx * gx;
          moBall.sy = 0.98 * moBall.sy + 0.02 * gy * gy;
          const vxC = moBall.vx / (1 - Math.pow(0.85, moBall.t));
          const vyC = moBall.vy / (1 - Math.pow(0.85, moBall.t));
          const sxC = moBall.sx / (1 - Math.pow(0.98, moBall.t));
          const syC = moBall.sy / (1 - Math.pow(0.98, moBall.t));
          moBall.x = clamp(moBall.x - 0.075 * vxC / (Math.sqrt(sxC) + 1e-8), -1.25, 1.25);
          moBall.y = clamp(moBall.y - 0.075 * vyC / (Math.sqrt(syC) + 1e-8), -1.25, 1.25);
          moBall.pts.push([moBall.x, moBall.y]);
        }
        draw3D();
        if (ticks >= 48) stopDrop();
      }, 45);
    });

    // Mouse drag rotation on 3D canvas
    let drag = null;
    cv3.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY, yaw: +slYaw.value, pitch: +slPitch.value }; cv3.style.cursor = 'grabbing'; });
    window.addEventListener('mouseup', () => { drag = null; cv3.style.cursor = 'grab'; });
    window.addEventListener('mousemove', e => {
      if (!drag) return;
      slYaw.value = ((drag.yaw + (e.clientX - drag.x) * 0.7) % 360 + 360) % 360;
      slPitch.value = clamp(drag.pitch + (e.clientY - drag.y) * 0.35, 14, 62);
      draw3D();
    });

    slYaw.addEventListener('input', draw3D);
    slPitch.addEventListener('input', draw3D);
    slDimLog.addEventListener('input', () => {
      const v = +slDimLog.value;
      dimN = v <= 1.01 ? 2 : Math.round(Math.pow(10, v));
      drawProb();
    });
    document.querySelectorAll('[data-dim]').forEach(b => b.addEventListener('click', () => {
      dimN = +b.dataset.dim;
      slDimLog.value = dimN <= 2 ? 1 : Math.log10(dimN).toFixed(3);
      drawProb();
    }));

    draw3D();
    drawProb();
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
      const s = document.getElementById(id).value.trim().replace(/−/g, '-');
      return s === '' ? NaN : Number(s);
    };
    const near = (v, t, tol = 0.015) => Number.isFinite(v) && Math.abs(v - t) <= tol;

    ['ex1', 'ex3', 'ex4', 'ex6'].forEach(exId => {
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
        hint: 'X^{t} 形状是 (n_x, B)；1 epoch 更新次数 = m / B = 512000 / 256；SGD (B=1) 最大短板是失去向量化加速且噪声极大。',
        check: () => {
          const v = chosen.ex1; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex1 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！X^{t} 形状为 (128, 256)；512,000 / 256 = 2,000 步/epoch；选择 2 的幂（64–512）既保留向量化高速计算又大幅提升每代更新频率。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：每批 (n_x, B) = (128, 256)，1 epoch 执行 512000/256 = 2000 次更新，且 Mini-batch 代价 J^{t} 会上下波动（不会每步严格单调下降）。'];
        }
      },
      ex2: {
        hint: 'v1 = 0.9×0 + 0.1×38 = 3.8；v2 = 0.9×3.8 + 0.1×57 = 3.42 + 5.7；分母 1 − 0.9² = 1 − 0.81 = 0.19。',
        check: () => {
          const v1 = parseNum('in-ex2-v1'), v2 = parseNum('in-ex2-v2'), vc = parseNum('in-ex2-vc');
          if (near(v1, 3.8, 0.02) && near(v2, 9.12, 0.02) && near(vc, 48, 0.1)) {
            return [true, '全对！v₁ = 3.8，v₂ = 9.12（严重偏低），除以 1 − 0.9² = 0.19 后得到精确无偏估计 v₂^corr = 9.12 / 0.19 = 48.0°F，完美落在 38°F 与 57°F 之间！'];
          }
          const errs = [];
          if (!near(v1, 3.8, 0.02)) errs.push('v₁ = 0.1 × 38 = 3.8');
          if (!near(v2, 9.12, 0.02)) errs.push('v₂ = 0.9 × 3.8 + 0.1 × 57 = 9.12');
          if (!near(vc, 48, 0.1)) errs.push('v₂^corr = 9.12 / (1 − 0.81) = 9.12 / 0.19 = 48');
          return [false, `核对以下计算：${errs.join('；')}。`];
        }
      },
      ex3: {
        hint: 'Momentum 对梯度 dW 本身做 EWMA（正负抵消）；RMSprop 对梯度平方 (dW)² 做 EWMA 再作分母缩放。',
        check: () => {
          const v = chosen.ex3; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex3 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！Momentum 通过一阶均值抵消摆动、累积合力；RMSprop 通过二阶均方根按维度自适应缩放步长，两者都允许使用更大的学习率 α。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：注意不要把 Momentum（一阶梯度平均）与 RMSprop（二阶梯度平方根归一化）的机制张冠李戴。'];
        }
      },
      ex4: {
        hint: 'Adam = Momentum (β₁=0.9) + RMSprop (β₂=0.999) + 偏差修正，ε=10⁻⁸ 仅防除零，重点要调的是学习率 α。',
        check: () => {
          const v = chosen.ex4; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex4 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！Adam 实践中主要调优学习率 α，β₁=0.9、β₂=0.999、ε=10⁻⁸ 直接采用作者默认推荐值并保留偏差修正即可。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：β₁=0.9 为一阶矩、β₂=0.999 为二阶矩、ε=10⁻⁸ 几乎不用调，α 才是首要调优目标。'];
        }
      },
      ex5: {
        hint: '代入 α = 0.2 / (1 + 1 × epoch)：epoch=1 为 0.2/2，epoch=3 为 0.2/4，epoch=4 为 0.2/5。',
        check: () => {
          const e1 = parseNum('in-ex5-e1'), e3 = parseNum('in-ex5-e3'), e4 = parseNum('in-ex5-e4');
          if (near(e1, 0.1, 0.005) && near(e3, 0.05, 0.005) && near(e4, 0.04, 0.005)) {
            return [true, '精确无误！α(1) = 0.2/2 = 0.10，α(3) = 0.2/4 = 0.05，α(4) = 0.2/5 = 0.04（顺便提醒：原书 OCR 排版把 0.067/0.05/0.04 误印漏了一个小数 0，自己动手算一遍永远最靠谱！）。'];
          }
          const errs = [];
          if (!near(e1, 0.1, 0.005)) errs.push('epoch=1: 0.2/(1+1)=0.1');
          if (!near(e3, 0.05, 0.005)) errs.push('epoch=3: 0.2/(1+3)=0.05');
          if (!near(e4, 0.04, 0.005)) errs.push('epoch=4: 0.2/(1+4)=0.04');
          return [false, `核对以下结果：${errs.join('；')}。`];
        }
      },
      ex6: {
        hint: '高维 n 很大时 2^(-n) 趋近于 0，零梯度点几乎全是鞍点；真正减慢训练的是鞍点附近导数接近 0 的平稳段。',
        check: () => {
          const v = chosen.ex6; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex6 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '通关！高维网络不太可能困死在糟糕局部最优，真正的瓶颈是梯度近零的平稳段，而 Momentum / RMSprop / Adam 正能大幅加快走出平稳段！'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：维度越高，全部方向同向凸起的概率 2^(-n) 越微乎其微，绝大多数零梯度点都是鞍点，平稳段才是加速优化的主战场。'];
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
