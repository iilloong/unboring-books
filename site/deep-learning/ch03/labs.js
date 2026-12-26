/* ch03/labs.js — 《浅层神经网络（§3.1–§3.11）》6 套交互式实验室 + 实时训练引擎 + 自动判题 */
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

  // 可复现正态分布随机数（Box-Muller）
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

  /* ==================== LAB 1: Interactive 2-Layer Network Topology ==================== */
  (() => {
    const svg = document.getElementById('svg-topo');
    const slN0 = document.getElementById('topo-n0'), slN1 = document.getElementById('topo-n1');
    const vN0 = document.getElementById('topo-n0-v'), vN1 = document.getElementById('topo-n1-v');
    const cap = document.getElementById('topo-cap');

    let seed = 42;
    let selLayer = 1, selIdx = 0; // 默认选中隐藏层第 1 个神经元
    let xVec = [], W1 = [], b1 = [], W2 = [], b2 = 0;

    function rebuild() {
      const n0 = +slN0.value, n1 = +slN1.value;
      vN0.textContent = n0; vN1.textContent = n1;
      if (selLayer === 1 && selIdx >= n1) selIdx = 0;
      const g = makeRng(seed + n0 * 17 + n1 * 31);
      xVec = Array.from({ length: n0 }, () => +(g() * 1.2).toFixed(1));
      W1 = Array.from({ length: n1 }, () => Array.from({ length: n0 }, () => +(g() * 0.9).toFixed(1)));
      b1 = Array.from({ length: n1 }, () => +(g() * 0.4).toFixed(1));
      W2 = Array.from({ length: n1 }, () => +(g() * 1.1).toFixed(1));
      b2 = +(g() * 0.3).toFixed(1);
      render();
    }

    function render() {
      const n0 = xVec.length, n1 = W1.length;
      const z1 = W1.map((row, k) => row.reduce((s, w, j) => s + w * xVec[j], b1[k]));
      const a1 = z1.map(z => Math.tanh(z));
      const z2 = W2.reduce((s, w, k) => s + w * a1[k], b2);
      const a2 = sigmoid(z2);

      const ns = 'http://www.w3.org/2000/svg';
      const el = (tag, attrs = {}, text = '') => {
        const n = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        if (text) n.textContent = text;
        return n;
      };
      svg.innerHTML = '';

      const X0 = 86, X1 = 276, X2 = 452;
      const yPos = (count, i) => 56 + (212 / Math.max(1, count - 1)) * i * (count === 1 ? 0 : 1) + (count === 1 ? 106 : 0);

      // Layer titles
      svg.append(el('text', { x: X0, y: 24, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 12, 'font-weight': 700, fill: C.soft }, `第0层 输入 x (${n0})`));
      svg.append(el('text', { x: X1, y: 24, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 12, 'font-weight': 700, fill: C.blue }, `第1层 隐藏层 a^[1] (${n1})`));
      svg.append(el('text', { x: X2, y: 24, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 12, 'font-weight': 700, fill: C.greenDark }, '第2层 输出 ŷ (1)'));

      // Edges L0 -> L1
      for (let k = 0; k < n1; k++) {
        for (let j = 0; j < n0; j++) {
          const active = selLayer === 1 && selIdx === k;
          svg.append(el('line', {
            x1: X0 + 22, y1: yPos(n0, j), x2: X1 - 22, y2: yPos(n1, k),
            stroke: active ? C.blue : '#dcd6ca',
            'stroke-width': active ? 2.4 : 1.1,
            opacity: active ? 0.95 : 0.65
          }));
        }
      }
      // Edges L1 -> L2
      for (let k = 0; k < n1; k++) {
        const active = selLayer === 2;
        svg.append(el('line', {
          x1: X1 + 22, y1: yPos(n1, k), x2: X2 - 24, y2: 162,
          stroke: active ? C.green : '#dcd6ca',
          'stroke-width': active ? 2.4 : 1.2,
          opacity: active ? 0.95 : 0.7
        }));
      }

      // L0 Input Nodes
      for (let j = 0; j < n0; j++) {
        const y = yPos(n0, j);
        svg.append(el('circle', { cx: X0, cy: y, r: 21, fill: '#f3efe6', stroke: C.border, 'stroke-width': 1.6 }));
        svg.append(el('text', { x: X0, y: y - 4, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 11, 'font-weight': 700, fill: C.ink }, `x${j + 1}`));
        svg.append(el('text', { x: X0, y: y + 10, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 10.5, fill: C.soft }, xVec[j].toFixed(1)));
      }

      // L1 Hidden Nodes (Interactive!)
      for (let k = 0; k < n1; k++) {
        const y = yPos(n1, k);
        const isSel = selLayer === 1 && selIdx === k;
        const gNode = el('g', { style: 'cursor:pointer' });
        gNode.append(el('circle', {
          cx: X1, cy: y, r: 21,
          fill: isSel ? '#eff6ff' : '#ffffff',
          stroke: isSel ? C.blue : '#94a3b8',
          'stroke-width': isSel ? 2.6 : 1.5
        }));
        gNode.append(el('text', { x: X1, y: y - 4, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 11, 'font-weight': 700, fill: isSel ? C.blue : C.ink }, `a₁^[1]`.replace('₁', String(k + 1))));
        gNode.append(el('text', { x: X1, y: y + 10, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 10.5, fill: C.blue }, a1[k].toFixed(2)));
        gNode.addEventListener('click', () => { selLayer = 1; selIdx = k; render(); });
        gNode.addEventListener('mouseenter', () => { selLayer = 1; selIdx = k; render(); });
        svg.append(gNode);
      }

      // L2 Output Node (Interactive!)
      const gOut = el('g', { style: 'cursor:pointer' });
      const outSel = selLayer === 2;
      gOut.append(el('circle', {
        cx: X2, cy: 162, r: 24,
        fill: outSel ? '#ecfdf5' : '#ffffff',
        stroke: outSel ? C.green : C.greenDark,
        'stroke-width': outSel ? 2.8 : 1.8
      }));
      gOut.append(el('text', { x: X2, y: 158, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 11.5, 'font-weight': 700, fill: C.greenDark }, 'ŷ=a^[2]'));
      gOut.append(el('text', { x: X2, y: 173, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 11, 'font-weight': 700, fill: C.green }, a2.toFixed(3)));
      gOut.addEventListener('click', () => { selLayer = 2; selIdx = 0; render(); });
      gOut.addEventListener('mouseenter', () => { selLayer = 2; selIdx = 0; render(); });
      svg.append(gOut);

      // Right-hand Weight Matrix Box (W^[1] or W^[2])
      const mx = 524, my = 48, mw = 236, mh = 228;
      svg.append(el('rect', { x: mx, y: my, width: mw, height: mh, rx: 10, fill: '#ffffff', stroke: C.border, 'stroke-width': 1.4 }));
      if (selLayer === 1) {
        svg.append(el('text', { x: mx + 14, y: my + 24, 'font-family': F_MONO, 'font-size': 12.5, 'font-weight': 700, fill: C.blue }, `W^[1]  shape (${n1}, ${n0})`));
        const rh = Math.min(30, (mh - 64) / n1);
        for (let k = 0; k < n1; k++) {
          const ry = my + 38 + k * (rh + 3);
          const hi = k === selIdx;
          svg.append(el('rect', { x: mx + 10, y: ry, width: mw - 20, height: rh, rx: 5, fill: hi ? '#eff6ff' : '#faf8f4', stroke: hi ? C.blue : '#e4dfd5', 'stroke-width': hi ? 1.6 : 1 }));
          const rowStr = `[ ${W1[k].map(v => (v >= 0 ? ' ' : '') + v.toFixed(1)).join(', ')} ]`;
          svg.append(el('text', { x: mx + 18, y: ry + rh / 2 + 4, 'font-family': F_MONO, 'font-size': 11, 'font-weight': hi ? 700 : 500, fill: hi ? C.blue : C.soft }, rowStr));
        }
        svg.append(el('text', { x: mx + 14, y: my + mh - 12, 'font-family': F_MONO, 'font-size': 11, fill: C.amberDark, 'font-weight': 600 }, `选中第 ${selIdx + 1} 行 w_${selIdx + 1}^[1]ᵀ · x + b_${selIdx + 1}^[1]`));
        cap.textContent = `隐藏单元 #${selIdx + 1}：z_${selIdx + 1}^[1] = ${W1[selIdx].map((w, j) => `(${w.toFixed(1)})(${xVec[j].toFixed(1)})`).join(' + ')} + (${b1[selIdx].toFixed(1)}) = ${z1[selIdx].toFixed(2)}  →  a_${selIdx + 1}^[1] = tanh(${z1[selIdx].toFixed(2)}) = ${a1[selIdx].toFixed(3)}`;
      } else {
        svg.append(el('text', { x: mx + 14, y: my + 26, 'font-family': F_MONO, 'font-size': 12.5, 'font-weight': 700, fill: C.greenDark }, `W^[2]  shape (1, ${n1})`));
        svg.append(el('rect', { x: mx + 10, y: my + 46, width: mw - 20, height: 42, rx: 6, fill: '#ecfdf5', stroke: C.green, 'stroke-width': 1.6 }));
        svg.append(el('text', { x: mx + mw / 2, y: my + 71, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 11.2, 'font-weight': 700, fill: C.greenDark }, `[ ${W2.map(v => v.toFixed(1)).join(', ')} ]`));
        svg.append(el('text', { x: mx + 14, y: my + 124, 'font-family': F_MONO, 'font-size': 12, fill: C.ink }, `偏置 b^[2] = ${b2.toFixed(1)}  (1, 1)`));
        svg.append(el('text', { x: mx + 14, y: my + 152, 'font-family': F_MONO, 'font-size': 12, fill: C.blue }, `z^[2] = W^[2]·a^[1] + b^[2] = ${z2.toFixed(3)}`));
        svg.append(el('text', { x: mx + 14, y: my + 180, 'font-family': F_MONO, 'font-size': 12.5, 'font-weight': 700, fill: C.greenDark }, `ŷ = σ(z^[2]) = ${a2.toFixed(4)}`));
        cap.textContent = `输出单元将 ${n1} 个隐藏特征激活值 a^[1] 线性加权求和得 z^[2] = ${z2.toFixed(3)}，再经 Sigmoid 输出预测概率 ŷ = ${a2.toFixed(4)}。`;
      }

      const params = n1 * n0 + n1 + n1 + 1;
      setMetrics('topo-metrics', [
        ['W^[1] / b^[1]', `(${n1}, ${n0}) / (${n1}, 1)`, 'blue'],
        ['W^[2] / b^[2]', `(1, ${n1}) / (1, 1)`, 'green'],
        ['网络总可学参数量', `${params} 个`, 'amber'],
        ['当前最终预测 ŷ', a2.toFixed(4), '']
      ]);
    }

    slN0.addEventListener('input', rebuild);
    slN1.addEventListener('input', rebuild);
    document.getElementById('topo-rand').addEventListener('click', () => { seed += 13; rebuild(); });
    rebuild();
  })();

  /* ==================== LAB 2: Multi-Sample Matrix 2D Indexer ==================== */
  (() => {
    const cv = document.getElementById('cv-multi');
    const slN1 = document.getElementById('ms-n1'), slM = document.getElementById('ms-m');
    const vN1 = document.getElementById('ms-n1-v'), vM = document.getElementById('ms-m-v');
    const cap = document.getElementById('ms-cap');

    let selR = 1, selC = 2;
    let aRect = { x: 0, y: 0, cell: 28, r: 4, c: 6 };

    function draw() {
      const n1 = +slN1.value, m = +slM.value, n0 = 3;
      vN1.textContent = n1; vM.textContent = m;
      if (selR >= n1) selR = n1 - 1;
      if (selC >= m) selC = m - 1;

      const { ctx, w, h } = prepCanvas(cv);
      const cell = clamp(Math.min(132 / n1, 210 / m), 22, 32);
      const midY = h / 2 + 6;

      const w1W = n0 * cell, w1H = n1 * cell;
      const xW = m * cell, xH = n0 * cell;
      const aW = m * cell, aH = n1 * cell;
      const totalW = w1W + 38 + xW + 56 + aW;
      let ox = (w - totalW) / 2;

      // W^[1] (n1, 3)
      const w1Y = midY - w1H / 2;
      txt(ctx, `W^[1] (${n1}×${n0})`, ox + w1W / 2, w1Y - 15, { size: 12.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });
      for (let r = 0; r < n1; r++) {
        for (let c = 0; c < n0; c++) {
          const hi = r === selR;
          ctx.fillStyle = hi ? C.amberSoft : '#ffffff';
          ctx.fillRect(ox + c * cell, w1Y + r * cell, cell, cell);
          ctx.strokeStyle = hi ? C.amber : C.border;
          ctx.lineWidth = hi ? 1.8 : 1;
          ctx.strokeRect(ox + c * cell, w1Y + r * cell, cell, cell);
        }
      }
      txt(ctx, `第 ${selR + 1} 行`, ox - 8, w1Y + (selR + 0.5) * cell, { size: 11, font: F_MONO, weight: 700, fill: C.amberDark, align: 'right' });

      ox += w1W + 19;
      txt(ctx, '·', ox, midY, { size: 22, weight: 700, align: 'center' });
      ox += 19;

      // X (3, m)
      const xY = midY - xH / 2;
      txt(ctx, `X (${n0}×${m})`, ox + xW / 2, xY - 15, { size: 12.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
      for (let r = 0; r < n0; r++) {
        for (let c = 0; c < m; c++) {
          const hi = c === selC;
          ctx.fillStyle = hi ? C.blueSoft : '#ffffff';
          ctx.fillRect(ox + c * cell, xY + r * cell, cell, cell);
          ctx.strokeStyle = hi ? C.blue : C.border;
          ctx.lineWidth = hi ? 1.8 : 1;
          ctx.strokeRect(ox + c * cell, xY + r * cell, cell, cell);
        }
      }
      txt(ctx, `x^(${selC + 1})`, ox + (selC + 0.5) * cell, xY + xH + 14, { size: 11, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

      ox += xW + 28;
      txt(ctx, '→ g(·)', ox, midY, { size: 12, font: F_MONO, weight: 700, fill: C.soft, align: 'center' });
      ox += 28;

      // A^[1] (n1, m)
      const aY = midY - aH / 2;
      aRect = { x: ox, y: aY, cell, r: n1, c: m };
      txt(ctx, `A^[1] (${n1}×${m})  [可悬停/点击]`, ox + aW / 2, aY - 15, { size: 12.5, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });
      for (let r = 0; r < n1; r++) {
        for (let c = 0; c < m; c++) {
          const isSel = r === selR && c === selC;
          const sameR = r === selR, sameC = c === selC;
          ctx.fillStyle = isSel ? C.green : (sameR || sameC ? C.greenSoft : '#ffffff');
          ctx.fillRect(ox + c * cell, aY + r * cell, cell, cell);
          ctx.strokeStyle = isSel ? C.greenDark : C.border;
          ctx.lineWidth = isSel ? 2 : 1;
          ctx.strokeRect(ox + c * cell, aY + r * cell, cell, cell);
          if (isSel) {
            txt(ctx, `a`, ox + (c + 0.5) * cell, aY + (r + 0.5) * cell, { size: 12, font: F_MONO, weight: 700, fill: '#fff', align: 'center' });
          }
        }
      }
      // 双向坐标说明箭头文字
      txt(ctx, `→ 水平：样本 (1) … (${m})`, ox + aW / 2, aY + aH + 16, { size: 11.5, font: F_MONO, weight: 600, fill: C.blue, align: 'center' });
      txt(ctx, `↓ 垂直：隐藏单元 1…${n1}`, ox + aW + 8, midY, { size: 11, font: F_MONO, weight: 600, fill: C.amberDark });

      cap.textContent = `选中格子 A^[1][${selR}, ${selC}] = a_${selR + 1}^[1](${selC + 1})：代表「第 ${selC + 1} 个训练样本」在「第 1 层第 ${selR + 1} 个隐藏单元」的激活值，由 W^[1] 第 ${selR + 1} 行与样本列 x^(${selC + 1}) 点积加偏置后经激活函数算出。`;
    }

    function hit(e) {
      const r = cv.getBoundingClientRect();
      const sx = (e.clientX - r.left) * (+cv.dataset.lw / r.width);
      const sy = (e.clientY - r.top) * (+cv.dataset.lh / r.height);
      const cc = Math.floor((sx - aRect.x) / aRect.cell);
      const rr = Math.floor((sy - aRect.y) / aRect.cell);
      if (rr >= 0 && rr < aRect.r && cc >= 0 && cc < aRect.c) { selR = rr; selC = cc; draw(); }
    }
    cv.addEventListener('click', hit);
    cv.addEventListener('mousemove', e => { if (e.buttons === 0) hit(e); });
    slN1.addEventListener('input', draw);
    slM.addEventListener('input', draw);
    draw();
  })();

  /* ==================== LAB 3: 4 Activation Functions & Derivatives ==================== */
  (() => {
    const cvV = document.getElementById('cv-act-val');
    const cvD = document.getElementById('cv-act-der');
    const slZ = document.getElementById('act-z'), slE = document.getElementById('act-eps');
    const vZ = document.getElementById('act-z-v'), vE = document.getElementById('act-eps-v');

    function draw() {
      const z0 = +slZ.value, eps = +slE.value;
      vZ.textContent = z0.toFixed(1); vE.textContent = eps.toFixed(2);
      const ZMIN = -6, ZMAX = 6;
      const pad = 38;

      const list = [
        { name: 'Sigmoid', col: C.blue, dash: [], f: z => sigmoid(z), df: z => { const a = sigmoid(z); return a * (1 - a); } },
        { name: 'Tanh', col: C.green, dash: [], f: z => Math.tanh(z), df: z => { const a = Math.tanh(z); return 1 - a * a; } },
        { name: 'ReLU', col: C.amber, dash: [], f: z => Math.max(0, z), df: z => (z > 0 ? 1 : 0) },
        { name: 'Leaky ReLU', col: C.purple, dash: [5, 4], f: z => (z >= 0 ? z : eps * z), df: z => (z >= 0 ? 1 : eps) }
      ];

      function plot(cv, yMin, yMax, isDer) {
        const { ctx, w, h } = prepCanvas(cv);
        const pw = w - pad * 2, ph = h - pad * 2;
        const sx = z => pad + (z - ZMIN) / (ZMAX - ZMIN) * pw;
        const sy = y => pad + (yMax - clamp(y, yMin, yMax)) / (yMax - yMin) * ph;

        ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
        const ticks = isDer ? [0, 0.25, 0.5, 0.75, 1.0] : [-1, 0, 1, 2, 3];
        ticks.forEach(tv => {
          ctx.beginPath(); ctx.moveTo(pad, sy(tv)); ctx.lineTo(pad + pw, sy(tv)); ctx.stroke();
          txt(ctx, tv.toFixed(isDer ? 2 : 0), pad - 6, sy(tv), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
        });
        ctx.strokeStyle = C.border;
        ctx.beginPath();
        ctx.moveTo(sx(0), pad); ctx.lineTo(sx(0), pad + ph);
        ctx.moveTo(pad, sy(0)); ctx.lineTo(pad + pw, sy(0));
        ctx.stroke();
        ctx.strokeRect(pad, pad, pw, ph);

        // Probe line
        ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(sx(z0), pad); ctx.lineTo(sx(z0), pad + ph); ctx.stroke(); ctx.restore();

        list.forEach(item => {
          ctx.save();
          ctx.strokeStyle = item.col; ctx.lineWidth = 2.3; ctx.setLineDash(item.dash);
          ctx.beginPath();
          for (let i = 0; i <= 160; i++) {
            const z = ZMIN + (ZMAX - ZMIN) * i / 160;
            const y = isDer ? item.df(z) : item.f(z);
            const px = sx(z), py = sy(y);
            i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
          ctx.stroke();
          ctx.restore();

          const yNow = isDer ? item.df(z0) : item.f(z0);
          ctx.fillStyle = item.col;
          ctx.beginPath(); ctx.arc(sx(z0), sy(yNow), 4.8, 0, 7); ctx.fill();
        });
      }

      plot(cvV, -1.5, 3.6, false);
      plot(cvD, -0.08, 1.18, true);

      setMetrics('act-metrics', list.map(it => [
        it.name,
        `g=${it.f(z0).toFixed(3)} | g'=${it.df(z0).toFixed(3)}`,
        it.name === 'Tanh' ? 'green' : it.name === 'Sigmoid' ? 'blue' : it.name === 'ReLU' ? 'amber' : ''
      ]));
    }

    slZ.addEventListener('input', draw);
    slE.addEventListener('input', draw);
    document.querySelectorAll('[data-az]').forEach(b => b.addEventListener('click', () => { slZ.value = b.dataset.az; draw(); }));
    draw();
  })();

  /* ==================== LAB 4: Real-Time Non-Linearity Trainer (XOR & Rings) ==================== */
  (() => {
    const cvP = document.getElementById('cv-nl-plane');
    const cvL = document.getElementById('cv-nl-loss');
    let dsKind = 'xor', actKind = 'linear';
    let data = [], net = null, losses = [], epochs = 0, animTimer = null;

    function makeDataset(kind) {
      const g = makeRng(kind === 'xor' ? 101 : 202);
      const pts = [];
      if (kind === 'xor') {
        const centers = [[-1.1, -1.1, 0], [1.1, 1.1, 0], [-1.1, 1.1, 1], [1.1, -1.1, 1]];
        centers.forEach(([cx, cy, y]) => {
          for (let i = 0; i < 12; i++) {
            pts.push({ x1: clamp(cx + g() * 0.36, -1.9, 1.9), x2: clamp(cy + g() * 0.36, -1.9, 1.9), y });
          }
        });
      } else {
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2 + g() * 0.1;
          const r = 0.42 + Math.abs(g() * 0.18);
          pts.push({ x1: r * Math.cos(ang), x2: r * Math.sin(ang), y: 1 });
        }
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2 + g() * 0.1;
          const r = 1.45 + g() * 0.16;
          pts.push({ x1: clamp(r * Math.cos(ang), -1.9, 1.9), x2: clamp(r * Math.sin(ang), -1.9, 1.9), y: 0 });
        }
      }
      return pts;
    }

    let initSeed = 7;
    function initNet() {
      const H = 6;
      const g = makeRng(initSeed);
      const scale = actKind === 'relu' ? 0.75 : 0.9;
      net = {
        H,
        W1: Array.from({ length: H }, () => [g() * scale, g() * scale]),
        b1: Array.from({ length: H }, () => g() * 0.2),
        W2: Array.from({ length: H }, () => g() * 0.8),
        b2: 0
      };
      epochs = 0;
      losses = [evalNet().loss];
    }

    function fwdOne(x1, x2) {
      const { H, W1, b1, W2, b2 } = net;
      const z1 = new Float64Array(H), a1 = new Float64Array(H);
      let z2 = b2;
      for (let k = 0; k < H; k++) {
        const z = W1[k][0] * x1 + W1[k][1] * x2 + b1[k];
        z1[k] = z;
        const a = actKind === 'linear' ? z : actKind === 'tanh' ? Math.tanh(z) : Math.max(0, z);
        a1[k] = a;
        z2 += W2[k] * a;
      }
      const a2 = clamp(sigmoid(z2), 1e-6, 1 - 1e-6);
      return { z1, a1, z2, a2 };
    }

    function evalNet() {
      let loss = 0, ok = 0;
      for (const p of data) {
        const { a2 } = fwdOne(p.x1, p.x2);
        loss += -(p.y * Math.log(a2) + (1 - p.y) * Math.log(1 - a2));
        if ((a2 >= 0.5 ? 1 : 0) === p.y) ok++;
      }
      return { loss: loss / data.length, acc: ok / data.length };
    }

    function trainSteps(steps) {
      const m = data.length, H = net.H;
      const lr = actKind === 'linear' ? 0.15 : actKind === 'tanh' ? 0.55 : 0.35;
      for (let s = 0; s < steps; s++) {
        const dW1 = Array.from({ length: H }, () => [0, 0]);
        const db1 = new Float64Array(H);
        const dW2 = new Float64Array(H);
        let db2 = 0, loss = 0;
        for (const p of data) {
          const { z1, a1, a2 } = fwdOne(p.x1, p.x2);
          loss += -(p.y * Math.log(a2) + (1 - p.y) * Math.log(1 - a2));
          const dz2 = a2 - p.y;
          db2 += dz2;
          for (let k = 0; k < H; k++) {
            dW2[k] += dz2 * a1[k];
            const gPrime = actKind === 'linear' ? 1 : actKind === 'tanh' ? (1 - a1[k] * a1[k]) : (z1[k] > 0 ? 1 : 0);
            const dz1 = net.W2[k] * dz2 * gPrime;
            dW1[k][0] += dz1 * p.x1;
            dW1[k][1] += dz1 * p.x2;
            db1[k] += dz1;
          }
        }
        for (let k = 0; k < H; k++) {
          net.W2[k] -= lr * dW2[k] / m;
          net.W1[k][0] -= lr * dW1[k][0] / m;
          net.W1[k][1] -= lr * dW1[k][1] / m;
          net.b1[k] -= lr * db1[k] / m;
        }
        net.b2 -= lr * db2 / m;
        epochs++;
        if (s % 4 === 0 || s === steps - 1) losses.push(loss / m);
      }
      if (losses.length > 140) losses = losses.slice(-140);
    }

    function draw() {
      // Plane
      const { ctx: g, w, h } = prepCanvas(cvP);
      const pad = 28, pw = w - pad * 2, ph = h - pad * 2;
      const XMIN = -2.1, XMAX = 2.1;
      const toX = x => pad + (x - XMIN) / (XMAX - XMIN) * pw;
      const toY = y => pad + (XMAX - y) / (XMAX - XMIN) * ph;

      const stepPx = 8;
      for (let gx = 0; gx < pw; gx += stepPx) {
        for (let gy = 0; gy < ph; gy += stepPx) {
          const x1 = XMIN + (gx + stepPx / 2) / pw * (XMAX - XMIN);
          const x2 = XMAX - (gy + stepPx / 2) / ph * (XMAX - XMIN);
          const p = fwdOne(x1, x2).a2;
          const d = Math.abs(p - 0.5) * 2;
          g.fillStyle = p >= 0.5
            ? `rgba(29,78,216,${(0.06 + d * 0.28).toFixed(3)})`
            : `rgba(220,38,38,${(0.06 + d * 0.28).toFixed(3)})`;
          g.fillRect(pad + gx, pad + gy, stepPx, stepPx);
        }
      }
      g.strokeStyle = C.border; g.lineWidth = 1; g.strokeRect(pad, pad, pw, ph);
      for (const p of data) {
        g.beginPath(); g.arc(toX(p.x1), toY(p.x2), 4.8, 0, 7);
        g.fillStyle = p.y === 1 ? C.blue : C.red; g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.stroke();
      }

      // Loss curve
      const { ctx: c, w: lw, h: lh } = prepCanvas(cvL);
      const lpad = 38, lpw = lw - lpad * 2, lph = lh - lpad * 2;
      const YMAX = 1.05;
      const ly = v => lpad + (1 - clamp(v, 0, YMAX) / YMAX) * lph;

      c.strokeStyle = C.grid; c.lineWidth = 1;
      [0, 0.25, 0.5, 0.693, 1.0].forEach(v => {
        c.beginPath(); c.moveTo(lpad, ly(v)); c.lineTo(lpad + lpw, ly(v)); c.stroke();
        txt(c, v.toFixed(2), lpad - 6, ly(v), { size: 9.5, font: F_MONO, fill: v === 0.693 ? C.red : C.soft, align: 'right' });
      });
      c.save(); c.strokeStyle = C.red; c.setLineDash([4, 3]); c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(lpad, ly(0.693)); c.lineTo(lpad + lpw, ly(0.693)); c.stroke(); c.restore();
      txt(c, '瞎猜基线 ln2≈0.693', lpad + lpw - 6, ly(0.693) - 10, { size: 10.5, font: F_MONO, fill: C.red, align: 'right' });
      c.strokeStyle = C.border; c.strokeRect(lpad, lpad, lpw, lph);

      if (losses.length > 1) {
        c.strokeStyle = actKind === 'linear' ? C.red : C.blue;
        c.lineWidth = 2.6; c.beginPath();
        losses.forEach((v, i) => {
          const x = lpad + (i / (losses.length - 1)) * lpw;
          i ? c.lineTo(x, ly(v)) : c.moveTo(x, ly(v));
        });
        c.stroke();
      }

      const ev = evalNet();
      setMetrics('nl-metrics', [
        ['当前隐藏层激活', actKind.toUpperCase(), actKind === 'linear' ? 'red' : 'blue'],
        ['累计训练步数', `${epochs} 步`, ''],
        ['交叉熵代价 J', ev.loss.toFixed(4), ev.loss < 0.15 ? 'green' : (ev.loss > 0.6 ? 'red' : 'amber')],
        ['分类准确率', `${Math.round(ev.acc * 100)}%`, ev.acc >= 0.9 ? 'green' : 'red']
      ]);
    }

    function stopAnim() { if (animTimer) { clearInterval(animTimer); animTimer = null; } }
    function resetAll() { stopAnim(); data = makeDataset(dsKind); initNet(); draw(); }

    document.getElementById('nl-train').addEventListener('click', () => {
      stopAnim();
      let left = 15;
      animTimer = setInterval(() => {
        trainSteps(20);
        draw();
        if (--left <= 0) stopAnim();
      }, 45);
    });
    document.getElementById('nl-step').addEventListener('click', () => { stopAnim(); trainSteps(20); draw(); });
    document.getElementById('nl-reset').addEventListener('click', () => { initSeed += 11; resetAll(); });

    document.querySelectorAll('#nl-data-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#nl-data-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); dsKind = b.dataset.ds; resetAll();
    }));
    document.querySelectorAll('#nl-act-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#nl-act-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); actKind = b.dataset.act; resetAll();
    }));
    resetAll();
  })();

  /* ==================== LAB 5: 6-Step Backprop Matrix Dimensions ==================== */
  (() => {
    const cv = document.getElementById('cv-bp');
    const slN0 = document.getElementById('bp-n0'), slN1 = document.getElementById('bp-n1'), slM = document.getElementById('bp-m');
    const vN0 = document.getElementById('bp-n0-v'), vN1 = document.getElementById('bp-n1-v'), vM = document.getElementById('bp-m-v');
    const cap = document.getElementById('bp-cap');
    let cur = 0;

    function drawBox(ctx, x, y, r, c, cell, title, shp, fill, stroke) {
      const w = c * cell, h = r * cell;
      rrect(ctx, x, y, w, h, 5);
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = 'rgba(28,35,48,0.12)'; ctx.lineWidth = 1;
      for (let i = 1; i < c; i++) { ctx.beginPath(); ctx.moveTo(x + i * cell, y); ctx.lineTo(x + i * cell, y + h); ctx.stroke(); }
      for (let j = 1; j < r; j++) { ctx.beginPath(); ctx.moveTo(x, y + j * cell); ctx.lineTo(x + w, y + j * cell); ctx.stroke(); }
      txt(ctx, title, x + w / 2, y - 14, { size: 12.5, font: F_MONO, weight: 700, fill: stroke, align: 'center' });
      txt(ctx, shp, x + w / 2, y + h + 15, { size: 11, font: F_MONO, weight: 600, fill: C.soft, align: 'center' });
    }

    function draw() {
      const n0 = +slN0.value, n1 = +slN1.value, m = +slM.value, n2 = 1;
      vN0.textContent = n0; vN1.textContent = n1; vM.textContent = m;
      const { ctx, w, h } = prepCanvas(cv);
      const cell = clamp(Math.min(110 / Math.max(n1, n0), 150 / m), 11, 18);
      const midY = h / 2 + 6;

      if (cur === 0) {
        const mw = m * cell, tot = mw * 3 + 76; let x = (w - tot) / 2;
        drawBox(ctx, x, midY - cell / 2, n2, m, cell, 'A^[2]', `(1, ${m})`, C.greenSoft, C.greenDark); x += mw + 19;
        txt(ctx, '−', x, midY, { size: 18, weight: 700, align: 'center' }); x += 19;
        drawBox(ctx, x, midY - cell / 2, n2, m, cell, 'Y', `(1, ${m})`, C.amberSoft, C.amberDark); x += mw + 19;
        txt(ctx, '=', x, midY, { size: 18, weight: 700, align: 'center' }); x += 19;
        drawBox(ctx, x, midY - cell / 2, n2, m, cell, 'dZ^[2]', `(1, ${m})`, C.redSoft, C.red);
        cap.textContent = `① dZ^[2] = A^[2] − Y：输出层采用 Sigmoid + 交叉熵，误差直接相减得 (1, ${m})。`;
      } else if (cur === 1) {
        const w1 = m * cell, w2 = n1 * cell, w3 = n1 * cell;
        const tot = 48 + w1 + 36 + w2 + 40 + w3; let x = (w - tot) / 2;
        txt(ctx, `1/${m} ·`, x + 18, midY, { size: 13.5, font: F_MONO, weight: 700, fill: C.soft, align: 'center' }); x += 48;
        drawBox(ctx, x, midY - cell / 2, n2, m, cell, 'dZ^[2]', `(1, ${m})`, C.redSoft, C.red); x += w1 + 18;
        txt(ctx, '·', x, midY, { size: 22, weight: 700, align: 'center' }); x += 18;
        drawBox(ctx, x, midY - (m * cell) / 2, m, n1, cell, 'A^[1]ᵀ', `(${m}, ${n1})`, C.blueSoft, C.blue); x += w2 + 20;
        txt(ctx, '=', x, midY, { size: 18, weight: 700, align: 'center' }); x += 20;
        drawBox(ctx, x, midY - cell / 2, n2, n1, cell, 'dW^[2]', `(1, ${n1})`, C.greenSoft, C.greenDark);
        cap.textContent = `② dW^[2] = (1/${m}) dZ^[2] · A^[1]ᵀ：内维 m=${m} 相乘求和消去，输出 (1, ${n1}) 与 W^[2] 同形。`;
      } else if (cur === 2) {
        const w1 = m * cell, tot = w1 + 140 + cell * 1.4; let x = (w - tot) / 2;
        drawBox(ctx, x, midY - cell / 2, n2, m, cell, 'dZ^[2]', `(1, ${m})`, C.redSoft, C.red); x += w1 + 70;
        txt(ctx, `sum(axis=1, keepdims) / ${m} →`, x, midY, { size: 11.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' }); x += 70;
        drawBox(ctx, x, midY - cell * 0.7, 1, 1, cell * 1.4, 'db^[2]', '(1, 1)', C.greenSoft, C.greenDark);
        cap.textContent = `③ db^[2] = (1/${m}) np.sum(dZ2, axis=1, keepdims=True)：保留二维形状 (1, 1)，杜绝 Rank-1 退化！`;
      } else if (cur === 3) {
        const w1 = cell, w2 = m * cell, w3 = m * cell, w4 = m * cell;
        const tot = w1 + 26 + w2 + 34 + w3 + 34 + w4; let x = (w - tot) / 2;
        drawBox(ctx, x, midY - (n1 * cell) / 2, n1, n2, cell, 'W^[2]ᵀ', `(${n1},1)`, C.amberSoft, C.amberDark); x += w1 + 13;
        txt(ctx, '·', x, midY, { size: 20, weight: 700, align: 'center' }); x += 13;
        drawBox(ctx, x, midY - cell / 2, n2, m, cell, 'dZ^[2]', `(1,${m})`, C.redSoft, C.red); x += w2 + 17;
        txt(ctx, '⊙ *', x, midY, { size: 13.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' }); x += 17;
        drawBox(ctx, x, midY - (n1 * cell) / 2, n1, m, cell, "g^[1]'(Z^[1])", `(${n1},${m})`, C.blueSoft, C.blue); x += w3 + 17;
        txt(ctx, '=', x, midY, { size: 18, weight: 700, align: 'center' }); x += 17;
        drawBox(ctx, x, midY - (n1 * cell) / 2, n1, m, cell, 'dZ^[1]', `(${n1},${m})`, C.redSoft, C.red);
        cap.textContent = `④ 重点核心：先矩阵乘 W^[2]ᵀ·dZ^[2] 得 (${n1},${m})（即 dA^[1]），再与局部导数 g^[1]'(Z^[1]) 做逐元素乘积 *！`;
      } else if (cur === 4) {
        const w1 = m * cell, w2 = n0 * cell, w3 = n0 * cell;
        const tot = 48 + w1 + 36 + w2 + 40 + w3; let x = (w - tot) / 2;
        txt(ctx, `1/${m} ·`, x + 18, midY, { size: 13.5, font: F_MONO, weight: 700, fill: C.soft, align: 'center' }); x += 48;
        drawBox(ctx, x, midY - (n1 * cell) / 2, n1, m, cell, 'dZ^[1]', `(${n1}, ${m})`, C.redSoft, C.red); x += w1 + 18;
        txt(ctx, '·', x, midY, { size: 22, weight: 700, align: 'center' }); x += 18;
        drawBox(ctx, x, midY - (m * cell) / 2, m, n0, cell, 'Xᵀ', `(${m}, ${n0})`, C.blueSoft, C.blue); x += w2 + 20;
        txt(ctx, '=', x, midY, { size: 18, weight: 700, align: 'center' }); x += 20;
        drawBox(ctx, x, midY - (n1 * cell) / 2, n1, n0, cell, 'dW^[1]', `(${n1}, ${n0})`, C.greenSoft, C.greenDark);
        cap.textContent = `⑤ dW^[1] = (1/${m}) dZ^[1] · Xᵀ：Xᵀ 等同于 A^[0]ᵀ，内维 m=${m} 消去，精准匹配 W^[1] 的 (${n1}, ${n0})！`;
      } else {
        const w1 = m * cell, tot = w1 + 148 + cell; let x = (w - tot) / 2;
        drawBox(ctx, x, midY - (n1 * cell) / 2, n1, m, cell, 'dZ^[1]', `(${n1}, ${m})`, C.redSoft, C.red); x += w1 + 74;
        txt(ctx, `sum(axis=1, keepdims) / ${m} →`, x, midY, { size: 11.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' }); x += 74;
        drawBox(ctx, x, midY - (n1 * cell) / 2, n1, 1, cell, 'db^[1]', `(${n1}, 1)`, C.greenSoft, C.greenDark);
        cap.textContent = `⑥ db^[1] = (1/${m}) np.sum(dZ1, axis=1, keepdims=True)：沿水平轴跨 ${m} 个样本求和，保持二维列向量 (${n1}, 1)。`;
      }
    }

    [slN0, slN1, slM].forEach(el => el.addEventListener('input', draw));
    document.querySelectorAll('[data-bp]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-bp]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn'); cur = +b.dataset.bp; draw();
    }));
    draw();
  })();

  /* ==================== LAB 6: 3-Way Symmetry Breaking & Saturation Lab ==================== */
  (() => {
    const cv = document.getElementById('cv-init');
    const epLbl = document.getElementById('init-epoch');
    const cap = document.getElementById('init-cap');

    // 带不对称偏置的非线性 2D 数据集：让全零组权重移动至非零值却严格三行相等，小随机组流畅收敛，过大组卡死在饱和区
    const ds = [
      [-1.4, -1.1, 0], [-1.1, -1.4, 0], [1.3, 1.4, 0], [1.5, 1.1, 0],
      [-1.3, 1.3, 1], [-1.0, 1.5, 1], [1.4, -1.2, 1], [1.1, -1.4, 1],
      [0.15, 0.25, 1], [-0.2, 0.35, 1]
    ];

    let models = [], epoch = 0, timer = null;

    function createModels() {
      models = [
        { name: '① 全零 W = 0', col: C.red, W1: [[0, 0], [0, 0], [0, 0]], b1: [0, 0, 0], W2: [0, 0, 0], b2: 0, hist: [] },
        { name: '② 小随机 (未饱和)', col: C.green, W1: [[0.7, -0.6], [-0.6, 0.7], [0.5, 0.5]], b1: [0, 0, 0], W2: [0.8, 0.8, -0.8], b2: 0, hist: [] },
        { name: '③ 过大随机 (饱和)', col: C.amber, W1: [[18, 0.5], [16, -0.5], [17, 0.3]], b1: [0, 0, 0], W2: [10, -9, 8], b2: 0, hist: [] }
      ];
      epoch = 0;
      models.forEach(m => m.hist.push(evalLoss(m)));
    }

    function evalLoss(M) {
      let s = 0;
      for (const [x1, x2, y] of ds) {
        let z2 = M.b2;
        for (let k = 0; k < 3; k++) {
          const a1 = sigmoid(M.W1[k][0] * x1 + M.W1[k][1] * x2 + M.b1[k]);
          z2 += M.W2[k] * a1;
        }
        const a2 = clamp(sigmoid(z2), 1e-6, 1 - 1e-6);
        s += -(y * Math.log(a2) + (1 - y) * Math.log(1 - a2));
      }
      return s / ds.length;
    }

    function stepModel(M, lr = 2.0) {
      const m = ds.length;
      const dW1 = [[0, 0], [0, 0], [0, 0]], db1 = [0, 0, 0], dW2 = [0, 0, 0];
      let db2 = 0;
      for (const [x1, x2, y] of ds) {
        const a1 = [0, 0, 0];
        let z2 = M.b2;
        for (let k = 0; k < 3; k++) {
          a1[k] = sigmoid(M.W1[k][0] * x1 + M.W1[k][1] * x2 + M.b1[k]);
          z2 += M.W2[k] * a1[k];
        }
        const a2 = clamp(sigmoid(z2), 1e-6, 1 - 1e-6);
        const dz2 = a2 - y;
        db2 += dz2;
        for (let k = 0; k < 3; k++) {
          dW2[k] += dz2 * a1[k];
          const dz1 = M.W2[k] * dz2 * a1[k] * (1 - a1[k]);
          dW1[k][0] += dz1 * x1;
          dW1[k][1] += dz1 * x2;
          db1[k] += dz1;
        }
      }
      for (let k = 0; k < 3; k++) {
        M.W2[k] -= lr * dW2[k] / m;
        M.W1[k][0] -= lr * dW1[k][0] / m;
        M.W1[k][1] -= lr * dW1[k][1] / m;
        M.b1[k] -= lr * db1[k] / m;
      }
      M.b2 -= lr * db2 / m;
      M.hist.push(evalLoss(M));
      if (M.hist.length > 160) M.hist.shift();
    }

    function draw() {
      epLbl.textContent = `已同步迭代：${epoch} 步`;
      const { ctx, w, h } = prepCanvas(cv);

      // 上半区：三组 W^[1] 权重矩阵各行实时值
      const cardW = (w - 48) / 3, cardH = 128;
      models.forEach((M, idx) => {
        const x = 16 + idx * (cardW + 8), y = 14;
        rrect(ctx, x, y, cardW, cardH, 9);
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.strokeStyle = M.col; ctx.lineWidth = 1.6; ctx.stroke();
        txt(ctx, M.name, x + 12, y + 18, { size: 12.5, weight: 700, fill: M.col });
        txt(ctx, `Loss = ${M.hist[M.hist.length - 1].toFixed(3)}`, x + cardW - 10, y + 18, { size: 11, font: F_MONO, weight: 700, fill: C.ink, align: 'right' });

        for (let r = 0; r < 3; r++) {
          const ry = y + 36 + r * 26;
          rrect(ctx, x + 10, ry, cardW - 20, 21, 4);
          ctx.fillStyle = idx === 0 ? C.redSoft : '#faf8f4'; ctx.fill();
          const rowTxt = `行${r + 1}: [${M.W1[r][0].toFixed(3)}, ${M.W1[r][1].toFixed(3)}]`;
          txt(ctx, rowTxt, x + 18, ry + 11, { size: 11, font: F_MONO, weight: idx === 0 ? 700 : 500, fill: idx === 0 ? C.red : C.ink });
        }
        const foot = idx === 0 ? '三行永远完全相等（对称锁死）' : idx === 1 ? '各行成功分化，学习不同特征' : '初始落入饱和区，几乎冻住';
        txt(ctx, foot, x + 12, y + cardH - 10, { size: 10.8, fill: M.col, weight: 600 });
      });

      // 下半区：三组 Loss 曲线对比图
      const gx = 52, gy = 162, gw = w - 72, gh = h - gy - 26;
      const YMAX = 2.4;
      const sy = v => gy + (1 - clamp(v, 0, YMAX) / YMAX) * gh;

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [0, 0.7, 1.4, 2.1].forEach(v => {
        ctx.beginPath(); ctx.moveTo(gx, sy(v)); ctx.lineTo(gx + gw, sy(v)); ctx.stroke();
        txt(ctx, v.toFixed(1), gx - 8, sy(v), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      ctx.strokeStyle = C.border; ctx.strokeRect(gx, gy, gw, gh);
      txt(ctx, '三组初始化策略的代价函数 J 实时下降曲线对比', gx + 8, gy + 13, { size: 11.5, weight: 700, fill: C.ink });

      models.forEach(M => {
        if (M.hist.length < 2) return;
        ctx.strokeStyle = M.col; ctx.lineWidth = 2.4; ctx.beginPath();
        M.hist.forEach((v, i) => {
          const x = gx + (i / (M.hist.length - 1)) * gw;
          i ? ctx.lineTo(x, sy(v)) : ctx.moveTo(x, sy(v));
        });
        ctx.stroke();
      });

      const diff0 = Math.abs(models[0].W1[0][0] - models[0].W1[1][0]);
      const diff1 = Math.abs(models[1].W1[0][0] - models[1].W1[1][0]);
      setMetrics('init-metrics', [
        ['W=0 行1与行2差异', diff0.toFixed(6), 'red'],
        ['小随机 行1与行2差异', diff1.toFixed(4), 'green'],
        ['小随机当前 Loss', models[1].hist[models[1].hist.length - 1].toFixed(3), 'green'],
        ['过大初始化当前 Loss', models[2].hist[models[2].hist.length - 1].toFixed(3), 'amber']
      ]);
      cap.textContent = epoch === 0
        ? '点击“三组同步训练 +40 步”观察 W=0 如何对称锁死、小随机如何迅速分化收敛。'
        : `迭代 ${epoch} 步后：全零组 3 行权重差严格为 0.000000（彻底对称锁死）；小随机组各行已显著分化、Loss 流畅下降；过大组因梯度饱和严重滞后。`;
    }

    function stopT() { if (timer) { clearInterval(timer); timer = null; } }
    document.getElementById('init-run').addEventListener('click', () => {
      stopT();
      let left = 40;
      timer = setInterval(() => {
        for (let q = 0; q < 3; q++) {
          models.forEach(m => stepModel(m));
          epoch++;
        }
        draw();
        if (--left <= 0) stopT();
      }, 36);
    });
    document.getElementById('init-step').addEventListener('click', () => { stopT(); models.forEach(m => stepModel(m)); epoch++; draw(); });
    document.getElementById('init-reset').addEventListener('click', () => { stopT(); createModels(); draw(); });

    createModels();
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
      const s = document.getElementById(id).value.trim().replace(/−/g, '-');
      return s === '' ? NaN : Number(s);
    };
    const near = (v, t, tol = 0.015) => Number.isFinite(v) && Math.abs(v - t) <= tol;

    ['ex1', 'ex3', 'ex4', 'ex5'].forEach(exId => {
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
        hint: '通式 W^[l] 形状为 (n^[l], n^[l-1])；激活矩阵 A^[1] 形状为 (n^[1], m)，垂直索引隐藏单元、水平索引样本。',
        check: () => {
          const v = chosen.ex1; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex1 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！W^[1]:(5,8)、A^[1]:(5,100)、W^[2]:(1,5)；第 3 行第 7 列对应第 7 个样本在第 1 层第 3 个隐藏单元的激活值 a_3^[1](7)。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：牢记“W^[l] 永远是 (本层单元数, 上层单元数)”，且“A^[l] 垂直是神经元、水平是样本”。'];
        }
      },
      ex2: {
        hint: '① tanh 导数为 1 − a² = 1 − 0.6² = 1 − 0.36；② σ(0) = 0.5，故 σ\'(0) = 0.5 × (1 − 0.5)。',
        check: () => {
          const t = parseNum('in-ex2-t'), s = parseNum('in-ex2-s');
          if (near(t, 0.64, 0.01) && near(s, 0.25, 0.01)) {
            return [true, '全对！① 1 − 0.6² = 0.64；② σ\'(0) = 0.5 × 0.5 = 0.25（这也是 Tanh 在原点最大斜率 1.0 是 Sigmoid 最大斜率 0.25 四倍的原因）。'];
          }
          return [false, '再算一下：① 1 − 0.6² = 0.64；② σ(0)(1 − σ(0)) = 0.5 × 0.5 = 0.25。'];
        }
      },
      ex3: {
        hint: '回忆 §3.7 证明：线性函数的任意多层复合 W^[4]W^[3]W^[2]W^[1]x 仍只是一个单层线性函数 W\'x。',
        check: () => {
          const v = chosen.ex3; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex3 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！无论堆叠多少层、每层有多少个神经元，没有非线性激活函数就只能学线性决策边界。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：线性变换乘线性变换还是线性变换，叠 100 层也画不出 XOR 的非线性边界。'];
        }
      },
      ex4: {
        hint: '方程 (4) 需要：W2 转置后与 dZ2 做矩阵乘法，再与 Tanh 导数 (1 − A1²) 做逐元素乘法 *。',
        check: () => {
          const v = chosen.ex4; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex4 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！np.dot(W2.T, dZ2) 得到 (n1, m)，再通过 * 与 Tanh 导数 (1 − A1²) 逐元素相乘（选项 D 错用成 Sigmoid 导数了）。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：注意三点——W2 必须转置、两项之间是逐元素乘 *（不能 np.dot）、Tanh 的导数是 1 − A1²。'];
        }
      },
      ex5: {
        hint: '对称性破缺只需要权重 W 随机（偏置 b 可置 0），且为了避免 Sigmoid/Tanh 初始落入饱和区，随机数要乘小数（如 0.01）。',
        check: () => {
          const v = chosen.ex5; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex5 .ex-choice'); btns[2].classList.add('right');
          if (v === 2) return [true, '完全正确！小随机数初始化 W 既打破对称性、又避开 Sigmoid/Tanh 饱和区；偏置 b 初始化为 0 毫无问题。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 C：大随机数会让激活陷入平坦饱和区，全零 W 会触发对称锁死。'];
        }
      },
      ex6: {
        hint: 'dz^[2] = a^[2] − y = 0.7 − 1 = −0.3；再按 dz_k^[1] = W_{1,k}^[2] · dz^[2] · ReLU\'(z_k^[1]) 分别计算，注意 z_2^[1] = −1.5 < 0 时 ReLU 导数为 0！',
        check: () => {
          const dz2 = parseNum('in-ex6-dz2'), d1 = parseNum('in-ex6-dz11'), d2 = parseNum('in-ex6-dz12');
          if (near(dz2, -0.3, 0.01) && near(d1, -0.15, 0.01) && near(d2, 0, 0.01)) {
            return [true, '通关！dz^[2] = −0.3；单元 1 处于 ReLU 正半区（导数 1），故 dz_1^[1] = 0.5 × (−0.3) × 1 = −0.15；单元 2 处于负半区（导数 0），梯度直接被 ReLU 截断为 0！'];
          }
          const errs = [];
          if (!near(dz2, -0.3, 0.01)) errs.push('dz^[2] = 0.7 − 1 = −0.3');
          if (!near(d1, -0.15, 0.01)) errs.push('dz_1^[1] = 0.5 × (−0.3) × 1 = −0.15');
          if (!near(d2, 0, 0.01)) errs.push('z_2^[1] < 0，ReLU 导数为 0，故 dz_2^[1] = 0');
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
