/* ch04/labs.js — 《深层神经网络（§4.1–§4.8）》5 套交互式实验室 + 6 道自动判题实算题 */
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
    amberSoft: 'rgba(217, 119, 6, 0.15)',
    green: '#059669',
    greenDark: '#047857',
    greenSoft: 'rgba(5, 150, 105, 0.14)',
    red: '#dc2626',
    redDark: '#b91c1c',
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

  function arrow(ctx, x1, y1, x2, y2, color, width = 2, dashed = false) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const hl = 7 + width * 0.6;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hl * Math.cos(ang - 0.42), y2 - hl * Math.sin(ang - 0.42));
    ctx.lineTo(x2 - hl * Math.cos(ang + 0.42), y2 - hl * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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

  /* ==================== LAB 1: L-Layer Architecture & Matrix Dimension Checker ==================== */
  (() => {
    const svg = document.getElementById('svg-l1-net');
    const ctrlsWrap = document.getElementById('l1-layer-ctrls');
    const tbody = document.getElementById('l1-table-body');
    const cap = document.getElementById('l1-cap');
    const slM = document.getElementById('l1-m');
    const vM = document.getElementById('l1-m-v');
    const lBadge = document.getElementById('l1-L-badge');
    const btnRem = document.getElementById('l1-rem-layer');
    const btnAdd = document.getElementById('l1-add-layer');

    let dims = [2, 3, 5, 4, 2, 1]; // Andrew Ng §4.4 classic 5-layer example
    let mode = 'vec'; // 'vec' | 'single'
    let selLayer = 3; // highlight layer 3 by default

    function renderPills() {
      const L = dims.length - 1;
      ctrlsWrap.innerHTML = '';
      dims.forEach((n, l) => {
        const pill = document.createElement('div');
        pill.className = 'layer-pill' + (l === selLayer ? ' active-pill' : '');
        const tag = l === 0 ? '输入 n^[0]' : l === L ? `输出 n^[${l}]` : `隐层 n^[${l}]`;
        pill.innerHTML = `<span>${tag} = <b>${n}</b></span>`;
        const bMinus = document.createElement('button');
        bMinus.type = 'button';
        bMinus.textContent = '−';
        bMinus.disabled = n <= 1;
        bMinus.addEventListener('click', (e) => {
          e.stopPropagation();
          if (dims[l] > 1) { dims[l]--; if (l > 0) selLayer = l; render(); }
        });
        const bPlus = document.createElement('button');
        bPlus.type = 'button';
        bPlus.textContent = '+';
        bPlus.disabled = n >= 8;
        bPlus.addEventListener('click', (e) => {
          e.stopPropagation();
          if (dims[l] < 8) { dims[l]++; if (l > 0) selLayer = l; render(); }
        });
        pill.append(bMinus, bPlus);
        if (l > 0) {
          pill.style.cursor = 'pointer';
          pill.addEventListener('click', () => { selLayer = l; render(); });
        }
        ctrlsWrap.append(pill);
      });
    }

    function renderSVG() {
      const L = dims.length - 1;
      const ns = 'http://www.w3.org/2000/svg';
      const el = (tag, attrs = {}, text = '') => {
        const n = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        if (text) n.textContent = text;
        return n;
      };
      svg.innerHTML = '';

      const W = 780, H = 265;
      const padX = 68;
      const xs = dims.map((_, l) => padX + (l / L) * (W - padX * 2));
      const yPos = (count, i) => {
        if (count === 1) return 134;
        const span = Math.min(182, (count - 1) * 34);
        const top = 134 - span / 2;
        return top + (i / (count - 1)) * span;
      };

      // Soft highlight column for selected layer
      const colW = Math.min(92, (W - padX * 2) / L * 0.72);
      svg.append(el('rect', {
        x: xs[selLayer] - colW / 2, y: 12, width: colW, height: H - 24,
        rx: 10, fill: '#eff6ff', stroke: '#93c5fd', 'stroke-width': 1.4, 'stroke-dasharray': '4 3'
      }));

      // Edges
      for (let l = 1; l <= L; l++) {
        const isSel = l === selLayer;
        for (let i = 0; i < dims[l - 1]; i++) {
          for (let j = 0; j < dims[l]; j++) {
            svg.append(el('line', {
              x1: xs[l - 1], y1: yPos(dims[l - 1], i),
              x2: xs[l], y2: yPos(dims[l], j),
              stroke: isSel ? C.blue : '#dcd6ca',
              'stroke-width': isSel ? 1.8 : 0.95,
              opacity: isSel ? 0.72 : 0.55
            }));
          }
        }
        // Weight matrix badge between l-1 and l
        const mx = (xs[l - 1] + xs[l]) / 2;
        svg.append(el('rect', {
          x: mx - 30, y: 232, width: 60, height: 22, rx: 5,
          fill: isSel ? C.blue : '#ffffff', stroke: isSel ? C.blue : C.border, 'stroke-width': 1.2
        }));
        svg.append(el('text', {
          x: mx, y: 247, 'text-anchor': 'middle', 'font-family': F_MONO,
          'font-size': 10.5, 'font-weight': 700, fill: isSel ? '#ffffff' : C.soft
        }, `(${dims[l]},${dims[l - 1]})`));
      }

      // Nodes & Layer Headers
      for (let l = 0; l <= L; l++) {
        const isOut = l === L, isIn = l === 0, isSel = l === selLayer;
        const gCol = el('g', { style: l > 0 ? 'cursor:pointer' : '' });
        const headTxt = isIn ? '第0层 输入' : isOut ? `第${l}层 输出` : `第${l}层 隐层`;
        gCol.append(el('text', {
          x: xs[l], y: 28, 'text-anchor': 'middle', 'font-family': F_MONO,
          'font-size': 11.5, 'font-weight': 700,
          fill: isSel ? C.blue : isOut ? C.greenDark : isIn ? C.soft : C.ink2
        }, headTxt));

        const r = dims[l] >= 7 ? 10 : dims[l] >= 5 ? 12 : 14;
        for (let i = 0; i < dims[l]; i++) {
          const cy = yPos(dims[l], i);
          gCol.append(el('circle', {
            cx: xs[l], cy, r,
            fill: isIn ? '#f3efe6' : isOut ? '#ecfdf5' : isSel ? '#dbeafe' : '#ffffff',
            stroke: isIn ? '#94a3b8' : isOut ? C.greenDark : isSel ? C.blue : '#64748b',
            'stroke-width': isSel ? 2.2 : 1.5
          }));
          if (r >= 12) {
            gCol.append(el('text', {
              x: xs[l], y: cy + 3.5, 'text-anchor': 'middle', 'font-family': F_MONO,
              'font-size': 9.5, 'font-weight': 600,
              fill: isOut ? C.greenDark : isSel ? C.blue : C.soft
            }, isIn ? `x${i + 1}` : `${i + 1}`));
          }
        }
        gCol.append(el('text', {
          x: xs[l], y: 224, 'text-anchor': 'middle', 'font-family': F_MONO,
          'font-size': 11, 'font-weight': 700, fill: isSel ? C.blue : C.ink2
        }, `n^[${l}]=${dims[l]}`));

        if (l > 0) {
          gCol.addEventListener('click', () => { selLayer = l; render(); });
        }
        svg.append(gCol);
      }
    }

    function render() {
      const L = dims.length - 1;
      if (selLayer > L) selLayer = L;
      const m = mode === 'vec' ? +slM.value : 1;
      vM.textContent = slM.value;
      slM.disabled = mode === 'single';
      lBadge.textContent = `L = ${L} 层`;
      btnRem.disabled = L <= 2;
      btnAdd.disabled = L >= 6;

      renderPills();
      renderSVG();

      // Dimension table
      let totalParams = 0;
      const colStr = mode === 'vec' ? `${m}` : '1';
      const dynCls = mode === 'vec' ? 'dim-changed' : '';
      let rowsHtml = '';
      for (let l = 1; l <= L; l++) {
        const nl = dims[l], prev = dims[l - 1];
        const pCount = nl * prev + nl;
        totalParams += pCount;
        const isSel = l === selLayer;
        rowsHtml += `<tr data-rl="${l}" class="${isSel ? 'row-sel' : ''}">
          <td>第 ${l} 层${l === L ? ' (输出)' : ''}</td>
          <td>${nl}</td>
          <td class="dim-fixed">(${nl}, ${prev})</td>
          <td class="dim-fixed">(${nl}, 1)</td>
          <td class="${dynCls}">(${nl}, ${colStr})</td>
          <td class="${dynCls}">(${nl}, ${colStr})</td>
          <td>${nl}×${prev} + ${nl} = <b>${pCount}</b></td>
        </tr>`;
      }
      tbody.innerHTML = rowsHtml;
      tbody.querySelectorAll('tr').forEach(tr => {
        tr.addEventListener('click', () => { selLayer = +tr.dataset.rl; render(); });
      });

      const nl = dims[selLayer], prev = dims[selLayer - 1];
      if (mode === 'vec') {
        cap.textContent = `选中第 ${selLayer} 层（向量化 m=${m}）：前向 Z^[${selLayer}](${nl},${m}) = W^[${selLayer}](${nl},${prev}) · A^[${selLayer - 1}](${prev},${m}) + b^[${selLayer}](${nl},1)  |  反向 dW^[${selLayer}](${nl},${prev}) = (1/${m}) dZ^[${selLayer}](${nl},${m}) · A^[${selLayer - 1}]ᵀ(${m},${prev})`;
      } else {
        cap.textContent = `选中第 ${selLayer} 层（单样本 m=1）：前向 z^[${selLayer}](${nl},1) = W^[${selLayer}](${nl},${prev}) · a^[${selLayer - 1}](${prev},1) + b^[${selLayer}](${nl},1)  |  反向 dW^[${selLayer}](${nl},${prev}) = dz^[${selLayer}](${nl},1) · a^[${selLayer - 1}]ᵀ(1,${prev})`;
      }

      setMetrics('l1-metrics', [
        ['网络总层数 L（不含输入层）', `${L} 层`, 'blue'],
        [mode === 'vec' ? '输入矩阵 X = A^[0]' : '单样本输入 x = a^[0]', `(${dims[0]}, ${colStr})`, ''],
        ['网络总可学参数量', `${totalParams} 个`, 'green'],
        ['随 m 变化的矩阵', mode === 'vec' ? `Z, A, dZ, dA → (n^[l], ${m})` : '单样本模式，列数全为 1', 'amber']
      ]);
    }

    document.querySelectorAll('#l1-mode-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#l1-mode-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      mode = b.dataset.mode;
      render();
    }));

    document.getElementById('l1-preset-ng5').addEventListener('click', () => { dims = [2, 3, 5, 4, 2, 1]; selLayer = 3; render(); });
    document.getElementById('l1-preset-ng4').addEventListener('click', () => { dims = [3, 5, 5, 3, 1]; selLayer = 2; render(); });
    document.getElementById('l1-preset-shallow').addEventListener('click', () => { dims = [3, 4, 1]; selLayer = 1; render(); });
    btnAdd.addEventListener('click', () => {
      if (dims.length - 1 < 6) {
        dims.splice(dims.length - 1, 0, 3);
        selLayer = dims.length - 2;
        render();
      }
    });
    btnRem.addEventListener('click', () => {
      if (dims.length - 1 > 2) {
        dims.splice(dims.length - 2, 1);
        selLayer = Math.min(selLayer, dims.length - 1);
        render();
      }
    });
    slM.addEventListener('input', render);
    render();
  })();

  /* ==================== LAB 2: Modular Forward / Backward Blocks & Cache Stepper ==================== */
  (() => {
    const cv = document.getElementById('cv-l2-blocks');
    const cap = document.getElementById('l2-cap');
    const badge = document.getElementById('l2-step-badge');
    const btnPrev = document.getElementById('l2-prev');
    const btnNext = document.getElementById('l2-next');
    const btnPlay = document.getElementById('l2-play');
    const btnReset = document.getElementById('l2-reset');

    let L = 3;
    let step = 0; // 0 .. 2L+1
    let timer = null;
    let hitZones = [];

    const totalSteps = () => 2 * L + 2;
    const actName = l => (l === L ? 'Sigmoid' : 'ReLU');

    function stopPlay() {
      if (timer) { clearInterval(timer); timer = null; btnPlay.textContent = '▶ 自动步进'; }
    }

    function stepInfo(s) {
      if (s < L) {
        const l = s + 1;
        return {
          phase: '前向传播 Forward',
          io: `输入 A^[${l - 1}] → 输出 A^[${l}]`,
          cache: `写入 Cache[${l}] = (Z^[${l}], W^[${l}], b^[${l}], A^[${l - 1}])`,
          eq: `Z^[${l}] = W^[${l}]A^[${l - 1}] + b^[${l}] ; A^[${l}] = ${actName(l)}(Z^[${l}])`,
          cap: `第 ${l} 层前向块（${actName(l)}）：输入 ${l === 1 ? 'A^[0] = X' : `A^[${l - 1}]`}，计算出激活 A^[${l}] 向右传递，同时将 Z^[${l}]（及 W^[${l}], b^[${l}], A^[${l - 1}]）存入琥珀色 Cache[${l}] 备用。`,
          cls: 'blue'
        };
      }
      if (s === L) {
        return {
          phase: '损失与反向起点',
          io: `输入 ŷ = A^[${L}], Y → 输出 dA^[${L}]`,
          cache: `全部 ${L} 份 Cache[1..${L}] 就绪`,
          eq: `dA^[${L}] = −Y/A^[${L}] + (1−Y)/(1−A^[${L}])`,
          cap: `前向传播抵达终点得到预测 ŷ = A^[${L}]！计算交叉熵损失 L(ŷ, y) 并对 A^[${L}] 求导得到反向递归起点 dA^[${L}]，启动深红色反向传播链。`,
          cls: 'amber'
        };
      }
      if (s <= 2 * L) {
        const l = 2 * L + 1 - s; // L down to 1
        return {
          phase: '反向传播 Backward',
          io: `输入 dA^[${l}] + Cache[${l}] → 输出 dA^[${l - 1}], dW^[${l}], db^[${l}]`,
          cache: `读取 Cache[${l}] 计算 g^[${l}]'(Z^[${l}])`,
          eq: `dZ^[${l}] = dA^[${l}] * ${actName(l)}'(Z^[${l}]) ; dW^[${l}] = (1/m)dZ^[${l}]A^[${l - 1}]ᵀ`,
          cap: `第 ${l} 层反向块：从琥珀色 Cache[${l}] 读取 Z^[${l}], W^[${l}], A^[${l - 1}]，算出梯度 dW^[${l}], db^[${l}]（绿色向下输出），并将 dA^[${l - 1}]${l === 1 ? '（监督学习训练权重时可忽略）' : ' 向左回传给上一层'}。`,
          cls: 'red'
        };
      }
      return {
        phase: '梯度下降更新',
        io: `使用所有 (dW^[l], db^[l]) 更新 (W^[l], b^[l])`,
        cache: '本轮迭代完成，准备清缓存',
        eq: 'W^[l] := W^[l] − α·dW^[l] ; b^[l] := b^[l] − α·db^[l]',
        cap: `一整轮深层网络训练闭环完成！利用反向链产出的全部梯度 dW^[1..${L}]、db^[1..${L}] 同步更新各层参数，随即进入下一轮迭代。`,
        cls: 'green'
      };
    }

    function draw() {
      const { ctx, w, h } = prepCanvas(cv);
      hitZones = [];
      const nSteps = totalSteps();
      badge.textContent = `步骤 ${step + 1} / ${nSteps}`;
      btnPrev.disabled = step === 0;
      btnNext.disabled = step === nSteps - 1;

      const leftM = 74, rightM = 122;
      const usableW = w - leftM - rightM;
      const gap = 22;
      const bw = (usableW - gap * (L - 1)) / L;
      const fwdY = 30, fwdH = 62;
      const cacheY = 124, cacheH = 44;
      const bwdY = 200, bwdH = 62;

      // Track labels on far left
      txt(ctx, 'A^[0] = X', 36, fwdY + fwdH / 2, { size: 11.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
      txt(ctx, '缓存层', 36, cacheY + cacheH / 2, { size: 11, weight: 700, fill: C.amberDark, align: 'center' });
      txt(ctx, 'dA^[0]', 36, bwdY + bwdH / 2 - 7, { size: 11, font: F_MONO, weight: 600, fill: C.soft, align: 'center' });
      txt(ctx, '(通常不用)', 36, bwdY + bwdH / 2 + 8, { size: 9.5, fill: C.soft, align: 'center' });

      // Initial arrow X -> Block 1
      arrow(ctx, 62, fwdY + fwdH / 2, leftM - 2, fwdY + fwdH / 2, step >= 0 ? C.blue : C.border, 2.2);

      for (let i = 0; i < L; i++) {
        const l = i + 1;
        const bx = leftM + i * (bw + gap);
        const fwdDone = step >= i;
        const fwdNow = step === i;
        const bwdStepIdx = 2 * L - i; // layer L -> step L+1; layer 1 -> step 2L
        const bwdDone = step >= bwdStepIdx;
        const bwdNow = step === bwdStepIdx;
        const updNow = step === 2 * L + 1;

        // Forward Block (Blue)
        rrect(ctx, bx, fwdY, bw, fwdH, 9);
        ctx.fillStyle = fwdNow ? '#dbeafe' : fwdDone ? '#eff6ff' : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = fwdNow ? C.blue : fwdDone ? '#60a5fa' : C.border;
        ctx.lineWidth = fwdNow ? 2.6 : 1.5;
        ctx.stroke();
        txt(ctx, `Forward ${l}`, bx + bw / 2, fwdY + 18, { size: 12.5, font: F_MONO, weight: 700, fill: fwdDone ? C.blue : C.soft, align: 'center' });
        txt(ctx, `Linear → ${actName(l)}`, bx + bw / 2, fwdY + 38, { size: 10.5, font: F_MONO, fill: C.ink2, align: 'center' });
        txt(ctx, `W^[${l}], b^[${l}]`, bx + bw / 2, fwdY + 52, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
        hitZones.push({ x: bx, y: fwdY, w: bw, h: fwdH, target: i });

        // Rightward forward arrow
        const nx = bx + bw;
        const nextCol = fwdDone ? C.blue : '#cbd5e1';
        arrow(ctx, nx + 2, fwdY + fwdH / 2, nx + gap - 2, fwdY + fwdH / 2, nextCol, fwdNow ? 2.6 : 1.8);
        txt(ctx, l === L ? 'ŷ=A^[L]' : `A^[${l}]`, nx + gap / 2, fwdY + fwdH / 2 - 14, {
          size: 10, font: F_MONO, weight: 700, fill: fwdDone ? C.blue : C.soft, align: 'center'
        });

        // Cache Box (Amber)
        const cacheFilled = fwdDone;
        const cacheRead = bwdNow;
        rrect(ctx, bx + 4, cacheY, bw - 8, cacheH, 7);
        ctx.fillStyle = cacheRead ? '#fef3c7' : cacheFilled ? '#fffbeb' : '#faf8f4';
        ctx.fill();
        ctx.strokeStyle = cacheRead ? C.amberDark : cacheFilled ? C.amber : C.border;
        ctx.lineWidth = (fwdNow || cacheRead) ? 2.3 : 1.3;
        ctx.stroke();
        txt(ctx, `Cache [${l}]`, bx + bw / 2, cacheY + 14, { size: 11, font: F_MONO, weight: 700, fill: cacheFilled ? C.amberDark : C.soft, align: 'center' });
        txt(ctx, `Z^[${l}], W^[${l}], b^[${l}]`, bx + bw / 2, cacheY + 31, { size: 9.6, font: F_MONO, fill: cacheFilled ? C.ink2 : '#94a3b8', align: 'center' });

        // Vertical arrow: Forward -> Cache (write)
        arrow(ctx, bx + bw / 2, fwdY + fwdH + 2, bx + bw / 2, cacheY - 2, fwdDone ? C.amber : '#cbd5e1', fwdNow ? 2.4 : 1.5, true);
        // Vertical arrow: Cache -> Backward (read)
        arrow(ctx, bx + bw / 2, cacheY + cacheH + 2, bx + bw / 2, bwdY - 2, bwdDone ? C.amberDark : '#cbd5e1', bwdNow ? 2.6 : 1.4, true);

        // Backward Block (Crimson)
        rrect(ctx, bx, bwdY, bw, bwdH, 9);
        ctx.fillStyle = bwdNow ? '#fee2e2' : bwdDone ? '#fef2f2' : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = bwdNow ? C.red : bwdDone ? '#f87171' : C.border;
        ctx.lineWidth = bwdNow ? 2.6 : 1.5;
        ctx.stroke();
        txt(ctx, `Backward ${l}`, bx + bw / 2, bwdY + 18, { size: 12.5, font: F_MONO, weight: 700, fill: bwdDone ? C.redDark : C.soft, align: 'center' });
        txt(ctx, `dZ^[${l}] = dA^[${l}]*g'`, bx + bw / 2, bwdY + 37, { size: 10.2, font: F_MONO, fill: C.ink2, align: 'center' });
        txt(ctx, `dA^[${l - 1}] = W^[${l}]ᵀdZ`, bx + bw / 2, bwdY + 51, { size: 9.8, font: F_MONO, fill: C.soft, align: 'center' });
        hitZones.push({ x: bx, y: bwdY, w: bw, h: bwdH, target: bwdStepIdx });

        // Leftward backward arrow
        if (i > 0) {
          arrow(ctx, bx - 2, bwdY + bwdH / 2, bx - gap + 2, bwdY + bwdH / 2, bwdDone ? C.red : '#cbd5e1', bwdNow ? 2.6 : 1.8);
          txt(ctx, `dA^[${l - 1}]`, bx - gap / 2, bwdY + bwdH / 2 - 14, {
            size: 10, font: F_MONO, weight: 700, fill: bwdDone ? C.redDark : C.soft, align: 'center'
          });
        } else {
          arrow(ctx, bx - 2, bwdY + bwdH / 2, 62, bwdY + bwdH / 2, bwdDone ? '#94a3b8' : '#e2e8f0', 1.4, true);
        }

        // Downward gradient output dW^[l], db^[l]
        arrow(ctx, bx + bw / 2, bwdY + bwdH + 2, bx + bw / 2, 290, (bwdDone || updNow) ? C.green : '#cbd5e1', (bwdNow || updNow) ? 2.4 : 1.5);
        rrect(ctx, bx + 5, 292, bw - 10, 28, 6);
        ctx.fillStyle = updNow ? '#d1fae5' : bwdDone ? '#ecfdf5' : '#faf8f4';
        ctx.fill();
        ctx.strokeStyle = updNow ? C.greenDark : bwdDone ? C.green : C.border;
        ctx.lineWidth = updNow ? 2.2 : 1.2;
        ctx.stroke();
        txt(ctx, updNow ? `W^[${l}]−=αdW^[${l}]` : `dW^[${l}], db^[${l}]`, bx + bw / 2, 306, {
          size: 10.5, font: F_MONO, weight: 700, fill: (bwdDone || updNow) ? C.greenDark : C.soft, align: 'center'
        });
        hitZones.push({ x: bx + 10, y: 292, w: bw - 20, h: 28, target: 2 * L + 1 });
      }

      // Loss & dA^[L] Turnaround Card on the Right
      const lx = leftM + usableW + gap;
      const lw = w - lx - 14;
      const lossDone = step >= L;
      const lossNow = step === L;
      rrect(ctx, lx, fwdY + 12, lw, bwdY + bwdH - fwdY - 24, 10);
      ctx.fillStyle = lossNow ? '#fef3c7' : lossDone ? '#fffbeb' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = lossNow ? C.amberDark : lossDone ? C.amber : C.border;
      ctx.lineWidth = lossNow ? 2.6 : 1.5;
      ctx.stroke();
      txt(ctx, 'Loss & 起点', lx + lw / 2, 92, { size: 11.5, weight: 700, fill: lossDone ? C.amberDark : C.soft, align: 'center' });
      txt(ctx, 'L(ŷ, y)', lx + lw / 2, 118, { size: 12, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
      arrow(ctx, lx + lw / 2, 134, lx + lw / 2, 166, lossDone ? C.red : '#cbd5e1', lossNow ? 2.4 : 1.6);
      txt(ctx, `dA^[${L}]`, lx + lw / 2, 184, { size: 12.5, font: F_MONO, weight: 700, fill: lossDone ? C.redDark : C.soft, align: 'center' });
      txt(ctx, '反向起点', lx + lw / 2, 204, { size: 10, fill: C.soft, align: 'center' });
      hitZones.push({ x: lx, y: fwdY + 12, w: lw, h: bwdY + bwdH - fwdY - 24, target: L });

      // Arrow from Loss turnaround into Backward L
      arrow(ctx, lx - 2, bwdY + bwdH / 2, leftM + usableW + 2, bwdY + bwdH / 2, lossDone ? C.red : '#cbd5e1', lossNow ? 2.5 : 1.8);

      const info = stepInfo(step);
      cap.textContent = info.cap;
      setMetrics('l2-metrics', [
        ['当前执行阶段', info.phase, info.cls],
        ['张量流向', info.io, ''],
        ['Cache 缓存状态', info.cache, 'amber'],
        ['活跃方程', info.eq, info.cls]
      ]);
    }

    cv.addEventListener('click', (e) => {
      const r = cv.getBoundingClientRect();
      const sx = (e.clientX - r.left) * (+cv.dataset.lw / r.width);
      const sy = (e.clientY - r.top) * (+cv.dataset.lh / r.height);
      for (const z of hitZones) {
        if (sx >= z.x && sx <= z.x + z.w && sy >= z.y && sy <= z.y + z.h) {
          stopPlay();
          step = z.target;
          draw();
          return;
        }
      }
    });

    btnPrev.addEventListener('click', () => { stopPlay(); if (step > 0) { step--; draw(); } });
    btnNext.addEventListener('click', () => { stopPlay(); if (step < totalSteps() - 1) { step++; draw(); } });
    btnReset.addEventListener('click', () => { stopPlay(); step = 0; draw(); });
    btnPlay.addEventListener('click', () => {
      if (timer) { stopPlay(); return; }
      if (step >= totalSteps() - 1) step = 0;
      btnPlay.textContent = '⏸ 暂停步进';
      draw();
      timer = setInterval(() => {
        if (step < totalSteps() - 1) { step++; draw(); }
        else stopPlay();
      }, 1050);
    });

    document.querySelectorAll('#l2-depth-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#l2-depth-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      stopPlay();
      L = +b.dataset.depth;
      step = 0;
      draw();
    }));

    draw();
  })();

  /* ==================== LAB 3: Deep Hierarchy & Circuit Theory XOR Explosion ==================== */
  (() => {
    const panelH = document.getElementById('l3-panel-hier');
    const panelX = document.getElementById('l3-panel-xor');
    const cvH = document.getElementById('cv-l3-hier');
    const capH = document.getElementById('l3-hier-cap');
    const hlBtns = [0, 1, 2, 3].map(i => document.getElementById(`l3-hl-${i}`));

    const cvT = document.getElementById('cv-l3-tree');
    const cvC = document.getElementById('cv-l3-chart');
    const slN = document.getElementById('l3-n');
    const vN = document.getElementById('l3-n-v');
    const capX = document.getElementById('l3-xor-cap');

    let domain = 'face';
    let hLayer = 1;
    let xorN = 8;

    const H_META = {
      face: [
        { btn: '输入：原始像素', title: '第0层：原始像素', scale: '单个像素点 (1×1)', feat: 'RGB 亮度数值', src: '原始摄像头照片', cap: '输入层仅看到成千上万个孤立的像素亮度值，尚无法直接判断图中是否有人脸。' },
        { btn: '第 1 层：边缘', title: '第1层：边缘探测器', scale: '微小局部块（如 3×3）', feat: '竖直 |、水平 —、斜边 / \\', src: '相邻原始像素梯度', cap: '第 1 层约 20 个隐藏单元各自负责照片极小局部的边缘方向（竖直 |、水平 —、对角线），是视觉金字塔的地基。' },
        { btn: '第 2 层：五官部件', title: '第2层：面部部件', scale: '中等局部区域', feat: '眼睛、鼻子、耳朵、嘴唇', src: '数十条局部边缘的组合', cap: '中间隐藏层将探测到的边缘拼装成更大区域的语义部件：弧形+圆环拼出眼睛，折线拼出鼻梁与下巴。' },
        { btn: '深层：完整人脸', title: '深层：整张人脸', scale: '全局整幅图像', feat: '不同人脸结构与身份', src: '眼、鼻、耳、口空间布局组合', cap: '网络最深层把五官部件按空间关系整合起来，就能稳健地区分或检测不同的人脸！' }
      ],
      speech: [
        { btn: '输入：音频波形', title: '第0层：原始音频', scale: '毫秒级采样点', feat: '声压振幅随时间振荡', src: '麦克风连续录音片段', cap: '输入层面对的是每秒数万次起伏的原始一维声波信号，肉眼难以辨认词义。' },
        { btn: '第 1 层：波形特征', title: '第1层：低层波形', scale: '短时窗（~20 ms）', feat: '音调升降、白噪音、咝咝声', src: '短窗频谱与波形变化', cap: '第 1 层学习探测低层次音频特征：声调是变高还是变低、是否出现白噪音或“咝咝”高频摩擦音。' },
        { btn: '第 2 层：基本音位', title: '第2层：音位 Phonemes', scale: '音节片段（~100 ms）', feat: 'c("嗑") · a("啊") · t("特")', src: '多种低层波形特征组合', cap: '中间层把低层声学特征组合成语言学最小声音单元——音位（如单词 cat 拆解为 c、a、t 三个音位）。' },
        { btn: '深层：单词与句子', title: '深层：单词与句子', scale: '秒级连续语义', feat: '"cat" → "The cat sat."', src: '音位序列 → 单词 → 词组句子', cap: '更深层把音位拼成单词，再把单词组合成词组和完整句子，实现端到端语音识别！' }
      ]
    };

    function drawHier() {
      const { ctx, w, h } = prepCanvas(cvH);
      const metas = H_META[domain];
      hlBtns.forEach((b, i) => {
        b.textContent = metas[i].btn;
        b.classList.toggle('active-btn', i === hLayer);
      });

      const cols = 4, padX = 16, gap = 22;
      const cw = (w - padX * 2 - gap * (cols - 1)) / cols;
      const cy = 22, ch = h - 44;

      for (let i = 0; i < cols; i++) {
        const x = padX + i * (cw + gap);
        const active = i === hLayer;
        rrect(ctx, x, cy, cw, ch, 10);
        ctx.fillStyle = active ? '#eff6ff' : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = active ? C.blue : C.border;
        ctx.lineWidth = active ? 2.4 : 1.3;
        ctx.stroke();

        // Title bar
        txt(ctx, metas[i].title, x + cw / 2, cy + 20, { size: 12, weight: 700, fill: active ? C.blue : C.ink, align: 'center' });
        txt(ctx, metas[i].scale, x + cw / 2, cy + ch - 16, { size: 10.5, font: F_MONO, fill: active ? C.blue : C.soft, align: 'center' });

        // Arrow to next stage
        if (i < cols - 1) {
          arrow(ctx, x + cw + 3, cy + ch / 2, x + cw + gap - 3, cy + ch / 2, (i === hLayer || i + 1 === hLayer) ? C.blue : '#cbd5e1', 2.2);
        }

        const innerX = x + 16, innerY = cy + 38, innerW = cw - 32, innerH = ch - 72;
        if (domain === 'face') {
          if (i === 0) {
            // Pixel grid face silhouette
            const colsG = 8, rowsG = 8;
            const cs = Math.min(innerW / colsG, innerH / rowsG);
            const ox = x + (cw - cs * colsG) / 2, oy = innerY + (innerH - cs * rowsG) / 2;
            const faceMap = [
              '00111100', '01222210', '12322321', '12222221',
              '12233221', '12333321', '01222210', '00111100'
            ];
            const shades = ['#f1ece2', '#cbd5e1', '#94a3b8', '#334155'];
            for (let r = 0; r < rowsG; r++) {
              for (let c = 0; c < colsG; c++) {
                ctx.fillStyle = shades[+faceMap[r][c]];
                ctx.fillRect(ox + c * cs, oy + r * cs, cs - 1, cs - 1);
              }
            }
            // Tiny receptive field box highlight
            ctx.strokeStyle = C.amberDark; ctx.lineWidth = 2;
            ctx.strokeRect(ox + cs, oy + cs * 2, cs * 2, cs * 2);
            txt(ctx, '局部微区', ox + cs * 2, oy + cs * 4 + 11, { size: 9.5, font: F_MONO, fill: C.amberDark, align: 'center' });
          } else if (i === 1) {
            // 3x3 edge detector filters
            const sz = 34, g2 = 7;
            const ox = x + (cw - (sz * 3 + g2 * 2)) / 2;
            const oy = innerY + (innerH - (sz * 3 + g2 * 2)) / 2;
            const angles = [0, 90, 45, 135, 30, 60, 120, 150, 0];
            for (let k = 0; k < 9; k++) {
              const r = Math.floor(k / 3), c = k % 3;
              const tx = ox + c * (sz + g2), ty = oy + r * (sz + g2);
              rrect(ctx, tx, ty, sz, sz, 4);
              ctx.fillStyle = '#1e293b'; ctx.fill();
              ctx.save();
              ctx.translate(tx + sz / 2, ty + sz / 2);
              ctx.rotate((angles[k] * Math.PI) / 180);
              ctx.fillStyle = '#f8fafc';
              ctx.fillRect(-11, -2.5, 22, 5);
              ctx.fillStyle = '#60a5fa';
              ctx.fillRect(-11, 2.5, 22, 3);
              ctx.restore();
            }
          } else if (i === 2) {
            // 2x2 facial parts: Eye, Nose, Ear, Mouth
            const pw = 54, ph = 52, g2 = 10;
            const ox = x + (cw - (pw * 2 + g2)) / 2, oy = innerY + (innerH - (ph * 2 + g2)) / 2;
            const parts = ['眼', '鼻', '耳', '嘴'];
            parts.forEach((lbl, k) => {
              const r = Math.floor(k / 2), c = k % 2;
              const px = ox + c * (pw + g2), py = oy + r * (ph + g2);
              rrect(ctx, px, py, pw, ph, 6);
              ctx.fillStyle = '#faf8f4'; ctx.fill();
              ctx.strokeStyle = active ? '#60a5fa' : C.border; ctx.lineWidth = 1.4; ctx.stroke();
              ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
              const cx = px + pw / 2, cy2 = py + ph / 2 - 4;
              if (k === 0) { // Eye
                ctx.beginPath(); ctx.moveTo(cx - 16, cy2); ctx.quadraticCurveTo(cx, cy2 - 11, cx + 16, cy2);
                ctx.quadraticCurveTo(cx, cy2 + 11, cx - 16, cy2); ctx.stroke();
                ctx.fillStyle = C.blue; ctx.beginPath(); ctx.arc(cx, cy2, 4.5, 0, 7); ctx.fill();
              } else if (k === 1) { // Nose
                ctx.beginPath(); ctx.moveTo(cx, cy2 - 12); ctx.lineTo(cx - 6, cy2 + 6); ctx.lineTo(cx + 6, cy2 + 6); ctx.stroke();
              } else if (k === 2) { // Ear
                ctx.beginPath(); ctx.arc(cx, cy2, 10, -1.2, 1.5); ctx.stroke();
                ctx.beginPath(); ctx.arc(cx - 1, cy2, 5, -0.8, 1.3); ctx.stroke();
              } else { // Mouth
                ctx.beginPath(); ctx.moveTo(cx - 15, cy2); ctx.quadraticCurveTo(cx, cy2 + 12, cx + 15, cy2); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(cx - 15, cy2); ctx.quadraticCurveTo(cx, cy2 - 4, cx + 15, cy2); ctx.stroke();
              }
              txt(ctx, lbl, cx, py + ph - 9, { size: 9.5, fill: C.soft, align: 'center' });
            });
          } else {
            // Complete faces
            const cx = x + cw / 2, cy2 = innerY + innerH / 2;
            ctx.fillStyle = '#fffbeb'; ctx.strokeStyle = C.ink; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.ellipse(cx, cy2, 40, 50, 0, 0, 7); ctx.fill(); ctx.stroke();
            // Eyes
            ctx.fillStyle = C.blue;
            ctx.beginPath(); ctx.arc(cx - 14, cy2 - 10, 4.2, 0, 7); ctx.arc(cx + 14, cy2 - 10, 4.2, 0, 7); ctx.fill();
            // Eyebrows
            ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(cx - 21, cy2 - 19); ctx.lineTo(cx - 7, cy2 - 20); ctx.moveTo(cx + 7, cy2 - 20); ctx.lineTo(cx + 21, cy2 - 19); ctx.stroke();
            // Nose & smile
            ctx.beginPath(); ctx.moveTo(cx, cy2 - 6); ctx.lineTo(cx - 4, cy2 + 8); ctx.lineTo(cx + 4, cy2 + 8); ctx.stroke();
            ctx.beginPath(); ctx.arc(cx, cy2 + 14, 14, 0.25, Math.PI - 0.25); ctx.stroke();
            txt(ctx, '人脸识别输出 ✓', cx, cy2 + 64, { size: 10.5, weight: 700, fill: C.greenDark, align: 'center' });
          }
        } else {
          // Speech Mode
          const midY = innerY + innerH / 2;
          if (i === 0) {
            ctx.strokeStyle = C.blue; ctx.lineWidth = 1.8; ctx.beginPath();
            for (let px = 0; px <= innerW; px += 2) {
              const t = px / innerW;
              const amp = Math.sin(t * 28) * 18 + Math.sin(t * 73) * 10 + Math.cos(t * 11) * 8;
              const py = midY + amp * Math.sin(t * Math.PI);
              px === 0 ? ctx.moveTo(innerX + px, py) : ctx.lineTo(innerX + px, py);
            }
            ctx.stroke();
            ctx.strokeStyle = C.amberDark; ctx.lineWidth = 1.8; ctx.setLineDash([3, 2]);
            ctx.strokeRect(innerX + innerW * 0.22, midY - 34, 28, 68);
            ctx.setLineDash([]);
            txt(ctx, '短时窗', innerX + innerW * 0.22 + 14, midY + 46, { size: 9.5, font: F_MONO, fill: C.amberDark, align: 'center' });
          } else if (i === 1) {
            const items = [
              { lbl: '音调升高 ↑', col: C.blue, fn: t => 10 - t * 20 },
              { lbl: '白噪音爆发', col: C.amberDark, fn: t => Math.sin(t * 95) * 9 },
              { lbl: '“咝咝”高频', col: C.purple, fn: t => Math.sin(t * 58) * 11 * t }
            ];
            items.forEach((it, k) => {
              const by = innerY + 8 + k * 48;
              rrect(ctx, innerX, by, innerW, 38, 6);
              ctx.fillStyle = '#faf8f4'; ctx.fill(); ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();
              ctx.strokeStyle = it.col; ctx.lineWidth = 1.8; ctx.beginPath();
              for (let px = 0; px <= innerW - 16; px += 2) {
                const t = px / (innerW - 16);
                const py = by + 18 + it.fn(t) * 0.7;
                px === 0 ? ctx.moveTo(innerX + 8 + px, py) : ctx.lineTo(innerX + 8 + px, py);
              }
              ctx.stroke();
              txt(ctx, it.lbl, innerX + innerW / 2, by + 31, { size: 9.5, fill: it.col, weight: 700, align: 'center' });
            });
          } else if (i === 2) {
            const phons = [['c', '“嗑” /k/'], ['a', '“啊” /æ/'], ['t', '“特” /t/']];
            phons.forEach(([p, sub], k) => {
              const by = innerY + 8 + k * 48;
              rrect(ctx, innerX + 6, by, innerW - 12, 38, 7);
              ctx.fillStyle = '#eff6ff'; ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 1.5; ctx.stroke();
              txt(ctx, `音位 ${p}   ${sub}`, x + cw / 2, by + 19, { size: 12, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
            });
          } else {
            rrect(ctx, innerX + 6, innerY + 14, innerW - 12, 42, 8);
            ctx.fillStyle = '#ecfdf5'; ctx.fill(); ctx.strokeStyle = C.green; ctx.lineWidth = 1.8; ctx.stroke();
            txt(ctx, '单词："cat"', x + cw / 2, innerY + 35, { size: 13.5, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });
            arrow(ctx, x + cw / 2, innerY + 60, x + cw / 2, innerY + 84, C.green, 2);
            rrect(ctx, innerX + 2, innerY + 88, innerW - 4, 54, 8);
            ctx.fillStyle = '#dbeafe'; ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 1.8; ctx.stroke();
            txt(ctx, '词组与句子：', x + cw / 2, innerY + 106, { size: 10.5, fill: C.soft, align: 'center' });
            txt(ctx, '"The cat sat."', x + cw / 2, innerY + 126, { size: 12.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
          }
        }
      }

      const cur = metas[hLayer];
      capH.textContent = cur.cap;
      setMetrics('l3-hier-metrics', [
        ['当前检查层级', cur.title, 'blue'],
        ['感受野 / 时间尺度', cur.scale, 'amber'],
        ['探测到的特征', cur.feat, 'green'],
        ['底层组合来源', cur.src, '']
      ]);
    }

    cvH.addEventListener('click', (e) => {
      const r = cvH.getBoundingClientRect();
      const sx = (e.clientX - r.left) * (+cvH.dataset.lw / r.width);
      const col = clamp(Math.floor((sx / +cvH.dataset.lw) * 4), 0, 3);
      hLayer = col;
      drawHier();
    });

    function drawXOR() {
      const n = xorN;
      vN.textContent = n;
      const depth = Math.ceil(Math.log2(n));
      const deepGates = n - 1;
      const shallowUnits = Math.pow(2, n - 1);
      const ratio = (shallowUnits / deepGates).toFixed(shallowUnits / deepGates >= 100 ? 0 : 1);

      // Left Canvas: Deep XOR Tree vs Shallow Single Hidden Layer
      const { ctx, w, h } = prepCanvas(cvT);

      // Top box: Deep XOR Binary Tree
      rrect(ctx, 12, 10, w - 24, 152, 9);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 1.6; ctx.stroke();
      txt(ctx, `深层异或二叉树（深度 ⌈log₂${n}⌉ = ${depth}，仅 ${deepGates} 个 ⊕ 门）`, 22, 26, { size: 11.5, weight: 700, fill: C.blue });

      const showLeaves = Math.min(n, 8);
      const leafY = 144, rootY = 50;
      let levels = [];
      let curXs = Array.from({ length: showLeaves }, (_, i) => 34 + (i / Math.max(1, showLeaves - 1)) * (w - 68));
      levels.push(curXs.map((x, i) => ({ x, lbl: n > 8 && i === showLeaves - 1 ? `x${n}` : `x${i + 1}`, leaf: true })));
      while (curXs.length > 1) {
        const nextXs = [];
        for (let i = 0; i < curXs.length; i += 2) {
          if (i + 1 < curXs.length) nextXs.push((curXs[i] + curXs[i + 1]) / 2);
          else nextXs.push(curXs[i]);
        }
        levels.push(nextXs.map(x => ({ x, lbl: '⊕', leaf: false })));
        curXs = nextXs;
      }
      const nLv = levels.length;
      const lvY = idx => leafY - (idx / Math.max(1, nLv - 1)) * (leafY - rootY);

      // Edges
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1.6;
      for (let lv = 0; lv < nLv - 1; lv++) {
        const y0 = lvY(lv), y1 = lvY(lv + 1);
        levels[lv].forEach((nd, i) => {
          const par = levels[lv + 1][Math.floor(i / 2)];
          ctx.beginPath(); ctx.moveTo(nd.x, y0 - 8); ctx.lineTo(par.x, y1 + 9); ctx.stroke();
        });
      }
      // Nodes
      levels.forEach((arr, lv) => {
        const y = lvY(lv);
        arr.forEach((nd) => {
          ctx.beginPath(); ctx.arc(nd.x, y, nd.leaf ? 9.5 : 10, 0, 7);
          ctx.fillStyle = nd.leaf ? '#f3efe6' : (lv === nLv - 1 ? C.greenSoft : '#dbeafe');
          ctx.fill();
          ctx.strokeStyle = nd.leaf ? '#94a3b8' : (lv === nLv - 1 ? C.greenDark : C.blue);
          ctx.lineWidth = 1.5; ctx.stroke();
          txt(ctx, nd.lbl, nd.x, y + 0.5, { size: nd.leaf ? 8.5 : 11, font: F_MONO, weight: 700, fill: nd.leaf ? C.ink : C.blue, align: 'center' });
        });
      });
      if (n > 8) {
        txt(ctx, `… 共 ${n} 位输入，按树状两两归并 …`, w / 2, 155, { size: 9.5, font: F_MONO, fill: C.soft, align: 'center' });
      }

      // Bottom box: Shallow Single-Hidden-Layer Explosion
      rrect(ctx, 12, 174, w - 24, 110, 9);
      ctx.fillStyle = '#fef2f2'; ctx.fill(); ctx.strokeStyle = C.red; ctx.lineWidth = 1.6; ctx.stroke();
      txt(ctx, `浅层单隐藏层（强制仅 1 隐层）：需 2^(${n}−1) = ${shallowUnits.toLocaleString()} 个单元！`, 22, 192, { size: 11.2, weight: 700, fill: C.redDark });

      const visUnits = Math.min(shallowUnits, 18);
      const uGap = (w - 60) / Math.max(1, visUnits);
      for (let i = 0; i < visUnits; i++) {
        const ux = 30 + (i + 0.5) * uGap;
        ctx.beginPath(); ctx.arc(ux, 232, visUnits > 12 ? 5.5 : 8, 0, 7);
        ctx.fillStyle = '#fca5a5'; ctx.fill();
        ctx.strokeStyle = C.redDark; ctx.lineWidth = 1.2; ctx.stroke();
      }
      txt(ctx, shallowUnits > 18
        ? `… 还有 ${(shallowUnits - 18).toLocaleString()} 个隐藏单元画不下（穷举全部奇偶位组合）…`
        : `必须逐一穷举 ${shallowUnits} 种奇数个 1 的输入组合再送入输出层`,
        w / 2, 266, { size: 10.2, font: F_MONO, weight: 600, fill: C.redDark, align: 'center' });

      // Right Canvas: Log10 Comparison Chart (k = 2 .. 16)
      const { ctx: c, w: cw, h: ch } = prepCanvas(cvC);
      const padL = 52, padR = 18, padT = 28, padB = 34;
      const pw = cw - padL - padR, ph = ch - padT - padB;
      const maxLog = 5; // 10^5 = 100,000
      const sx = k => padL + ((k - 2) / 14) * pw;
      const sy = v => padT + (1 - Math.log10(Math.max(1, v)) / maxLog) * ph;

      // Grid
      c.strokeStyle = C.grid; c.lineWidth = 1;
      for (let p = 0; p <= 5; p++) {
        const y = sy(Math.pow(10, p));
        c.beginPath(); c.moveTo(padL, y); c.lineTo(padL + pw, y); c.stroke();
        const lbl = p === 0 ? '1' : p === 1 ? '10' : `10^${p}`;
        txt(c, lbl, padL - 7, y, { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      }
      [2, 4, 6, 8, 10, 12, 14, 16].forEach(k => {
        const x = sx(k);
        c.beginPath(); c.moveTo(x, padT); c.lineTo(x, padT + ph); c.stroke();
        txt(c, `${k}`, x, padT + ph + 14, { size: 10, font: F_MONO, fill: k === n ? C.blue : C.soft, weight: k === n ? 700 : 500, align: 'center' });
      });
      c.strokeStyle = C.border; c.strokeRect(padL, padT, pw, ph);
      txt(c, '输入位数 n →', padL + pw / 2, ch - 8, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });
      txt(c, '所需单元/门数（对数坐标 log₁₀）', padL + 4, 14, { size: 11, weight: 700, fill: C.ink });

      // Highlight vertical line at current n
      c.save(); c.strokeStyle = C.amber; c.setLineDash([4, 3]); c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(sx(n), padT); c.lineTo(sx(n), padT + ph); c.stroke(); c.restore();

      // Shallow curve: 2^(k-1)
      c.strokeStyle = C.red; c.lineWidth = 2.6; c.beginPath();
      for (let k = 2; k <= 16; k++) {
        const x = sx(k), y = sy(Math.pow(2, k - 1));
        k === 2 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.stroke();

      // Deep curve: k - 1
      c.strokeStyle = C.blue; c.lineWidth = 2.6; c.beginPath();
      for (let k = 2; k <= 16; k++) {
        const x = sx(k), y = sy(k - 1);
        k === 2 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.stroke();

      // Current dots + labels
      c.fillStyle = C.red; c.beginPath(); c.arc(sx(n), sy(shallowUnits), 5.5, 0, 7); c.fill();
      c.fillStyle = C.blue; c.beginPath(); c.arc(sx(n), sy(deepGates), 5.5, 0, 7); c.fill();

      const lblAlign = n >= 12 ? 'right' : 'left';
      const lblDx = n >= 12 ? -9 : 9;
      txt(c, `浅层 ${shallowUnits.toLocaleString()}`, sx(n) + lblDx, sy(shallowUnits) - 10, { size: 11, font: F_MONO, weight: 700, fill: C.redDark, align: lblAlign });
      txt(c, `深层 ${deepGates}`, sx(n) + lblDx, sy(deepGates) - 10, { size: 11, font: F_MONO, weight: 700, fill: C.blue, align: lblAlign });

      capX.textContent = `当输入 n = ${n} 位时：深层异或树只需深度 ${depth}、共 ${deepGates} 个二元异或门；而浅层单隐藏层暴增至 2^${n - 1} = ${shallowUnits.toLocaleString()} 个隐藏单元——浅层比深层多出 ${ratio} 倍！`;
      setMetrics('l3-xor-metrics', [
        ['深层树深度 ⌈log₂ n⌉', `${depth} 层`, 'blue'],
        ['深层异或门数 (n−1)', `${deepGates} 个`, 'green'],
        ['浅层单隐层 2^(n−1)', `${shallowUnits.toLocaleString()} 个`, 'red'],
        ['浅层 / 深层规模倍率', `${ratio}×`, 'amber']
      ]);
    }

    document.querySelectorAll('#l3-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#l3-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      const isH = b.dataset.tab === 'hier';
      panelH.style.display = isH ? '' : 'none';
      panelX.style.display = isH ? 'none' : '';
      if (isH) drawHier(); else drawXOR();
    }));

    document.querySelectorAll('#l3-dom-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#l3-dom-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      domain = b.dataset.dom;
      drawHier();
    }));

    hlBtns.forEach((b, i) => b.addEventListener('click', () => { hLayer = i; drawHier(); }));

    slN.addEventListener('input', () => {
      xorN = +slN.value;
      document.querySelectorAll('[data-xn]').forEach(x => x.classList.toggle('active-btn', +x.dataset.xn === xorN));
      drawXOR();
    });
    document.querySelectorAll('[data-xn]').forEach(b => b.addEventListener('click', () => {
      xorN = +b.dataset.xn;
      slN.value = xorN;
      document.querySelectorAll('[data-xn]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn');
      drawXOR();
    }));

    drawHier();
    drawXOR();
  })();

  /* ==================== LAB 4: Parameters vs Hyperparameters & Idea-Code-Experiment Loop ==================== */
  (() => {
    const panelS = document.getElementById('l4-panel-sort');
    const panelL = document.getElementById('l4-panel-loop');
    const deckEl = document.getElementById('l4-deck');
    const scoreEl = document.getElementById('l4-sort-score');

    const ITEMS = [
      { id: 'w1', name: '第 1 层权重矩阵', sym: 'W^[1]', kind: 'param', why: '由训练数据经反向传播与梯度下降自动学出，属于模型参数。' },
      { id: 'lr', name: '学习率', sym: 'α', kind: 'hyper', why: '由工程师设定，决定梯度下降步长，从而控制最终学出的 W, b。' },
      { id: 'b3', name: '第 3 层偏置向量', sym: 'b^[3]', kind: 'param', why: '与权重 W 一样通过 b := b − α·db 自动更新，属于模型参数。' },
      { id: 'L', name: '网络隐藏层数', sym: 'L', kind: 'hyper', why: '决定网络深度结构，需在开发集上试验选优，属于超参数。' },
      { id: 'nl', name: '各层隐藏单元数', sym: 'n^[1], n^[2]…', kind: 'hyper', why: '人工设计的网络宽度，直接决定 W, b 矩阵的形状与容量。' },
      { id: 'iter', name: '梯度下降迭代次数', sym: 'Iterations', kind: 'hyper', why: '控制训练轮次，间接控制 W, b 收敛到何种程度，属于超参数。' },
      { id: 'act', name: '激活函数选择', sym: 'ReLU / Tanh / σ', kind: 'hyper', why: '每层选用何种非线性函数由人工决策并在验证集比较，属于超参数。' },
      { id: 'wL', name: '输出层权重矩阵', sym: 'W^[L]', kind: 'param', why: '最终预测层的连接权重，由梯度下降自动学习得来，属于模型参数。' },
      { id: 'mb', name: '小批量样本大小', sym: 'Mini-batch size', kind: 'hyper', why: '第二门课将深入讨论的训练超参数，影响梯度噪声与收敛速度。' },
      { id: 'reg', name: '动量 β 与正则化系数 λ', sym: 'Momentum / Reg', kind: 'hyper', why: '优化器与防过拟合控制旋钮，人工设定并在开发集调优，属于超参数。' }
    ];
    let picks = {}; // id -> 'param' | 'hyper'

    function renderDeck() {
      deckEl.innerHTML = '';
      let right = 0, answered = 0;
      ITEMS.forEach(it => {
        const p = picks[it.id];
        const isOk = p && p === it.kind;
        const isBad = p && p !== it.kind;
        if (p) answered++;
        if (isOk) right++;

        const card = document.createElement('div');
        card.className = 'sort-card' + (isOk ? ' ok' : isBad ? ' bad' : '');
        card.innerHTML = `
          <div class="sort-top">
            <span class="sort-name">${it.name}</span>
            <span class="sort-sym">${it.sym}</span>
          </div>
          <div class="sort-btns">
            <button type="button" class="btn ${p === 'param' ? 'active-btn' : ''}" data-pick="param">模型参数 (学习)</button>
            <button type="button" class="btn ${p === 'hyper' ? 'active-btn' : ''}" data-pick="hyper">超参数 (人工设定)</button>
          </div>
          ${p ? `<div class="sort-note">${isOk ? '✓ 判断正确：' : '✗ 应归为【' + (it.kind === 'param' ? '模型参数' : '超参数') + '】：'}${it.why}</div>` : ''}
        `;
        card.querySelectorAll('[data-pick]').forEach(btn => {
          btn.addEventListener('click', () => { picks[it.id] = btn.dataset.pick; renderDeck(); });
        });
        deckEl.append(card);
      });

      scoreEl.textContent = `已正确分拣：${right} / ${ITEMS.length}`;
      setMetrics('l4-sort-metrics', [
        ['模型参数（W, b 类）', '3 项', 'blue'],
        ['超参数（控制项）', '7 项', 'amber'],
        ['当前答对 / 已作答', `${right} / ${answered}`, right === ITEMS.length ? 'green' : ''],
        ['判别核心口诀', '控制 W,b 最终值的全是超参数', 'green']
      ]);
    }

    document.getElementById('l4-sort-reset').addEventListener('click', () => { picks = {}; renderDeck(); });
    document.getElementById('l4-sort-reveal').addEventListener('click', () => {
      ITEMS.forEach(it => { picks[it.id] = it.kind; });
      renderDeck();
    });

    // Tab B: Idea -> Code -> Experiment Simulator
    const cvCyc = document.getElementById('cv-l4-cycle');
    const cvLoss = document.getElementById('cv-l4-loss');
    const slD = document.getElementById('l4-depth');
    const vD = document.getElementById('l4-depth-v');
    const capL = document.getElementById('l4-loop-cap');

    let selLr = 0.015;
    let activePhase = 2; // 0=Idea, 1=Code, 2=Experiment
    let runs = [];
    let phaseTimer = null;
    const PALETTE = [C.blue, C.green, C.amberDark, C.red, C.purple, '#0e7490'];

    function simulateRun(lr, L) {
      const steps = 60;
      const pts = [];
      let j = 0.92;
      const floor = Math.max(0.05, 0.24 - L * 0.036);
      for (let t = 0; t <= steps; t++) {
        pts.push(j);
        if (lr >= 0.3) {
          // Diverging / oscillating explosion
          const grow = 1.035 + (L - 1) * 0.008;
          j = clamp(j * grow + Math.sin(t * 1.4) * 0.14, 0.2, 2.25);
        } else if (lr >= 0.045) {
          // Fast optimal descent to low floor
          const rate = 0.115 + L * 0.012;
          j = floor + (j - floor) * Math.exp(-rate) + Math.sin(t * 0.9) * 0.006 * Math.exp(-t / 15);
        } else if (lr >= 0.01) {
          // Steady medium descent
          const rate = 0.042 + L * 0.004;
          j = (floor + 0.04) + (j - (floor + 0.04)) * Math.exp(-rate);
        } else {
          // Too small: painfully slow crawl
          const rate = 0.0075;
          j = floor + (j - floor) * Math.exp(-rate);
        }
      }
      let verdict = '收敛稳健，可尝试微调增大 α 加速';
      let cls = 'blue';
      if (lr >= 0.3) { verdict = '学习率过大，代价发散震荡！应立即调小 α'; cls = 'red'; }
      else if (lr >= 0.045) { verdict = '收敛极快且抵达更低谷底，当前最优候选！'; cls = 'green'; }
      else if (lr < 0.005) { verdict = '学习率过小，迭代 60 轮几乎原地爬行，建议放大 α'; cls = 'amber'; }
      return { lr, L, pts, endJ: pts[pts.length - 1], verdict, cls, col: PALETTE[runs.length % PALETTE.length] };
    }

    function drawCycle() {
      const { ctx, w, h } = prepCanvas(cvCyc);
      const nodes = [
        { x: w / 2, y: 66, t: '1. Idea', sub: '提出超参数假设', col: C.blue },
        { x: w - 82, y: 196, t: '2. Code', sub: '编码构建 L 层模型', col: C.amberDark },
        { x: 82, y: 196, t: '3. Experiment', sub: '训练并观察 J 曲线', col: C.greenDark }
      ];

      // Curved triangle arrows
      const pairs = [[0, 1], [1, 2], [2, 0]];
      pairs.forEach(([a, b], idx) => {
        const A = nodes[a], B = nodes[b];
        const dx = B.x - A.x, dy = B.y - A.y, dist = Math.hypot(dx, dy);
        const ux = dx / dist, uy = dy / dist;
        const x1 = A.x + ux * 54, y1 = A.y + uy * 36;
        const x2 = B.x - ux * 54, y2 = B.y - uy * 36;
        const hi = activePhase === a;
        arrow(ctx, x1, y1, x2, y2, hi ? A.col : '#cbd5e1', hi ? 3.2 : 2);
      });

      // Center caption
      txt(ctx, '高度经验化迭代', w / 2, 146, { size: 12, weight: 700, fill: C.ink, align: 'center' });
      txt(ctx, '随算力/数据演进定期复测', w / 2, 164, { size: 10, fill: C.soft, align: 'center' });

      nodes.forEach((nd, i) => {
        const hi = activePhase === i;
        rrect(ctx, nd.x - 62, nd.y - 26, 124, 52, 11);
        ctx.fillStyle = hi ? '#ffffff' : '#faf8f4';
        ctx.fill();
        ctx.strokeStyle = hi ? nd.col : C.border;
        ctx.lineWidth = hi ? 2.8 : 1.5;
        ctx.stroke();
        txt(ctx, nd.t, nd.x, nd.y - 7, { size: 12.5, font: F_MONO, weight: 700, fill: hi ? nd.col : C.ink, align: 'center' });
        txt(ctx, nd.sub, nd.x, nd.y + 11, { size: 10.5, fill: C.soft, align: 'center' });
      });

      txt(ctx, `当前设定：α = ${selLr}，网络深度 L = ${slD.value}`, w / 2, h - 16, { size: 11.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
    }

    function drawLoss() {
      const { ctx, w, h } = prepCanvas(cvLoss);
      const padL = 42, padR = 16, padT = 26, padB = 30;
      const pw = w - padL - padR, ph = h - padT - padB;
      const YMAX = 2.0;
      const sx = t => padL + (t / 60) * pw;
      const sy = v => padT + (1 - clamp(v, 0, YMAX) / YMAX) * ph;

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [0, 0.5, 1.0, 1.5, 2.0].forEach(v => {
        ctx.beginPath(); ctx.moveTo(padL, sy(v)); ctx.lineTo(padL + pw, sy(v)); ctx.stroke();
        txt(ctx, v.toFixed(1), padL - 6, sy(v), { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });
      ctx.strokeStyle = C.border; ctx.strokeRect(padL, padT, pw, ph);
      txt(ctx, '迭代次数 Iterations →', padL + pw / 2, h - 10, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });
      txt(ctx, '代价函数 J 对比曲线', padL + 4, 13, { size: 11.5, weight: 700, fill: C.ink });

      runs.forEach((r, idx) => {
        const isLast = idx === runs.length - 1;
        ctx.strokeStyle = r.col;
        ctx.lineWidth = isLast ? 2.8 : 1.9;
        ctx.globalAlpha = isLast ? 1 : 0.72;
        ctx.beginPath();
        r.pts.forEach((v, t) => { t === 0 ? ctx.moveTo(sx(t), sy(v)) : ctx.lineTo(sx(t), sy(v)); });
        ctx.stroke();
        ctx.globalAlpha = 1;
      });

      // Clean non-overlapping legend in top-right corner
      if (runs.length) {
        const legW = 132, legH = 12 + runs.length * 16;
        const legX = padL + pw - legW - 6, legY = padT + 6;
        rrect(ctx, legX, legY, legW, legH, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
        ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.stroke();
        runs.forEach((r, idx) => {
          const ry = legY + 13 + idx * 16;
          ctx.fillStyle = r.col;
          ctx.fillRect(legX + 8, ry - 2.5, 12, 4);
          txt(ctx, `α=${r.lr} L=${r.L} (${r.endJ.toFixed(2)})`, legX + 25, ry, {
            size: 9.8, font: F_MONO, weight: idx === runs.length - 1 ? 700 : 500, fill: r.col
          });
        });
      }

      const last = runs[runs.length - 1];
      if (last) {
        capL.textContent = `最新实验（第 ${runs.length} 轮，α = ${last.lr}, L = ${last.L}）：最终代价 J = ${last.endJ.toFixed(3)} —— ${last.verdict}`;
        setMetrics('l4-loop-metrics', [
          ['已执行实验轮次', `${runs.length} 轮`, 'blue'],
          ['最新尝试超参数', `α=${last.lr}, L=${last.L}`, ''],
          ['最终训练代价 J', last.endJ.toFixed(3), last.cls],
          ['经验诊断结论', last.lr >= 0.3 ? '发散（调小 α）' : last.lr >= 0.045 ? '快而稳（优选）' : last.lr < 0.005 ? '过慢（调大 α）' : '稳健收敛', last.cls]
        ]);
      } else {
        capL.textContent = '选择一组学习率 α 与层数 L，点击“▶ 运行实验”在右侧叠加对比代价函数曲线！';
        setMetrics('l4-loop-metrics', [
          ['已执行实验轮次', '0 轮', ''],
          ['待测试超参数', `α=${selLr}, L=${slD.value}`, 'blue'],
          ['最终训练代价 J', '—', ''],
          ['经验诊断结论', '等待首次实验', '']
        ]);
      }
    }

    function runOne() {
      if (phaseTimer) clearInterval(phaseTimer);
      activePhase = 0;
      drawCycle();
      let stepP = 0;
      phaseTimer = setInterval(() => {
        stepP++;
        activePhase = stepP;
        drawCycle();
        if (stepP >= 2) {
          clearInterval(phaseTimer);
          phaseTimer = null;
          runs.push(simulateRun(selLr, +slD.value));
          if (runs.length > 6) runs.shift();
          drawLoss();
        }
      }, 170);
    }

    document.querySelectorAll('#l4-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#l4-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      const isS = b.dataset.tab === 'sort';
      panelS.style.display = isS ? '' : 'none';
      panelL.style.display = isS ? 'none' : '';
      if (!isS) { drawCycle(); drawLoss(); }
    }));

    document.querySelectorAll('[data-lr]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-lr]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn');
      selLr = +b.dataset.lr;
      drawCycle();
    }));

    slD.addEventListener('input', () => { vD.textContent = slD.value; drawCycle(); });
    document.getElementById('l4-run-exp').addEventListener('click', runOne);
    document.getElementById('l4-clear-exp').addEventListener('click', () => { runs = []; drawLoss(); });

    // Seed with 1 baseline trial so Tab B looks rich immediately
    runs.push(simulateRun(0.015, 3));
    renderDeck();
    drawCycle();
    drawLoss();
  })();

  /* ==================== LAB 5: Artificial Unit vs Biological Neuron ==================== */
  (() => {
    const cv = document.getElementById('cv-l5-brain');
    const cap = document.getElementById('l5-cap');
    const verdictEl = document.getElementById('l5-verdict');
    const nnEl = document.getElementById('l5-nn-text');
    const bioEl = document.getElementById('l5-bio-text');

    let dim = 0;
    const DIMS = [
      {
        verdict: '表面形式相似',
        nn: '接收数值向量 x₁, x₂, x₃（或上一层激活 a₁, a₂, a₃），与标量权重 wᵢ 逐项相乘再求和加偏置，计算 z = wᵀx + b。',
        bio: '通过成千上万条树突（Dendrites）接收来自其他神经元的电化学突触信号，但信号存在时间动力学、非线性树突整合与神经递质调制，远非简单线性点积。',
        cap: '维度 ①：二者都接收多路输入信号，因此产生了直观类比，但生物树突的时空电化学整合比 wᵀx+b 复杂得多。'
      },
      {
        verdict: '过度简化',
        nn: '将标量 z 送入光滑解析函数（如 Sigmoid σ(z) 或 ReLU max(0,z)），瞬间输出一个实数激活值 a 传给下一层。',
        bio: '细胞体膜电位达到临界阈值后激发“全或无”动作电位，沿长长的轴突（Axon）以脉冲序列（Spike Trains）的频率与精确时间编码向外传导。',
        cap: '维度 ②：吴恩达指出，把细胞体阈值放电类比成一次 Sigmoid 运算，仅仅是极其粗略的科普简化。'
      },
      {
        verdict: '机制截然不同 / 未解',
        nn: '严格遵循微积分链式法则，执行全局误差反向传播（Backpropagation）与梯度下降，精确更新每一层权重矩阵 W^[l]。',
        bio: '人脑究竟如何学习至今仍是神经科学核心谜题！大脑是否使用类似反向传播的机制，还是依靠完全不同的局部生物可塑性法则，尚无定论。',
        cap: '维度 ③：反向传播是深层神经网络的核心引擎，但人脑是否使用类似反向传播的学习原理，目前科学界仍无定论。'
      },
      {
        verdict: '复杂度相差悬殊',
        nn: '单个神经元公式透明、仅有几十行以内矩阵运算，任何工程师都能精确推导它的全部输入输出行为。',
        bio: '连最顶尖的神经科学家至今都难以完全解释单个生物神经元内部能完成多少复杂计算，它远不是一个孤立的逻辑回归节点。',
        cap: '维度 ④：别被“人工神经元”这个名字误导——单个真实生物细胞的复杂程度至今超出了人类完整刻画的能力。'
      },
      {
        verdict: '工具本质 · 少用类比',
        nn: '深度学习本质是学习灵活复杂函数映射 x → y 的强大数学工具，靠数据、算力与优化理论驱动。',
        bio: '早期视觉皮层层级感知等发现确实给深度学习带来过宝贵灵感，但该类比如今已逐渐过时，应客观祛魅、避免过度渲染。',
        cap: '维度 ⑤（吴恩达结语）：深度神经网络与大脑关联不大；承认历史启发，但把它当作严谨的数学函数拟合工具，而非“人造人脑”。'
      }
    ];

    function draw() {
      const { ctx, w, h } = prepCanvas(cv);
      const mid = w / 2;

      // Left Card: Artificial NN Unit
      rrect(ctx, 14, 14, mid - 24, h - 28, 11);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = C.blue; ctx.lineWidth = 1.6; ctx.stroke();
      txt(ctx, '人工神经网络单元（Logistic / ReLU）', mid / 2, 34, { size: 12.5, weight: 700, fill: C.blue, align: 'center' });

      // Right Card: Biological Neuron
      rrect(ctx, mid + 10, 14, mid - 24, h - 28, 11);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = C.amberDark; ctx.lineWidth = 1.6; ctx.stroke();
      txt(ctx, '大脑生物神经元（神经科学现实）', mid + mid / 2, 34, { size: 12.5, weight: 700, fill: C.amberDark, align: 'center' });

      // Highlight regions depending on dim
      const hiIn = dim === 0 || dim === 4;
      const hiAct = dim === 1 || dim === 3;
      const hiLearn = dim === 2;

      // --- LEFT: Artificial Unit ---
      const cx = mid * 0.56, cy = 128;
      const inYs = [86, 128, 170];
      inYs.forEach((iy, idx) => {
        ctx.beginPath(); ctx.arc(54, iy, 14, 0, 7);
        ctx.fillStyle = hiIn ? '#dbeafe' : '#f3efe6'; ctx.fill();
        ctx.strokeStyle = hiIn ? C.blue : '#94a3b8'; ctx.lineWidth = hiIn ? 2.2 : 1.4; ctx.stroke();
        txt(ctx, `x${idx + 1}`, 54, iy + 0.5, { size: 11, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
        arrow(ctx, 70, iy, cx - 36, cy + (idx - 1) * 10, hiIn ? C.blue : '#94a3b8', hiIn ? 2.4 : 1.5);
        txt(ctx, `w${idx + 1}`, (70 + cx - 36) / 2, (iy + cy + (idx - 1) * 10) / 2 - 9, { size: 10, font: F_MONO, fill: hiIn ? C.blue : C.soft, align: 'center' });
      });

      // Unit Circle
      ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 7);
      ctx.fillStyle = hiAct ? '#dbeafe' : '#eff6ff'; ctx.fill();
      ctx.strokeStyle = hiAct ? C.blue : '#60a5fa'; ctx.lineWidth = hiAct ? 2.8 : 1.8; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy + 34); ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1.2; ctx.stroke();
      txt(ctx, 'z', cx - 15, cy - 6, { size: 12, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
      txt(ctx, 'wᵀx+b', cx - 15, cy + 10, { size: 8.5, font: F_MONO, fill: C.soft, align: 'center' });
      txt(ctx, 'a', cx + 15, cy - 6, { size: 12, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
      txt(ctx, 'g(z)', cx + 15, cy + 10, { size: 9, font: F_MONO, fill: C.blue, align: 'center' });

      // Forward output arrow
      arrow(ctx, cx + 36, cy, mid - 46, cy, hiAct ? C.green : '#64748b', hiAct ? 2.6 : 1.8);
      txt(ctx, 'a = ŷ', mid - 30, cy, { size: 11, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });

      // Backprop arrow underneath
      rrect(ctx, 44, 200, mid - 86, 42, 8);
      ctx.fillStyle = hiLearn ? '#fee2e2' : '#fef2f2'; ctx.fill();
      ctx.strokeStyle = hiLearn ? C.red : '#fecaca'; ctx.lineWidth = hiLearn ? 2.4 : 1.3; ctx.stroke();
      arrow(ctx, mid - 58, 221, 58, 221, hiLearn ? C.red : '#f87171', hiLearn ? 2.6 : 1.6);
      txt(ctx, '精确链式求导：Backprop (dW = dz·xᵀ)', mid / 2 - 4, 211, { size: 10.5, font: F_MONO, weight: 700, fill: C.redDark, align: 'center' });
      txt(ctx, '梯度下降：W := W − α·dW', mid / 2 - 4, 232, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });

      // --- RIGHT: Biological Neuron ---
      const sx = mid + 114, sy = 128;
      // Dendrites (organic branches on left of soma)
      ctx.strokeStyle = hiIn ? C.amberDark : '#94a3b8';
      ctx.lineWidth = hiIn ? 2.6 : 1.8;
      const branches = [
        [[sx - 24, sy - 8], [sx - 56, sy - 34], [sx - 74, sy - 46]],
        [[sx - 56, sy - 34], [sx - 72, sy - 22]],
        [[sx - 26, sy + 2], [sx - 64, sy + 2], [sx - 80, sy - 8]],
        [[sx - 64, sy + 2], [sx - 78, sy + 14]],
        [[sx - 22, sy + 14], [sx - 54, sy + 40], [sx - 74, sy + 46]],
        [[sx - 54, sy + 40], [sx - 68, sy + 28]]
      ];
      branches.forEach(pts => {
        ctx.beginPath();
        pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.stroke();
      });
      txt(ctx, '树突接收电脉冲', sx - 54, 70, { size: 10, weight: 600, fill: hiIn ? C.amberDark : C.soft, align: 'center' });

      // Soma (cell body)
      ctx.beginPath();
      ctx.ellipse(sx, sy, 28, 24, 0, 0, 7);
      ctx.fillStyle = hiAct ? '#fef3c7' : '#fffbeb'; ctx.fill();
      ctx.strokeStyle = hiAct ? C.amberDark : C.amber; ctx.lineWidth = hiAct ? 2.8 : 1.8; ctx.stroke();
      ctx.beginPath(); ctx.arc(sx - 2, sy, 9, 0, 7);
      ctx.fillStyle = 'rgba(180,83,9,0.28)'; ctx.fill();
      txt(ctx, '细胞体', sx, sy + 36, { size: 10, weight: 700, fill: hiAct ? C.amberDark : C.ink2, align: 'center' });

      // Axon + Myelin sheath
      ctx.strokeStyle = hiAct ? C.amberDark : '#64748b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx + 28, sy); ctx.lineTo(w - 76, sy); ctx.stroke();
      for (let m = 0; m < 4; m++) {
        rrect(ctx, sx + 38 + m * 34, sy - 7, 24, 14, 5);
        ctx.fillStyle = hiAct ? '#fde68a' : '#f3efe6'; ctx.fill();
        ctx.strokeStyle = hiAct ? C.amberDark : C.border; ctx.lineWidth = 1.3; ctx.stroke();
      }
      txt(ctx, '长轴突传导动作电位', sx + 102, sy - 20, { size: 10, weight: 600, fill: hiAct ? C.amberDark : C.soft, align: 'center' });

      // Axon terminals
      const tx0 = w - 76;
      ctx.strokeStyle = hiAct ? C.amberDark : '#64748b'; ctx.lineWidth = 1.8;
      [-26, 0, 26].forEach(dy => {
        ctx.beginPath(); ctx.moveTo(tx0, sy); ctx.lineTo(tx0 + 28, sy + dy); ctx.stroke();
        ctx.beginPath(); ctx.arc(tx0 + 30, sy + dy, 4, 0, 7);
        ctx.fillStyle = C.amber; ctx.fill();
      });
      txt(ctx, '突触末梢', tx0 + 22, sy + 42, { size: 10, fill: C.soft, align: 'center' });

      // Mystery learning box underneath
      rrect(ctx, mid + 34, 200, mid - 72, 42, 8);
      ctx.fillStyle = hiLearn ? '#fef3c7' : '#faf8f4'; ctx.fill();
      ctx.strokeStyle = hiLearn ? C.amberDark : C.border;
      ctx.setLineDash([5, 3]); ctx.lineWidth = hiLearn ? 2.4 : 1.4; ctx.stroke(); ctx.setLineDash([]);
      txt(ctx, '?  大脑如何学习：至今仍是未解之谜', mid + mid / 2, 214, { size: 11, weight: 700, fill: hiLearn ? C.amberDark : C.ink2, align: 'center' });
      txt(ctx, '未必使用反向传播或梯度下降（神经科学前沿课题）', mid + mid / 2, 232, { size: 9.8, fill: C.soft, align: 'center' });

      const cur = DIMS[dim];
      verdictEl.textContent = cur.verdict;
      nnEl.textContent = cur.nn;
      bioEl.textContent = cur.bio;
      cap.textContent = cur.cap;
    }

    document.querySelectorAll('[data-bdim]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-bdim]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn');
      dim = +b.dataset.bdim;
      draw();
    }));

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

    const parseIntVal = id => {
      const s = document.getElementById(id).value.trim();
      return /^-?\d+$/.test(s) ? parseInt(s, 10) : NaN;
    };

    const parseShape = id => {
      const s = document.getElementById(id).value.trim().replace(/[（）()]/g, '').replace(/[，]/g, ',');
      const m = s.match(/^(\d+)\s*[,×xX*\s]\s*(\d+)$/);
      return m ? [+m[1], +m[2]] : null;
    };

    const eqShape = (a, b) => a && a[0] === b[0] && a[1] === b[1];

    ['ex3', 'ex5', 'ex6'].forEach(exId => {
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
        hint: '计算网络层数 L 时不计入输入层（第 0 层），只计“隐藏层数 + 输出层数”；输入 x = a^[0]，最终输出 ŷ = a^[L]。',
        check: () => {
          const L = parseIntVal('in-ex1-L');
          const ix = parseIntVal('in-ex1-x');
          const iy = parseIntVal('in-ex1-y');
          if (L === 5 && ix === 0 && iy === 5) {
            return [true, '完全正确！4 个隐藏层 + 1 个输出层 = 5 层神经网络（L = 5）；输入特征计作第 0 层 x = a^[0]，最终输出为第 5 层 ŷ = a^[5]。'];
          }
          const errs = [];
          if (L !== 5) errs.push('总层数 L = 4 + 1 = 5（输入层不计入）');
          if (ix !== 0) errs.push('输入层编号为 0，即 x = a^[0]');
          if (iy !== 5) errs.push('输出层编号等于总层数 L = 5，即 ŷ = a^[5]');
          return [false, `请核对：${errs.join('；')}。`];
        }
      },
      ex2: {
        hint: '通式：W^[l] 与 dW^[l] 都是 (n^[l], n^[l-1])；b^[l] 是 (n^[l], 1)；向量化下 Z^[l] 是 (n^[l], m)。已知 n=[2,3,5,4,2,1], m=100。',
        check: () => {
          const w3 = parseShape('in-ex2-w3');
          const b3 = parseShape('in-ex2-b3');
          const z2 = parseShape('in-ex2-z2');
          const dw4 = parseShape('in-ex2-dw4');
          const okW3 = eqShape(w3, [4, 5]);
          const okB3 = eqShape(b3, [4, 1]);
          const okZ2 = eqShape(z2, [5, 100]);
          const okDW4 = eqShape(dw4, [2, 4]);
          if (okW3 && okB3 && okZ2 && okDW4) {
            return [true, '全部精准核对！W^[3]:(4,5)、b^[3]:(4,1)、Z^[2]:(5,100)、dW^[4]:(2,4)（与 W^[4] 完全同形）。纸面核对维度是深层网络排错的头号利器！'];
          }
          const errs = [];
          if (!okW3) errs.push('W^[3] 应为 (n^[3], n^[2]) = (4, 5)');
          if (!okB3) errs.push('b^[3] 应为 (n^[3], 1) = (4, 1)');
          if (!okZ2) errs.push('Z^[2] 应为 (n^[2], m) = (5, 100)');
          if (!okDW4) errs.push('dW^[4] 与 W^[4] 同形，为 (n^[4], n^[3]) = (2, 4)');
          return [false, `核对以下矩阵维度：${errs.join('；')}。`];
        }
      },
      ex3: {
        hint: '回忆 §4.2 与 §4.6：前向块把 Z^[l]（以及编程中方便调用的 W^[l], b^[l], A^[l-1]）存入 Cache，反向块利用它算出 dA^[l-1], dW^[l], db^[l]。',
        check: () => {
          const v = chosen.ex3;
          if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex3 .ex-choice');
          btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！每层 Forward 块缓存 Z^[l]（及 W^[l], b^[l], A^[l-1]）供同层 Backward 块使用，反向回传 dA^[l-1] 并输出 dW^[l], db^[l]；监督学习中不需要用 dA^[0] 去修改输入数据 X。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：Cache 用于把前向的中间量安全传递给反向传播；跨层 for 循环无法消除，且不需要使用 dA^[0]。'];
        }
      },
      ex4: {
        hint: '单隐藏层需要穷举 2^(n−1) 种奇数个 1 的输入组合（当 n=8 时 2^7 = 128）；平衡二叉树深度 log₂8 = 3，两两配对归并共需 n−1 = 7 个异或节点。',
        check: () => {
          const sh = parseIntVal('in-ex4-sh');
          const dep = parseIntVal('in-ex4-dep');
          const g = parseIntVal('in-ex4-gates');
          if (sh === 128 && dep === 3 && g === 7) {
            return [true, '全部算对！n = 8 时浅层单隐层需 2^7 = 128 个单元，而深层异或二叉树仅需 3 层、7 个二元异或节点——直观体现了电路理论中“深而小”相对“浅而胖”的指数优势！'];
          }
          const errs = [];
          if (sh !== 128) errs.push('浅层单元数 2^(8−1) = 2^7 = 128');
          if (dep !== 3) errs.push('平衡树深度 log₂8 = 3');
          if (g !== 7) errs.push('总异或节点数 4 + 2 + 1 = 8 − 1 = 7');
          return [false, `请检查计算：${errs.join('；')}。`];
        }
      },
      ex5: {
        hint: '记住 §4.7 定义：W^[l] 和 b^[l] 是梯度下降自动学出的“参数”，A^[l] 与 dW^[l] 是前/反向中间张量；其余由人预先设定、控制最终参数值的才是“超参数”。',
        check: () => {
          const v = chosen.ex5;
          if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex5 .ex-choice');
          btns[2].classList.add('right');
          if (v === 2) return [true, '完全正确！学习率 α、迭代次数、层数 L、各隐藏层单元数 n^[l]、激活函数选择及正则化系数全部都是人工设定的超参数（A 混入了 W^[2]，B 混入了 b^[1]，D 混入了 A^[2] 和 dW^[1]）。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 C：凡是 W^[l]、b^[l] 都属于梯度下降学出的参数，绝不是超参数。'];
        }
      },
      ex6: {
        hint: '对照 §4.3 与 §4.4：向量化后仅与样本相关的矩阵（X, Z, A, dZ, dA）列数由 1 变为 m；参数矩阵 W, b 及其梯度 dW, db 形状不变，且 NumPy 广播会自动把 (n^[l], 1) 的 b 加到每一列。',
        check: () => {
          const v = chosen.ex6;
          if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex6 .ex-choice');
          btns[1].classList.add('right');
          if (v === 1) return [true, '通关第一门课！向量化把 m 个样本并排堆叠，因此 Z^[l], A^[l], dZ^[l], dA^[l] 扩展为 (n^[l], m)，而 W^[l], b^[l], dW^[l], db^[l] 形状完全不变（b^[l] 靠 NumPy 广播），跨层 l = 1..L 仍保留一个显式 for 循环。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：参数与参数梯度维数与样本数 m 无关，且跨层依赖决定了必须保留 l = 1..L 的显式 for 循环。'];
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
