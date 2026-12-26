/* c2w1/labs.js — 《第二门课·第 1 周：深度学习的实践层面（§1.1–§1.14）》6 套交互实验室 + 6 题自动判题 */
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
    blueSoft: 'rgba(29, 78, 216, 0.13)',
    amber: '#d97706',
    amberDark: '#b45309',
    amberSoft: 'rgba(217, 119, 6, 0.15)',
    green: '#059669',
    greenDark: '#047857',
    greenSoft: 'rgba(5, 150, 105, 0.14)',
    red: '#dc2626',
    redSoft: 'rgba(220, 38, 38, 0.13)',
    purple: '#7c3aed'
  };
  const F_UI = '"PingFang SC", "Microsoft YaHei UI", "Noto Sans SC", sans-serif';
  const F_MONO = '"Cascadia Code", "JetBrains Mono", "Consolas", monospace';

  const sigmoid = z => 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, z))));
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
    const gauss = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
    return { u, gauss };
  }

  function fmtCount(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    if (n >= 1e4) return Math.round(n).toLocaleString('en-US');
    return Math.round(n).toLocaleString('en-US');
  }

  function fmtSci(v) {
    if (!Number.isFinite(v)) return '溢出 (∞)';
    if (v === 0) return '0';
    const av = Math.abs(v);
    if (av >= 1e-3 && av < 1e4) return v.toPrecision(4).replace(/\.?0+$/, '');
    return v.toExponential(2);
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

  /* ==================== LAB 1: Train/Dev/Test Split & Bias/Variance Diagnostician ==================== */
  (() => {
    const slExp = document.getElementById('bv-n-exp'), vExp = document.getElementById('bv-n-v');
    const slTr = document.getElementById('bv-train'), vTr = document.getElementById('bv-train-v');
    const slDv = document.getElementById('bv-dev'), vDv = document.getElementById('bv-dev-v');
    const slBy = document.getElementById('bv-bayes'), vBy = document.getElementById('bv-bayes-v');
    const cvSplit = document.getElementById('cv-split');
    const cvBV = document.getElementById('cv-bv');
    const boxRecipe = document.getElementById('bv-recipe');

    function calcSplit(exp) {
      const N = Math.round(Math.pow(10, exp));
      let devPct;
      if (exp <= 4.0) {
        devPct = 20;
      } else if (exp <= 6.0) {
        // 10^4 (20%) -> 10^6 (1%) smooth log-power curve
        const t = (exp - 4.0) / 2.0;
        devPct = 20 * Math.pow(0.05, t);
      } else {
        // 10^6 (1%) -> 5*10^6 (0.25%) -> 10^7 (0.25%)
        const t = clamp((exp - 6.0) / 0.7, 0, 1);
        devPct = 1.0 * Math.pow(0.25, t);
      }
      devPct = Math.round(devPct * 100) / 100;
      const testPct = devPct;
      const trainPct = Math.round((100 - devPct - testPct) * 100) / 100;
      const era = exp <= 4.1
        ? '小数据时代（经典 60 / 20 / 20）'
        : exp < 6.2
          ? '百万大数据时代（趋近 98 / 1 / 1）'
          : '超百万级时代（99.5 / 0.25 / 0.25）';
      return { N, trainPct, devPct, testPct, era };
    }

    function drawSplit(sp) {
      const { ctx, w, h } = prepCanvas(cvSplit);
      txt(ctx, `总数据量 N ≈ ${sp.N.toLocaleString('en-US')} 条`, 16, 22, { size: 13.5, font: F_MONO, weight: 700, fill: C.ink });
      txt(ctx, sp.era, 16, 42, { size: 12, weight: 600, fill: C.blue });

      // 主堆叠比例条（确保极小占比仍有可见色条）
      const bx = 16, by = 64, bw = w - 32, bh = 38;
      const minVis = 14;
      let dW = Math.max(minVis, (sp.devPct / 100) * bw);
      let sW = Math.max(minVis, (sp.testPct / 100) * bw);
      let tW = bw - dW - sW;

      ctx.save();
      rrect(ctx, bx, by, bw, bh, 8);
      ctx.clip();
      ctx.fillStyle = C.blue; ctx.fillRect(bx, by, tW, bh);
      ctx.fillStyle = C.amber; ctx.fillRect(bx + tW, by, dW, bh);
      ctx.fillStyle = C.green; ctx.fillRect(bx + tW + dW, by, sW, bh);
      ctx.restore();
      rrect(ctx, bx, by, bw, bh, 8);
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();

      txt(ctx, `Train ${sp.trainPct.toFixed(sp.trainPct >= 99 ? 1 : 0)}%`, bx + tW / 2, by + bh / 2, { size: 12.5, font: F_MONO, weight: 700, fill: '#fff', align: 'center' });

      // 三段数量详情卡片
      const cards = [
        { label: '训练集 Train', pct: sp.trainPct, cnt: Math.round(sp.N * sp.trainPct / 100), col: C.blue, soft: C.blueSoft, role: '更新权重参数' },
        { label: '验证集 Dev', pct: sp.devPct, cnt: Math.round(sp.N * sp.devPct / 100), col: C.amberDark, soft: C.amberSoft, role: '调超参/选模型' },
        { label: '测试集 Test', pct: sp.testPct, cnt: Math.round(sp.N * sp.testPct / 100), col: C.greenDark, soft: C.greenSoft, role: '无偏最终评估' }
      ];
      const cw = (bw - 16) / 3;
      cards.forEach((c, i) => {
        const cx = bx + i * (cw + 8), cy = 116, ch = 84;
        rrect(ctx, cx, cy, cw, ch, 8);
        ctx.fillStyle = c.soft; ctx.fill();
        ctx.strokeStyle = c.col; ctx.lineWidth = 1.2; ctx.stroke();
        txt(ctx, c.label, cx + 10, cy + 17, { size: 11.5, weight: 700, fill: c.col });
        txt(ctx, `${c.pct}%`, cx + 10, cy + 38, { size: 16, font: F_MONO, weight: 700, fill: C.ink });
        txt(ctx, `≈ ${fmtCount(c.cnt)} 条`, cx + 10, cy + 57, { size: 11, font: F_MONO, fill: C.ink2 });
        txt(ctx, c.role, cx + 10, cy + 73, { size: 10.5, fill: C.soft });
      });

      // 底部标尺（三时代对照）
      const ry = 224;
      txt(ctx, '比例演进参照：', 16, ry, { size: 11, weight: 600, fill: C.soft });
      const marks = [
        ['10²–10⁴', '60/20/20', +slExp.value <= 4.1],
        ['10⁶', '98/1/1', +slExp.value > 4.1 && +slExp.value < 6.2],
        ['> 5×10⁶', '99.5/0.25/0.25', +slExp.value >= 6.2]
      ];
      let mx = 104;
      marks.forEach(([k, v, act]) => {
        const pillW = v.length > 9 ? 114 : 72;
        rrect(ctx, mx, ry - 11, pillW, 22, 6);
        ctx.fillStyle = act ? C.blue : '#f1ede4'; ctx.fill();
        txt(ctx, v, mx + pillW / 2, ry, { size: 10.5, font: F_MONO, weight: 700, fill: act ? '#fff' : C.soft, align: 'center' });
        txt(ctx, k, mx + pillW / 2, ry + 19, { size: 9.8, font: F_MONO, fill: act ? C.blue : C.soft, align: 'center' });
        mx += pillW + 8;
      });
    }

    function drawBV(tr, dv, by) {
      const biasGap = Math.max(0, tr - by);
      const varGap = Math.max(0, dv - tr);
      const hiBias = biasGap >= 5.0;
      const hiVar = varGap >= 5.0;

      let state = 'good', title = '低偏差 + 低方差（Just Right · 理想状态）', cls = 'good';
      let recipeHtml = '';
      if (hiBias && hiVar) {
        state = 'both'; title = '高偏差 + 高方差（最棘手：局部欠拟合 + 局部过拟合）'; cls = 'danger';
        recipeHtml = `<div class="diag-title">📋 Basic Recipe 处方：先降偏差，再降方差！</div>
          ① <strong>第一步先治高偏差</strong>（当前 Train 比最优高出 ${biasGap.toFixed(1)}%）：换用<strong>更大的网络</strong>（更多层/隐藏单元）、延长训练时间、换更优优化器或新架构，直到先拟合好训练集；<br>
          ② <strong>第二步再治高方差</strong>（当前 Dev 比 Train 恶化 ${varGap.toFixed(1)}%）：收集<strong>更多训练数据</strong>、启用 <strong>L2 正则化 / Dropout</strong> 或调整架构。`;
      } else if (hiBias) {
        state = 'hb'; title = '高偏差 High Bias（欠拟合 Underfitting）'; cls = 'warn';
        recipeHtml = `<div class="diag-title">📋 Basic Recipe 处方：优先攻克高偏差（加数据通常无用！）</div>
          当前 Train Error (${tr.toFixed(1)}%) 远高于 Bayes 最优误差 (${by.toFixed(1)}%)，网络甚至没拟合好训练集。请优先尝试：<strong>① 扩大网络规模</strong>（更多层或隐藏单元）；<strong>② 延长训练轮数</strong>；<strong>③ 换用更先进的优化算法或新网络架构</strong>。盲目采集更多数据一般无法解决高偏差。`;
      } else if (hiVar) {
        state = 'hv'; title = '高方差 High Variance（过拟合 Overfitting）'; cls = 'warn';
        recipeHtml = `<div class="diag-title">📋 Basic Recipe 处方：针对性压制高方差！</div>
          训练集拟合良好（偏差间隙仅 ${biasGap.toFixed(1)}%），但验证集陡增 ${varGap.toFixed(1)}%！请优先尝试：<strong>① 获取更多训练数据</strong>（几乎不增加偏差）；<strong>② 添加正则化</strong>（L2 权重衰减、Dropout、数据扩增）；<strong>③ 寻找更契合任务的网络架构</strong>。`;
      } else {
        recipeHtml = `<div class="diag-title">📋 Basic Recipe 处方：低偏差 &amp; 低方差 — 达成目标！</div>
          训练误差已逼近 Bayes 最优误差（差距 ${biasGap.toFixed(1)}%），验证集泛化间隙极小（${varGap.toFixed(1)}%）。${by >= 10 ? '注意：由于任务本身模糊、最优误差高达 ' + by.toFixed(1) + '%，当前成绩已逼近理论上限！' : '模型可送往独立 Test 集做最终无偏验收。'}`;
      }
      boxRecipe.className = `diag-box ${cls}`;
      boxRecipe.innerHTML = recipeHtml;

      const { ctx, w, h } = prepCanvas(cvBV);
      // 上半区：概念决策边界示意
      const px = 16, py = 14, pw = w - 32, ph = 144;
      rrect(ctx, px, py, pw, ph, 8);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();

      txt(ctx, title, px + 10, py + 16, { size: 11.5, weight: 700, fill: cls === 'good' ? C.greenDark : cls === 'danger' ? C.red : C.amberDark });

      // 固定 2D 样本点（弯月分布）
      const bluePts = [[0.14, 0.72], [0.24, 0.56], [0.36, 0.44], [0.50, 0.38], [0.64, 0.44], [0.76, 0.56], [0.85, 0.72], [0.46, 0.52]];
      const redPts = [[0.18, 0.34], [0.30, 0.25], [0.44, 0.21], [0.58, 0.21], [0.72, 0.26], [0.84, 0.37], [0.34, 0.66], [0.66, 0.68]];
      const toX = u => px + 18 + u * (pw - 36);
      const toY = v => py + 32 + v * (ph - 44);

      ctx.save();
      ctx.strokeStyle = state === 'good' ? C.green : state === 'both' ? C.purple : C.amber;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      if (state === 'hb') {
        // 直线欠拟合
        ctx.moveTo(toX(0.08), toY(0.68));
        ctx.lineTo(toX(0.92), toY(0.32));
      } else if (state === 'good') {
        // 柔和二次曲线 Just Right
        for (let i = 0; i <= 50; i++) {
          const u = 0.08 + 0.84 * i / 50;
          const v = 0.30 + 1.45 * (u - 0.5) * (u - 0.5);
          i ? ctx.lineTo(toX(u), toY(v)) : ctx.moveTo(toX(u), toY(v));
        }
      } else if (state === 'hv') {
        // 剧烈曲折包住离群点（高方差）
        const poly = [
          [0.08, 0.64], [0.22, 0.48], [0.31, 0.76], [0.39, 0.60], [0.45, 0.31],
          [0.54, 0.32], [0.61, 0.56], [0.67, 0.77], [0.75, 0.48], [0.92, 0.64]
        ];
        poly.forEach(([u, v], i) => (i ? ctx.lineTo(toX(u), toY(v)) : ctx.moveTo(toX(u), toY(v))));
      } else {
        // 高偏差 + 高方差：总体呈直线却在中间尖刺过拟合异常点（完全对应原书 §1.2 紫线！）
        const poly = [
          [0.08, 0.66], [0.28, 0.55], [0.34, 0.76], [0.40, 0.50], [0.60, 0.46],
          [0.66, 0.76], [0.73, 0.42], [0.92, 0.32]
        ];
        poly.forEach(([u, v], i) => (i ? ctx.lineTo(toX(u), toY(v)) : ctx.moveTo(toX(u), toY(v))));
      }
      ctx.stroke();
      ctx.restore();

      bluePts.forEach(([u, v]) => {
        ctx.beginPath(); ctx.arc(toX(u), toY(v), 4.2, 0, 7);
        ctx.fillStyle = C.blue; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
      });
      redPts.forEach(([u, v]) => {
        ctx.beginPath(); ctx.arc(toX(u), toY(v), 4.2, 0, 7);
        ctx.fillStyle = C.red; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
      });

      // 下半区：误差拆解水平条（Bayes + Bias + Variance）
      const bx = 16, by0 = 176, bw = w - 32;
      const maxE = Math.max(35, dv + 4, tr + 4);
      txt(ctx, '误差结构拆解（对比 0% ~ ' + Math.round(maxE) + '%）', bx, by0, { size: 11.5, weight: 700, fill: C.ink });

      const barY = by0 + 18, barH = 24;
      const wBy = (by / maxE) * bw;
      const wBi = (biasGap / maxE) * bw;
      const wVa = (varGap / maxE) * bw;
      rrect(ctx, bx, barY, bw, barH, 6);
      ctx.fillStyle = '#f1ede4'; ctx.fill();
      if (wBy > 0) { ctx.fillStyle = '#64748b'; ctx.fillRect(bx, barY, wBy, barH); }
      if (wBi > 0) { ctx.fillStyle = C.amber; ctx.fillRect(bx + wBy, barY, wBi, barH); }
      if (wVa > 0) { ctx.fillStyle = C.red; ctx.fillRect(bx + wBy + wBi, barY, wVa, barH); }
      rrect(ctx, bx, barY, bw, barH, 6);
      ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.stroke();

      const ly = barY + 38;
      const leg = [
        ['#64748b', `Bayes 最优 ${by.toFixed(1)}%`],
        [C.amber, `偏差间隙 +${biasGap.toFixed(1)}%`],
        [C.red, `方差间隙 +${varGap.toFixed(1)}%`]
      ];
      leg.forEach(([col, lab], i) => {
        const lx = bx + i * (bw / 3);
        ctx.fillStyle = col; ctx.fillRect(lx, ly - 5, 10, 10);
        txt(ctx, lab, lx + 14, ly, { size: 10.8, font: F_MONO, weight: 600, fill: C.ink2 });
      });

      return { biasGap, varGap, state };
    }

    function update() {
      const exp = +slExp.value;
      const sp = calcSplit(exp);
      vExp.textContent = sp.N.toLocaleString('en-US');

      const tr = +slTr.value, dv = +slDv.value, by = +slBy.value;
      vTr.textContent = tr.toFixed(1) + '%';
      vDv.textContent = dv.toFixed(1) + '%';
      vBy.textContent = by.toFixed(1) + '%';

      drawSplit(sp);
      const bv = drawBV(tr, dv, by);

      setMetrics('bv-metrics', [
        ['推荐切分比例', `${sp.trainPct}/${sp.devPct}/${sp.testPct}`, 'blue'],
        ['可避免偏差 (Train−Bayes)', `${bv.biasGap.toFixed(1)}%`, bv.biasGap >= 5 ? 'amber' : 'green'],
        ['泛化方差 (Dev−Train)', `${bv.varGap.toFixed(1)}%`, bv.varGap >= 5 ? 'red' : 'green'],
        ['诊断结论', bv.state === 'good' ? '低偏低方' : bv.state === 'hb' ? '高偏差' : bv.state === 'hv' ? '高方差' : '高偏+高方', bv.state === 'good' ? 'green' : bv.state === 'both' ? 'red' : 'amber']
      ]);
    }

    [slExp, slTr, slDv, slBy].forEach(el => el.addEventListener('input', update));
    document.querySelectorAll('[data-bv-n]').forEach(b => b.addEventListener('click', () => {
      slExp.value = b.dataset.bvN; update();
    }));
    const CASES = {
      hv: [1, 11, 0],
      hb: [15, 16, 0],
      both: [15, 30, 0],
      good: [0.5, 1, 0],
      blur: [15, 16, 15]
    };
    document.querySelectorAll('[data-bv-case]').forEach(b => b.addEventListener('click', () => {
      const [tr, dv, by] = CASES[b.dataset.bvCase];
      slTr.value = tr; slDv.value = dv; slBy.value = by; update();
    }));
    update();
  })();

  /* ==================== LAB 2: L2 Regularization & Weight Decay Live Tanh MLP ==================== */
  (() => {
    const slLam = document.getElementById('l2-lam'), vLam = document.getElementById('l2-lam-v');
    const cvPlane = document.getElementById('cv-l2-plane');
    const cvTanh = document.getElementById('cv-l2-tanh');

    let dataSeed = 19;
    let trainPts = [], devPts = [];

    function genData() {
      const rng = makeRng(dataSeed);
      trainPts = []; devPts = [];
      const trueClass = (x1, x2) => (x2 > 0.55 * Math.sin(1.65 * x1) + 0.15 * x1 ? 1 : 0);
      for (let i = 0; i < 28; i++) {
        const x1 = (rng.u() * 2 - 1) * 1.8;
        const x2 = (rng.u() * 2 - 1) * 1.8;
        let y = trueClass(x1, x2);
        // 故意注入 4 个离群噪声点，让 λ=0 时网络扭曲边界去强行过拟合它们
        if (i < 4) y = 1 - y;
        trainPts.push({ x1, x2, y, noisy: i < 4 });
      }
      for (let i = 0; i < 18; i++) {
        const x1 = (rng.u() * 2 - 1) * 1.75;
        const x2 = (rng.u() * 2 - 1) * 1.75;
        devPts.push({ x1, x2, y: trueClass(x1, x2) });
      }
    }

    function fitL2Net(lambd) {
      const H = 8, m = trainPts.length, lr = 0.55, steps = 320;
      const rng = makeRng(777);
      const W1 = Array.from({ length: H }, () => [rng.gauss() * 1.1, rng.gauss() * 1.1]);
      const b1 = Array.from({ length: H }, () => rng.gauss() * 0.3);
      const W2 = Array.from({ length: H }, () => rng.gauss() * 0.9);
      let b2 = 0;

      for (let s = 0; s < steps; s++) {
        const dW1 = Array.from({ length: H }, () => [0, 0]);
        const db1 = new Float64Array(H);
        const dW2 = new Float64Array(H);
        let db2 = 0;

        for (let i = 0; i < m; i++) {
          const p = trainPts[i];
          const a1 = new Float64Array(H);
          let z2 = b2;
          for (let k = 0; k < H; k++) {
            const z = W1[k][0] * p.x1 + W1[k][1] * p.x2 + b1[k];
            a1[k] = Math.tanh(z);
            z2 += W2[k] * a1[k];
          }
          const a2 = clamp(sigmoid(z2), 1e-6, 1 - 1e-6);
          const dz2 = a2 - p.y;
          db2 += dz2;
          for (let k = 0; k < H; k++) {
            dW2[k] += dz2 * a1[k];
            const dz1 = W2[k] * dz2 * (1 - a1[k] * a1[k]);
            dW1[k][0] += dz1 * p.x1;
            dW1[k][1] += dz1 * p.x2;
            db1[k] += dz1;
          }
        }
        for (let k = 0; k < H; k++) {
          W2[k] -= lr * (dW2[k] / m + (lambd / m) * W2[k]);
          W1[k][0] -= lr * (dW1[k][0] / m + (lambd / m) * W1[k][0]);
          W1[k][1] -= lr * (dW1[k][1] / m + (lambd / m) * W1[k][1]);
          b1[k] -= lr * (db1[k] / m);
        }
        b2 -= lr * (db2 / m);
      }

      const fwd = (x1, x2) => {
        let z2 = b2;
        for (let k = 0; k < H; k++) {
          z2 += W2[k] * Math.tanh(W1[k][0] * x1 + W1[k][1] * x2 + b1[k]);
        }
        return sigmoid(z2);
      };

      let frobSq = 0;
      for (let k = 0; k < H; k++) {
        frobSq += W1[k][0] * W1[k][0] + W1[k][1] * W1[k][1] + W2[k] * W2[k];
      }
      const zSamples = [];
      let trOk = 0, dvOk = 0;
      for (const p of trainPts) {
        if ((fwd(p.x1, p.x2) >= 0.5 ? 1 : 0) === p.y) trOk++;
        for (let k = 0; k < H; k++) {
          zSamples.push(W1[k][0] * p.x1 + W1[k][1] * p.x2 + b1[k]);
        }
      }
      for (const p of devPts) {
        if ((fwd(p.x1, p.x2) >= 0.5 ? 1 : 0) === p.y) dvOk++;
      }
      const maxAbsZ = zSamples.reduce((mx, v) => Math.max(mx, Math.abs(v)), 0);
      return { fwd, frobSq, zSamples, maxAbsZ, trAcc: trOk / m, dvAcc: dvOk / devPts.length, decay: 1 - lr * lambd / m };
    }

    function draw() {
      const lambd = +slLam.value;
      vLam.textContent = lambd.toFixed(1);
      const res = fitL2Net(lambd);

      // Left: 2D Plane
      const { ctx: g, w, h } = prepCanvas(cvPlane);
      const pad = 26, pw = w - pad * 2, ph = h - pad * 2;
      const XMIN = -2.0, XMAX = 2.0;
      const toX = x => pad + (x - XMIN) / (XMAX - XMIN) * pw;
      const toY = y => pad + (XMAX - y) / (XMAX - XMIN) * ph;

      const step = 7;
      for (let gx = 0; gx < pw; gx += step) {
        for (let gy = 0; gy < ph; gy += step) {
          const x1 = XMIN + (gx + step / 2) / pw * (XMAX - XMIN);
          const x2 = XMAX - (gy + step / 2) / ph * (XMAX - XMIN);
          const p = res.fwd(x1, x2);
          const conf = Math.abs(p - 0.5) * 2;
          g.fillStyle = p >= 0.5
            ? `rgba(29,78,216,${(0.05 + conf * 0.28).toFixed(3)})`
            : `rgba(220,38,38,${(0.05 + conf * 0.28).toFixed(3)})`;
          g.fillRect(pad + gx, pad + gy, step, step);
        }
      }
      // 真实隐含曲线淡虚线
      g.save(); g.strokeStyle = 'rgba(4,120,87,0.45)'; g.setLineDash([4, 4]); g.lineWidth = 1.4;
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const x1 = -1.9 + 3.8 * i / 60;
        const x2 = 0.55 * Math.sin(1.65 * x1) + 0.15 * x1;
        i ? g.lineTo(toX(x1), toY(x2)) : g.moveTo(toX(x1), toY(x2));
      }
      g.stroke(); g.restore();
      g.strokeStyle = C.border; g.strokeRect(pad, pad, pw, ph);

      // Dev 空心圆点
      for (const p of devPts) {
        g.beginPath(); g.arc(toX(p.x1), toY(p.x2), 4.5, 0, 7);
        g.fillStyle = '#ffffff'; g.fill();
        g.strokeStyle = p.y === 1 ? C.blue : C.red; g.lineWidth = 1.8; g.stroke();
      }
      // Train 实心圆点（噪声点带橙色外圈）
      for (const p of trainPts) {
        g.beginPath(); g.arc(toX(p.x1), toY(p.x2), 4.4, 0, 7);
        g.fillStyle = p.y === 1 ? C.blue : C.red; g.fill();
        g.strokeStyle = p.noisy ? C.amber : '#fff'; g.lineWidth = p.noisy ? 2.0 : 1.3; g.stroke();
      }

      // Right: Tanh(z) Linearization Zone
      const { ctx: c, w: tw, h: th } = prepCanvas(cvTanh);
      const tp = 38, tpw = tw - tp * 2, tph = th - tp * 2;
      const ZMIN = -5, ZMAX = 5, YMIN = -1.35, YMAX = 1.35;
      const sx = z => tp + (clamp(z, ZMIN, ZMAX) - ZMIN) / (ZMAX - ZMIN) * tpw;
      const sy = y => tp + (YMAX - clamp(y, YMIN, YMAX)) / (YMAX - YMIN) * tph;

      // 坐标网格
      c.strokeStyle = C.grid; c.lineWidth = 1;
      [-1, 0, 1].forEach(yv => {
        c.beginPath(); c.moveTo(tp, sy(yv)); c.lineTo(tp + tpw, sy(yv)); c.stroke();
        txt(c, yv.toFixed(0), tp - 7, sy(yv), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      c.strokeStyle = C.border;
      c.beginPath(); c.moveTo(sx(0), tp); c.lineTo(sx(0), tp + tph); c.stroke();
      c.strokeRect(tp, tp, tpw, tph);

      // 当前隐藏层 z^[1] 活动带阴影
      const zBand = Math.min(ZMAX, res.maxAbsZ);
      const inLinear = res.maxAbsZ < 1.1;
      c.fillStyle = inLinear ? C.greenSoft : C.amberSoft;
      c.fillRect(sx(-zBand), tp, sx(zBand) - sx(-zBand), tph);
      c.strokeStyle = inLinear ? C.green : C.amber;
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(sx(-zBand), tp); c.lineTo(sx(-zBand), tp + tph);
      c.moveTo(sx(zBand), tp); c.lineTo(sx(zBand), tp + tph);
      c.stroke();

      // 线性近似切线 y = z
      c.save(); c.strokeStyle = '#94a3b8'; c.setLineDash([5, 4]); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(sx(-1.35), sy(-1.35)); c.lineTo(sx(1.35), sy(1.35)); c.stroke(); c.restore();
      txt(c, '线性切线 y≈z', sx(1.35) + 4, sy(1.22), { size: 10.5, font: F_MONO, fill: C.soft });

      // tanh(z) 主曲线
      c.strokeStyle = C.blue; c.lineWidth = 2.6; c.beginPath();
      for (let i = 0; i <= 140; i++) {
        const z = ZMIN + (ZMAX - ZMIN) * i / 140;
        i ? c.lineTo(sx(z), sy(Math.tanh(z))) : c.moveTo(sx(z), sy(Math.tanh(z)));
      }
      c.stroke();

      // 绘制采样 z^[1] 落点
      for (let i = 0; i < res.zSamples.length; i += 4) {
        const z = clamp(res.zSamples[i], ZMIN, ZMAX);
        c.beginPath(); c.arc(sx(z), sy(Math.tanh(z)), 3.2, 0, 7);
        c.fillStyle = inLinear ? C.greenDark : C.amberDark; c.fill();
      }

      const bandMsg = inLinear
        ? `|z^[1]| ≤ ${res.maxAbsZ.toFixed(2)} → 已压入线性区！`
        : `|z^[1]| 达 ${res.maxAbsZ.toFixed(2)} → 强非线性弯曲`;
      txt(c, bandMsg, tp + tpw / 2, tp + 16, { size: 11.5, font: F_MONO, weight: 700, fill: inLinear ? C.greenDark : C.amberDark, align: 'center' });

      setMetrics('l2-metrics', [
        ['权重衰减 (1−αλ/m)', res.decay.toFixed(4), 'blue'],
        ['弗罗贝尼乌斯 ‖W‖_F²', res.frobSq.toFixed(2), res.frobSq < 4 ? 'green' : 'amber'],
        ['隐藏层最大 |z^[1]|', res.maxAbsZ.toFixed(2), inLinear ? 'green' : 'amber'],
        ['Train / Dev 准确率', `${Math.round(res.trAcc * 100)}% / ${Math.round(res.dvAcc * 100)}%`, res.dvAcc >= 0.85 ? 'green' : 'red']
      ]);
    }

    slLam.addEventListener('input', draw);
    document.querySelectorAll('[data-lam]').forEach(b => b.addEventListener('click', () => {
      slLam.value = b.dataset.lam; draw();
    }));
    document.getElementById('l2-reseed').addEventListener('click', () => { dataSeed += 17; genData(); draw(); });

    genData();
    draw();
  })();

  /* ==================== LAB 3: Inverted Dropout Live Masker ==================== */
  (() => {
    const cv = document.getElementById('cv-dropout');
    const slKp = document.getElementById('do-kp'), vKp = document.getElementById('do-kp-v');
    const cap = document.getElementById('do-cap');

    const aRaw = [0.92, 0.48, 1.15, 0.64, 0.85, 0.36, 1.04, 0.72];
    const w4 = [0.60, 0.80, 0.50, 0.90, 0.70, 0.40, 0.80, 0.60];
    const b4 = 0.20;
    const zTrue = aRaw.reduce((s, a, i) => s + a * w4[i], b4);

    let mode = 'train';
    let mask = [1, 1, 0, 1, 1, 1, 0, 1];
    let invHist = [], naiveHist = [];
    let rng = makeRng(303);

    function sampleOnce(kp) {
      mask = aRaw.map(() => (rng.u() < kp ? 1 : 0));
      const zNaive = aRaw.reduce((s, a, i) => s + w4[i] * (a * mask[i]), b4);
      const zInv = aRaw.reduce((s, a, i) => s + w4[i] * ((a * mask[i]) / kp), b4);
      invHist.push(zInv);
      naiveHist.push(zNaive);
    }

    function draw() {
      const kp = +slKp.value;
      vKp.textContent = kp.toFixed(2);
      const isTest = mode === 'test';
      const activeMask = isTest ? aRaw.map(() => 1) : mask;
      const scale = isTest ? 1.0 : (1 / kp);
      const aOut = aRaw.map((a, i) => a * activeMask[i] * scale);
      const zNow = aOut.reduce((s, a, i) => s + a * w4[i], b4);
      const zNaiveNow = aRaw.reduce((s, a, i) => s + w4[i] * (a * activeMask[i]), b4);
      const kept = activeMask.reduce((s, v) => s + v, 0);

      const invMean = invHist.length ? invHist.reduce((s, v) => s + v, 0) / invHist.length : zNow;
      const naiveMean = naiveHist.length ? naiveHist.reduce((s, v) => s + v, 0) / naiveHist.length : zNaiveNow;

      const { ctx, w, h } = prepCanvas(cv);

      // 左侧网络结构：a^[2] (4) -> a^[3] (8) -> z^[4] (1)
      const X0 = 56, X1 = 228, X2 = 408;
      const yIn = i => 70 + i * 56;
      const yMid = i => 44 + i * 33;
      const yOut = 158;

      txt(ctx, '上层 a^[2]', X0, 18, { size: 11.5, font: F_MONO, weight: 700, fill: C.soft, align: 'center' });
      txt(ctx, isTest ? '第3层 a^[3]（测试：全部保留）' : `第3层 a^[3]（掩码 d3 & ÷${kp.toFixed(2)}）`, X1, 18, { size: 11.5, font: F_MONO, weight: 700, fill: isTest ? C.blue : C.greenDark, align: 'center' });
      txt(ctx, '下层 z^[4]', X2, 18, { size: 11.5, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });

      // 连线 X0 -> X1
      for (let i = 0; i < 4; i++) {
        for (let k = 0; k < 8; k++) {
          const alive = activeMask[k] === 1;
          ctx.save();
          ctx.strokeStyle = alive ? 'rgba(29,78,216,0.22)' : 'rgba(148,163,184,0.22)';
          if (!alive) ctx.setLineDash([3, 3]);
          ctx.lineWidth = alive ? 1.2 : 0.9;
          ctx.beginPath(); ctx.moveTo(X0 + 14, yIn(i)); ctx.lineTo(X1 - 66, yMid(k)); ctx.stroke();
          ctx.restore();
        }
      }
      // 连线 X1 -> X2
      for (let k = 0; k < 8; k++) {
        const alive = activeMask[k] === 1;
        ctx.save();
        ctx.strokeStyle = alive ? (isTest ? C.blue : C.green) : '#cbd5e1';
        if (!alive) ctx.setLineDash([4, 4]);
        ctx.lineWidth = alive ? 1.9 : 1.0;
        ctx.beginPath(); ctx.moveTo(X1 + 66, yMid(k)); ctx.lineTo(X2 - 28, yOut); ctx.stroke();
        ctx.restore();
      }

      // 左侧输入节点
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.arc(X0, yIn(i), 14, 0, 7);
        ctx.fillStyle = '#f3efe6'; ctx.fill(); ctx.strokeStyle = C.border; ctx.lineWidth = 1.5; ctx.stroke();
        txt(ctx, `u${i + 1}`, X0, yIn(i), { size: 10.5, font: F_MONO, weight: 600, fill: C.soft, align: 'center' });
      }

      // 中间 8 个神经元胶囊（展示原始值 -> 掩码 -> 反向缩放后值）
      for (let k = 0; k < 8; k++) {
        const alive = activeMask[k] === 1;
        const cy = yMid(k);
        rrect(ctx, X1 - 66, cy - 12, 132, 24, 12);
        ctx.fillStyle = alive ? (isTest ? '#eff6ff' : '#ecfdf5') : '#f1f5f9';
        ctx.fill();
        ctx.strokeStyle = alive ? (isTest ? C.blue : C.green) : '#cbd5e1';
        ctx.lineWidth = alive ? 1.6 : 1.1;
        ctx.stroke();

        const tag = isTest ? 'ON' : (alive ? 'd=1' : 'd=0');
        txt(ctx, tag, X1 - 56, cy, { size: 9.8, font: F_MONO, weight: 700, fill: alive ? (isTest ? C.blue : C.greenDark) : '#94a3b8' });
        const valStr = alive
          ? `${aRaw[k].toFixed(2)}→${aOut[k].toFixed(2)}`
          : `${aRaw[k].toFixed(2)}→0.00`;
        txt(ctx, valStr, X1 + 58, cy, { size: 10.2, font: F_MONO, weight: alive ? 700 : 500, fill: alive ? C.ink : '#94a3b8', align: 'right' });
      }

      // 输出节点 z^[4]
      ctx.beginPath(); ctx.arc(X2, yOut, 28, 0, 7);
      ctx.fillStyle = isTest ? '#eff6ff' : '#fffbeb'; ctx.fill();
      ctx.strokeStyle = isTest ? C.blue : C.amberDark; ctx.lineWidth = 2.2; ctx.stroke();
      txt(ctx, 'z^[4]', X2, yOut - 8, { size: 11, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
      txt(ctx, zNow.toFixed(2), X2, yOut + 9, { size: 12.5, font: F_MONO, weight: 700, fill: isTest ? C.blue : C.amberDark, align: 'center' });

      // 右侧期望守恒柱状对比仪
      const rx = 468, ry = 34, rw = w - rx - 18, rh = h - 54;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();
      txt(ctx, `期望值 E[z^[4]] 守恒校验（累计 ${invHist.length} 次采样）`, rx + 12, ry + 18, { size: 11.5, weight: 700, fill: C.ink });

      const bars = [
        { label: 'Test / 真实期望（无丢弃）', val: zTrue, col: C.blue },
        { label: '朴素 Dropout 均值（未÷kp）', val: naiveMean, col: C.red },
        { label: 'Inverted 本次单样本输出', val: zNow, col: C.amber },
        { label: 'Inverted 多次采样均值', val: invMean, col: C.green }
      ];
      const maxVal = Math.max(zTrue * 1.45, zNow * 1.15, 5.5);
      const bx0 = rx + 14, bw0 = rw - 28;
      // 真实期望参考竖线
      const refX = bx0 + (zTrue / maxVal) * bw0;
      ctx.save(); ctx.strokeStyle = C.blue; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(refX, ry + 34); ctx.lineTo(refX, ry + rh - 18); ctx.stroke(); ctx.restore();

      bars.forEach((b, i) => {
        const y0 = ry + 48 + i * 50;
        txt(ctx, b.label, bx0, y0, { size: 11, weight: 600, fill: C.ink2 });
        txt(ctx, b.val.toFixed(3), bx0 + bw0, y0, { size: 11.5, font: F_MONO, weight: 700, fill: b.col, align: 'right' });
        const by1 = y0 + 11;
        rrect(ctx, bx0, by1, bw0, 15, 4);
        ctx.fillStyle = '#f3efe6'; ctx.fill();
        const fw = clamp((b.val / maxVal) * bw0, 2, bw0);
        rrect(ctx, bx0, by1, fw, 15, 4);
        ctx.fillStyle = b.col; ctx.fill();
      });

      cap.textContent = isTest
        ? `测试模式（Test）：关闭 Dropout，保留全部 8/8 神经元且不做 ÷keep_prob 缩放，确定性输出 z^[4] = ${zTrue.toFixed(3)}。`
        : `训练模式（keep_prob=${kp.toFixed(2)}）：本次保留 ${kept}/8 个神经元，存活节点均放大 ${(1 / kp).toFixed(2)}×。累计 ${invHist.length} 次采样均值 ${invMean.toFixed(3)} 紧贴真实期望 ${zTrue.toFixed(3)}，而未除以 keep_prob 的朴素版本严重偏低至 ${naiveMean.toFixed(3)}！`;

      setMetrics('do-metrics', [
        ['当前模式', isTest ? 'TEST（确定性）' : 'TRAIN（随机掩码）', isTest ? 'blue' : 'green'],
        ['存活节点数', `${kept} / 8`, ''],
        ['反向放大倍数 (1/kp)', isTest ? '1.00× (不缩放)' : `${(1 / kp).toFixed(2)}×`, 'amber'],
        ['期望偏差 |E_inv − z_true|', `${Math.abs(invMean - zTrue).toFixed(3)}`, Math.abs(invMean - zTrue) < 0.25 ? 'green' : 'amber']
      ]);
    }

    slKp.addEventListener('input', () => {
      invHist = []; naiveHist = [];
      sampleOnce(+slKp.value);
      draw();
    });
    document.getElementById('do-resample').addEventListener('click', () => {
      mode = 'train';
      document.querySelectorAll('#do-mode-tabs .lab-tab').forEach(x => x.classList.toggle('active', x.dataset.mode === 'train'));
      sampleOnce(+slKp.value);
      draw();
    });
    document.getElementById('do-mc').addEventListener('click', () => {
      mode = 'train';
      document.querySelectorAll('#do-mode-tabs .lab-tab').forEach(x => x.classList.toggle('active', x.dataset.mode === 'train'));
      for (let i = 0; i < 50; i++) sampleOnce(+slKp.value);
      draw();
    });
    document.getElementById('do-reset').addEventListener('click', () => {
      invHist = []; naiveHist = [];
      sampleOnce(+slKp.value);
      draw();
    });
    document.querySelectorAll('#do-mode-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#do-mode-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      mode = b.dataset.mode;
      draw();
    }));

    sampleOnce(+slKp.value);
    draw();
  })();

  /* ==================== LAB 4: Normalization Contour & GD Trajectory Comparator ==================== */
  (() => {
    const cvRaw = document.getElementById('cv-norm-raw');
    const cvStd = document.getElementById('cv-norm-std');
    const slLr = document.getElementById('norm-lr'), vLr = document.getElementById('norm-lr-v');

    let ratio = 16; // a2 / a1
    let startPt = [-2.4, 0.9];
    let pathRaw = [], pathStd = [];
    let anim = null;

    const curvRaw = () => ({ a1: 0.45, a2: 0.45 * ratio });
    const curvStd = () => ({ a1: 2.0, a2: 2.0 });
    const costOf = (pt, k) => 0.5 * (k.a1 * pt[0] * pt[0] + k.a2 * pt[1] * pt[1]);

    function resetPaths() {
      if (anim) { clearInterval(anim); anim = null; }
      pathRaw = [[startPt[0], startPt[1]]];
      pathStd = [[startPt[0], startPt[1]]];
      draw();
    }

    function stepOnce() {
      const lr = +slLr.value;
      const kr = curvRaw(), ks = curvStd();
      const pr = pathRaw[pathRaw.length - 1];
      if (Math.hypot(pr[0], pr[1]) < 40) {
        pathRaw.push([pr[0] - lr * kr.a1 * pr[0], pr[1] - lr * kr.a2 * pr[1]]);
      }
      const ps = pathStd[pathStd.length - 1];
      if (Math.hypot(ps[0], ps[1]) < 40) {
        pathStd.push([ps[0] - lr * ks.a1 * ps[0], ps[1] - lr * ks.a2 * ps[1]]);
      }
    }

    function drawBowl(cv, k, path, title, accent, xLabel, yLabel) {
      const { ctx, w, h } = prepCanvas(cv);
      const pad = 32, pw = w - pad * 2, ph = h - pad * 2;
      const LIM = 3.0;
      const sx = x => pad + (x + LIM) / (2 * LIM) * pw;
      const sy = y => pad + (LIM - y) / (2 * LIM) * ph;

      // 坐标轴与外框
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx(0), pad); ctx.lineTo(sx(0), pad + ph);
      ctx.moveTo(pad, sy(0)); ctx.lineTo(pad + pw, sy(0));
      ctx.stroke();
      ctx.strokeStyle = C.border; ctx.strokeRect(pad, pad, pw, ph);

      // 等高线椭圆
      const levels = [0.25, 0.8, 1.8, 3.2, 5.2, 8.0, 12.0];
      ctx.save();
      ctx.beginPath(); ctx.rect(pad, pad, pw, ph); ctx.clip();
      levels.forEach((lv, idx) => {
        const rx = Math.sqrt((2 * lv) / k.a1) * (pw / (2 * LIM));
        const ry = Math.sqrt((2 * lv) / k.a2) * (ph / (2 * LIM));
        ctx.strokeStyle = idx % 2 === 0 ? 'rgba(100,116,139,0.34)' : 'rgba(100,116,139,0.20)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(sx(0), sy(0), rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      });

      // 最优点十字星
      ctx.fillStyle = C.greenDark;
      ctx.beginPath(); ctx.arc(sx(0), sy(0), 4.2, 0, 7); ctx.fill();

      // 轨迹折线
      if (path.length > 1) {
        ctx.strokeStyle = accent; ctx.lineWidth = 2.3;
        ctx.beginPath();
        path.forEach(([x, y], i) => {
          const px = sx(clamp(x, -LIM * 1.4, LIM * 1.4));
          const py = sy(clamp(y, -LIM * 1.4, LIM * 1.4));
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        });
        ctx.stroke();
      }
      // 轨迹点
      path.forEach(([x, y], i) => {
        const px = sx(x), py = sy(y);
        if (px < pad - 6 || px > pad + pw + 6 || py < pad - 6 || py > pad + ph + 6) return;
        ctx.beginPath();
        ctx.arc(px, py, i === 0 ? 5 : i === path.length - 1 ? 5.2 : 2.8, 0, 7);
        ctx.fillStyle = i === 0 ? C.ink : accent;
        ctx.fill();
        if (i === 0 || i === path.length - 1) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke(); }
      });
      ctx.restore();

      txt(ctx, title, pad + 8, pad + 14, { size: 11.5, weight: 700, fill: accent });
      txt(ctx, xLabel, pad + pw - 6, pad + ph - 10, { size: 10.5, font: F_MONO, fill: C.soft, align: 'right' });
      txt(ctx, yLabel, pad + 8, pad + 32, { size: 10.5, font: F_MONO, fill: C.soft });
    }

    function draw() {
      const lr = +slLr.value;
      vLr.textContent = lr.toFixed(2);
      const kr = curvRaw(), ks = curvStd();
      const rawLast = pathRaw[pathRaw.length - 1];
      const stdLast = pathStd[pathStd.length - 1];
      const rawCost = costOf(rawLast, kr);
      const stdCost = costOf(stdLast, ks);
      const diverged = lr * kr.a2 >= 2.0 || rawCost > 100;

      drawBowl(cvRaw, kr, pathRaw, diverged ? '未归一化：步长过大，剧烈震荡发散！' : '未归一化：狭长椭圆碗，剧烈之字震荡', C.red, 'w1 (低曲率方向)', 'w2 (高曲率陡壁)');
      drawBowl(cvStd, ks, pathStd, '归一化后：球形等高线，直指中心收敛', C.blue, 'w1 (已归一化)', 'w2 (已归一化)');

      setMetrics('norm-metrics', [
        ['已同步迭代步数', `${pathStd.length - 1} 步`, ''],
        ['未归一化代价 J_raw', diverged ? '震荡发散！' : rawCost.toFixed(4), diverged || rawCost > 0.3 ? 'red' : 'amber'],
        ['归一化后代价 J_norm', stdCost.toFixed(5), stdCost < 0.05 ? 'green' : 'blue'],
        ['安全最大学习率比', `归一化宽 ${ratio}×`, 'green']
      ]);
    }

    function bindPick(cv) {
      cv.addEventListener('click', e => {
        const r = cv.getBoundingClientRect();
        const sx = (e.clientX - r.left) * (+cv.dataset.lw / r.width);
        const sy = (e.clientY - r.top) * (+cv.dataset.lh / r.height);
        const pad = 32, pw = +cv.dataset.lw - 64, ph = +cv.dataset.lh - 64;
        const x = clamp(((sx - pad) / pw) * 6 - 3, -2.7, 2.7);
        const y = clamp(3 - ((sy - pad) / ph) * 6, -2.7, 2.7);
        startPt = [x, y];
        resetPaths();
      });
    }
    bindPick(cvRaw);
    bindPick(cvStd);

    slLr.addEventListener('input', resetPaths);
    document.getElementById('norm-step').addEventListener('click', () => {
      if (anim) { clearInterval(anim); anim = null; }
      stepOnce(); draw();
    });
    document.getElementById('norm-run').addEventListener('click', () => {
      if (anim) { clearInterval(anim); anim = null; }
      let left = 25;
      anim = setInterval(() => {
        stepOnce(); draw();
        if (--left <= 0) { clearInterval(anim); anim = null; }
      }, 65);
    });
    document.getElementById('norm-reset').addEventListener('click', resetPaths);
    document.querySelectorAll('#norm-ratio-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#norm-ratio-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      ratio = +b.dataset.ratio;
      resetPaths();
    }));

    resetPaths();
  })();

  /* ==================== LAB 5: Vanishing/Exploding w^L & He/Xavier Variance Simulator ==================== */
  (() => {
    const slL = document.getElementById('vi-L'), vL = document.getElementById('vi-L-v');
    const slW = document.getElementById('vi-w'), vW = document.getElementById('vi-w-v');
    const slNprev = document.getElementById('vi-nprev'), vNprev = document.getElementById('vi-nprev-v');
    const slNl = document.getElementById('vi-nl'), vNl = document.getElementById('vi-nl-v');
    const cvVan = document.getElementById('cv-vanish');
    const cvVar = document.getElementById('cv-var');
    const tblBody = document.getElementById('vi-tbl-body');

    let initMode = 'he';
    let simSeed = 505;

    const INIT_SPECS = [
      { id: 'he', name: 'He 初始化（推荐默认）', act: 'ReLU', actType: 'relu', formula: '√(2 / n^[l-1])', std: (np) => Math.sqrt(2 / np) },
      { id: 'xavier', name: 'Xavier 初始化', act: 'Tanh', actType: 'tanh', formula: '√(1 / n^[l-1])', std: (np) => Math.sqrt(1 / np) },
      { id: 'glorot', name: 'Bengio / Glorot 变体', act: 'Tanh', actType: 'tanh', formula: '√(2 / (n^[l-1] + n^[l]))', std: (np, nl) => Math.sqrt(2 / (np + nl)) },
      { id: 'small', name: '朴素固定小随机 0.01', act: 'ReLU / Tanh', actType: 'relu', formula: '0.01 (常量)', std: () => 0.01 }
    ];

    function simulateLayers(modeId, seed) {
      // 15 层前向传播仿真（隐藏宽度 64、批大小 48，实时计算真实每层激活标准差）
      const LAYERS = 15, D = 64, B = 48;
      const spec = INIT_SPECS.find(s => s.id === modeId) || INIT_SPECS[0];
      const rng = makeRng(seed);

      const runOne = (scale, actType) => {
        let A = Array.from({ length: D }, () => Float64Array.from({ length: B }, () => rng.gauss()));
        const stds = [1.0];
        for (let l = 1; l <= LAYERS; l++) {
          const next = Array.from({ length: D }, () => new Float64Array(B));
          let sum = 0, sumSq = 0, cnt = D * B;
          for (let i = 0; i < D; i++) {
            const wRow = new Float64Array(D);
            for (let j = 0; j < D; j++) wRow[j] = rng.gauss() * scale;
            for (let b = 0; b < B; b++) {
              let z = 0;
              for (let j = 0; j < D; j++) z += wRow[j] * A[j][b];
              const a = actType === 'relu' ? (z > 0 ? z : 0) : Math.tanh(z);
              next[i][b] = a;
              sum += a;
              sumSq += a * a;
            }
          }
          const mu = sum / cnt;
          const v = Math.max(0, sumSq / cnt - mu * mu);
          stds.push(Math.sqrt(v));
          A = next;
        }
        return stds;
      };

      const selScale = modeId === 'he'
        ? Math.sqrt(2 / D)
        : modeId === 'xavier'
          ? Math.sqrt(1 / D)
          : modeId === 'glorot'
            ? Math.sqrt(2 / (D + D))
            : 0.01;
      const selStds = runOne(selScale, spec.actType);
      const badStds = runOne(0.01, spec.actType);
      return { selStds, badStds, spec };
    }

    function draw() {
      const L = +slL.value, wVal = +slW.value;
      const nPrev = +slNprev.value, nL = +slNl.value;
      vL.textContent = L; vW.textContent = wVal.toFixed(2);
      vNprev.textContent = nPrev; vNl.textContent = nL;

      // Left Canvas: log10(w^l) curve
      const { ctx: c1, w: w1, h: h1 } = prepCanvas(cvVan);
      const p1 = 42, pw1 = w1 - p1 * 2, ph1 = h1 - p1 * 2;
      const YMIN = -18, YMAX = 18;
      const sx1 = l => p1 + (l / Math.max(1, L)) * pw1;
      const sy1 = lg => p1 + (YMAX - clamp(lg, YMIN, YMAX)) / (YMAX - YMIN) * ph1;

      // 危险区域阴影
      c1.fillStyle = C.redSoft;
      c1.fillRect(p1, p1, pw1, sy1(6) - p1);
      c1.fillStyle = C.amberSoft;
      c1.fillRect(p1, sy1(-6), pw1, (p1 + ph1) - sy1(-6));

      c1.strokeStyle = C.grid; c1.lineWidth = 1;
      [-12, -6, 0, 6, 12].forEach(e => {
        c1.beginPath(); c1.moveTo(p1, sy1(e)); c1.lineTo(p1 + pw1, sy1(e)); c1.stroke();
        txt(c1, `10^${e}`, p1 - 6, sy1(e), { size: 9.5, font: F_MONO, fill: e === 0 ? C.greenDark : C.soft, align: 'right' });
      });
      c1.strokeStyle = C.green; c1.lineWidth = 1.5;
      c1.beginPath(); c1.moveTo(p1, sy1(0)); c1.lineTo(p1 + pw1, sy1(0)); c1.stroke();
      c1.strokeStyle = C.border; c1.strokeRect(p1, p1, pw1, ph1);

      txt(c1, '梯度爆炸区 (>10⁶)', p1 + 8, p1 + 14, { size: 10.5, weight: 700, fill: C.red });
      txt(c1, '梯度消失区 (<10⁻⁶)', p1 + 8, p1 + ph1 - 12, { size: 10.5, weight: 700, fill: C.amberDark });

      const curveCol = wVal > 1.02 ? C.red : wVal < 0.98 ? C.amberDark : C.greenDark;
      c1.strokeStyle = curveCol; c1.lineWidth = 2.8; c1.beginPath();
      for (let l = 0; l <= L; l++) {
        const lg = l * Math.log10(wVal);
        l ? c1.lineTo(sx1(l), sy1(lg)) : c1.moveTo(sx1(l), sy1(lg));
      }
      c1.stroke();
      const endLg = L * Math.log10(wVal);
      c1.beginPath(); c1.arc(sx1(L), sy1(endLg), 4.8, 0, 7);
      c1.fillStyle = curveCol; c1.fill();
      txt(c1, `L=${L}: ${wVal.toFixed(2)}^${L}`, p1 + pw1 - 6, sy1(clamp(endLg, -15, 15)) - 13, { size: 11, font: F_MONO, weight: 700, fill: curveCol, align: 'right' });

      // Right Canvas: 15-Layer Actual Activation Std Simulation
      const sim = simulateLayers(initMode, simSeed);
      const { ctx: c2, w: w2, h: h2 } = prepCanvas(cvVar);
      const p2 = 40, pw2 = w2 - p2 * 2, ph2 = h2 - p2 * 2;
      const SMAX = 1.4;
      const sx2 = l => p2 + (l / 15) * pw2;
      const sy2 = v => p2 + (1 - clamp(v, 0, SMAX) / SMAX) * ph2;

      c2.strokeStyle = C.grid; c2.lineWidth = 1;
      [0, 0.35, 0.7, 1.0, 1.35].forEach(v => {
        c2.beginPath(); c2.moveTo(p2, sy2(v)); c2.lineTo(p2 + pw2, sy2(v)); c2.stroke();
        txt(c2, v.toFixed(1), p2 - 6, sy2(v), { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      });
      c2.strokeStyle = C.border; c2.strokeRect(p2, p2, pw2, ph2);

      // 朴素 0.01 参考红虚线
      c2.save(); c2.strokeStyle = C.red; c2.setLineDash([4, 3]); c2.lineWidth = 1.9;
      c2.beginPath();
      sim.badStds.forEach((v, l) => (l ? c2.lineTo(sx2(l), sy2(v)) : c2.moveTo(sx2(l), sy2(v))));
      c2.stroke(); c2.restore();

      // 当前选中初始化蓝实线
      const mainCol = initMode === 'small' ? C.red : C.blue;
      c2.strokeStyle = mainCol; c2.lineWidth = 2.6;
      c2.beginPath();
      sim.selStds.forEach((v, l) => (l ? c2.lineTo(sx2(l), sy2(v)) : c2.moveTo(sx2(l), sy2(v))));
      c2.stroke();
      sim.selStds.forEach((v, l) => {
        c2.beginPath(); c2.arc(sx2(l), sy2(v), 3.2, 0, 7); c2.fillStyle = mainCol; c2.fill();
      });

      txt(c2, `当前：${sim.spec.name} (${sim.spec.act})`, p2 + 8, p2 + 14, { size: 11, weight: 700, fill: mainCol });
      txt(c2, '层号 l = 0 → 15', p2 + pw2 / 2, h2 - 12, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });

      // 交互初始化对照表
      tblBody.innerHTML = INIT_SPECS.map(sp => {
        const s = sp.std(nPrev, nL);
        const sel = sp.id === initMode ? ' class="row-sel"' : '';
        return `<tr data-row-init="${sp.id}"${sel}>
          <td>${sp.name}</td>
          <td>${sp.act}</td>
          <td><code>${sp.formula}</code></td>
          <td>${s.toFixed(4)}</td>
          <td>${(s * s).toFixed(5)}</td>
        </tr>`;
      }).join('');
      tblBody.querySelectorAll('tr').forEach(tr => tr.addEventListener('click', () => {
        initMode = tr.dataset.rowInit;
        document.querySelectorAll('#vi-init-tabs .lab-tab').forEach(x => x.classList.toggle('active', x.dataset.init === initMode));
        draw();
      }));

      const wPow = Math.pow(wVal, L);
      const lastStd = sim.selStds[sim.selStds.length - 1];
      const curStdW = sim.spec.std(nPrev, nL);
      setMetrics('vi-metrics', [
        [`w^L = ${wVal.toFixed(2)}^${L}`, fmtSci(wPow), wVal > 1.02 ? 'red' : wVal < 0.98 ? 'amber' : 'green'],
        ['当前策略缩放因子 σ_W', curStdW.toFixed(4), 'blue'],
        ['第 15 层激活 Std(a^[15])', lastStd < 1e-4 ? fmtSci(lastStd) : lastStd.toFixed(3), lastStd > 0.15 ? 'green' : 'red'],
        ['信号状态判定', lastStd > 0.15 ? '方差稳定 · 可训练' : '严重衰减 · 梯度消失', lastStd > 0.15 ? 'green' : 'red']
      ]);
    }

    [slL, slW, slNprev, slNl].forEach(el => el.addEventListener('input', draw));
    document.querySelectorAll('[data-vw]').forEach(b => b.addEventListener('click', () => { slW.value = b.dataset.vw; draw(); }));
    document.querySelectorAll('#vi-init-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#vi-init-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      initMode = b.dataset.init;
      draw();
    }));
    document.getElementById('vi-sim').addEventListener('click', () => { simSeed += 29; draw(); });

    draw();
  })();

  /* ==================== LAB 6: Two-Sided Difference & GradCheck Relative Error Gauge ==================== */
  (() => {
    const slTh = document.getElementById('gc-theta'), vTh = document.getElementById('gc-theta-v');
    const slEps = document.getElementById('gc-eps'), vEps = document.getElementById('gc-eps-v');
    const slErr = document.getElementById('gc-err-exp'), vErr = document.getElementById('gc-err-v');
    const cvDiff = document.getElementById('cv-diff');
    const cvGauge = document.getElementById('cv-gauge');

    let bugMode = 'ok';
    const f = x => x * x * x;
    const dfExact = x => 3 * x * x;

    const BUG_PRESETS = {
      ok: { exp: -7.8, labels: ['dW1[0]', 'dW1[1]', 'db1', 'dW2[0]', 'dW2[1]', 'db2'], diffs: [1e-8, 2e-8, 1e-8, 1.5e-8, 2e-8, 1e-8], desc: '所有维度精准对齐，Backprop 实现无误' },
      warn: { exp: -5.0, labels: ['dW1[0]', 'dW1[1]', 'db1', 'dW2[0]', 'dW2[1]', 'db2'], diffs: [1e-8, 1.2e-5, 2e-8, 1e-8, 1.4e-5, 1e-8], desc: '处于 10⁻⁵ 警戒带：逐项复查 dW1[1]/dW2[1]' },
      noreg: { exp: -2.1, labels: ['dW1[0]', 'dW1[1]', 'db1', 'dW2[0]', 'dW2[1]', 'db2'], diffs: [0.018, 0.022, 1e-8, 0.015, 0.020, 1e-8], desc: 'db 正常但所有 dW 偏差巨大 → 漏加 (λ/m)W！' },
      dropout: { exp: -1.4, labels: ['dW1[0]', 'dW1[1]', 'db1', 'dW2[0]', 'dW2[1]', 'db2'], diffs: [0.12, 0.09, 0.07, 0.14, 0.11, 0.08], desc: '全部分量随机跳变 → 请先关 Dropout (keep_prob=1)' }
    };

    function drawDiff(th, eps) {
      const exact = dfExact(th);
      const oneSide = (f(th + eps) - f(th)) / eps;
      const twoSide = (f(th + eps) - f(th - eps)) / (2 * eps);
      const errOne = Math.abs(oneSide - exact);
      const errTwo = Math.abs(twoSide - exact);

      const { ctx, w, h } = prepCanvas(cvDiff);
      const pad = 38, pw = w - pad * 2, ph = h - pad * 2;

      // 视觉放大窗口（保证即使 ε=0.001 也能清晰看出单边 vs 双边两个三角形的几何差异）
      const visEps = Math.max(eps, 0.18);
      const xMin = th - visEps * 1.65, xMax = th + visEps * 1.65;
      const yMin = f(xMin) - 0.15 * (f(xMax) - f(xMin));
      const yMax = f(xMax) + 0.12 * (f(xMax) - f(xMin));
      const sx = x => pad + (x - xMin) / (xMax - xMin) * pw;
      const sy = y => pad + (yMax - y) / (yMax - yMin) * ph;

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        const y = pad + (ph * i) / 4;
        ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(pad + pw, y); ctx.stroke();
      }
      ctx.strokeStyle = C.border; ctx.strokeRect(pad, pad, pw, ph);

      // 曲线 f(θ) = θ^3
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const x = xMin + (xMax - xMin) * i / 100;
        i ? ctx.lineTo(sx(x), sy(f(x))) : ctx.moveTo(sx(x), sy(f(x)));
      }
      ctx.stroke();

      // 双边大三角形（蓝阴影 + 蓝斜边）
      const xL = th - visEps, xR = th + visEps;
      ctx.fillStyle = C.blueSoft;
      ctx.beginPath();
      ctx.moveTo(sx(xL), sy(f(xL)));
      ctx.lineTo(sx(xR), sy(f(xL)));
      ctx.lineTo(sx(xR), sy(f(xR)));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(sx(xL), sy(f(xL))); ctx.lineTo(sx(xR), sy(f(xR))); ctx.stroke();

      // 单边小三角形（橙虚线）
      ctx.save(); ctx.strokeStyle = C.amber; ctx.setLineDash([5, 3]); ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(sx(th), sy(f(th)));
      ctx.lineTo(sx(xR), sy(f(th)));
      ctx.lineTo(sx(xR), sy(f(xR)));
      ctx.closePath(); ctx.stroke(); ctx.restore();

      // 精确绿切线
      ctx.strokeStyle = C.green; ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(sx(xL), sy(f(th) + exact * (xL - th)));
      ctx.lineTo(sx(xR), sy(f(th) + exact * (xR - th)));
      ctx.stroke();

      // 三个采样点
      [[xL, C.blue, 'θ−ε'], [th, C.greenDark, 'θ'], [xR, C.amberDark, 'θ+ε']].forEach(([xv, col, lb]) => {
        ctx.beginPath(); ctx.arc(sx(xv), sy(f(xv)), 4.4, 0, 7);
        ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
        txt(ctx, lb, sx(xv), pad + ph + 13, { size: 10.5, font: F_MONO, weight: 700, fill: col, align: 'center' });
      });

      // 左上角实时数字卡
      txt(ctx, `精确 f'(${th.toFixed(1)}) = ${exact.toFixed(4)}`, pad + 8, pad + 14, { size: 11, font: F_MONO, weight: 700, fill: C.greenDark });
      txt(ctx, `双边 = ${twoSide.toFixed(6)} (误 ${fmtSci(errTwo)})`, pad + 8, pad + 31, { size: 10.8, font: F_MONO, weight: 700, fill: C.blue });
      txt(ctx, `单边 = ${oneSide.toFixed(6)} (误 ${fmtSci(errOne)})`, pad + 8, pad + 48, { size: 10.8, font: F_MONO, weight: 600, fill: C.amberDark });

      return { exact, oneSide, twoSide, errOne, errTwo };
    }

    function drawGauge(errExp) {
      const diff = Math.pow(10, errExp);
      const { ctx, w, h } = prepCanvas(cvGauge);

      const gx = 20, gy = 48, gw = w - 40, gh = 26;
      const toX = e => gx + ((clamp(e, -9, -1) - (-9)) / 8) * gw;

      // 三段色带：< 1e-7 (绿), 1e-7..1e-3 (橙), >= 1e-3 (红)
      const xOk = toX(-7), xBug = toX(-3);
      ctx.save();
      rrect(ctx, gx, gy, gw, gh, 7);
      ctx.clip();
      ctx.fillStyle = '#a7f3d0'; ctx.fillRect(gx, gy, xOk - gx, gh);
      ctx.fillStyle = '#fde68a'; ctx.fillRect(xOk, gy, xBug - xOk, gh);
      ctx.fillStyle = '#fecaca'; ctx.fillRect(xBug, gy, gx + gw - xBug, gh);
      ctx.restore();
      rrect(ctx, gx, gy, gw, gh, 7);
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();

      txt(ctx, '正常 <10⁻⁷', (gx + xOk) / 2, gy + gh / 2, { size: 10.5, weight: 700, fill: C.greenDark, align: 'center' });
      txt(ctx, '警戒 ~10⁻⁵（逐项复查）', (xOk + xBug) / 2, gy + gh / 2, { size: 10.5, weight: 700, fill: C.amberDark, align: 'center' });
      txt(ctx, '高危 Bug ≥10⁻³', (xBug + gx + gw) / 2, gy + gh / 2, { size: 10.5, weight: 700, fill: C.red, align: 'center' });

      // 刻度
      [-9, -7, -5, -3, -1].forEach(e => {
        const px = toX(e);
        ctx.strokeStyle = C.ink2; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(px, gy + gh); ctx.lineTo(px, gy + gh + 5); ctx.stroke();
        txt(ctx, `10^${e}`, px, gy + gh + 15, { size: 9.8, font: F_MONO, fill: C.soft, align: 'center' });
      });

      // 指示三角指针
      const ptrX = toX(errExp);
      const status = diff <= 1e-7 ? ['ok', C.greenDark, '通过！反向传播大概率正确']
        : diff < 1e-3 ? ['warn', C.amberDark, '警惕复查：检查各分量是否存在偏大项']
        : ['bad', C.red, '高度怀疑有 Bug！立刻逐维排查'];

      ctx.fillStyle = status[1];
      ctx.beginPath();
      ctx.moveTo(ptrX, gy - 2); ctx.lineTo(ptrX - 7, gy - 13); ctx.lineTo(ptrX + 7, gy - 13);
      ctx.closePath(); ctx.fill();
      txt(ctx, `相对欧氏误差 diff = ${diff.toExponential(1)}  ·  ${status[2]}`, w / 2, 19, { size: 11.2, weight: 700, fill: status[1], align: 'center' });

      // 下半区：逐分量排查柱状图（对应 §1.14 Note #2–4）
      const preset = BUG_PRESETS[bugMode];
      const by = 114, bh = h - by - 28;
      rrect(ctx, gx, by, gw, bh, 8);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.stroke();
      txt(ctx, `逐分量 |dθ_approx[i] − dθ[i]| 诊断：${preset.desc}`, gx + 10, by + 15, { size: 10.6, weight: 700, fill: C.ink2 });

      const colW = (gw - 24) / 6;
      const scaleFactor = diff / Math.pow(10, preset.exp);
      preset.labels.forEach((lb, i) => {
        const val = clamp(preset.diffs[i] * scaleFactor, 1e-9, 1);
        const normH = clamp((Math.log10(val) + 9) / 8, 0.04, 1.0);
        const maxBarH = bh - 50;
        const barH = normH * maxBarH;
        const bx = gx + 16 + i * colW + 6;
        const bw = colW - 14;
        const topY = by + bh - 20 - barH;
        const bCol = val <= 1e-7 ? C.green : val < 1e-3 ? C.amber : C.red;
        rrect(ctx, bx, topY, bw, barH, 4);
        ctx.fillStyle = bCol; ctx.fill();
        txt(ctx, lb, bx + bw / 2, by + bh - 10, { size: 9.8, font: F_MONO, weight: 600, fill: C.ink2, align: 'center' });
      });

      return { diff, status };
    }

    function update() {
      const th = +slTh.value;
      const eps = Math.pow(10, +slEps.value);
      const errExp = +slErr.value;
      vTh.textContent = th.toFixed(1);
      vEps.textContent = eps >= 0.001 ? eps.toFixed(4) : eps.toExponential(1);
      vErr.textContent = Math.pow(10, errExp).toExponential(1);

      const d = drawDiff(th, eps);
      const g = drawGauge(errExp);
      const gain = d.errTwo > 0 ? Math.round(d.errOne / d.errTwo) : 9999;

      setMetrics('gc-metrics', [
        ['单边误差 O(ε)', fmtSci(d.errOne), 'amber'],
        ['双边误差 O(ε²)', fmtSci(d.errTwo), 'blue'],
        ['双边精度提升倍数', `${gain.toLocaleString('en-US')}×`, 'green'],
        ['GradCheck 判定', g.status[0] === 'ok' ? 'OK (<1e-7)' : g.status[0] === 'warn' ? '复查 (~1e-5)' : 'BUG (≥1e-3)', g.status[0] === 'ok' ? 'green' : g.status[0] === 'warn' ? 'amber' : 'red']
      ]);
    }

    [slTh, slEps, slErr].forEach(el => el.addEventListener('input', update));
    document.querySelectorAll('[data-geps]').forEach(b => b.addEventListener('click', () => {
      slEps.value = b.dataset.geps; update();
    }));
    document.querySelectorAll('#gc-bug-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#gc-bug-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      bugMode = b.dataset.bug;
      slErr.value = BUG_PRESETS[bugMode].exp;
      update();
    }));

    update();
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

    ['ex1', 'ex4'].forEach(exId => {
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
        hint: '对比 Bayes 最优误差（≈0%）：Train Error 15% 说明连训练集都严重欠拟合（高偏差），而 Dev 仅多 1%（无明显方差问题）。对照 §1.3 Basic Recipe！',
        check: () => {
          const v = chosen.ex1; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex1 .ex-choice'); btns[2].classList.add('right');
          if (v === 2) return [true, '完全正确！Train 15% / Dev 16%（最优 ≈0%）是典型的高偏差（欠拟合），首要手段是扩大网络容量、训练更久或改优化器/架构；高偏差时盲目采集更多数据或加正则化反而南辕北辙！'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 C：先看训练集确认高偏差，解决高偏差靠更大网络/更久训练/更好架构，而不是加数据或加正则化。'];
        }
      },
      ex2: {
        hint: '① 弗罗贝尼乌斯范数平方 = 矩阵所有元素平方之和：1² + (−2)² + 0² + 2²；② 权重衰减系数 = 1 − (0.1 × 10) / 100。',
        check: () => {
          const f = parseNum('in-ex2-frob'), d = parseNum('in-ex2-decay');
          if (near(f, 9, 0.01) && near(d, 0.99, 0.002)) {
            return [true, '全对！① ‖W^[1]‖_F² = 1 + 4 + 0 + 4 = 9；② 权重衰减系数 1 − (0.1×10)/100 = 1 − 0.01 = 0.99，每次更新都会先把旧权重收缩 1%！'];
          }
          const errs = [];
          if (!near(f, 9, 0.01)) errs.push('‖W^[1]‖_F² = 1² + (−2)² + 0² + 2² = 9');
          if (!near(d, 0.99, 0.002)) errs.push('1 − (0.1×10)/100 = 0.99');
          return [false, `核对以下计算：${errs.join('；')}。`];
        }
      },
      ex3: {
        hint: '按 Inverted Dropout 三步：先逐元素乘以掩码 [1, 0, 1]，得到 [0.4, 0, 1.2]，再全部除以 keep_prob = 0.8！',
        check: () => {
          const a1 = parseNum('in-ex3-a1'), a2 = parseNum('in-ex3-a2'), a3 = parseNum('in-ex3-a3');
          if (near(a1, 0.5, 0.01) && near(a2, 0, 0.01) && near(a3, 1.5, 0.01)) {
            return [true, '精准无误！0.4/0.8 = 0.5，0.8×0/0.8 = 0，1.2/0.8 = 1.5。反向除以 keep_prob 守住了激活期望，使测试阶段彻底免除额外缩放！'];
          }
          return [false, '再算一遍：先乘掩码 [1, 0, 1] 得 [0.4, 0, 1.2]，再逐元素除以 0.8 得 [0.5, 0, 1.5]。'];
        }
      },
      ex4: {
        hint: '回忆 §1.9 铁律：训练集和测试集必须经过完全相同的坐标变换，绝不能在测试集上另起炉灶重新估计统计量。',
        check: () => {
          const v = chosen.ex4; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex4 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！必须使用从训练集计算得到的 μ_train 和 σ²_train 对验证集与测试集做完全一致的变换（选项 D 还会造成测试集数据泄漏）。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：所有集合必须共用训练集的 μ 与 σ²，既保证坐标一致又杜绝数据泄漏。'];
        }
      },
      ex5: {
        hint: '① ReLU 用 He 初始化 √(2 / 50) = √0.04；② Tanh 用 Xavier 初始化 √(1 / 100) = √0.01。',
        check: () => {
          const he = parseNum('in-ex5-he'), xav = parseNum('in-ex5-xav');
          if (near(he, 0.2, 0.005) && near(xav, 0.1, 0.005)) {
            return [true, '全对！① He 初始化 √(2/50) = √0.04 = 0.2（分子 2 补偿 ReLU 负半轴截断的方差损失）；② Xavier 初始化 √(1/100) = 0.1。'];
          }
          return [false, '核对公式：① ReLU: √(2/50) = 0.2；② Tanh: √(1/100) = 0.1。'];
        }
      },
      ex6: {
        hint: '① (1.1³ − 0.9³) / (2×0.1) = (1.331 − 0.729) / 0.2；② |3.0003 − 2.9997| / (3.0003 + 2.9997) = 0.0006 / 6.0。',
        check: () => {
          const two = parseNum('in-ex6-two'), rel = parseNum('in-ex6-rel');
          if (near(two, 3.01, 0.005) && near(rel, 0.0001, 2e-5)) {
            return [true, '全章通关！① 双边差分 = (1.331 − 0.729)/0.2 = 3.01（精确导数 3，误差恰好等于 ε² = 0.01）；② 相对欧氏误差 = 0.0006 / 6.0 = 1e-4（介于 1e-5 与 1e-3 之间，实战中应警惕复查各分量，并核对是否包含正则项、是否已关闭 Dropout！）。'];
          }
          const errs = [];
          if (!near(two, 3.01, 0.005)) errs.push('双边差分 = (1.331 − 0.729) / 0.2 = 3.01');
          if (!near(rel, 0.0001, 2e-5)) errs.push('相对误差 = 0.0006 / 6.0 = 0.0001 (即 1e-4)');
          return [false, `核对以下两项：${errs.join('；')}。`];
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
