/* ch01/labs.js — 《深度学习引言（§1.1–§1.6）》4 套交互式实验室 + 自动判题引擎 */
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

  function arrow(ctx, x1, y1, x2, y2, col = C.soft, lw = 1.8) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 8 * Math.cos(ang - 0.36), y2 - 8 * Math.sin(ang - 0.36));
    ctx.lineTo(x2 - 8 * Math.cos(ang + 0.36), y2 - 8 * Math.sin(ang + 0.36));
    ctx.closePath(); ctx.fill();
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

  /* ==================== LAB 1: Single ReLU Neuron -> Multi-Feature Housing NN ==================== */
  (() => {
    const pSingle = document.getElementById('h-panel-single');
    const pMulti = document.getElementById('h-panel-multi');

    // Mode tabs
    document.querySelectorAll('#h-mode-tabs .lab-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#h-mode-tabs .lab-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const isSingle = btn.dataset.hmode === 'single';
        pSingle.style.display = isSingle ? '' : 'none';
        pMulti.style.display = isSingle ? 'none' : '';
        if (isSingle) drawSingle(); else drawMulti();
      });
    });

    // --- Mode A: Single Neuron ReLU Housing Price Predictor ---
    const cv = document.getElementById('cv-house-single');
    const slX = document.getElementById('h-x'), slW = document.getElementById('h-w'), slB = document.getElementById('h-b');
    const vX = document.getElementById('h-x-v'), vW = document.getElementById('h-w-v'), vB = document.getElementById('h-b-v');
    const capS = document.getElementById('h-single-cap');

    // 6 套示例房屋数据点（对应 §1.2 原书的 6 栋房子）
    const houses = [
      { x: 65, y: 10 }, { x: 92, y: 18 }, { x: 118, y: 26 },
      { x: 150, y: 42 }, { x: 185, y: 52 }, { x: 225, y: 71 }
    ];

    function drawSingle() {
      const x0 = +slX.value, wSlope = +slW.value, bInt = +slB.value;
      vX.textContent = x0; vW.textContent = wSlope.toFixed(2); vB.textContent = bInt;

      const z = wSlope * x0 + bInt;
      const yRelu = Math.max(0, z);
      const kinkX = -bInt / wSlope;

      const { ctx, w, h } = prepCanvas(cv);

      // Left plot area (0..495)
      const px = 56, py = 32, pw = 420, ph = h - 72;
      const XMIN = 0, XMAX = 260, YMIN = -35, YMAX = 110;
      const sx = v => px + (v - XMIN) / (XMAX - XMIN) * pw;
      const sy = v => py + (YMAX - clamp(v, YMIN, YMAX)) / (YMAX - YMIN) * ph;

      // Negative region highlight
      ctx.fillStyle = 'rgba(220, 38, 38, 0.05)';
      ctx.fillRect(px, sy(0), pw, py + ph - sy(0));
      txt(ctx, '负房价禁区（现实不可能 < 0）', px + 8, py + ph - 12, { size: 10.5, font: F_UI, fill: C.red });

      // Grid
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [-20, 0, 20, 40, 60, 80, 100].forEach(yv => {
        ctx.beginPath(); ctx.moveTo(px, sy(yv)); ctx.lineTo(px + pw, sy(yv)); ctx.stroke();
        txt(ctx, String(yv), px - 8, sy(yv), { size: 10, font: F_MONO, fill: yv === 0 ? C.ink : C.soft, align: 'right' });
      });
      [0, 50, 100, 150, 200, 250].forEach(xv => {
        ctx.beginPath(); ctx.moveTo(sx(xv), py); ctx.lineTo(sx(xv), py + ph); ctx.stroke();
        txt(ctx, String(xv), sx(xv), py + ph + 14, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
      });

      // Zero axis
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px, sy(0)); ctx.lineTo(px + pw, sy(0)); ctx.stroke();
      ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.strokeRect(px, py, pw, ph);
      txt(ctx, '房屋面积 x (m²)', px + pw / 2, py + ph + 30, { size: 11.5, weight: 600, fill: C.ink2, align: 'center' });
      txt(ctx, '价格 y (万元)', px - 4, py - 14, { size: 11, weight: 600, fill: C.ink2 });

      // Pure linear regression line (dashed red)
      ctx.save();
      ctx.strokeStyle = C.red; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const xv = XMIN + (XMAX - XMIN) * i / 100;
        const yv = wSlope * xv + bInt;
        if (yv < YMIN || yv > YMAX) continue;
        const cx = sx(xv), cy = sy(yv);
        if (i === 0 || (wSlope * (XMIN + (XMAX - XMIN) * (i - 1) / 100) + bInt) < YMIN) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ctx.restore();

      // ReLU curve (thick solid blue)
      ctx.strokeStyle = C.blue; ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const xv = XMIN + (XMAX - XMIN) * i / 140;
        const yv = Math.max(0, wSlope * xv + bInt);
        const cx = sx(xv), cy = sy(Math.min(YMAX, yv));
        i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy);
      }
      ctx.stroke();

      // 6 house dataset points (crosses)
      houses.forEach(pt => {
        const cx = sx(pt.x), cy = sy(pt.y);
        ctx.strokeStyle = C.amberDark; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - 4.5, cy - 4.5); ctx.lineTo(cx + 4.5, cy + 4.5);
        ctx.moveTo(cx + 4.5, cy - 4.5); ctx.lineTo(cx - 4.5, cy + 4.5);
        ctx.stroke();
      });

      // Kink annotation if within visible range
      if (kinkX >= 0 && kinkX <= 255) {
        ctx.fillStyle = C.amber;
        ctx.beginPath(); ctx.arc(sx(kinkX), sy(0), 5.5, 0, 7); ctx.fill();
        txt(ctx, `折点 x=${kinkX.toFixed(0)}`, sx(kinkX), sy(0) - 14, { size: 10.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });
      }

      // Probe vertical line & point
      ctx.save(); ctx.strokeStyle = C.blue; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(sx(x0), py); ctx.lineTo(sx(x0), py + ph); ctx.stroke(); ctx.restore();

      if (z < 0 && z >= YMIN) {
        ctx.fillStyle = C.red;
        ctx.beginPath(); ctx.arc(sx(x0), sy(z), 4.5, 0, 7); ctx.fill();
      }
      ctx.fillStyle = C.blue;
      ctx.beginPath(); ctx.arc(sx(x0), sy(Math.min(YMAX, yRelu)), 6.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

      // Right diagram: Single Neuron Schematic (505..746)
      const rx = 506, ry = 28, rw = 238, rh = h - 56;
      rrect(ctx, rx, ry, rw, rh, 12);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.4; ctx.stroke();

      txt(ctx, '单个 ReLU 神经元实时计算', rx + rw / 2, ry + 22, { size: 13, weight: 700, fill: C.ink, align: 'center' });

      // Input circle
      const cxIn = rx + 42, cyN = ry + 106;
      const cxMid = rx + 119, cxOut = rx + 196;
      arrow(ctx, cxIn + 22, cyN, cxMid - 30, cyN, C.blue, 2.2);
      arrow(ctx, cxMid + 30, cyN, cxOut - 24, cyN, yRelu > 0 ? C.green : C.amber, 2.2);

      ctx.fillStyle = '#f3efe6'; ctx.strokeStyle = C.border; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cxIn, cyN, 22, 0, 7); ctx.fill(); ctx.stroke();
      txt(ctx, '面积 x', cxIn, cyN - 7, { size: 10, weight: 700, fill: C.soft, align: 'center' });
      txt(ctx, String(x0), cxIn, cyN + 8, { size: 12, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });

      // ReLU Neuron circle with mini kink icon
      ctx.fillStyle = z > 0 ? C.blueSoft : C.amberSoft;
      ctx.strokeStyle = z > 0 ? C.blue : C.amber; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(cxMid, cyN, 29, 0, 7); ctx.fill(); ctx.stroke();
      // Mini ReLU glyph inside neuron
      ctx.strokeStyle = z > 0 ? C.blue : C.amberDark; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(cxMid - 15, cyN + 8); ctx.lineTo(cxMid - 1, cyN + 8); ctx.lineTo(cxMid + 14, cyN - 10); ctx.stroke();
      txt(ctx, 'ReLU', cxMid, cyN + 41, { size: 11, font: F_MONO, weight: 700, fill: z > 0 ? C.blue : C.amberDark, align: 'center' });

      // Output node
      ctx.fillStyle = yRelu > 0 ? C.greenSoft : C.amberSoft;
      ctx.strokeStyle = yRelu > 0 ? C.green : C.amber; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cxOut, cyN, 23, 0, 7); ctx.fill(); ctx.stroke();
      txt(ctx, '房价 ŷ', cxOut, cyN - 7, { size: 10, weight: 700, fill: C.soft, align: 'center' });
      txt(ctx, yRelu.toFixed(1), cxOut, cyN + 8, { size: 12, font: F_MONO, weight: 700, fill: yRelu > 0 ? C.greenDark : C.amberDark, align: 'center' });

      // Formula breakdown inside right card
      rrect(ctx, rx + 12, ry + 162, rw - 24, 62, 8);
      ctx.fillStyle = C.paper; ctx.fill(); ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.stroke();
      txt(ctx, `z = ${wSlope.toFixed(2)}×${x0} + (${bInt}) = ${z.toFixed(1)}`, rx + rw / 2, ry + 181, { size: 11.5, font: F_MONO, weight: 600, fill: z < 0 ? C.red : C.ink, align: 'center' });
      txt(ctx, `ŷ = max(0, ${z.toFixed(1)}) = ${yRelu.toFixed(1)} 万元`, rx + rw / 2, ry + 205, { size: 12, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

      capS.textContent = z <= 0
        ? `当前面积 x = ${x0} m² 落在折点左侧（z = ${z.toFixed(1)} ≤ 0）：纯线性回归会给出荒谬的负房价 ${z.toFixed(1)} 万元，ReLU 神经元将其稳稳截断为 0.0 万元！`
        : `当前面积 x = ${x0} m² 位于正线性激活区（z = ${z.toFixed(1)} > 0）：ReLU 原样输出预测房价 ${yRelu.toFixed(1)} 万元（折点位于 x = ${kinkX.toFixed(1)} m²）。`;

      setMetrics('h-single-metrics', [
        ['线性计算 z = wx+b', `${z.toFixed(1)} 万元`, z < 0 ? 'red' : ''],
        ['ReLU 神经元输出 ŷ', `${yRelu.toFixed(1)} 万元`, 'blue'],
        ['ReLU 折点面积 x₀', `${kinkX.toFixed(1)} m²`, 'amber'],
        ['当前激活状态', z > 0 ? '线性增长区 (斜率>0)' : '零截断区 (斜率=0)', z > 0 ? 'green' : 'amber']
      ]);
    }

    [slX, slW, slB].forEach(el => el.addEventListener('input', drawSingle));
    document.querySelectorAll('[data-hpreset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.hpreset;
        slW.value = 0.40; slB.value = -20;
        if (p === 'small') slX.value = 25;
        else if (p === 'kink') slX.value = 50;
        else slX.value = 160;
        drawSingle();
      });
    });

    // --- Mode B: Multi-Feature 4 -> 3 -> 1 Housing Price Network ---
    const svgM = document.getElementById('svg-house-multi');
    const slSize = document.getElementById('hm-size'), slBed = document.getElementById('hm-bed');
    const slZip = document.getElementById('hm-zip'), slWealth = document.getElementById('hm-wealth');
    const vSize = document.getElementById('hm-size-v'), vBed = document.getElementById('hm-bed-v');
    const vZip = document.getElementById('hm-zip-v'), vWealth = document.getElementById('hm-wealth-v');
    const connBtn = document.getElementById('hm-conn-btn');
    const capM = document.getElementById('h-multi-cap');

    let denseMode = true;
    let selH = 0; // 0: Family Size, 1: Walkability, 2: School Quality

    connBtn.addEventListener('click', () => {
      denseMode = !denseMode;
      connBtn.textContent = denseMode ? '当前：全连接网络（点击切直觉主干）' : '当前：直觉主干连线（点击切真实全连接）';
      connBtn.className = denseMode ? 'btn primary' : 'btn amber';
      drawMulti();
    });

    function drawMulti() {
      const size = +slSize.value, bed = +slBed.value, zip = +slZip.value, wealth = +slWealth.value;
      vSize.textContent = size; vBed.textContent = bed; vZip.textContent = zip; vWealth.textContent = wealth;

      // Normalize 4 inputs to [0, 1] range for clean hidden activations
      const xNorm = [
        (size - 40) / 220,
        (bed - 1) / 5,
        (zip - 1) / 9,
        (wealth - 1) / 9
      ];
      const inMeta = [
        { lbl: '面积 Size', sub: `${size} m²`, val: xNorm[0] },
        { lbl: '卧室 Bedrooms', sub: `${bed} 间`, val: xNorm[1] },
        { lbl: '邮编 Zip Code', sub: `便利 ${zip}/10`, val: xNorm[2] },
        { lbl: '富裕度 Wealth', sub: `指数 ${wealth}/10`, val: xNorm[3] }
      ];

      // Full weight matrix vs intuitive sparse matrix
      const W_dense = [
        [0.65, 0.55, 0.08, 0.06], // Family Size
        [0.05, 0.04, 0.85, 0.14], // Walkability
        [0.06, 0.05, 0.40, 0.72]  // School Quality
      ];
      const W_sparse = [
        [0.65, 0.55, 0.00, 0.00],
        [0.00, 0.00, 0.88, 0.00],
        [0.00, 0.00, 0.42, 0.72]
      ];
      const W = denseMode ? W_dense : W_sparse;
      const bH = [-0.15, -0.10, -0.15];
      const hNames = ['家庭人口 Family Size', '步行化 Walkability', '学校质量 School Quality'];
      const hShort = ['家庭人口', '步行化度', '学校质量'];
      const wOut = [45, 30, 55];
      const bOut = 12;

      const zH = W.map((row, k) => row.reduce((s, w, j) => s + w * xNorm[j], bH[k]));
      const aH = zH.map(v => Math.max(0, v));
      const price = Math.max(0, wOut.reduce((s, w, k) => s + w * aH[k], bOut));

      const ns = 'http://www.w3.org/2000/svg';
      const el = (tag, attrs = {}, text = '') => {
        const n = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        if (text) n.textContent = text;
        return n;
      };
      svgM.innerHTML = '';

      const X0 = 104, X1 = 342, X2 = 548;
      const yIn = [64, 132, 200, 268];
      const yHid = [86, 166, 246];
      const yOut = 166;

      // Column headers
      svgM.append(el('text', { x: X0, y: 24, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 12, 'font-weight': 700, fill: C.soft }, '输入特征 x (4)'));
      svgM.append(el('text', { x: X1, y: 24, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 12, 'font-weight': 700, fill: C.blue }, '隐藏层语义单元 (ReLU)'));
      svgM.append(el('text', { x: X2, y: 24, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 12, 'font-weight': 700, fill: C.greenDark }, '输出预测 ŷ'));

      // Edges: Input -> Hidden
      for (let k = 0; k < 3; k++) {
        for (let j = 0; j < 4; j++) {
          const wt = W[k][j];
          if (wt <= 0.001) continue;
          const isSel = k === selH;
          const isMajor = wt >= 0.3;
          svgM.append(el('line', {
            x1: X0 + 58, y1: yIn[j], x2: X1 - 38, y2: yHid[k],
            stroke: isSel ? (isMajor ? C.blue : C.amber) : '#d6cfc2',
            'stroke-width': isSel ? (1.2 + wt * 3.5) : (0.9 + wt * 1.4),
            'stroke-dasharray': (!isMajor && denseMode) ? '4 3' : 'none',
            opacity: isSel ? 0.95 : 0.65
          }));
        }
      }

      // Edges: Hidden -> Output
      for (let k = 0; k < 3; k++) {
        const isSel = k === selH;
        svgM.append(el('line', {
          x1: X1 + 38, y1: yHid[k], x2: X2 - 36, y2: yOut,
          stroke: isSel ? C.green : '#cfc7b8',
          'stroke-width': isSel ? 3.2 : 1.6,
          opacity: isSel ? 0.95 : 0.75
        }));
      }

      // Input nodes
      inMeta.forEach((m, j) => {
        const y = yIn[j];
        svgM.append(el('rect', { x: X0 - 58, y: y - 21, width: 116, height: 42, rx: 8, fill: '#f3efe6', stroke: C.border, 'stroke-width': 1.4 }));
        svgM.append(el('text', { x: X0, y: y - 4, 'text-anchor': 'middle', 'font-family': F_UI, 'font-size': 11.5, 'font-weight': 700, fill: C.ink }, m.lbl));
        svgM.append(el('text', { x: X0, y: y + 12, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 10.5, fill: C.blue }, m.sub));
      });

      // Hidden nodes (clickable/hoverable)
      for (let k = 0; k < 3; k++) {
        const y = yHid[k];
        const isSel = k === selH;
        const gNode = el('g', { style: 'cursor:pointer' });
        gNode.append(el('circle', {
          cx: X1, cy: y, r: 34,
          fill: isSel ? '#eff6ff' : '#ffffff',
          stroke: isSel ? C.blue : '#94a3b8',
          'stroke-width': isSel ? 2.8 : 1.6
        }));
        // Activation progress arc/bar inside
        const barW = Math.round(clamp(aH[k], 0, 1.2) / 1.2 * 44);
        gNode.append(el('rect', { x: X1 - 22, y: y + 12, width: 44, height: 5, rx: 2.5, fill: '#e2e8f0' }));
        gNode.append(el('rect', { x: X1 - 22, y: y + 12, width: barW, height: 5, rx: 2.5, fill: isSel ? C.blue : C.green }));
        gNode.append(el('text', { x: X1, y: y - 8, 'text-anchor': 'middle', 'font-family': F_UI, 'font-size': 11.5, 'font-weight': 700, fill: isSel ? C.blue : C.ink }, hShort[k]));
        gNode.append(el('text', { x: X1, y: y + 6, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 10.5, 'font-weight': 700, fill: C.blue }, `a=${aH[k].toFixed(2)}`));
        gNode.addEventListener('click', () => { selH = k; drawMulti(); });
        gNode.addEventListener('mouseenter', () => { selH = k; drawMulti(); });
        svgM.append(gNode);
      }

      // Output node
      svgM.append(el('circle', { cx: X2, cy: yOut, r: 36, fill: '#ecfdf5', stroke: C.green, 'stroke-width': 2.6 }));
      svgM.append(el('text', { x: X2, y: yOut - 9, 'text-anchor': 'middle', 'font-family': F_UI, 'font-size': 11.5, 'font-weight': 700, fill: C.greenDark }, '预测房价'));
      svgM.append(el('text', { x: X2, y: yOut + 10, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 13.5, 'font-weight': 700, fill: C.green }, `${price.toFixed(1)}万`));

      // Right inspection card
      const bx = 608, by = 52, bw = 160, bh = 228;
      svgM.append(el('rect', { x: bx, y: by, width: bw, height: bh, rx: 10, fill: '#ffffff', stroke: C.border, 'stroke-width': 1.4 }));
      svgM.append(el('text', { x: bx + 12, y: by + 22, 'font-family': F_UI, 'font-size': 12, 'font-weight': 700, fill: C.blue }, `选中：${hShort[selH]}`));
      svgM.append(el('text', { x: bx + 12, y: by + 40, 'font-family': F_MONO, 'font-size': 10, fill: C.soft }, denseMode ? '全连接接收全部 4 个特征' : '直觉主干示意连线'));

      ['面积', '卧室', '邮编', '富裕'].forEach((nm, j) => {
        const ry = by + 56 + j * 29;
        const wt = W[selH][j];
        svgM.append(el('rect', { x: bx + 10, y: ry, width: bw - 20, height: 22, rx: 4, fill: wt >= 0.3 ? '#eff6ff' : '#faf8f4' }));
        svgM.append(el('text', { x: bx + 16, y: ry + 14, 'font-family': F_MONO, 'font-size': 10.5, 'font-weight': wt >= 0.3 ? 700 : 500, fill: wt >= 0.3 ? C.blue : C.soft }, `${nm} w=${wt.toFixed(2)}`));
      });
      svgM.append(el('text', { x: bx + 12, y: by + 188, 'font-family': F_MONO, 'font-size': 10.5, fill: C.ink }, `z = ${zH[selH].toFixed(2)}`));
      svgM.append(el('text', { x: bx + 12, y: by + 208, 'font-family': F_MONO, 'font-size': 11, 'font-weight': 700, fill: C.greenDark }, `ReLU(z) = ${aH[selH].toFixed(2)}`));

      capM.textContent = denseMode
        ? `真实全连接模式：隐藏单元「${hNames[selH]}」同时连接全部 4 个输入（虚线为较弱辅助权重），网络无需人工连线即可自主学出强主导权重与语义概念！`
        : `教材概念示意模式：仅展示主导特征连线，直观展示「面积+卧室→家庭人口」「邮编→步行化」「邮编+富裕度→学校质量」的隐含语义。`;

      setMetrics('h-multi-metrics', [
        ['家庭人口激活', aH[0].toFixed(2), selH === 0 ? 'blue' : ''],
        ['步行化程度激活', aH[1].toFixed(2), selH === 1 ? 'blue' : ''],
        ['学校质量激活', aH[2].toFixed(2), selH === 2 ? 'blue' : ''],
        ['综合预测房价 ŷ', `${price.toFixed(1)} 万元`, 'green']
      ]);
    }

    [slSize, slBed, slZip, slWealth].forEach(el => el.addEventListener('input', drawMulti));
    drawSingle();
    drawMulti();
  })();

  /* ==================== LAB 2: Supervised Learning Architecture & Data Mapper ==================== */
  (() => {
    const pExp = document.getElementById('sup-panel-explore');
    const pQuiz = document.getElementById('sup-panel-quiz');
    const cv = document.getElementById('cv-sup-flow');
    const cap = document.getElementById('sup-cap');

    document.querySelectorAll('#sup-mode-tabs .lab-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#sup-mode-tabs .lab-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const isExp = btn.dataset.smode === 'explore';
        pExp.style.display = isExp ? '' : 'none';
        pQuiz.style.display = isExp ? 'none' : '';
        if (isExp) drawApp();
      });
    });

    const APPS = {
      realestate: {
        name: '房地产估价 (Real Estate)', arch: 'std', archName: 'Standard NN（标准全连接）',
        dtype: 'structured', dtypeName: '结构化数据',
        inTitle: '数据库表格特征 x', inDesc: '面积 / 卧室 / 邮编 / 富裕度',
        outTitle: '连续价格 ŷ', outDesc: '例：68.5 万元',
        note: '每一列特征定义清晰，标准多层全连接神经网络即可精准拟合映射关系。',
        highlight: '结构化回归基石'
      },
      ads: {
        name: '在线广告点击预测 (Online Ads)', arch: 'std', archName: 'Standard NN（标准全连接）',
        dtype: 'structured', dtypeName: '结构化数据',
        inTitle: '广告 + 用户特征 x', inDesc: '广告品类 / 用户年龄 / 历史偏好',
        outTitle: '点击概率 y ∈ {0,1}', outDesc: '点击率 P = 0.084 → 决定是否展示',
        note: '吴恩达在 §1.3 指出：在线广告是目前深度学习最赚钱的商业应用之一，核心依赖结构化大数据。',
        highlight: '当前最盈利应用之一'
      },
      photo: {
        name: '照片打标签 (Photo Tagging)', arch: 'cnn', archName: 'CNN（卷积神经网络）',
        dtype: 'unstructured', dtypeName: '非结构化数据（图像）',
        inTitle: 'RGB 像素矩阵 x', inDesc: '高×宽×3 原始像素网格',
        outTitle: '1–1000 类别索引', outDesc: 'Top-1: #281 虎斑猫 (96.2%)',
        note: '图像像素存在二维空间局部相关性，卷积神经网络（CNN）提取边缘→纹理→物体部件层级特征。',
        highlight: '计算机视觉主力架构'
      },
      speech: {
        name: '语音识别 (Speech Recognition)', arch: 'rnn', archName: 'RNN（循环神经网络）',
        dtype: 'unstructured', dtypeName: '非结构化数据（音频）',
        inTitle: '1D 音频时间序列 x', inDesc: '随时间流逝的声波帧 x⟨1⟩…x⟨T⟩',
        outTitle: '对应文本转录 y', outDesc: '"Deep learning is taking off"',
        note: '音频天然是一维时间序列（1D temporal sequence），循环神经网络（RNN）按时间步传递记忆状态。',
        highlight: '一维时间序列利器'
      },
      translate: {
        name: '机器翻译 (Machine Translation)', arch: 'rnn', archName: 'RNN（序列到序列变体）',
        dtype: 'unstructured', dtypeName: '非结构化数据（文本）',
        inTitle: '源语言单词序列 x', inDesc: '["AI", "is", "the", "new", "electricity"]',
        outTitle: '目标语言序列 y', outDesc: '「人工智能是新时代的电力」',
        note: '自然语言由逐个出现的单词组成，序列模型（RNN / LSTM）捕获上下文依赖并生成目标语序。',
        highlight: '自然语言处理核心'
      },
      driving: {
        name: '自动驾驶感知 (Autonomous Driving)', arch: 'hybrid', archName: 'Hybrid / Custom 混合定制',
        dtype: 'unstructured', dtypeName: '多模态非结构化数据',
        inTitle: '图像 + 雷达传感器', inDesc: '前视相机像素 + 雷达距离/速度点云',
        outTitle: '车辆道路位置 y', outDesc: '前方车辆坐标、车道距离与障碍框',
        note: '摄像头图像适合 CNN，而雷达信号结构截然不同，因此工程上需要融合多种分支的混合定制架构。',
        highlight: '多传感器深度融合'
      }
    };

    let curApp = 'realestate';

    function drawApp() {
      const a = APPS[curApp];
      const { ctx, w, h } = prepCanvas(cv);

      // 3 stages boxes: Input (24..228), Architecture (268..508), Output (548..736)
      const Y = 36, H = 204;

      // Stage 1: Input x
      rrect(ctx, 22, Y, 204, H, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = a.dtype === 'structured' ? C.blue : C.amber; ctx.lineWidth = 1.8; ctx.stroke();
      txt(ctx, 'INPUT  x', 124, Y + 18, { size: 11, font: F_MONO, weight: 700, fill: a.dtype === 'structured' ? C.blue : C.amberDark, align: 'center' });
      txt(ctx, a.inTitle, 124, Y + 37, { size: 13, weight: 700, fill: C.ink, align: 'center' });

      // Visual mini-graphic inside Input box
      if (a.dtype === 'structured') {
        // Draw mini DB table
        const tx = 40, ty = Y + 56, tw = 168, rh = 24;
        const headers = curApp === 'realestate' ? ['面积', '卧室', '邮编', '富裕'] : ['用户龄', '广告类', '时段', '历史'];
        const vals = curApp === 'realestate' ? ['140', '3', '94301', '高'] : ['28', '科技', '20:00', '0.12'];
        for (let i = 0; i < 4; i++) {
          const cx = tx + i * (tw / 4);
          ctx.fillStyle = C.blueSoft; ctx.fillRect(cx, ty, tw / 4, rh);
          ctx.strokeStyle = C.border; ctx.strokeRect(cx, ty, tw / 4, rh);
          txt(ctx, headers[i], cx + tw / 8, ty + 12, { size: 10, weight: 700, fill: C.blue, align: 'center' });
          ctx.fillStyle = '#faf8f4'; ctx.fillRect(cx, ty + rh, tw / 4, rh);
          ctx.strokeRect(cx, ty + rh, tw / 4, rh);
          txt(ctx, vals[i], cx + tw / 8, ty + rh + 12, { size: 10, font: F_MONO, fill: C.ink, align: 'center' });
        }
        txt(ctx, '每列含义清晰定义', 124, ty + 68, { size: 11, fill: C.soft, align: 'center' });
      } else if (curApp === 'photo') {
        // Draw mini pixel grid
        const gx = 74, gy = Y + 54, cs = 17;
        const shades = ['#fde68a', '#f59e0b', '#d97706', '#92400e', '#fef3c7', '#b45309'];
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 6; c++) {
            ctx.fillStyle = shades[(r * 3 + c * 2) % shades.length];
            ctx.fillRect(gx + c * cs, gy + r * cs, cs - 1, cs - 1);
          }
        }
        txt(ctx, '原始像素点阵 (H×W×3)', 124, gy + 100, { size: 10.5, font: F_MONO, fill: C.amberDark, align: 'center' });
      } else if (curApp === 'speech') {
        // Audio waveform
        ctx.strokeStyle = C.amber; ctx.lineWidth = 2.2; ctx.beginPath();
        for (let i = 0; i <= 160; i++) {
          const px = 44 + i;
          const py = Y + 102 + Math.sin(i * 0.28) * Math.sin(i * 0.04) * 28;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
        txt(ctx, '1D 连续声波时间序列', 124, Y + 150, { size: 11, fill: C.amberDark, align: 'center' });
      } else if (curApp === 'translate') {
        const toks = ['AI', 'is', 'the', 'new', '...'];
        toks.forEach((tk, i) => {
          const bx = 34 + i * 37;
          rrect(ctx, bx, Y + 86, 33, 28, 5);
          ctx.fillStyle = C.amberSoft; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.2; ctx.stroke();
          txt(ctx, tk, bx + 16.5, Y + 100, { size: 10.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });
        });
        txt(ctx, '逐词出现的文本序列', 124, Y + 144, { size: 11, fill: C.amberDark, align: 'center' });
      } else {
        // Driving: Image box + Radar arc
        rrect(ctx, 36, Y + 58, 76, 60, 6);
        ctx.fillStyle = C.blueSoft; ctx.fill(); ctx.strokeStyle = C.blue; ctx.stroke();
        txt(ctx, '前视图像', 74, Y + 88, { size: 11, weight: 700, fill: C.blue, align: 'center' });
        rrect(ctx, 126, Y + 58, 84, 60, 6);
        ctx.fillStyle = C.amberSoft; ctx.fill(); ctx.strokeStyle = C.amber; ctx.stroke();
        // Mini radar arcs
        for (let r = 10; r <= 28; r += 9) {
          ctx.beginPath(); ctx.arc(168, Y + 108, r, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
        }
        txt(ctx, '雷达点云', 168, Y + 72, { size: 10.5, weight: 700, fill: C.amberDark, align: 'center' });
        txt(ctx, '异构多传感器输入', 124, Y + 142, { size: 11, fill: C.soft, align: 'center' });
      }
      txt(ctx, a.inDesc, 124, Y + H - 16, { size: 10.5, fill: C.soft, align: 'center' });

      // Arrow 1 -> 2
      arrow(ctx, 228, Y + H / 2, 266, Y + H / 2, C.ink2, 2.2);

      // Stage 2: Architecture Box
      rrect(ctx, 270, Y, 234, H, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2; ctx.stroke();
      txt(ctx, 'NEURAL ARCHITECTURE', 387, Y + 18, { size: 11, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
      txt(ctx, a.archName, 387, Y + 37, { size: 13, weight: 700, fill: C.ink, align: 'center' });

      // Draw Architecture Schematic inside center box
      if (a.arch === 'std') {
        const lx = [312, 362, 412, 462], cnt = [4, 4, 3, 1];
        for (let l = 0; l < 3; l++) {
          for (let i = 0; i < cnt[l]; i++) {
            const y1 = Y + 124 + (i - (cnt[l] - 1) / 2) * 26;
            for (let j = 0; j < cnt[l + 1]; j++) {
              const y2 = Y + 124 + (j - (cnt[l + 1] - 1) / 2) * 26;
              ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.1;
              ctx.beginPath(); ctx.moveTo(lx[l], y1); ctx.lineTo(lx[l + 1], y2); ctx.stroke();
            }
          }
        }
        lx.forEach((cx, l) => {
          for (let i = 0; i < cnt[l]; i++) {
            const cy = Y + 124 + (i - (cnt[l] - 1) / 2) * 26;
            ctx.fillStyle = l === 3 ? C.greenSoft : '#eff6ff';
            ctx.strokeStyle = l === 3 ? C.green : C.blue; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(cx, cy, 8.5, 0, 7); ctx.fill(); ctx.stroke();
          }
        });
        txt(ctx, '全连接逐层加权组合特征', 387, Y + H - 16, { size: 11, fill: C.soft, align: 'center' });
      } else if (a.arch === 'cnn') {
        // 3D stacked feature maps shrinking spatially and deepening
        const blocks = [
          { x: 294, y: Y + 80, w: 34, h: 74, col: C.blueSoft, st: C.blue, lbl: 'Conv1' },
          { x: 346, y: Y + 90, w: 30, h: 56, col: C.purpleSoft, st: C.purple, lbl: 'Pool' },
          { x: 394, y: Y + 98, w: 28, h: 42, col: C.blueSoft, st: C.blue, lbl: 'Conv2' },
          { x: 444, y: Y + 92, w: 18, h: 54, col: C.greenSoft, st: C.green, lbl: 'FC' }
        ];
        blocks.forEach((b, idx) => {
          for (let d = 2; d >= 0; d--) {
            rrect(ctx, b.x + d * 4, b.y - d * 4, b.w, b.h, 4);
            ctx.fillStyle = b.col; ctx.fill(); ctx.strokeStyle = b.st; ctx.lineWidth = 1.4; ctx.stroke();
          }
          txt(ctx, b.lbl, b.x + b.w / 2 + 4, Y + 170, { size: 10, font: F_MONO, weight: 700, fill: b.st, align: 'center' });
          if (idx < 3) arrow(ctx, b.x + b.w + 10, Y + 118, blocks[idx + 1].x - 3, Y + 118, C.soft, 1.4);
        });
        txt(ctx, '局部卷积核扫描 + 空间层级抽象', 387, Y + H - 16, { size: 11, fill: C.soft, align: 'center' });
      } else if (a.arch === 'rnn') {
        // Unrolled RNN cells t=1,2,3
        for (let t = 0; t < 3; t++) {
          const cx = 304 + t * 62, cy = Y + 104;
          rrect(ctx, cx, cy, 38, 36, 7);
          ctx.fillStyle = C.purpleSoft; ctx.fill(); ctx.strokeStyle = C.purple; ctx.lineWidth = 1.8; ctx.stroke();
          txt(ctx, `h⟨${t + 1}⟩`, cx + 19, cy + 18, { size: 11, font: F_MONO, weight: 700, fill: C.purple, align: 'center' });
          arrow(ctx, cx + 19, cy + 56, cx + 19, cy + 38, C.amberDark, 1.5);
          txt(ctx, `x⟨${t + 1}⟩`, cx + 19, cy + 66, { size: 10, font: F_MONO, fill: C.amberDark, align: 'center' });
          arrow(ctx, cx + 19, cy, cx + 19, cy - 22, C.green, 1.5);
          txt(ctx, `ŷ⟨${t + 1}⟩`, cx + 19, cy - 30, { size: 10, font: F_MONO, fill: C.greenDark, align: 'center' });
          if (t < 2) arrow(ctx, cx + 39, cy + 18, cx + 60, cy + 18, C.purple, 1.8);
        }
        txt(ctx, '沿时间步循环传递上下文状态', 387, Y + H - 16, { size: 11, fill: C.soft, align: 'center' });
      } else {
        // Hybrid Custom Architecture (CNN branch + Radar branch -> Fusion)
        rrect(ctx, 290, Y + 64, 84, 38, 6);
        ctx.fillStyle = C.blueSoft; ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 1.6; ctx.stroke();
        txt(ctx, 'CNN 视觉分支', 332, Y + 83, { size: 11, weight: 700, fill: C.blue, align: 'center' });

        rrect(ctx, 290, Y + 124, 84, 38, 6);
        ctx.fillStyle = C.amberSoft; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.6; ctx.stroke();
        txt(ctx, '雷达特征分支', 332, Y + 143, { size: 11, weight: 700, fill: C.amberDark, align: 'center' });

        rrect(ctx, 412, Y + 88, 76, 52, 8);
        ctx.fillStyle = C.greenSoft; ctx.fill(); ctx.strokeStyle = C.green; ctx.lineWidth = 1.8; ctx.stroke();
        txt(ctx, '定制融合层', 450, Y + 114, { size: 11, weight: 700, fill: C.greenDark, align: 'center' });

        arrow(ctx, 376, Y + 83, 410, Y + 105, C.blue, 1.6);
        arrow(ctx, 376, Y + 143, 410, Y + 123, C.amberDark, 1.6);
        txt(ctx, '针对多模态异构数据的定制网络', 387, Y + H - 16, { size: 11, fill: C.soft, align: 'center' });
      }

      // Arrow 2 -> 3
      arrow(ctx, 506, Y + H / 2, 544, Y + H / 2, C.ink2, 2.2);

      // Stage 3: Output y
      rrect(ctx, 548, Y, 190, H, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = C.green; ctx.lineWidth = 1.8; ctx.stroke();
      txt(ctx, 'OUTPUT  y', 643, Y + 18, { size: 11, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });
      txt(ctx, a.outTitle, 643, Y + 42, { size: 13, weight: 700, fill: C.ink, align: 'center' });

      rrect(ctx, 562, Y + 72, 162, 76, 8);
      ctx.fillStyle = C.greenSoft; ctx.fill(); ctx.strokeStyle = C.green; ctx.lineWidth = 1.2; ctx.stroke();
      txt(ctx, a.outDesc, 643, Y + 110, { size: 11.5, weight: 700, fill: C.greenDark, align: 'center' });
      txt(ctx, '监督学习精准拟合 x → y', 643, Y + H - 18, { size: 10.8, fill: C.soft, align: 'center' });

      cap.textContent = `${a.name}：${a.note}`;
      setMetrics('sup-metrics', [
        ['数据类型', a.dtypeName, a.dtype === 'structured' ? 'blue' : 'amber'],
        ['推荐网络架构', a.archName, 'green'],
        ['输入形态 x', a.inTitle, ''],
        ['核心特点', a.highlight, 'blue']
      ]);
    }

    document.querySelectorAll('#sup-app-btns [data-app]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#sup-app-btns [data-app]').forEach(b => b.classList.remove('active-btn'));
        btn.classList.add('active-btn');
        curApp = btn.dataset.app;
        drawApp();
      });
    });

    // Matcher Challenge Quiz (6 scenarios)
    const SCENARIOS = [
      { prompt: '场景 1/6：根据用户年龄、职业、历史消费额和商品品类，预测用户是否会点击某条在线广告。', dtype: 'structured', arch: 'std', explain: '数据库表格列特征属于结构化数据，首选标准全连接网络（Standard NN）。' },
      { prompt: '场景 2/6：输入医院拍摄的胸部 X 光影像像素，输出 10 种肺部病变的分类标签。', dtype: 'unstructured', arch: 'cnn', explain: 'X 光图像是典型的非结构化视觉数据，首选卷积神经网络（CNN）。' },
      { prompt: '场景 3/6：输入客户打进客服热线的原始音频片段，自动转录为中文文字记录。', dtype: 'unstructured', arch: 'rnn', explain: '音频是一维时间序列非结构化数据，首选循环神经网络（RNN）。' },
      { prompt: '场景 4/6：输入面积、楼层、卧室数、学区邮编与小区均价，预测二手房挂牌成交价。', dtype: 'structured', arch: 'std', explain: '规整的表格列特征属于结构化数据，标准神经网络（Standard NN）即可胜任。' },
      { prompt: '场景 5/6：将一整段英文科技论文逐句翻译为流畅的中文句子。', dtype: 'unstructured', arch: 'rnn', explain: '自然语言是逐词出现的非结构化序列数据，适用循环神经网络（RNN 及其变体）。' },
      { prompt: '场景 6/6：自动驾驶汽车同时接入前视高清摄像头画面与毫米波雷达距离回波，实时预测周围车辆位置。', dtype: 'unstructured', arch: 'hybrid', explain: '同时包含图像与雷达两类异构非结构化传感器信号，需设计混合定制架构（Hybrid NN）。' }
    ];

    let qIdx = 0, pickD = null, pickA = null;
    const passedQ = new Set();
    const qPrompt = document.getElementById('sup-q-prompt');
    const qScore = document.getElementById('sup-q-score');
    const qFb = document.getElementById('sup-q-fb');

    function renderQ() {
      const sc = SCENARIOS[qIdx];
      qPrompt.textContent = sc.prompt;
      qScore.textContent = `已通关：${passedQ.size} / ${SCENARIOS.length}`;
      pickD = null; pickA = null;
      document.querySelectorAll('[data-qdtype]').forEach(b => b.classList.remove('active-btn'));
      document.querySelectorAll('[data-qarch]').forEach(b => b.classList.remove('active-btn'));
      qFb.className = 'ex-fb'; qFb.textContent = '';
    }

    document.querySelectorAll('[data-qdtype]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-qdtype]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn'); pickD = b.dataset.qdtype;
    }));
    document.querySelectorAll('[data-qarch]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-qarch]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn'); pickA = b.dataset.qarch;
    }));

    document.getElementById('sup-q-check').addEventListener('click', () => {
      if (!pickD || !pickA) {
        qFb.textContent = '请同时选定“① 数据类型”与“② 首选架构”后再提交！';
        qFb.className = 'ex-fb show hint'; return;
      }
      const sc = SCENARIOS[qIdx];
      const ok = pickD === sc.dtype && pickA === sc.arch;
      if (ok) passedQ.add(qIdx);
      qScore.textContent = `已通关：${passedQ.size} / ${SCENARIOS.length}`;
      qFb.textContent = (ok ? '诊断正确！' : '不完全匹配：') + sc.explain;
      qFb.className = `ex-fb show ${ok ? 'ok' : 'no'}`;
    });
    document.getElementById('sup-q-next').addEventListener('click', () => {
      qIdx = (qIdx + 1) % SCENARIOS.length;
      renderQ();
    });

    drawApp();
    renderQ();
  })();

  /* ==================== LAB 3: Scaling Laws & Idea->Code->Experiment Cycle ==================== */
  (() => {
    const cvLaw = document.getElementById('cv-scale-law');
    const cvCyc = document.getElementById('cv-scale-cycle');
    const slM = document.getElementById('sc-m'), vM = document.getElementById('sc-m-v');
    const ckFe = document.getElementById('sc-fe');
    const slDays = document.getElementById('sc-days'), vDays = document.getElementById('sc-days-v');
    const cap = document.getElementById('sc-cap');

    const COMPS = {
      cpu1: { name: '早期单核 CPU', hours: 720, label: '30 天 / 轮', col: C.red },
      cpu8: { name: '多核 CPU', hours: 72, label: '3 天 / 轮', col: C.amber },
      gpu1: { name: '现代单 GPU', hours: 6, label: '6 小时 / 轮', col: C.blue },
      gpu8: { name: 'GPU 集群', hours: 1 / 6, label: '10 分钟 / 轮', col: C.green }
    };
    let curComp = 'gpu1';

    // Curves normalized on t in [0, 1] corresponding to log10(m) in [2, 7]
    function evalCurves(t, feBoost) {
      // Traditional ML plateaus early; with strong feature engineering starts higher in small-m zone
      const feAdd = feBoost ? 0.14 * Math.exp(-t * 4.2) : 0;
      const trad = clamp(0.46 + 0.25 * (1 - Math.exp(-t * 6.5)) + feAdd, 0, 0.99);
      const smallNN = clamp(0.44 + 0.34 * (1 - Math.exp(-t * 4.4)), 0, 0.99);
      const medNN = clamp(0.40 + 0.46 * (1 - Math.exp(-t * 3.1)), 0, 0.99);
      const largeNN = clamp(0.35 + 0.62 * (1 - Math.exp(-t * 2.15)), 0, 0.99);
      return { trad, smallNN, medNN, largeNN };
    }

    function fmtM(logM) {
      const m = Math.pow(10, logM);
      if (m < 1000) return `${Math.round(m)}`;
      if (m < 1e6) return `${(m / 1e3).toFixed(m < 1e4 ? 1 : 0)}K`;
      return `${(m / 1e6).toFixed(1)}M`;
    }

    function draw() {
      const logM = +slM.value;
      const t0 = (logM - 2.0) / 5.0;
      const fe = ckFe.checked;
      const days = +slDays.value;
      vM.textContent = `m ≈ ${fmtM(logM)}`;
      vDays.textContent = `${days} 天`;

      // --- Left Canvas: Andrew Ng's Iconic Scaling Law Plot ---
      const { ctx, w, h } = prepCanvas(cvLaw);
      const padL = 44, padR = 20, padT = 28, padB = 42;
      const pw = w - padL - padR, ph = h - padT - padB;
      const sx = t => padL + t * pw;
      const sy = y => padT + (1 - (y - 0.30) / 0.70) * ph;

      // Small-data vs Big-data shading
      ctx.fillStyle = 'rgba(217, 119, 6, 0.06)';
      ctx.fillRect(padL, padT, pw * 0.28, ph);
      ctx.fillStyle = 'rgba(5, 150, 105, 0.06)';
      ctx.fillRect(padL + pw * 0.62, padT, pw * 0.38, ph);
      txt(ctx, '小数据区', padL + pw * 0.14, padT + 14, { size: 10.5, weight: 700, fill: C.amberDark, align: 'center' });
      txt(ctx, '(特征工程主导)', padL + pw * 0.14, padT + 27, { size: 9.5, fill: C.amberDark, align: 'center' });
      txt(ctx, '大数据规模红利区', padL + pw * 0.81, padT + 14, { size: 10.5, weight: 700, fill: C.greenDark, align: 'center' });

      // Grid
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [0.4, 0.55, 0.7, 0.85, 1.0].forEach(yv => {
        ctx.beginPath(); ctx.moveTo(padL, sy(yv)); ctx.lineTo(padL + pw, sy(yv)); ctx.stroke();
        txt(ctx, `${Math.round(yv * 100)}%`, padL - 6, sy(yv), { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      });
      [2, 3, 4, 5, 6, 7].forEach(lm => {
        const x = sx((lm - 2) / 5);
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
        txt(ctx, `10^${lm}`, x, padT + ph + 14, { size: 9.5, font: F_MONO, fill: C.soft, align: 'center' });
      });
      ctx.strokeStyle = C.border; ctx.strokeRect(padL, padT, pw, ph);
      txt(ctx, '带标签训练数据量 m（对数刻度）', padL + pw / 2, h - 10, { size: 11, weight: 600, fill: C.ink2, align: 'center' });
      txt(ctx, '性能', padL - 6, padT - 12, { size: 10.5, weight: 700, fill: C.ink2, align: 'right' });

      const series = [
        { key: 'trad', name: '传统 ML (SVM/LR)', col: C.red },
        { key: 'smallNN', name: '小型 NN', col: C.amber },
        { key: 'medNN', name: '中型 NN', col: C.blue },
        { key: 'largeNN', name: '大型 NN', col: C.green }
      ];

      series.forEach(s => {
        ctx.strokeStyle = s.col; ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const t = i / 100;
          const v = evalCurves(t, fe)[s.key];
          const px = sx(t), py = sy(v);
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      });

      // Probe vertical line
      ctx.save(); ctx.strokeStyle = C.ink; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(sx(t0), padT); ctx.lineTo(sx(t0), padT + ph); ctx.stroke(); ctx.restore();

      const now = evalCurves(t0, fe);
      series.forEach(s => {
        ctx.fillStyle = s.col;
        ctx.beginPath(); ctx.arc(sx(t0), sy(now[s.key]), 5, 0, 7); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      });

      // Find winner at current m
      const ranked = series.map(s => ({ ...s, val: now[s.key] })).sort((a, b) => b.val - a.val);

      // --- Right Canvas: Idea -> Code -> Experiment Flywheel ---
      const { ctx: c, w: rw, h: rh } = prepCanvas(cvCyc);
      const comp = COMPS[curComp];
      // Total iterations possible in `days` (including 1.5h human coding/analysis overhead per experiment)
      const iterHours = comp.hours + 1.5;
      const cycles = Math.max(1, Math.floor((days * 24) / iterHours));

      txt(c, 'Idea → Code → Experiment 飞轮', rw / 2, 22, { size: 13, weight: 700, fill: C.ink, align: 'center' });

      const cx = rw / 2, cy = 126, R = 68;
      // Circular track
      c.strokeStyle = comp.col; c.lineWidth = 3;
      c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();

      // 3 nodes on triangle (top: Idea, bottom-right: Code, bottom-left: Experiment)
      const nodes = [
        { ang: -Math.PI / 2, lbl: 'Idea', sub: '产生想法', fill: '#eff6ff', st: C.blue },
        { ang: Math.PI / 6, lbl: 'Code', sub: '编写代码', fill: '#fffbeb', st: C.amber },
        { ang: 5 * Math.PI / 6, lbl: 'Experiment', sub: '运行实验', fill: '#ecfdf5', st: C.green }
      ];
      // Directional arrowheads on circle
      [-Math.PI / 6, Math.PI / 2, -5 * Math.PI / 6].forEach(a => {
        const ax = cx + R * Math.cos(a), ay = cy + R * Math.sin(a);
        const tx = -Math.sin(a), ty = Math.cos(a);
        arrow(c, ax - tx * 10, ay - ty * 10, ax + tx * 2, ay + ty * 2, comp.col, 2.4);
      });

      nodes.forEach(n => {
        const nx = cx + R * Math.cos(n.ang), ny = cy + R * Math.sin(n.ang);
        rrect(c, nx - 44, ny - 21, 88, 42, 9);
        c.fillStyle = n.fill; c.fill(); c.strokeStyle = n.st; c.lineWidth = 1.8; c.stroke();
        txt(c, n.lbl, nx, ny - 6, { size: 11.5, font: F_MONO, weight: 700, fill: n.st, align: 'center' });
        txt(c, n.sub, nx, ny + 10, { size: 10.5, fill: C.ink2, align: 'center' });
      });

      // Center counter inside wheel
      txt(c, `${cycles} 轮`, cx, cy - 5, { size: 22, font: F_MONO, weight: 700, fill: comp.col, align: 'center' });
      txt(c, `${days} 天内可完成`, cx, cy + 16, { size: 10.5, fill: C.soft, align: 'center' });

      // Bottom summary card
      rrect(c, 16, 224, rw - 32, 60, 8);
      c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = C.border; c.lineWidth = 1.2; c.stroke();
      txt(c, `硬件：${comp.name}（单次训练 ${comp.label}）`, rw / 2, 244, { size: 11.5, weight: 700, fill: comp.col, align: 'center' });
      const speedRatio = Math.round(720 / comp.hours);
      txt(c, `训练吞吐提速约 ${speedRatio}×，研发试错密度呈数量级提升`, rw / 2, 266, { size: 11, fill: C.ink2, align: 'center' });

      cap.textContent = t0 < 0.28
        ? `当前处于小数据区（m ≈ ${fmtM(logM)}）：此时领先者是「${ranked[0].name}」（${(ranked[0].val * 100).toFixed(1)}%）。小样本时手工特征工程往往比盲目堆大模型更关键！`
        : `当前处于中/大数据区（m ≈ ${fmtM(logM)}）：传统 ML 已停滞在 ${(now.trad * 100).toFixed(1)}% 高原，而大型 NN 攀升至 ${(now.largeNN * 100).toFixed(1)}%，领先传统算法 +${((now.largeNN - now.trad) * 100).toFixed(1)} 个百分点！`;

      setMetrics('sc-metrics', [
        ['当前最优模型', ranked[0].name, ranked[0].key === 'largeNN' ? 'green' : 'amber'],
        ['传统 ML 性能', `${(now.trad * 100).toFixed(1)}%`, 'red'],
        ['大型 NN 性能', `${(now.largeNN * 100).toFixed(1)}%`, 'green'],
        [`${days} 天可迭代次数`, `${cycles} 轮实验`, 'blue']
      ]);
    }

    [slM, ckFe, slDays].forEach(el => el.addEventListener('input', draw));
    document.querySelectorAll('#sc-comp-tabs .lab-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#sc-comp-tabs .lab-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        curComp = btn.dataset.comp;
        draw();
      });
    });
    draw();
  })();

  /* ==================== LAB 4: ReLU vs Sigmoid Gradient Descent Speed Race ==================== */
  (() => {
    const cvC = document.getElementById('cv-rs-curve');
    const cvR = document.getElementById('cv-rs-race');
    const slZ0 = document.getElementById('rs-z0'), slLr = document.getElementById('rs-lr');
    const vZ0 = document.getElementById('rs-z0-v'), vLr = document.getElementById('rs-lr-v');
    const cap = document.getElementById('rs-cap');

    const TARGET = 0.1; // Both Sigmoid(z) and ReLU(z) can attain 0.1
    let zSig = 3.6, zRelu = 3.6, e0Sig = 1, e0Relu = 1;
    let histSig = [1], histRelu = [1], stepCount = 0, timer = null;

    function stopAnim() { if (timer) { clearInterval(timer); timer = null; } }

    function reset() {
      stopAnim();
      const z0 = +slZ0.value;
      vZ0.textContent = (z0 >= 0 ? '+' : '') + z0.toFixed(1);
      vLr.textContent = (+slLr.value).toFixed(2);
      zSig = z0; zRelu = z0;
      e0Sig = Math.max(1e-4, Math.abs(sigmoid(z0) - TARGET));
      e0Relu = Math.max(1e-4, Math.abs(Math.max(0, z0) - TARGET));
      histSig = [1.0];
      histRelu = [1.0];
      stepCount = 0;
      draw();
    }

    function stepOnce() {
      const lr = +slLr.value;
      // Sigmoid gradient descent on L = 0.5 * (sigmoid(z) - TARGET)^2
      const aS = sigmoid(zSig);
      const dS = (aS - TARGET) * (aS * (1 - aS));
      zSig = clamp(zSig - lr * dS, -6, 6);

      // ReLU gradient descent on L = 0.5 * (max(0, z) - TARGET)^2
      const aR = Math.max(0, zRelu);
      const gR = zRelu > 0 ? 1 : 0;
      const dR = (aR - TARGET) * gR;
      zRelu = clamp(zRelu - lr * dR, -6, 6);

      stepCount++;
      histSig.push(clamp(Math.abs(sigmoid(zSig) - TARGET) / e0Sig, 0, 1.2));
      histRelu.push(clamp(Math.abs(Math.max(0, zRelu) - TARGET) / e0Relu, 0, 1.2));
      if (histSig.length > 125) { histSig.shift(); histRelu.shift(); }
    }

    function draw() {
      vZ0.textContent = (+slZ0.value >= 0 ? '+' : '') + (+slZ0.value).toFixed(1);
      vLr.textContent = (+slLr.value).toFixed(2);

      // --- Left Canvas: Curves + Live Balls + Tangent Slopes ---
      const { ctx, w, h } = prepCanvas(cvC);
      const pad = 38, pw = w - pad * 2, ph = h - pad * 2;
      const ZMIN = -5, ZMAX = 5.5, YMIN = -0.3, YMAX = 4.2;
      const sx = z => pad + (z - ZMIN) / (ZMAX - ZMIN) * pw;
      const sy = y => pad + (YMAX - clamp(y, YMIN, YMAX)) / (YMAX - YMIN) * ph;

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [0, 1, 2, 3, 4].forEach(yv => {
        ctx.beginPath(); ctx.moveTo(pad, sy(yv)); ctx.lineTo(pad + pw, sy(yv)); ctx.stroke();
        txt(ctx, String(yv), pad - 6, sy(yv), { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      });
      ctx.strokeStyle = C.border;
      ctx.beginPath(); ctx.moveTo(sx(0), pad); ctx.lineTo(sx(0), pad + ph);
      ctx.moveTo(pad, sy(0)); ctx.lineTo(pad + pw, sy(0)); ctx.stroke();
      ctx.strokeRect(pad, pad, pw, ph);

      // Target line y* = 0.1
      ctx.save(); ctx.strokeStyle = C.green; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(pad, sy(TARGET)); ctx.lineTo(pad + pw, sy(TARGET)); ctx.stroke(); ctx.restore();
      txt(ctx, '目标 y*=0.1', pad + pw - 4, sy(TARGET) - 10, { size: 9.5, font: F_MONO, fill: C.greenDark, align: 'right' });

      // Sigmoid curve
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.4; ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const z = ZMIN + (ZMAX - ZMIN) * i / 140;
        i ? ctx.lineTo(sx(z), sy(sigmoid(z))) : ctx.moveTo(sx(z), sy(sigmoid(z)));
      }
      ctx.stroke();

      // ReLU curve
      ctx.strokeStyle = C.amber; ctx.lineWidth = 2.4; ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const z = ZMIN + (ZMAX - ZMIN) * i / 140;
        const y = Math.min(YMAX, Math.max(0, z));
        i ? ctx.lineTo(sx(z), sy(y)) : ctx.moveTo(sx(z), sy(y));
      }
      ctx.stroke();

      // Tangent segment for Sigmoid
      const aS = sigmoid(zSig), slopeS = aS * (1 - aS);
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx(zSig - 0.9), sy(aS - slopeS * 0.9));
      ctx.lineTo(sx(zSig + 0.9), sy(aS + slopeS * 0.9));
      ctx.stroke();

      // Balls
      ctx.fillStyle = C.blue;
      ctx.beginPath(); ctx.arc(sx(zSig), sy(aS), 6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke();

      const aR = Math.max(0, zRelu), slopeR = zRelu > 0 ? 1 : 0;
      ctx.fillStyle = C.amber;
      ctx.beginPath(); ctx.arc(sx(zRelu), sy(Math.min(YMAX, aR)), 6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke();

      txt(ctx, `Sigmoid 斜率=${slopeS.toFixed(4)}`, pad + 8, pad + 14, { size: 10.5, font: F_MONO, weight: 700, fill: C.blue });
      txt(ctx, `ReLU 斜率=${slopeR.toFixed(1)}`, pad + 8, pad + 30, { size: 10.5, font: F_MONO, weight: 700, fill: C.amberDark });

      // --- Right Canvas: Relative Error Convergence Race ---
      const { ctx: c, w: rw, h: rh } = prepCanvas(cvR);
      const rpad = 40, rpw = rw - rpad - 20, rph = rh - rpad - 28;
      const ry = v => 24 + (1 - clamp(v, 0, 1.05) / 1.05) * rph;

      c.strokeStyle = C.grid; c.lineWidth = 1;
      [0, 0.25, 0.5, 0.75, 1.0].forEach(tv => {
        c.beginPath(); c.moveTo(rpad, ry(tv)); c.lineTo(rpad + rpw, ry(tv)); c.stroke();
        txt(c, `${Math.round(tv * 100)}%`, rpad - 6, ry(tv), { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      });
      c.strokeStyle = C.border; c.strokeRect(rpad, 24, rpw, rph);
      txt(c, `已运行梯度下降：${stepCount} 步`, rpad + rpw / 2, rh - 10, { size: 11, font: F_MONO, weight: 600, fill: C.ink2, align: 'center' });

      const nPts = Math.max(2, histSig.length);
      const plotLine = (arr, col) => {
        c.strokeStyle = col; c.lineWidth = 2.6; c.beginPath();
        arr.forEach((v, i) => {
          const x = rpad + (i / (nPts - 1)) * rpw;
          i ? c.lineTo(x, ry(v)) : c.moveTo(x, ry(v));
        });
        c.stroke();
      };
      if (histSig.length > 1) {
        plotLine(histSig, C.blue);
        plotLine(histRelu, C.amber);
      } else {
        txt(c, '点击「同步训练 60 步」开始竞速对比', rpad + rpw / 2, 24 + rph / 2, { size: 12, weight: 600, fill: C.soft, align: 'center' });
      }

      const remS = histSig[histSig.length - 1] * 100;
      const remR = histRelu[histRelu.length - 1] * 100;

      if (+slZ0.value <= 0) {
        cap.textContent = `非正区间观察（z₀ = ${(+slZ0.value).toFixed(1)} ≤ 0）：ReLU 在非正输入处导数为 0，参数纹丝不动；而 Sigmoid 虽斜率较小（${slopeS.toFixed(4)}），仍在缓慢调整。`;
      } else if (stepCount === 0) {
        cap.textContent = `起点 z₀ = +${(+slZ0.value).toFixed(1)}：Sigmoid 此处切线斜率仅 ${slopeS.toFixed(4)}（接近平坦），而 ReLU 斜率高达 1.0！点击“同步训练 60 步”看差距。`;
      } else {
        cap.textContent = `同步训练 ${stepCount} 步后：ReLU 残余误差已降至 ${remR.toFixed(1)}%，而 Sigmoid 因平坦区梯度微弱仍残留 ${remS.toFixed(1)}% ——这正是 §1.4 改用 ReLU 显著加速训练的数学直觉！`;
      }

      setMetrics('rs-metrics', [
        ['Sigmoid 当前斜率 σ\'(z)', slopeS.toFixed(4), slopeS < 0.05 ? 'red' : 'blue'],
        ['ReLU 当前斜率 g\'(z)', slopeR.toFixed(1), slopeR > 0 ? 'green' : 'red'],
        ['Sigmoid 残余误差', `${remS.toFixed(1)}%`, remS > 60 ? 'red' : 'blue'],
        ['ReLU 残余误差', `${remR.toFixed(1)}%`, remR < 10 ? 'green' : 'amber']
      ]);
    }

    slZ0.addEventListener('input', reset);
    slLr.addEventListener('input', () => { vLr.textContent = (+slLr.value).toFixed(2); });
    document.getElementById('rs-reset').addEventListener('click', reset);
    document.getElementById('rs-step').addEventListener('click', () => { stopAnim(); stepOnce(); draw(); });
    document.getElementById('rs-run').addEventListener('click', () => {
      stopAnim();
      let left = 30;
      timer = setInterval(() => {
        stepOnce(); stepOnce();
        draw();
        if (--left <= 0) stopAnim();
      }, 36);
    });
    document.querySelectorAll('[data-rsz]').forEach(btn => {
      btn.addEventListener('click', () => { slZ0.value = btn.dataset.rsz; reset(); });
    });

    reset();
  })();

  /* ==================== 5 Auto-Graded Exercises ==================== */
  (() => {
    const solved = new Set();
    const chosen = {};
    const TOTAL = 5;

    const updateMastery = () => {
      document.getElementById('mastery-count').textContent = `${solved.size} / ${TOTAL}`;
      document.getElementById('mastery-fill').style.width = `${(solved.size / TOTAL) * 100}%`;
    };
    const parseNum = id => {
      const s = document.getElementById(id).value.trim().replace(/−/g, '-');
      return s === '' ? NaN : Number(s);
    };
    const near = (v, t, tol = 0.05) => Number.isFinite(v) && Math.abs(v - t) <= tol;

    ['ex2', 'ex3', 'ex4', 'ex5'].forEach(exId => {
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
        hint: '分别代入 0.4x − 20 再取 max(0, ·)：① 0.4×120 − 20 = 28；② 0.4×30 − 20 = −8，经 ReLU 修正截断为 0！',
        check: () => {
          const y1 = parseNum('in-ex1-y1'), y2 = parseNum('in-ex1-y2');
          if (near(y1, 28, 0.05) && near(y2, 0, 0.01)) {
            return [true, '完全正确！① 0.4×120 − 20 = 28 > 0，输出 28 万元；② 0.4×30 − 20 = −8 < 0，ReLU 自动修正为 0 万元，杜绝负房价。'];
          }
          const errs = [];
          if (!near(y1, 28, 0.05)) errs.push('ŷ₁ = max(0, 0.4×120 − 20) = 28');
          if (!near(y2, 0, 0.01)) errs.push('ŷ₂ = max(0, 0.4×30 − 20) = max(0, −8) = 0');
          return [false, `再核对一下：${errs.join('；')}。`];
        }
      },
      ex2: {
        hint: '回忆口诀：表格/广告 → Standard NN；图像 → CNN；音频/语言序列 → RNN；多传感器融合（自动驾驶）→ Hybrid 定制网络。',
        check: () => {
          const v = chosen.ex2; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex2 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！在线广告属结构化表格用 Standard NN，图像用 CNN，音频/文本序列用 RNN，自动驾驶融合视觉与雷达需 Hybrid 定制架构。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：Standard NN 对应广告，CNN 对应照片打标签，RNN 对应语音/翻译，Hybrid 对应自动驾驶。'];
        }
      },
      ex3: {
        hint: '区分“数据库表格列”与“像素/原始音频/单词”，并牢记 §1.3 提到的短期商业经济价值同样大量来自结构化数据。',
        check: () => {
          const v = chosen.ex3; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex3 .ex-choice'); btns[2].classList.add('right');
          if (v === 2) return [true, '完全正确！深度学习既打破了计算机理解非结构化数据的壁垒，也在结构化数据（广告、推荐、企业预测）上创造了巨额商业价值。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 C：图像/音频/文本是非结构化数据，数据库表格列是结构化数据，两类场景神经网络都非常有用。'];
        }
      },
      ex4: {
        hint: '注意吴恩达在 §1.4 的特别提醒：曲线最左侧（小数据区）算法排序不固定，特征工程常决定胜负；右侧大数据区则是“大网络 + 大数据”的天下。',
        check: () => {
          const v = chosen.ex4; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex4 .ex-choice'); btns[2].classList.add('right');
          if (v === 2) return [true, '完全正确！记住两个关键点：小数据区看特征工程与细节；大数据区传统算法遇高原，必须配合大网络规模才能持续攀升。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 C：横轴 m 是带标签训练样本量，小数据时 SVM 配合好特征也能胜出，大数据时 Large NN 才持续领先。'];
        }
      },
      ex5: {
        hint: 'Sigmoid 在绝对值较大处斜率近乎 0 拖慢梯度下降，ReLU 在正半轴斜率为 1（负半轴为 0）；快速计算缩短 Idea→Code→Experiment 循环。',
        check: () => {
          const v = chosen.ex5; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex5 .ex-choice'); btns[0].classList.add('right');
          if (v === 0) return [true, '通关！ReLU 解决了正区平坦梯度消失、极大提速梯度下降；更快的计算则让团队把单次实验从数月缩到分钟/小时级，驱动高频迭代创新。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 A：注意 ReLU 仅在正半轴梯度为 1（负半轴为 0），而非全实数轴；且快速计算的关键价值是加速 Idea→Code→Experiment 循环。'];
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
