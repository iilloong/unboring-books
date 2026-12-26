/* labs.js — 《神经网络的编程基础（§2.1–§2.18）》6 个交互式数学实验室 + 自动判题引擎 */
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
    redSoft: 'rgba(220, 38, 38, 0.13)'
  };
  const F_UI = '"PingFang SC", "Microsoft YaHei UI", "Noto Sans SC", sans-serif';
  const F_MONO = '"Cascadia Code", "JetBrains Mono", "Consolas", monospace';

  const sigmoid = z => 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, z))));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const fmt = (v, d = 3) => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(d);

  // HiDPI 渲染准备：保持逻辑尺寸一致，清晰度自动适配高分屏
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

  /* ==================== Reading Progress + TOC Scroll-Spy ==================== */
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

  /* ==================== LAB 1A: RGB Tensor Unroll & Column Stacking ==================== */
  (() => {
    const cv = document.getElementById('cv-tensor');
    const mSlider = document.getElementById('tensor-m');
    const iSlider = document.getElementById('tensor-i');
    const mVal = document.getElementById('tensor-m-val');
    const iVal = document.getElementById('tensor-i-val');
    const cap = document.getElementById('tensor-cap');
    const modeTabs = document.querySelectorAll('#tensor-mode .lab-tab');

    let mode = '5x4';
    let selR = 1, selC = 2;
    let pixels = [];

    function genPixels() {
      // 生成带一点“猫耳轮廓”暖色调的 5x4 像素表
      const base = [
        [[220,165,115],[195,145,100],[238,215,190],[215,160,110]],
        [[205,150,105],[72,58,48],[75,62,50],[210,155,108]],
        [[230,185,140],[245,210,175],[242,208,172],[226,182,138]],
        [[235,198,162],[220,140,130],[225,145,135],[232,195,158]],
        [[244,226,204],[238,214,188],[236,212,185],[245,228,208]]
      ];
      pixels = base.map(row => row.map(rgb => rgb.map(v => clamp(Math.round(v + (Math.random() - 0.5) * 28), 15, 255))));
    }
    genPixels();

    const gridRect = { x: 24, y: 46, cw: 36, ch: 36 };

    function draw() {
      const { ctx, w, h } = prepCanvas(cv);
      const m = +mSlider.value;
      if (+iSlider.value > m) iSlider.value = m;
      iSlider.max = m;
      const idxSample = +iSlider.value;
      mVal.textContent = m;
      iVal.textContent = idxSample;

      const rows = mode === '5x4' ? 5 : 64;
      const cols = mode === '5x4' ? 4 : 64;
      const perCh = rows * cols;
      const nx = perCh * 3;
      const pxIdx = selR * 4 + selC; // 5x4 中的下标 0..19
      const [R, G, B] = pixels[selR][selC];

      // 1. 左侧 5x4 彩色像素缩略图
      txt(ctx, mode === '5x4' ? '输入图像（5×4×3 示意）' : '输入图像（64×64×3 局部采样）', gridRect.x, 22, { size: 12.5, weight: 700 });
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 4; c++) {
          const [pr, pg, pb] = pixels[r][c];
          const x = gridRect.x + c * gridRect.cw;
          const y = gridRect.y + r * gridRect.ch;
          ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
          ctx.fillRect(x, y, gridRect.cw - 2, gridRect.ch - 2);
          if (r === selR && c === selC) {
            ctx.strokeStyle = C.ink;
            ctx.lineWidth = 2.6;
            ctx.strokeRect(x - 1, y - 1, gridRect.cw, gridRect.ch);
          }
        }
      }
      txt(ctx, `选中像素 (${selR},${selC}) = [${R}, ${G}, ${B}]`, gridRect.x, 244, { size: 11.5, font: F_MONO, fill: C.blue, weight: 600 });

      // 2. 中间 RGB 三通道卡片 -> 箭头
      const chX = 200;
      txt(ctx, '拆分为 R / G / B 三通道', chX, 22, { size: 12.5, weight: 700 });
      const chData = [
        { name: 'R 通道', val: R, col: '#dc2626', bg: '#fef2f2', y: 46, pos: pxIdx },
        { name: 'G 通道', val: G, col: '#059669', bg: '#ecfdf5', y: 110, pos: perCh + pxIdx },
        { name: 'B 通道', val: B, col: '#1d4ed8', bg: '#eff6ff', y: 174, pos: perCh * 2 + pxIdx }
      ];
      chData.forEach(ch => {
        rrect(ctx, chX, ch.y, 126, 52, 8);
        ctx.fillStyle = ch.bg; ctx.fill();
        ctx.strokeStyle = ch.col; ctx.lineWidth = 1.4; ctx.stroke();
        txt(ctx, `${ch.name} (${rows}×${cols})`, chX + 10, ch.y + 18, { size: 11.5, weight: 700, fill: ch.col });
        txt(ctx, `值=${ch.val} → x[${ch.pos}]`, chX + 10, ch.y + 37, { size: 11, font: F_MONO, fill: C.ink });
      });

      // 箭头到列向量 x^(i)
      const vecX = 368;
      ctx.strokeStyle = C.soft; ctx.lineWidth = 1.6;
      chData.forEach((ch, k) => {
        const sy = ch.y + 26, ey = 72 + k * 56;
        ctx.beginPath(); ctx.moveTo(chX + 128, sy); ctx.lineTo(vecX - 6, ey); ctx.stroke();
      });

      // 3. 单样本列向量 x^(i)
      txt(ctx, `列向量 x^(${idxSample})`, vecX + 26, 22, { size: 12.5, weight: 700, align: 'center', fill: C.blue });
      rrect(ctx, vecX, 44, 54, 184, 7);
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.strokeStyle = C.blue; ctx.lineWidth = 1.8; ctx.stroke();

      const segH = 184 / 3;
      const segCols = [['#fef2f2', '#dc2626', R], ['#ecfdf5', '#059669', G], ['#eff6ff', '#1d4ed8', B]];
      segCols.forEach(([bg, fg, val], k) => {
        const sy = 44 + k * segH;
        ctx.fillStyle = bg;
        ctx.fillRect(vecX + 2, sy + 2, 50, segH - 4);
        const hiY = sy + 6 + (pxIdx / 20) * (segH - 22);
        ctx.fillStyle = fg;
        ctx.fillRect(vecX + 5, hiY, 44, 14);
        txt(ctx, String(val), vecX + 27, hiY + 7.5, { size: 10.5, font: F_MONO, weight: 700, fill: '#fff', align: 'center' });
      });
      txt(ctx, `(${nx}, 1)`, vecX + 27, 244, { size: 11.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

      // 4. 右侧列堆叠样本矩阵 X (n_x, m) 与标签 Y (1, m)
      const matX = 468, matW = 266;
      txt(ctx, `按列堆叠训练集矩阵 X ∈ ℝ^(${nx}×${m})`, matX, 22, { size: 12.5, weight: 700 });
      rrect(ctx, matX, 44, matW, 134, 8);
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.5; ctx.stroke();

      const shownCols = Math.min(m, 10);
      const colW = (matW - 20) / shownCols;
      const activeCol = Math.min(shownCols - 1, Math.round((idxSample - 1) / Math.max(1, m - 1) * (shownCols - 1)));
      for (let k = 0; k < shownCols; k++) {
        const cx = matX + 10 + k * colW;
        const isAct = k === activeCol;
        rrect(ctx, cx + 2, 54, colW - 4, 114, 4);
        ctx.fillStyle = isAct ? C.blueSoft : '#f5f2eb';
        ctx.fill();
        ctx.strokeStyle = isAct ? C.blue : '#e2dcd0';
        ctx.lineWidth = isAct ? 1.8 : 1;
        ctx.stroke();
        const lbl = (m > 10 && k === shownCols - 2) ? '…' : (k === shownCols - 1 && m > 10 ? `x^(${m})` : `x^(${k + 1})`);
        txt(ctx, lbl, cx + colW / 2, 111, { size: 10, font: F_MONO, weight: isAct ? 700 : 500, fill: isAct ? C.blue : C.soft, align: 'center' });
      }
      // 标签矩阵 Y
      txt(ctx, `标签行矩阵 Y (1, ${m})`, matX, 196, { size: 11.5, font: F_MONO, weight: 600, fill: C.greenDark });
      rrect(ctx, matX, 208, matW, 28, 6);
      ctx.fillStyle = '#ecfdf5'; ctx.fill();
      ctx.strokeStyle = C.green; ctx.lineWidth = 1.4; ctx.stroke();
      for (let k = 0; k < shownCols; k++) {
        const cx = matX + 10 + k * colW;
        const yv = (k % 3 === 0) ? 0 : 1;
        const isAct = k === activeCol;
        txt(ctx, (m > 10 && k === shownCols - 2) ? '…' : String(yv), cx + colW / 2, 222, {
          size: 11.5, font: F_MONO, weight: isAct ? 700 : 500, fill: isAct ? C.blue : C.greenDark, align: 'center'
        });
      }

      cap.textContent = `像素 (${selR},${selC}) 的红/绿/蓝强度 [${R}, ${G}, ${B}] 依次落入列向量 x^(${idxSample}) 的索引 [${pxIdx}, ${perCh + pxIdx}, ${perCh * 2 + pxIdx}]；横向拼入第 ${idxSample} 列构成矩阵 X。`;
      setMetrics('tensor-metrics', [
        ['单样本维数 n_x', nx.toLocaleString(), 'blue'],
        ['X.shape', `(${nx}, ${m})`, 'blue'],
        ['Y.shape', `(1, ${m})`, 'green'],
        ['总元素量', (nx * m).toLocaleString(), 'amber']
      ]);
    }

    function pickPixel(e) {
      const rect = cv.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (+cv.dataset.lw / rect.width);
      const sy = (e.clientY - rect.top) * (+cv.dataset.lh / rect.height);
      const c = Math.floor((sx - gridRect.x) / gridRect.cw);
      const r = Math.floor((sy - gridRect.y) / gridRect.ch);
      if (r >= 0 && r < 5 && c >= 0 && c < 4) { selR = r; selC = c; draw(); }
    }
    cv.addEventListener('click', pickPixel);
    cv.addEventListener('mousemove', e => { if (e.buttons === 0) pickPixel(e); });
    mSlider.addEventListener('input', draw);
    iSlider.addEventListener('input', draw);
    document.getElementById('tensor-rand').addEventListener('click', () => { genPixels(); draw(); });
    modeTabs.forEach(btn => btn.addEventListener('click', () => {
      modeTabs.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.val;
      draw();
    }));
    draw();
  })();

  /* ==================== LAB 1B: Logistic Boundary + Sigmoid ==================== */
  (() => {
    const cvB = document.getElementById('cv-boundary');
    const cvS = document.getElementById('cv-sigmoid');
    const slW1 = document.getElementById('sig-w1'), slW2 = document.getElementById('sig-w2'), slB = document.getElementById('sig-b');
    const vW1 = document.getElementById('sig-w1-v'), vW2 = document.getElementById('sig-w2-v'), vB = document.getElementById('sig-b-v');
    const addBtn = document.getElementById('sig-add-mode');

    let addLabel = 1;
    const pts = [
      { x1: -1.7, x2: -1.2, y: 0 }, { x1: -1.3, x2: -0.4, y: 0 }, { x1: -0.9, x2: -1.5, y: 0 },
      { x1: -0.4, x2: -0.9, y: 0 }, { x1: -1.5, x2: 0.5, y: 0 }, { x1: -0.2, x2: -1.6, y: 0 },
      { x1: 1.5, x2: 1.4, y: 1 }, { x1: 1.1, x2: 0.7, y: 1 }, { x1: 0.5, x2: 1.5, y: 1 },
      { x1: 1.7, x2: -0.2, y: 1 }, { x1: 0.3, x2: 0.6, y: 1 }, { x1: 0.9, x2: 1.6, y: 1 }
    ];

    const pad = 34;
    const XMIN = -2.2, XMAX = 2.2, YMIN = -2.2, YMAX = 2.2;

    function draw() {
      const w1 = +slW1.value, w2 = +slW2.value, b = +slB.value;
      vW1.textContent = w1.toFixed(1); vW2.textContent = w2.toFixed(1); vB.textContent = b.toFixed(1);

      // ---- Left: 2D Decision Boundary & Shaded Probability Field ----
      const { ctx: g, w, h } = prepCanvas(cvB);
      const pw = w - pad * 2, ph = h - pad * 2;
      const toX = x => pad + (x - XMIN) / (XMAX - XMIN) * pw;
      const toY = y => pad + (YMAX - y) / (YMAX - YMIN) * ph;

      // 粗糙但平滑的概率背景网格（高帧率）
      const cell = 10;
      for (let gx = 0; gx < pw; gx += cell) {
        for (let gy = 0; gy < ph; gy += cell) {
          const x1 = XMIN + (gx + cell / 2) / pw * (XMAX - XMIN);
          const x2 = YMAX - (gy + cell / 2) / ph * (YMAX - YMIN);
          const p = sigmoid(w1 * x1 + w2 * x2 + b);
          const d = Math.abs(p - 0.5) * 2;
          g.fillStyle = p >= 0.5
            ? `rgba(29, 78, 216, ${(0.05 + d * 0.20).toFixed(3)})`
            : `rgba(220, 38, 38, ${(0.05 + d * 0.20).toFixed(3)})`;
          g.fillRect(pad + gx, pad + gy, cell, cell);
        }
      }

      // 坐标轴
      g.strokeStyle = C.border; g.lineWidth = 1;
      g.strokeRect(pad, pad, pw, ph);
      g.beginPath();
      g.moveTo(toX(0), pad); g.lineTo(toX(0), pad + ph);
      g.moveTo(pad, toY(0)); g.lineTo(pad + pw, toY(0));
      g.stroke();
      txt(g, 'x₁', pad + pw - 8, toY(0) - 10, { size: 11.5, font: F_MONO, fill: C.soft });
      txt(g, 'x₂', toX(0) + 10, pad + 10, { size: 11.5, font: F_MONO, fill: C.soft });

      // 决策边界线 w1*x1 + w2*x2 + b = 0
      g.save();
      g.beginPath(); g.rect(pad, pad, pw, ph); g.clip();
      g.strokeStyle = C.ink; g.lineWidth = 2.4;
      g.beginPath();
      if (Math.abs(w2) > 0.05) {
        g.moveTo(toX(XMIN), toY((-w1 * XMIN - b) / w2));
        g.lineTo(toX(XMAX), toY((-w1 * XMAX - b) / w2));
      } else if (Math.abs(w1) > 0.05) {
        const xv = -b / w1;
        g.moveTo(toX(xv), toY(YMIN));
        g.lineTo(toX(xv), toY(YMAX));
      }
      g.stroke();
      g.restore();

      // 样本点 + 统计
      let correct = 0, totalLoss = 0, meanGrad = 0;
      pts.forEach(pt => {
        const z = w1 * pt.x1 + w2 * pt.x2 + b;
        const a = clamp(sigmoid(z), 1e-6, 1 - 1e-6);
        const pred = a >= 0.5 ? 1 : 0;
        if (pred === pt.y) correct++;
        totalLoss += -(pt.y * Math.log(a) + (1 - pt.y) * Math.log(1 - a));
        meanGrad += a * (1 - a);

        const sx = toX(pt.x1), sy = toY(pt.x2);
        g.beginPath(); g.arc(sx, sy, 6.2, 0, Math.PI * 2);
        g.fillStyle = pt.y === 1 ? C.blue : C.red;
        g.fill();
        g.lineWidth = pred === pt.y ? 1.8 : 2.6;
        g.strokeStyle = pred === pt.y ? '#fff' : C.amber;
        g.stroke();
      });

      // ---- Right: Sigmoid Curve & Derivative ----
      const { ctx: s, w: sw, h: sh } = prepCanvas(cvS);
      const spw = sw - pad * 2, sph = sh - pad * 2;
      const ZMIN = -7.5, ZMAX = 7.5;
      const szX = z => pad + (clamp(z, ZMIN, ZMAX) - ZMIN) / (ZMAX - ZMIN) * spw;
      const szY = v => pad + (1 - v) * sph;

      // 网格
      s.strokeStyle = C.grid; s.lineWidth = 1;
      [0, 0.25, 0.5, 0.75, 1].forEach(yv => {
        s.beginPath(); s.moveTo(pad, szY(yv)); s.lineTo(pad + spw, szY(yv)); s.stroke();
        txt(s, yv.toFixed(2), pad - 6, szY(yv), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      s.strokeStyle = C.border;
      s.beginPath(); s.moveTo(szX(0), pad); s.lineTo(szX(0), pad + sph); s.stroke();
      s.strokeRect(pad, pad, spw, sph);
      txt(s, 'z = wᵀx + b', pad + spw / 2, sh - 10, { size: 11, font: F_MONO, fill: C.soft, align: 'center' });

      // 导数曲线 σ'(z)（放大 2 倍虚线便于读饱和区）
      s.save();
      s.strokeStyle = C.amber; s.lineWidth = 1.7; s.setLineDash([5, 4]);
      s.beginPath();
      for (let i = 0; i <= 120; i++) {
        const z = ZMIN + (ZMAX - ZMIN) * i / 120;
        const a = sigmoid(z), da = a * (1 - a);
        const x = szX(z), y = szY(da * 2);
        i ? s.lineTo(x, y) : s.moveTo(x, y);
      }
      s.stroke(); s.restore();

      // Sigmoid 曲线
      s.strokeStyle = C.blue; s.lineWidth = 2.6;
      s.beginPath();
      for (let i = 0; i <= 120; i++) {
        const z = ZMIN + (ZMAX - ZMIN) * i / 120;
        const x = szX(z), y = szY(sigmoid(z));
        i ? s.lineTo(x, y) : s.moveTo(x, y);
      }
      s.stroke();

      // 绘制每个样本在 Sigmoid 上的落点
      pts.forEach(pt => {
        const z = w1 * pt.x1 + w2 * pt.x2 + b;
        const a = sigmoid(z);
        s.beginPath(); s.arc(szX(z), szY(a), 5, 0, Math.PI * 2);
        s.fillStyle = pt.y === 1 ? C.blue : C.red;
        s.fill();
        s.strokeStyle = '#fff'; s.lineWidth = 1.4; s.stroke();
      });

      txt(s, 'σ(z)', pad + spw - 30, szY(0.92), { size: 11.5, font: F_MONO, weight: 700, fill: C.blue });
      txt(s, "2·σ'(z)", pad + spw / 2 + 16, szY(0.54), { size: 11, font: F_MONO, weight: 600, fill: C.amberDark });

      const acc = Math.round(correct / pts.length * 100);
      const J = totalLoss / pts.length;
      const mg = meanGrad / pts.length;
      setMetrics('sig-metrics', [
        ['分类准确率', `${correct}/${pts.length} (${acc}%)`, acc >= 90 ? 'green' : (acc >= 60 ? 'amber' : 'red')],
        ['交叉熵代价 J(w,b)', J.toFixed(3), J < 0.3 ? 'green' : (J < 0.8 ? 'amber' : 'red')],
        ['平均导数 σ\'(z)', mg.toFixed(4), mg < 0.03 ? 'amber' : 'blue'],
        ['样本总数 m', String(pts.length), '']
      ]);
    }

    cvB.addEventListener('click', e => {
      const r = cvB.getBoundingClientRect();
      const sx = (e.clientX - r.left) * (+cvB.dataset.lw / r.width);
      const sy = (e.clientY - r.top) * (+cvB.dataset.lh / r.height);
      const pw = +cvB.dataset.lw - pad * 2, ph = +cvB.dataset.lh - pad * 2;
      if (sx >= pad && sx <= pad + pw && sy >= pad && sy <= pad + ph) {
        const x1 = XMIN + (sx - pad) / pw * (XMAX - XMIN);
        const x2 = YMAX - (sy - pad) / ph * (YMAX - YMIN);
        pts.push({ x1, x2, y: addLabel });
        draw();
      }
    });
    [slW1, slW2, slB].forEach(el => el.addEventListener('input', draw));
    document.getElementById('sig-p-good').addEventListener('click', () => { slW1.value = 1.8; slW2.value = 1.5; slB.value = -0.2; draw(); });
    document.getElementById('sig-p-flip').addEventListener('click', () => { slW1.value = -1.6; slW2.value = -1.4; slB.value = 0.2; draw(); });
    document.getElementById('sig-p-sat').addEventListener('click', () => { slW1.value = 4.8; slW2.value = 4.6; slB.value = -0.4; draw(); });
    addBtn.addEventListener('click', () => {
      addLabel = addLabel === 1 ? 0 : 1;
      addBtn.textContent = addLabel === 1 ? '点击加点：正类 y=1' : '点击加点：负类 y=0';
    });
    draw();
  })();

  /* ==================== LAB 2: Non-Convex MSE vs Convex Cross-Entropy ==================== */
  (() => {
    const cvL = document.getElementById('cv-loss-cmp');
    const cvB = document.getElementById('cv-convex-bowl');
    const slYhat = document.getElementById('loss-yhat');
    const vYhat = document.getElementById('loss-yhat-v');
    const yTabs = document.querySelectorAll('#loss-y-tabs .lab-tab');

    let yTrue = 1;
    // 真实 4 样本 1D 逻辑回归数据集（b = -0.2），用于对比真实 MSE 与交叉熵的代价曲面
    const ds = [[-1.6, 0], [-0.5, 0], [0.9, 1], [1.7, 1]];
    const bFix = -0.2;
    const evalCE = w => ds.reduce((s, [x, y]) => {
      const a = clamp(sigmoid(w * x + bFix), 1e-7, 1 - 1e-7);
      return s - (y * Math.log(a) + (1 - y) * Math.log(1 - a));
    }, 0) / ds.length;
    const gradCE = w => ds.reduce((s, [x, y]) => s + (sigmoid(w * x + bFix) - y) * x, 0) / ds.length;

    const evalMSE = w => ds.reduce((s, [x, y]) => {
      const a = sigmoid(w * x + bFix);
      return s + 0.5 * (a - y) * (a - y);
    }, 0) / ds.length;
    const gradMSE = w => ds.reduce((s, [x, y]) => {
      const a = sigmoid(w * x + bFix);
      return s + (a - y) * a * (1 - a) * x;
    }, 0) / ds.length;

    let wCE = -3.8, wMSE = -3.8, steps = 0, timer = null;
    let histCE = [wCE], histMSE = [wMSE];

    function draw() {
      const yh = +slYhat.value;
      vYhat.textContent = yh.toFixed(2);
      const pad = 38;

      // ---- Left: Single-sample Loss ----
      const { ctx: g, w, h } = prepCanvas(cvL);
      const pw = w - pad * 2, ph = h - pad * 2;
      const YMAX = 4.2;
      const sx = p => pad + p * pw;
      const sy = v => pad + (1 - clamp(v, 0, YMAX) / YMAX) * ph;

      g.strokeStyle = C.grid; g.lineWidth = 1;
      [0, 1, 2, 3, 4].forEach(v => {
        g.beginPath(); g.moveTo(pad, sy(v)); g.lineTo(pad + pw, sy(v)); g.stroke();
        txt(g, String(v), pad - 6, sy(v), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      g.strokeStyle = C.border; g.strokeRect(pad, pad, pw, ph);
      txt(g, '预测概率 ŷ', pad + pw / 2, h - 10, { size: 11, font: F_MONO, fill: C.soft, align: 'center' });

      // Cross-Entropy curve
      g.strokeStyle = C.blue; g.lineWidth = 2.6; g.beginPath();
      for (let i = 1; i <= 99; i++) {
        const p = i / 100;
        const lv = yTrue === 1 ? -Math.log(p) : -Math.log(1 - p);
        i === 1 ? g.moveTo(sx(p), sy(lv)) : g.lineTo(sx(p), sy(lv));
      }
      g.stroke();

      // MSE curve (scaled ×4 dashed reference + true 0.5*(p-y)^2)
      g.strokeStyle = C.red; g.lineWidth = 2.4; g.beginPath();
      for (let i = 1; i <= 99; i++) {
        const p = i / 100;
        const mv = 0.5 * (p - yTrue) * (p - yTrue);
        i === 1 ? g.moveTo(sx(p), sy(mv)) : g.lineTo(sx(p), sy(mv));
      }
      g.stroke();

      // Probe vertical line
      const ceNow = yTrue === 1 ? -Math.log(yh) : -Math.log(1 - yh);
      const mseNow = 0.5 * (yh - yTrue) * (yh - yTrue);
      g.save(); g.strokeStyle = C.amber; g.setLineDash([4, 3]); g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(sx(yh), pad); g.lineTo(sx(yh), pad + ph); g.stroke(); g.restore();

      g.fillStyle = C.blue; g.beginPath(); g.arc(sx(yh), sy(ceNow), 5.5, 0, 7); g.fill();
      g.fillStyle = C.red; g.beginPath(); g.arc(sx(yh), sy(mseNow), 5.5, 0, 7); g.fill();
      txt(g, '交叉熵', pad + 10, pad + 14, { size: 11.5, weight: 700, fill: C.blue });
      txt(g, 'MSE ½(ŷ-y)²', pad + 66, pad + 14, { size: 11.5, weight: 700, fill: C.red });

      // ---- Right: 1D Cost Bowl (Normalized to share visual space clearly) ----
      const { ctx: c, w: cw2, h: ch2 } = prepCanvas(cvB);
      const pw2 = cw2 - pad * 2, ph2 = ch2 - pad * 2;
      const WMIN = -5, WMAX = 5;
      const wx = wv => pad + (clamp(wv, WMIN, WMAX) - WMIN) / (WMAX - WMIN) * pw2;
      const wy = (v, vmax) => pad + (1 - clamp(v, 0, vmax) / vmax) * ph2;

      c.strokeStyle = C.grid; c.lineWidth = 1;
      for (let t = -4; t <= 4; t += 2) {
        c.beginPath(); c.moveTo(wx(t), pad); c.lineTo(wx(t), pad + ph2); c.stroke();
        txt(c, String(t), wx(t), ch2 - 12, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
      }
      c.strokeStyle = C.border; c.strokeRect(pad, pad, pw2, ph2);

      // Cross-Entropy curve (vmax = 5.5)
      const CE_MAX = 5.5;
      c.strokeStyle = C.blue; c.lineWidth = 2.6; c.beginPath();
      for (let i = 0; i <= 120; i++) {
        const wv = WMIN + (WMAX - WMIN) * i / 120;
        const y = wy(evalCE(wv), CE_MAX);
        i ? c.lineTo(wx(wv), y) : c.moveTo(wx(wv), y);
      }
      c.stroke();

      // MSE curve (vmax = 0.65 so its flat plateau is crystal clear)
      const MSE_MAX = 0.65;
      c.strokeStyle = C.red; c.lineWidth = 2.4; c.beginPath();
      for (let i = 0; i <= 120; i++) {
        const wv = WMIN + (WMAX - WMIN) * i / 120;
        const y = wy(evalMSE(wv), MSE_MAX);
        i ? c.lineTo(wx(wv), y) : c.moveTo(wx(wv), y);
      }
      c.stroke();

      // Trails & Balls
      histCE.forEach((wv, i) => {
        c.fillStyle = `rgba(29,78,216,${0.25 + 0.75 * i / histCE.length})`;
        c.beginPath(); c.arc(wx(wv), wy(evalCE(wv), CE_MAX), i === histCE.length - 1 ? 6.5 : 3, 0, 7); c.fill();
      });
      histMSE.forEach((wv, i) => {
        c.fillStyle = `rgba(220,38,38,${0.3 + 0.7 * i / histMSE.length})`;
        c.beginPath(); c.arc(wx(wv), wy(evalMSE(wv), MSE_MAX), i === histMSE.length - 1 ? 6.5 : 3, 0, 7); c.fill();
      });

      txt(c, '交叉熵 J(w)（严格凸）', pad + 8, pad + 14, { size: 11, weight: 700, fill: C.blue });
      txt(c, 'MSE 曲面（左侧平坦卡死）', pad + 8, pad + 30, { size: 11, weight: 700, fill: C.red });
      txt(c, `迭代步数: ${steps}`, pad + pw2 - 8, pad + 14, { size: 11, font: F_MONO, fill: C.soft, align: 'right' });

      const gce = gradCE(wCE), gmse = gradMSE(wMSE);
      setMetrics('convex-metrics', [
        ['单样本交叉熵损失', ceNow.toFixed(3), 'blue'],
        ['单样本 MSE 损失', mseNow.toFixed(3), 'red'],
        ['交叉熵球位置 / 梯度', `w=${wCE.toFixed(2)} (g=${gce.toFixed(2)})`, 'blue'],
        ['MSE 球位置 / 梯度', `w=${wMSE.toFixed(2)} (g=${gmse.toFixed(4)})`, Math.abs(gmse) < 0.02 ? 'red' : 'amber']
      ]);
    }

    function stepBoth() {
      const alpha = 0.65;
      wCE = clamp(wCE - alpha * gradCE(wCE), -4.9, 4.9);
      wMSE = clamp(wMSE - alpha * gradMSE(wMSE), -4.9, 4.9);
      steps++;
      histCE.push(wCE); histMSE.push(wMSE);
      if (histCE.length > 35) { histCE.shift(); histMSE.shift(); }
      draw();
    }

    function startRoll(w0) {
      if (timer) clearInterval(timer);
      wCE = w0; wMSE = w0; steps = 0; histCE = [w0]; histMSE = [w0];
      draw();
      let left = 24;
      timer = setInterval(() => {
        stepBoth();
        if (--left <= 0) { clearInterval(timer); timer = null; }
      }, 110);
    }

    cvB.addEventListener('click', e => {
      const r = cvB.getBoundingClientRect();
      const sx = (e.clientX - r.left) * (+cvB.dataset.lw / r.width);
      const pw2 = +cvB.dataset.lw - 76;
      const w0 = clamp(-5 + (sx - 38) / pw2 * 10, -4.6, 4.6);
      startRoll(w0);
    });
    slYhat.addEventListener('input', draw);
    yTabs.forEach(b => b.addEventListener('click', () => {
      yTabs.forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      yTrue = +b.dataset.y;
      draw();
    }));
    document.getElementById('convex-drop').addEventListener('click', () => startRoll(-3.8));
    document.getElementById('convex-step').addEventListener('click', () => { if (timer) { clearInterval(timer); timer = null; } stepBoth(); });
    draw();
  })();

  /* ==================== LAB 3: Gradient Descent + Derivatives Microscope ==================== */
  (() => {
    const cvGD = document.getElementById('cv-gd');
    const cvD = document.getElementById('cv-deriv');
    const slAlpha = document.getElementById('gd-alpha');
    const vAlpha = document.getElementById('gd-alpha-v');
    const playBtn = document.getElementById('gd-play');

    const WSTAR = 1.5;
    const Jfn = w => (w - WSTAR) * (w - WSTAR) + 0.4;
    const dJfn = w => 2 * (w - WSTAR);
    let wCur = -1.6, hist = [wCur], playing = null;

    function drawGD() {
      const alpha = +slAlpha.value;
      vAlpha.textContent = alpha.toFixed(2);
      const { ctx, w, h } = prepCanvas(cvGD);
      const pad = 42, pw = w - pad * 2, ph = h - pad * 2;
      const XMIN = -3.2, XMAX = 6.2, YMIN = 0, YMAX = 16;
      const sx = x => pad + (clamp(x, XMIN, XMAX) - XMIN) / (XMAX - XMIN) * pw;
      const sy = y => pad + (1 - clamp(y, YMIN, YMAX) / YMAX) * ph;

      // 网格与最优线
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      for (let v = 0; v <= 16; v += 4) {
        ctx.beginPath(); ctx.moveTo(pad, sy(v)); ctx.lineTo(pad + pw, sy(v)); ctx.stroke();
        txt(ctx, String(v), pad - 8, sy(v), { size: 10.5, font: F_MONO, fill: C.soft, align: 'right' });
      }
      for (let x = -3; x <= 6; x++) {
        ctx.beginPath(); ctx.moveTo(sx(x), pad); ctx.lineTo(sx(x), pad + ph); ctx.stroke();
        txt(ctx, String(x), sx(x), h - 16, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });
      }
      ctx.save(); ctx.strokeStyle = C.green; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx(WSTAR), pad); ctx.lineTo(sx(WSTAR), pad + ph); ctx.stroke(); ctx.restore();
      txt(ctx, '全局最优 w* = 1.5', sx(WSTAR) + 6, pad + 14, { size: 11.5, font: F_MONO, weight: 700, fill: C.greenDark });

      // 抛物线 J(w)
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.6; ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const x = XMIN + (XMAX - XMIN) * i / 180;
        const y = Jfn(x);
        if (y <= YMAX + 1) i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y));
      }
      ctx.stroke();

      // 跳跃折线轨迹
      ctx.strokeStyle = C.amber; ctx.lineWidth = 1.8;
      ctx.beginPath();
      hist.forEach((wv, i) => {
        const px = sx(wv), py = sy(Jfn(wv));
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      });
      ctx.stroke();

      hist.forEach((wv, i) => {
        const isLast = i === hist.length - 1;
        ctx.beginPath(); ctx.arc(sx(wv), sy(Jfn(wv)), isLast ? 6.8 : 3.5, 0, 7);
        ctx.fillStyle = isLast ? C.red : C.amber;
        ctx.fill();
        if (isLast) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
      });

      // 当前点切线与方向箭头
      const dw = dJfn(wCur);
      const jNow = Jfn(wCur);
      if (Math.abs(wCur) < 5.8 && jNow < YMAX) {
        const x0 = wCur - 0.8, x1 = wCur + 0.8;
        ctx.save(); ctx.strokeStyle = C.red; ctx.lineWidth = 1.6; ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(sx(x0), sy(jNow + dw * (x0 - wCur)));
        ctx.lineTo(sx(x1), sy(jNow + dw * (x1 - wCur)));
        ctx.stroke(); ctx.restore();
      }

      const stepDelta = -alpha * dw;
      let status = '稳健收敛', sCls = 'green';
      if (alpha > 1.0) { status = '步长过大 · 发散爆炸！'; sCls = 'red'; }
      else if (alpha > 0.55) { status = '跨越谷底 · 左右震荡'; sCls = 'amber'; }
      else if (alpha < 0.08) { status = '学习率偏小 · 爬行缓慢'; sCls = 'amber'; }
      else if (Math.abs(wCur - WSTAR) < 0.01) { status = '已收敛至碗底 ✓'; sCls = 'green'; }

      setMetrics('gd-metrics', [
        ['迭代步数 t', String(hist.length - 1), 'blue'],
        ['当前参数 w_t', wCur.toFixed(4), 'blue'],
        ['导数 dJ/dw', dw.toFixed(3), dw > 0 ? 'amber' : 'green'],
        ['下一步更新 −α·dw', (stepDelta >= 0 ? '+' : '') + stepDelta.toFixed(3), ''],
        ['当前动力学状态', status, sCls]
      ]);
    }

    function stepGD() {
      const alpha = +slAlpha.value;
      const next = wCur - alpha * dJfn(wCur);
      wCur = clamp(next, -12, 15);
      hist.push(wCur);
      if (hist.length > 40) hist.shift();
      drawGD();
      if (Math.abs(wCur) > 10 || Math.abs(wCur - WSTAR) < 0.002) stopPlay();
    }
    function stopPlay() {
      if (playing) { clearInterval(playing); playing = null; playBtn.textContent = '连续运行'; }
    }

    cvGD.addEventListener('click', e => {
      stopPlay();
      const r = cvGD.getBoundingClientRect();
      const sx = (e.clientX - r.left) * (+cvGD.dataset.lw / r.width);
      wCur = clamp(-3.2 + (sx - 42) / (+cvGD.dataset.lw - 84) * 9.4, -2.9, 5.9);
      hist = [wCur];
      drawGD();
    });
    slAlpha.addEventListener('input', drawGD);
    document.getElementById('gd-step').addEventListener('click', () => { stopPlay(); stepGD(); });
    document.getElementById('gd-reset').addEventListener('click', () => { stopPlay(); wCur = -1.6; hist = [wCur]; drawGD(); });
    playBtn.addEventListener('click', () => {
      if (playing) { stopPlay(); return; }
      playBtn.textContent = '暂停';
      playing = setInterval(stepGD, 240);
    });
    document.querySelectorAll('[data-gda]').forEach(b => b.addEventListener('click', () => {
      stopPlay();
      slAlpha.value = b.dataset.gda;
      wCur = -1.6; hist = [wCur];
      drawGD();
    }));

    // ---- Tab B: 4 Derivative Examples ----
    const FNS = {
      lin: { name: 'f(a) = 3a', f: a => 3 * a, df: () => 3, ymax: 18 },
      sq: { name: 'f(a) = a²', f: a => a * a, df: a => 2 * a, ymax: 28 },
      cube: { name: 'f(a) = a³', f: a => a * a * a, df: a => 3 * a * a, ymax: 130 },
      ln: { name: 'f(a) = ln(a)', f: a => Math.log(a), df: a => 1 / a, ymax: 2.2 }
    };
    let curFn = 'lin';
    const slA = document.getElementById('deriv-a'), vA = document.getElementById('deriv-a-v');

    function drawDeriv() {
      const a = +slA.value;
      vA.textContent = a.toFixed(1);
      const spec = FNS[curFn];
      const { ctx, w, h } = prepCanvas(cvD);
      const pad = 42, pw = w - pad * 2, ph = h - pad * 2;
      const XMIN = 0.2, XMAX = 5.4, YMIN = curFn === 'ln' ? -1.2 : 0, YMAX = spec.ymax;
      const sx = x => pad + (x - XMIN) / (XMAX - XMIN) * pw;
      const sy = y => pad + (1 - clamp(y, YMIN, YMAX) / (YMAX - YMIN) + YMIN / (YMAX - YMIN)) * ph;
      const toY = y => pad + (YMAX - clamp(y, YMIN, YMAX)) / (YMAX - YMIN) * ph;

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      for (let x = 1; x <= 5; x++) {
        ctx.beginPath(); ctx.moveTo(sx(x), pad); ctx.lineTo(sx(x), pad + ph); ctx.stroke();
        txt(ctx, `a=${x}`, sx(x), h - 16, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });
      }
      ctx.strokeStyle = C.border; ctx.strokeRect(pad, pad, pw, ph);

      // Curve
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.6; ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const x = XMIN + (XMAX - XMIN) * i / 140;
        const y = spec.f(x);
        i ? ctx.lineTo(sx(x), toY(y)) : ctx.moveTo(sx(x), toY(y));
      }
      ctx.stroke();

      // Tangent & Green Slope Triangle
      const fa = spec.f(a), slope = spec.df(a);
      const dxVis = 0.7;
      const px0 = sx(a), py0 = toY(fa);
      const px1 = sx(Math.min(XMAX, a + dxVis)), py1 = toY(fa + slope * (Math.min(XMAX, a + dxVis) - a));

      ctx.fillStyle = C.greenSoft;
      ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(px1, py0); ctx.lineTo(px1, py1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.green; ctx.lineWidth = 2; ctx.stroke();

      ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(px0, py0, 6, 0, 7); ctx.fill();
      txt(ctx, `${spec.name}   在 a=${a.toFixed(1)} 处切线斜率 = ${slope.toFixed(3)}`, pad + 12, pad + 16, {
        size: 12.5, font: F_MONO, weight: 700, fill: C.ink
      });

      const eps = 0.001;
      const faEps = spec.f(a + eps);
      const numSlope = (faEps - fa) / eps;
      setMetrics('deriv-metrics', [
        [`f(${a.toFixed(1)})`, fa.toFixed(5), 'blue'],
        [`f(${(a + eps).toFixed(3)})`, faEps.toFixed(5), 'blue'],
        ['微扰比值 Δf / 0.001', numSlope.toFixed(4), 'amber'],
        ['解析导数 f\'(a)', slope.toFixed(4), 'green']
      ]);
    }

    // Tabs switching
    const gdTabs = document.querySelectorAll('#gd-tabs .lab-tab');
    gdTabs.forEach(b => b.addEventListener('click', () => {
      gdTabs.forEach(x => x.classList.remove('active')); b.classList.add('active');
      const isGD = b.dataset.tab === 'gd';
      document.getElementById('gd-pane-gd').style.display = isGD ? '' : 'none';
      document.getElementById('gd-pane-deriv').style.display = isGD ? 'none' : '';
      if (!isGD) { stopPlay(); drawDeriv(); } else drawGD();
    }));
    document.querySelectorAll('#deriv-fn-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#deriv-fn-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); curFn = b.dataset.fn; drawDeriv();
    }));
    slA.addEventListener('input', drawDeriv);
    document.querySelectorAll('[data-da]').forEach(b => b.addEventListener('click', () => { slA.value = b.dataset.da; drawDeriv(); }));

    drawGD();
  })();

  /* ==================== LAB 4: Interactive SVG Computation Graph ==================== */
  (() => {
    const svg = document.getElementById('svg-cg');
    const stepLbl = document.getElementById('cg-step-label');
    const cap = document.getElementById('cg-formula-cap');
    const bumpOut = document.getElementById('cg-bump-out');

    let mode = 'abc'; // 'abc' | 'lr'
    let step = 6;     // 默认完整展示全部前后向，同时允许随时重置/逐步步进
    let lrY = 1;

    const getABC = () => {
      const a = +document.getElementById('cg-a').value;
      const b = +document.getElementById('cg-b').value;
      const c = +document.getElementById('cg-c').value;
      document.getElementById('cg-a-v').textContent = a;
      document.getElementById('cg-b-v').textContent = b;
      document.getElementById('cg-c-v').textContent = c;
      const u = b * c, v = a + u, J = 3 * v;
      const dv = 3, da = dv * 1, du = dv * 1, db = du * c, dc = du * b;
      return { a, b, c, u, v, J, dv, da, du, db, dc };
    };

    const getLR = () => {
      const x1 = +document.getElementById('lr-x1').value;
      const w1 = +document.getElementById('lr-w1').value;
      const x2 = +document.getElementById('lr-x2').value;
      const w2 = +document.getElementById('lr-w2').value;
      const b = +document.getElementById('lr-b').value;
      document.getElementById('lr-x1-v').textContent = x1.toFixed(1);
      document.getElementById('lr-w1-v').textContent = w1.toFixed(1);
      document.getElementById('lr-x2-v').textContent = x2.toFixed(1);
      document.getElementById('lr-w2-v').textContent = w2.toFixed(1);
      document.getElementById('lr-b-v').textContent = b.toFixed(1);
      const z = w1 * x1 + w2 * x2 + b;
      const a = clamp(sigmoid(z), 1e-6, 1 - 1e-6);
      const L = -(lrY * Math.log(a) + (1 - lrY) * Math.log(1 - a));
      const da = -(lrY / a) + (1 - lrY) / (1 - a);
      const dadz = a * (1 - a);
      const dz = a - lrY;
      const dw1 = x1 * dz, dw2 = x2 * dz, db = dz;
      return { x1, w1, x2, w2, b, y: lrY, z, a, L, da, dadz, dz, dw1, dw2, db };
    };

    function renderSVG() {
      const maxStep = 6;
      step = clamp(step, 0, maxStep);
      const ns = 'http://www.w3.org/2000/svg';
      const el = (tag, attrs = {}, text = '') => {
        const n = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        if (text) n.textContent = text;
        return n;
      };
      svg.innerHTML = '';

      // Arrow markers
      const defs = el('defs');
      [['arr-f', C.blue], ['arr-b', C.red], ['arr-dim', '#cbd5e1']].forEach(([id, col]) => {
        const m = el('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' });
        m.append(el('path', { d: 'M0,1 L9,5 L0,9 z', fill: col }));
        defs.append(m);
      });
      svg.append(defs);

      const drawNode = (x, y, w, h, title, fwdTxt, bwdTxt, state) => {
        const g = el('g');
        const bd = state === 'bwd' ? C.red : state === 'fwd' ? C.blue : '#cbd5e1';
        const bg = state === 'bwd' ? '#fff5f5' : state === 'fwd' ? '#f0f6ff' : '#ffffff';
        g.append(el('rect', { x, y, width: w, height: h, rx: 10, fill: bg, stroke: bd, 'stroke-width': state === 'idle' ? 1.3 : 2.2 }));
        g.append(el('text', { x: x + w / 2, y: y + 22, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 13, 'font-weight': 700, fill: C.ink }, title));
        if (fwdTxt) {
          g.append(el('text', { x: x + w / 2, y: y + 43, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 12.5, 'font-weight': 700, fill: C.blue }, fwdTxt));
        }
        if (bwdTxt) {
          g.append(el('rect', { x: x + 6, y: y + h + 6, width: w - 12, height: 24, rx: 6, fill: '#fef2f2', stroke: '#fecaca', 'stroke-width': 1.2 }));
          g.append(el('text', { x: x + w / 2, y: y + h + 22, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 11.5, 'font-weight': 700, fill: C.red }, bwdTxt));
        }
        svg.append(g);
      };

      const drawEdge = (x1, y1, x2, y2, activeFwd, activeBwd) => {
        svg.append(el('line', {
          x1, y1, x2, y2,
          stroke: activeFwd ? C.blue : '#d6cfc2',
          'stroke-width': activeFwd ? 2.4 : 1.4,
          'marker-end': `url(#${activeFwd ? 'arr-f' : 'arr-dim'})`
        }));
        if (activeBwd) {
          svg.append(el('line', {
            x1: x2, y1: y2 + 12, x2: x1, y2: y1 + 12,
            stroke: C.red, 'stroke-width': 2.2, 'stroke-dasharray': '5 3',
            'marker-end': 'url(#arr-b)'
          }));
        }
      };

      if (mode === 'abc') {
        const d = getABC();
        const captions = [
          `Step 0/6 · 准备输入：a=${d.a}, b=${d.b}, c=${d.c}。点击“下一步”沿蓝色箭头前向求值。`,
          `Step 1/6 · 前向传播①：u = b × c = ${d.b} × ${d.c} = ${d.u}`,
          `Step 2/6 · 前向传播②：v = a + u = ${d.a} + ${d.u} = ${d.v}`,
          `Step 3/6 · 前向传播③：J = 3v = 3 × ${d.v} = ${d.J}（前向完毕，下面从右向左反向求导！）`,
          `Step 4/6 · 反向传播①：dv = dJ/dv = 3（v 增 0.001，J 增 0.003）`,
          `Step 5/6 · 反向传播②：da = dv·(dv/da) = ${d.dv}×1 = ${d.da}；du = dv·(dv/du) = ${d.dv}×1 = ${d.du}`,
          `Step 6/6 · 反向传播③：db = du·c = ${d.du}×${d.c} = ${d.db}；dc = du·b = ${d.du}×${d.b} = ${d.dc}（全部梯度计算完毕！）`
        ];
        stepLbl.textContent = `步骤 ${step} / 6 · ${step <= 3 ? '前向传播 →' : '← 反向传播'}`;
        cap.textContent = captions[step];

        // Edges
        drawEdge(134, 72, 376, 130, step >= 2, step >= 5);   // a -> v
        drawEdge(134, 152, 206, 184, step >= 1, step >= 6);  // b -> u
        drawEdge(134, 232, 206, 204, step >= 1, step >= 6);  // c -> u
        drawEdge(326, 194, 376, 154, step >= 2, step >= 5);  // u -> v
        drawEdge(496, 142, 578, 142, step >= 3, step >= 4);  // v -> J

        // Nodes
        drawNode(24, 44, 108, 56, '输入 a', `a = ${d.a}`, step >= 5 ? `da = ${d.da}` : '', step >= 5 ? 'bwd' : 'fwd');
        drawNode(24, 124, 108, 56, '输入 b', `b = ${d.b}`, step >= 6 ? `db = ${d.db}` : '', step >= 6 ? 'bwd' : 'fwd');
        drawNode(24, 204, 108, 56, '输入 c', `c = ${d.c}`, step >= 6 ? `dc = ${d.dc}` : '', step >= 6 ? 'bwd' : 'fwd');

        drawNode(210, 166, 114, 56, 'u = b · c', step >= 1 ? `u = ${d.u}` : '待计算', step >= 5 ? `du = ${d.du}` : '',
          step >= 5 ? 'bwd' : step >= 1 ? 'fwd' : 'idle');
        drawNode(380, 114, 114, 56, 'v = a + u', step >= 2 ? `v = ${d.v}` : '待计算', step >= 4 ? `dv = ${d.dv}` : '',
          step >= 4 ? 'bwd' : step >= 2 ? 'fwd' : 'idle');
        drawNode(582, 114, 168, 56, '输出 J = 3v', step >= 3 ? `J = ${d.J}` : '待计算', step >= 4 ? 'dJ/dJ = 1' : '',
          step >= 4 ? 'bwd' : step >= 3 ? 'fwd' : 'idle');
      } else {
        const d = getLR();
        const captions = [
          `Step 0/6 · 准备单样本输入：x=[${d.x1},${d.x2}], w=[${d.w1},${d.w2}], b=${d.b}, 真实标签 y=${d.y}。`,
          `Step 1/6 · 前向①：z = w₁x₁ + w₂x₂ + b = ${d.z.toFixed(3)}`,
          `Step 2/6 · 前向②：a = σ(z) = 1/(1+e^-z) = ${d.a.toFixed(4)}`,
          `Step 3/6 · 前向③：L(a, y=${d.y}) = ${d.L.toFixed(4)}`,
          `Step 4/6 · 反向①：da = -y/a + (1-y)/(1-a) = ${d.da.toFixed(4)}`,
          `Step 5/6 · 反向②（神奇约分）：dz = da × a(1-a) = (${d.da.toFixed(3)}) × (${d.dadz.toFixed(4)}) = ${(d.da * d.dadz).toFixed(4)} ≡ a - y = ${d.dz.toFixed(4)}`,
          `Step 6/6 · 反向③：dw₁ = x₁·dz = ${d.dw1.toFixed(4)}，dw₂ = x₂·dz = ${d.dw2.toFixed(4)}，db = dz = ${d.db.toFixed(4)}`
        ];
        stepLbl.textContent = `步骤 ${step} / 6 · ${step <= 3 ? '前向传播 →' : '← 反向传播'}`;
        cap.textContent = captions[step];

        drawEdge(150, 72, 206, 130, step >= 1, step >= 6);
        drawEdge(150, 152, 206, 148, step >= 1, step >= 6);
        drawEdge(150, 232, 206, 166, step >= 1, step >= 6);
        drawEdge(354, 146, 404, 146, step >= 2, step >= 5);
        drawEdge(546, 146, 594, 146, step >= 3, step >= 4);

        drawNode(18, 44, 130, 56, `w₁=${d.w1}, x₁=${d.x1}`, `w₁x₁=${(d.w1 * d.x1).toFixed(2)}`, step >= 6 ? `dw₁=${d.dw1.toFixed(3)}` : '', step >= 6 ? 'bwd' : 'fwd');
        drawNode(18, 124, 130, 56, `w₂=${d.w2}, x₂=${d.x2}`, `w₂x₂=${(d.w2 * d.x2).toFixed(2)}`, step >= 6 ? `dw₂=${d.dw2.toFixed(3)}` : '', step >= 6 ? 'bwd' : 'fwd');
        drawNode(18, 204, 130, 56, `偏置 b=${d.b}`, `标签 y=${d.y}`, step >= 6 ? `db=${d.db.toFixed(3)}` : '', step >= 6 ? 'bwd' : 'fwd');

        drawNode(210, 118, 142, 56, 'z = wᵀx + b', step >= 1 ? `z = ${d.z.toFixed(3)}` : '待计算', step >= 5 ? `dz = ${d.dz.toFixed(4)}` : '',
          step >= 5 ? 'bwd' : step >= 1 ? 'fwd' : 'idle');
        drawNode(408, 118, 136, 56, 'a = σ(z)', step >= 2 ? `a = ${d.a.toFixed(4)}` : '待计算', step >= 4 ? `da = ${d.da.toFixed(3)}` : '',
          step >= 4 ? 'bwd' : step >= 2 ? 'fwd' : 'idle');
        drawNode(598, 118, 164, 56, `L(a, y=${d.y})`, step >= 3 ? `L = ${d.L.toFixed(4)}` : '待计算', step >= 4 ? 'dL/dL = 1' : '',
          step >= 4 ? 'bwd' : step >= 3 ? 'fwd' : 'idle');
      }
    }

    document.querySelectorAll('#cg-mode-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#cg-mode-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      mode = b.dataset.mode;
      document.getElementById('cg-params-abc').style.display = mode === 'abc' ? '' : 'none';
      document.getElementById('cg-params-lr').style.display = mode === 'lr' ? '' : 'none';
      bumpOut.style.display = 'none';
      step = 6;
      renderSVG();
    }));

    ['cg-a', 'cg-b', 'cg-c', 'lr-x1', 'lr-w1', 'lr-x2', 'lr-w2', 'lr-b'].forEach(id => {
      document.getElementById(id).addEventListener('input', () => { bumpOut.style.display = 'none'; renderSVG(); });
    });
    document.getElementById('lr-y-toggle').addEventListener('click', e => {
      lrY = lrY === 1 ? 0 : 1;
      e.target.textContent = `真实标签 y = ${lrY}`;
      renderSVG();
    });
    document.getElementById('cg-prev').addEventListener('click', () => { step--; renderSVG(); });
    document.getElementById('cg-next').addEventListener('click', () => { step++; renderSVG(); });
    document.getElementById('cg-all').addEventListener('click', () => { step = 6; renderSVG(); });
    document.getElementById('cg-reset').addEventListener('click', () => { step = 0; bumpOut.style.display = 'none'; renderSVG(); });
    document.getElementById('cg-bump').addEventListener('click', () => {
      const d = getABC();
      const eps = 0.001;
      const u2 = (d.b + eps) * d.c, v2 = d.a + u2, J2 = 3 * v2;
      bumpOut.style.display = 'block';
      bumpOut.innerHTML = `<div class="callout-title">数值微扰验证（b 从 ${d.b} 轻推至 ${(d.b + eps).toFixed(3)}）</div>
        <p>前向重算：u = ${d.u} → <strong>${u2.toFixed(4)}</strong>，v = ${d.v} → <strong>${v2.toFixed(4)}</strong>，J = ${d.J} → <strong>${J2.toFixed(4)}</strong>。<br>
        比值 <code>(J' − J) / 0.001 = ${((J2 - d.J) / eps).toFixed(3)}</code>，与链式法则反向算出的 <code>db = du · c = ${d.db}</code> <strong>分毫不差</strong>！</p>`;
    });
    renderSVG();
  })();

  /* ==================== LAB 5: Vectorization Dimensions + SIMD Animation ==================== */
  (() => {
    const cv = document.getElementById('cv-vec');
    const cvSimd = document.getElementById('cv-simd');
    const slNx = document.getElementById('vec-nx'), slM = document.getElementById('vec-m');
    const vNx = document.getElementById('vec-nx-v'), vM = document.getElementById('vec-m-v');
    const cap = document.getElementById('vec-cap');
    let curEq = 'Z';

    function drawMat(ctx, x, y, r, c, cell, title, shapeStr, fill, stroke) {
      const w = c * cell, h = r * cell;
      rrect(ctx, x, y, w, h, 5);
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = stroke; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = 'rgba(28,35,48,0.12)'; ctx.lineWidth = 1;
      for (let i = 1; i < c; i++) { ctx.beginPath(); ctx.moveTo(x + i * cell, y); ctx.lineTo(x + i * cell, y + h); ctx.stroke(); }
      for (let j = 1; j < r; j++) { ctx.beginPath(); ctx.moveTo(x, y + j * cell); ctx.lineTo(x + w, y + j * cell); ctx.stroke(); }
      txt(ctx, title, x + w / 2, y - 14, { size: 13, font: F_MONO, weight: 700, fill: stroke, align: 'center' });
      txt(ctx, shapeStr, x + w / 2, y + h + 15, { size: 11.5, font: F_MONO, weight: 600, fill: C.soft, align: 'center' });
      return { w, h };
    }

    function drawVec() {
      const nx = +slNx.value, m = +slM.value;
      vNx.textContent = nx; vM.textContent = m;
      const { ctx, w, h } = prepCanvas(cv);
      const cell = clamp(Math.min(130 / Math.max(nx, 4), 170 / Math.max(m, 6)), 10, 18);
      const midY = h / 2;

      if (curEq === 'Z') {
        const w1 = nx * cell, w2 = m * cell, w3 = cell, w4 = m * cell;
        const tot = w1 + 36 + w2 + 36 + w3 + 42 + w4;
        let x = (w - tot) / 2;
        drawMat(ctx, x, midY - cell / 2, 1, nx, cell, 'wᵀ', `(1, ${nx})`, C.amberSoft, C.amberDark);
        x += w1 + 18; txt(ctx, '·', x, midY, { size: 22, weight: 700, align: 'center' }); x += 18;
        drawMat(ctx, x, midY - (nx * cell) / 2, nx, m, cell, 'X', `(${nx}, ${m})`, C.blueSoft, C.blue);
        x += w2 + 18; txt(ctx, '+', x, midY, { size: 18, weight: 700, align: 'center' }); x += 18;
        drawMat(ctx, x, midY - cell / 2, 1, 1, cell, 'b', '(1,1)广播', C.greenSoft, C.greenDark);
        x += w3 + 21; txt(ctx, '=', x, midY, { size: 18, weight: 700, align: 'center' }); x += 21;
        drawMat(ctx, x, midY - cell / 2, 1, m, cell, 'Z', `(1, ${m})`, C.blueSoft, C.blue);
        cap.textContent = `Z = np.dot(w.T, X) + b：内维 n_x=${nx} 对齐消去，一次性算出全部 m=${m} 个样本的线性得分；标量 b 自动广播到 (1, ${m})。`;
      } else if (curEq === 'A') {
        const wm = m * cell, tot = wm + 76 + wm;
        let x = (w - tot) / 2;
        drawMat(ctx, x, midY - cell / 2, 1, m, cell, 'Z', `(1, ${m})`, C.blueSoft, C.blue);
        x += wm + 38; txt(ctx, 'σ(·) →', x, midY, { size: 14, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' }); x += 38;
        drawMat(ctx, x, midY - cell / 2, 1, m, cell, 'A', `(1, ${m})`, C.greenSoft, C.greenDark);
        cap.textContent = `A = 1 / (1 + np.exp(-Z))：逐元素非线性映射，形状完全保持 (1, ${m})，不含任何循环。`;
      } else if (curEq === 'dZ') {
        const wm = m * cell, tot = wm * 3 + 76;
        let x = (w - tot) / 2;
        drawMat(ctx, x, midY - cell / 2, 1, m, cell, 'A', `(1, ${m})`, C.greenSoft, C.greenDark);
        x += wm + 19; txt(ctx, '−', x, midY, { size: 18, weight: 700, align: 'center' }); x += 19;
        drawMat(ctx, x, midY - cell / 2, 1, m, cell, 'Y', `(1, ${m})`, C.amberSoft, C.amberDark);
        x += wm + 19; txt(ctx, '=', x, midY, { size: 18, weight: 700, align: 'center' }); x += 19;
        drawMat(ctx, x, midY - cell / 2, 1, m, cell, 'dZ', `(1, ${m})`, C.redSoft, C.red);
        cap.textContent = `dZ = A - Y：同形状 (1, ${m}) 逐元素相减，一行代码算出全部 ${m} 个样本的输出层误差。`;
      } else if (curEq === 'dw') {
        const w1 = m * cell, w2 = cell, w3 = cell;
        const tot = 46 + w1 + 36 + w2 + 42 + w3;
        let x = (w - tot) / 2;
        txt(ctx, `1/${m} ·`, x + 16, midY, { size: 14, font: F_MONO, weight: 700, fill: C.soft, align: 'center' }); x += 46;
        drawMat(ctx, x, midY - (nx * cell) / 2, nx, m, cell, 'X', `(${nx}, ${m})`, C.blueSoft, C.blue);
        x += w1 + 18; txt(ctx, '·', x, midY, { size: 22, weight: 700, align: 'center' }); x += 18;
        drawMat(ctx, x, midY - (m * cell) / 2, m, 1, cell, 'dZᵀ', `(${m}, 1)`, C.redSoft, C.red);
        x += w2 + 21; txt(ctx, '=', x, midY, { size: 18, weight: 700, align: 'center' }); x += 21;
        drawMat(ctx, x, midY - (nx * cell) / 2, nx, 1, cell, 'dw', `(${nx}, 1)`, C.greenSoft, C.greenDark);
        cap.textContent = `dw = (1/m) * np.dot(X, dZ.T)：内维 m=${m} 对齐求和并消去，输出 (n_x, 1) = (${nx}, 1)，与参数 w 维度严格一致！`;
      } else {
        const wm = m * cell, tot = wm + 96 + cell * 1.5;
        let x = (w - tot) / 2;
        drawMat(ctx, x, midY - cell / 2, 1, m, cell, 'dZ', `(1, ${m})`, C.redSoft, C.red);
        x += wm + 48; txt(ctx, `Σ / ${m} →`, x, midY, { size: 13.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' }); x += 48;
        drawMat(ctx, x, midY - cell * 0.75, 1, 1, cell * 1.5, 'db', '标量 (scalar)', C.greenSoft, C.greenDark);
        cap.textContent = `db = (1/m) * np.sum(dZ)：对全部 ${m} 个样本的误差求和取平均，得到实数偏置梯度。`;
      }
    }

    // SIMD 动画
    const N = 48;
    let simdDone = N, loopDone = N, simdTimer = null, tick = 0;
    function drawSimd() {
      const { ctx, w, h } = prepCanvas(cvSimd);
      const x0 = 156, bw = w - x0 - 20, cwCell = bw / N;

      txt(ctx, 'SIMD 向量化 (8路并行)', 12, 34, { size: 12, weight: 700, fill: C.greenDark });
      txt(ctx, `耗时 ${Math.ceil(simdDone / 8)} 周期`, 12, 50, { size: 11, font: F_MONO, fill: C.soft });
      for (let i = 0; i < N; i++) {
        ctx.fillStyle = i < simdDone ? C.green : '#eef2f6';
        ctx.fillRect(x0 + i * cwCell + 1, 22, cwCell - 2, 26);
      }

      txt(ctx, '显式 Python for 循环', 12, 82, { size: 12, weight: 700, fill: C.red });
      txt(ctx, `耗时 ${loopDone} 周期`, 12, 98, { size: 11, font: F_MONO, fill: C.soft });
      for (let i = 0; i < N; i++) {
        ctx.fillStyle = i < loopDone ? C.red : '#eef2f6';
        ctx.fillRect(x0 + i * cwCell + 1, 70, cwCell - 2, 26);
      }
    }

    document.getElementById('simd-run').addEventListener('click', () => {
      if (simdTimer) clearInterval(simdTimer);
      simdDone = 0; loopDone = 0; tick = 0;
      drawSimd();
      simdTimer = setInterval(() => {
        tick++;
        simdDone = Math.min(N, simdDone + 8);
        loopDone = Math.min(N, loopDone + 1);
        drawSimd();
        if (loopDone >= N) { clearInterval(simdTimer); simdTimer = null; }
      }, 55);
    });

    slNx.addEventListener('input', drawVec);
    slM.addEventListener('input', drawVec);
    document.querySelectorAll('#vec-eq-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#vec-eq-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); curEq = b.dataset.eq; drawVec();
    }));
    drawVec();
    drawSimd();
  })();

  /* ==================== LAB 6: Calorie Broadcast + Rank-1 Inspector ==================== */
  (() => {
    const ORIG = [
      [56.0, 0.0, 4.4, 68.0],
      [1.2, 104.0, 52.0, 8.0],
      [1.8, 135.0, 99.0, 0.9]
    ];
    const ROWS = ['碳水 Carb', '蛋白质 Protein', '脂肪 Fat'];
    const COLS = ['苹果 Apples', '牛肉 Beef', '鸡蛋 Eggs', '土豆 Potatoes'];
    let data = ORIG.map(r => [...r]);
    let cstep = 0;

    const stage = document.getElementById('cal-stage');
    const codeCap = document.getElementById('cal-code-cap');

    function renderCal() {
      const sums = [0, 1, 2, 3].map(c => data[0][c] + data[1][c] + data[2][c]);
      let html = `<table class="cal-table"><thead><tr><th>营养成分 \\ 食物 (100g)</th>${COLS.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>`;
      for (let r = 0; r < 3; r++) {
        html += `<tr><th>${ROWS[r]}</th>`;
        for (let c = 0; c < 4; c++) {
          const val = data[r][c];
          const s = sums[c] || 1;
          if (cstep === 0 || cstep === 1) {
            html += `<td><input class="cal-in" type="number" step="0.1" min="0" data-r="${r}" data-c="${c}" value="${val}"></td>`;
          } else if (cstep === 2) {
            html += `<td><span style="color:var(--blue);font-weight:700;">${val.toFixed(1)}</span> <span style="color:var(--soft);">÷</span> <span style="background:var(--amber-soft);color:var(--amber);padding:1px 5px;border-radius:4px;font-weight:700;">${s.toFixed(1)}</span></td>`;
          } else {
            html += `<td style="background:var(--green-soft);color:var(--green);font-weight:700;">${(val / s * 100).toFixed(1)}%</td>`;
          }
        }
        html += '</tr>';
      }
      if (cstep >= 1) {
        html += `<tr class="cal-sum"><th>cal = A.sum(axis=0) &nbsp; (1, 4)</th>${sums.map(s => `<td>${s.toFixed(1)}</td>`).join('')}</tr>`;
      }
      html += '</tbody></table>';
      stage.innerHTML = html;

      stage.querySelectorAll('input.cal-in').forEach(inp => {
        inp.addEventListener('change', () => {
          const v = Math.max(0, parseFloat(inp.value) || 0);
          data[+inp.dataset.r][+inp.dataset.c] = v;
          renderCal();
        });
      });

      const codes = [
        '当前步骤①：直接点击任意格子可修改原书卡路里数据 → <code>A.shape == (3, 4)</code>',
        '当前步骤②：按列垂直求和 <code>cal = A.sum(axis=0)</code> → 得到每种食物总卡路里 <code>(1, 4)</code>',
        '当前步骤③：广播机制沿 <code>axis=0</code> 把 <code>cal.reshape(1, 4)</code> 虚拟复制成 3 行 <code>(3, 4)</code>，无需手写循环！',
        '当前步骤④：执行 <code>percentage = 100 * A / cal.reshape(1, 4)</code>，一次性算出全部 12 个营养占比（苹果碳水 94.9%）。'
      ];
      codeCap.innerHTML = codes[cstep];
    }

    document.querySelectorAll('[data-cstep]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-cstep]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn'); cstep = +b.dataset.cstep; renderCal();
    }));
    document.getElementById('cal-reset').addEventListener('click', () => { data = ORIG.map(r => [...r]); renderCal(); });

    // ---- Tab B: Shape Compatibility & Rank-1 ----
    const cvBC = document.getElementById('cv-bc');
    const bcCap = document.getElementById('bc-diag-cap');
    let bcIdx = 0;

    const BC_CASES = [
      {
        title: 'A (3, 4)  /  B (1, 4)  →  结果 (3, 4)',
        ok: true,
        a: [3, 4], b: [1, 4], bStretch: [3, 4], out: [3, 4], op: '/',
        desc: '兼容 ✓：后缘维度 4 == 4，B 在 axis=0 上轴长为 1，沿垂直方向自动复制 3 行参与逐元素除法。'
      },
      {
        title: 'A (2, 3)  +  B (2, 1)  →  结果 (2, 3)',
        ok: true,
        a: [2, 3], b: [2, 1], bStretch: [2, 3], out: [2, 3], op: '+',
        desc: '兼容 ✓：后缘维度一方为 1，B 在 axis=1 上沿水平方向自动复制 3 列参与逐元素加法。'
      },
      {
        title: 'A (3, 4)  +  B (2, 4)  →  ValueError！',
        ok: false,
        a: [3, 4], b: [2, 4], bStretch: null, out: null, op: '+',
        desc: '报错 ✕：后缘 4 == 4，但倒数第二维 3 ≠ 2 且双方都不为 1，NumPy 抛出 operands could not be broadcast together。'
      },
      {
        title: 'Rank-1 陷阱：a = randn(5) → np.dot(a, a.T) 返回标量！',
        ok: 'warn',
        rank1: true,
        desc: '⚠ 危险陷阱：a.shape == (5,) 既非行向量也非列向量，a.T 形状仍是 (5,)，np.dot(a, a.T) 算出的是内积标量而非 (5, 5) 矩阵！'
      },
      {
        title: '正确写法：a = randn(5, 1) → np.dot(a, a.T) 得 (5, 5)',
        ok: true,
        a: [5, 1], b: [1, 5], bStretch: null, out: [5, 5], op: '·',
        desc: '推荐写法 ✓：显式指定列向量 (5, 1)，转置 a.T 为行向量 (1, 5)，外积精确得到 (5, 5) 矩阵，并可配 assert(a.shape == (5, 1))。'
      }
    ];

    function drawBC() {
      const cs = BC_CASES[bcIdx];
      const { ctx, w, h } = prepCanvas(cvBC);
      bcCap.textContent = cs.desc;

      txt(ctx, cs.title, w / 2, 24, {
        size: 13.5, font: F_MONO, weight: 700, align: 'center',
        fill: cs.ok === true ? C.greenDark : cs.ok === 'warn' ? C.amberDark : C.red
      });

      const cell = 24, midY = h / 2 + 12;

      if (cs.rank1) {
        // 绘制 rank-1 陷阱直观对照
        const draw1D = (x, y, lbl) => {
          rrect(ctx, x, y, 5 * cell, cell, 5);
          ctx.fillStyle = C.amberSoft; ctx.fill();
          ctx.strokeStyle = C.amberDark; ctx.lineWidth = 1.8; ctx.stroke();
          for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x + i * cell, y); ctx.lineTo(x + i * cell, y + cell); ctx.stroke(); }
          txt(ctx, lbl, x + 2.5 * cell, y - 14, { size: 12, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });
          txt(ctx, 'shape: (5,)  [仅一对方括号]', x + 2.5 * cell, y + cell + 16, { size: 11, font: F_MONO, fill: C.soft, align: 'center' });
        };
        draw1D(64, midY - cell / 2, 'a');
        txt(ctx, 'dot', 220, midY, { size: 14, font: F_MONO, weight: 700, align: 'center' });
        draw1D(256, midY - cell / 2, 'a.T (没变!)');
        txt(ctx, '=', 414, midY, { size: 20, weight: 700, align: 'center' });
        rrect(ctx, 452, midY - 26, 250, 52, 8);
        ctx.fillStyle = C.redSoft; ctx.fill();
        ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.stroke();
        txt(ctx, '标量 float（而非 5×5 矩阵!）', 577, midY - 6, { size: 12.5, weight: 700, fill: C.red, align: 'center' });
        txt(ctx, '修复：改用 a = np.random.randn(5, 1)', 577, midY + 13, { size: 11, font: F_MONO, fill: C.ink, align: 'center' });
        return;
      }

      const drawGrid = (x, y, r, c, fill, stroke, lbl, ghostR, ghostC) => {
        const rr = ghostR || r, cc = ghostC || c;
        const gw = cc * cell, gh = rr * cell;
        if (ghostR || ghostC) {
          rrect(ctx, x, y, gw, gh, 5);
          ctx.fillStyle = 'rgba(217,119,6,0.08)'; ctx.fill();
          ctx.save(); ctx.strokeStyle = C.amber; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore();
        }
        rrect(ctx, x, y, c * cell, r * cell, 5);
        ctx.fillStyle = fill; ctx.fill();
        ctx.strokeStyle = stroke; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.strokeStyle = 'rgba(28,35,48,0.14)'; ctx.lineWidth = 1;
        for (let i = 1; i < cc; i++) { ctx.beginPath(); ctx.moveTo(x + i * cell, y); ctx.lineTo(x + i * cell, y + gh); ctx.stroke(); }
        for (let j = 1; j < rr; j++) { ctx.beginPath(); ctx.moveTo(x, y + j * cell); ctx.lineTo(x + gw, y + j * cell); ctx.stroke(); }
        txt(ctx, lbl, x + gw / 2, y - 14, { size: 12, font: F_MONO, weight: 700, fill: stroke, align: 'center' });
        return gw;
      };

      const bw = (cs.bStretch ? cs.bStretch[1] : cs.b[1]) * cell;
      const aw = cs.a[1] * cell;
      const ow = cs.out ? cs.out[1] * cell : 168;
      const tot = aw + 46 + bw + 46 + ow;
      let x = (w - tot) / 2;

      drawGrid(x, midY - (cs.a[0] * cell) / 2, cs.a[0], cs.a[1], C.blueSoft, C.blue, `(${cs.a[0]}, ${cs.a[1]})`);
      x += aw + 23; txt(ctx, cs.op, x, midY, { size: 20, weight: 700, align: 'center' }); x += 23;
      const br = cs.bStretch ? cs.bStretch[0] : cs.b[0];
      drawGrid(x, midY - (br * cell) / 2, cs.b[0], cs.b[1], C.amberSoft, C.amberDark,
        cs.bStretch ? `(${cs.b[0]},${cs.b[1]})→(${cs.bStretch[0]},${cs.bStretch[1]})` : `(${cs.b[0]}, ${cs.b[1]})`,
        cs.bStretch ? cs.bStretch[0] : null, cs.bStretch ? cs.bStretch[1] : null);
      x += bw + 23; txt(ctx, '=', x, midY, { size: 20, weight: 700, align: 'center' }); x += 23;

      if (cs.out) {
        drawGrid(x, midY - (cs.out[0] * cell) / 2, cs.out[0], cs.out[1], C.greenSoft, C.greenDark, `(${cs.out[0]}, ${cs.out[1]})`);
      } else {
        rrect(ctx, x, midY - 26, ow, 52, 8);
        ctx.fillStyle = C.redSoft; ctx.fill();
        ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.stroke();
        txt(ctx, '✕ ValueError', x + ow / 2, midY - 6, { size: 13, font: F_MONO, weight: 700, fill: C.red, align: 'center' });
        txt(ctx, '轴长 3 ≠ 2 无法广播', x + ow / 2, midY + 13, { size: 11, fill: C.ink, align: 'center' });
      }
    }

    document.querySelectorAll('#bc-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#bc-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      const isCal = b.dataset.tab === 'cal';
      document.getElementById('bc-pane-cal').style.display = isCal ? '' : 'none';
      document.getElementById('bc-pane-rank1').style.display = isCal ? 'none' : '';
      if (!isCal) drawBC();
    }));
    document.querySelectorAll('[data-bc-case]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-bc-case]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn'); bcIdx = +b.dataset.bcCase; drawBC();
    }));

    renderCal();
  })();

  /* ==================== 6 Graded Interactive Exercises ==================== */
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
    const near = (v, target, tol = 0.02) => Number.isFinite(v) && Math.abs(v - target) <= tol;

    // Bind choice buttons
    ['ex4', 'ex5'].forEach(exId => {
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
        hint: '当 y = 1 时，(1 − y)log(1 − ŷ) 这一项为 0，所以 L(0.2, 1) = −ln(0.2) = ln(5) ≈ 1.609。',
        check: () => {
          const v = parseNum('in-ex1');
          if (near(v, Math.log(5), 0.025)) {
            return [true, `正确！−ln(0.2) = ln(5) ≈ 1.609（1.61）。模型越自信地判错，交叉熵惩罚就越陡峭地飙升。`];
          }
          return [false, '再检查一下：注意这里使用的是自然对数 ln（不是 log₁₀），且不要忘记前面的负号使损失为正值。'];
        }
      },
      ex2: {
        hint: '直接代入同步更新公式：w_new = w − α · (dJ/dw) = 4.0 − 0.2 × 5.0。',
        check: () => {
          const v = parseNum('in-ex2');
          if (near(v, 3.0, 0.01)) {
            return [true, '正确！w_new = 4.0 − 0.2 × 5.0 = 3.0。因为斜率为正，参数自动向左（减小方向）朝碗底移动。'];
          }
          return [false, '不对哦，注意是减号 w − α·dw，且步长是 α 与导数的乘积（0.2 × 5.0 = 1.0）。'];
        }
      },
      ex3: {
        hint: '① J = 3a + 3bc，对 c 求导就是 3b（或链式法则 du·b = 3×4）。② 逻辑回归约分公式 dz = a − y，dw₁ = x₁ · dz。',
        check: () => {
          const dc = parseNum('in-ex3-dc'), dz = parseNum('in-ex3-dz'), dw1 = parseNum('in-ex3-dw1');
          if (near(dc, 12, 0.01) && near(dz, -0.2, 0.01) && near(dw1, -0.6, 0.01)) {
            return [true, '全对！① dc = du·b = 3 × 4 = 12；② dz = 0.8 − 1 = −0.2，dw₁ = 3 × (−0.2) = −0.6（负梯度配合减号更新将增大 w₁，推高预测值 a 逼近 1）。'];
          }
          const errs = [];
          if (!near(dc, 12, 0.01)) errs.push('dc 应为 du·b = 3×4');
          if (!near(dz, -0.2, 0.01)) errs.push('dz 应为 a − y = 0.8 − 1');
          if (!near(dw1, -0.6, 0.01)) errs.push('dw₁ 应为 x₁ · dz');
          return [false, `还有一点误差：${errs.join('；')}。`];
        }
      },
      ex4: {
        hint: '回忆 §2.1 与 §2.14：样本按列堆叠 X=(n_x, m)，Z/A/dZ 同为 (1, m)，dw 与参数 w 同形为 (n_x, 1)。',
        check: () => {
          const v = chosen.ex4;
          if (v === undefined) return [false, '请先点选一个选项再验证。'];
          const btns = document.querySelectorAll('#ch-ex4 .ex-choice');
          btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！X 为 (12288, 209)，dZ = A − Y 为 (1, 209)，dw = (1/m) X·dZᵀ 的内维 209 消去，得 (12288, 1)。'];
          btns[v].classList.add('wrong');
          return [false, '选错啦，正确项为 B：吴恩达全书统一按列堆叠样本，故 X=(n_x, m)、dZ=(1, m)，且 dw 永远与权重列向量 w 保持相同形状 (n_x, 1)。'];
        }
      },
      ex5: {
        hint: '(3, 3) 与 (3, 1) 的后缘轴中有一方为 1（水平广播）；而 (5,) 是一维 Rank-1 数组，转置后仍是 (5,)。',
        check: () => {
          const v = chosen.ex5;
          if (v === undefined) return [false, '请先点选一个选项再验证。'];
          const btns = document.querySelectorAll('#ch-ex5 .ex-choice');
          btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！a*b 会沿水平轴广播 b 为 (3,3) 做逐元素乘法；而 Rank-1 数组 u 的 np.dot(u, u.T) 退化为向量内积，返回标量。'];
          btns[v].classList.add('wrong');
          return [false, '正确项是 B：请回到上方 LAB 6 的“形状兼容性 & Rank-1 排雷”点击第 4、5 个案例对比查看！'];
        }
      },
      ex6: {
        hint: '先算 z = w₁x₁ + b = 0×2 + 0 = 0，因此 a = σ(0) = 0.5；再按 dz = a − y、dw₁ = x₁·dz、w₁_new = w₁ − α·dw₁ 依次代入。',
        check: () => {
          const a = parseNum('in-ex6-a'), dz = parseNum('in-ex6-dz'), dw1 = parseNum('in-ex6-dw1'), wn = parseNum('in-ex6-wnew');
          if (near(a, 0.5, 0.01) && near(dz, 0.5, 0.01) && near(dw1, 1.0, 0.01) && near(wn, -0.5, 0.01)) {
            return [true, '通关！完整链条：z=0 → a=0.5 → dz=0.5−0=0.5 → dw₁=2×0.5=1.0 → w₁_new=0−0.5×1.0=−0.5。注意新权重变为负值，下一次对 x₁=2 预测概率会低于 0.5，更贴近真实标签 y=0！'];
          }
          const errs = [];
          if (!near(a, 0.5, 0.01)) errs.push('a = σ(0) = 0.5');
          if (!near(dz, 0.5, 0.01)) errs.push('dz = a − y = 0.5 − 0');
          if (!near(dw1, 1.0, 0.01)) errs.push('dw₁ = x₁ · dz = 2 × 0.5');
          if (!near(wn, -0.5, 0.01)) errs.push('w₁_new = 0 − 0.5 × dw₁');
          return [false, `请核对这几步：${errs.join('；')}。`];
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
