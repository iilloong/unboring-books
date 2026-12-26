/* c4w1/labs.js — 《卷积神经网络基础（§1.1–§1.11）》5 套交互式实验室 + 自动判题 */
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

  function fmtNum(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + ' B';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + ' M';
    if (n >= 1e4) return n.toLocaleString('en-US');
    return String(n);
  }

  function getCanvasPos(canvas, ev) {
    const rect = canvas.getBoundingClientRect();
    const lw = +canvas.dataset.lw || canvas.width;
    const lh = +canvas.dataset.lh || canvas.height;
    return {
      x: (ev.clientX - rect.left) * (lw / rect.width),
      y: (ev.clientY - rect.top) * (lh / rect.height)
    };
  }

  // ==================== 阅读进度条 & 目录高亮 ====================
  const readBar = document.getElementById('read-bar');
  const tocLinks = [...document.querySelectorAll('#toc-list a')];
  const mods = tocLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  function onScroll() {
    const sc = window.scrollY;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (readBar) readBar.style.transform = `scaleX(${Math.min(1, sc / max)})`;
    let active = mods[0];
    for (const m of mods) {
      if (m.getBoundingClientRect().top <= 140) active = m;
    }
    tocLinks.forEach(a => a.classList.toggle('active', active && a.getAttribute('href') === '#' + active.id));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ==================== LAB 1: 2D 边缘检测与卷积核步进器 ====================
  (() => {
    const IMGS = {
      ng6: [
        [3, 0, 1, 2, 7, 4],
        [1, 5, 8, 9, 3, 1],
        [2, 7, 2, 5, 1, 3],
        [0, 1, 3, 1, 7, 8],
        [4, 2, 1, 6, 2, 8],
        [2, 4, 5, 2, 3, 9]
      ],
      vpos: Array.from({ length: 6 }, () => [10, 10, 10, 0, 0, 0]),
      vneg: Array.from({ length: 6 }, () => [0, 0, 0, 10, 10, 10]),
      checker: Array.from({ length: 6 }, (_, r) =>
        Array.from({ length: 6 }, (_, c) => ((r < 3 && c < 3) || (r >= 3 && c >= 3) ? 10 : 0))
      )
    };
    const KERS = {
      v: [[1, 0, -1], [1, 0, -1], [1, 0, -1]],
      h: [[1, 1, 1], [0, 0, 0], [-1, -1, -1]],
      sobel: [[1, 0, -1], [2, 0, -2], [1, 0, -1]],
      scharr: [[3, 0, -3], [10, 0, -10], [3, 0, -3]]
    };

    const imgSel = document.getElementById('c1-img');
    const kerSel = document.getElementById('c1-ker');
    const prevBtn = document.getElementById('c1-prev');
    const nextBtn = document.getElementById('c1-next');
    const playBtn = document.getElementById('c1-play');
    const posEl = document.getElementById('c1-pos');
    const capEl = document.getElementById('c1-cap');
    const canvas = document.getElementById('cv-conv2d');
    if (!canvas) return;

    let step = 0; // 0..15
    let timer = null;
    const outOrigin = { x: 528, y: 74, cell: 46 };

    function convOut(img, ker) {
      const out = [];
      for (let r = 0; r < 4; r++) {
        const row = [];
        for (let c = 0; c < 4; c++) {
          let s = 0;
          for (let u = 0; u < 3; u++)
            for (let v = 0; v < 3; v++)
              s += img[r + u][c + v] * ker[u][v];
          row.push(s);
        }
        out.push(row);
      }
      return out;
    }

    function draw() {
      const { ctx, w, h } = prepCanvas(canvas);
      const img = IMGS[imgSel.value];
      const ker = KERS[kerSel.value];
      const out = convOut(img, ker);
      const or = Math.floor(step / 4), oc = step % 4;

      if (posEl) posEl.textContent = `当前输出 (${or}, ${oc}) · 步 ${step + 1}/16`;

      // Input 6x6
      const ix = 28, iy = 54, ic = 38;
      txt(ctx, '输入图像 6×6', ix + 3 * ic, 28, { size: 13, weight: 700, align: 'center', fill: C.ink });
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 6; c++) {
          const val = img[r][c];
          const shade = Math.round(252 - (val / 10) * 65);
          const x = ix + c * ic, y = iy + r * ic;
          const inWin = r >= or && r < or + 3 && c >= oc && c < oc + 3;
          ctx.fillStyle = inWin ? 'rgba(29, 78, 216, 0.14)' : `rgb(${shade},${shade},${Math.min(255, shade + 4)})`;
          ctx.fillRect(x, y, ic, ic);
          ctx.strokeStyle = C.border;
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, ic, ic);
          txt(ctx, String(val), x + ic / 2, y + ic / 2, {
            size: 13, font: F_MONO, weight: inWin ? 700 : 500,
            fill: inWin ? C.blue : C.ink2, align: 'center'
          });
        }
      }
      // Highlight 3x3 sliding window
      ctx.strokeStyle = C.blue;
      ctx.lineWidth = 2.6;
      ctx.strokeRect(ix + oc * ic + 1, iy + or * ic + 1, 3 * ic - 2, 3 * ic - 2);

      // Convolution star symbol
      txt(ctx, '∗', 284, 168, { size: 28, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });

      // Kernel 3x3
      const kx = 314, ky = 102, kc = 42;
      txt(ctx, '滤波器 3×3', kx + 1.5 * kc, 28, { size: 13, weight: 700, align: 'center', fill: C.ink });
      txt(ctx, '可学习权重核', kx + 1.5 * kc, 78, { size: 11, fill: C.soft, align: 'center' });
      for (let u = 0; u < 3; u++) {
        for (let v = 0; v < 3; v++) {
          const kv = ker[u][v];
          const x = kx + v * kc, y = ky + u * kc;
          ctx.fillStyle = kv > 0 ? C.greenSoft : kv < 0 ? C.redSoft : '#f4f1ea';
          ctx.fillRect(x, y, kc, kc);
          ctx.strokeStyle = C.border;
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, kc, kc);
          txt(ctx, kv > 0 ? `+${kv}` : String(kv), x + kc / 2, y + kc / 2, {
            size: 13, font: F_MONO, weight: 700,
            fill: kv > 0 ? C.greenDark : kv < 0 ? C.red : C.soft, align: 'center'
          });
        }
      }
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 2;
      ctx.strokeRect(kx, ky, 3 * kc, 3 * kc);

      // Equals symbol
      txt(ctx, '=', 480, 168, { size: 26, font: F_MONO, weight: 700, fill: C.ink2, align: 'center' });

      // Output 4x4
      const { x: ox, y: oy, cell: ocw } = outOrigin;
      txt(ctx, '输出特征图 4×4（可点击）', ox + 2 * ocw, 28, { size: 13, weight: 700, align: 'center', fill: C.ink });
      const maxAbs = Math.max(1, ...out.flat().map(v => Math.abs(v)));
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const v = out[r][c];
          const x = ox + c * ocw, y = oy + r * ocw;
          const isCur = r === or && c === oc;
          const intensity = Math.min(0.32, (Math.abs(v) / maxAbs) * 0.3);
          ctx.fillStyle = v > 0 ? `rgba(5, 150, 105, ${intensity})`
            : v < 0 ? `rgba(220, 38, 38, ${intensity})` : '#f8f6f1';
          ctx.fillRect(x, y, ocw, ocw);
          ctx.strokeStyle = isCur ? C.blue : C.border;
          ctx.lineWidth = isCur ? 2.8 : 1;
          ctx.strokeRect(x + (isCur ? 1 : 0), y + (isCur ? 1 : 0), ocw - (isCur ? 2 : 0), ocw - (isCur ? 2 : 0));
          txt(ctx, String(v), x + ocw / 2, y + ocw / 2, {
            size: 14, font: F_MONO, weight: isCur ? 800 : 600,
            fill: isCur ? C.blue : v > 0 ? C.greenDark : v < 0 ? C.red : C.soft, align: 'center'
          });
        }
      }

      // Compute exact 9 terms
      const terms = [];
      let sum = 0;
      for (let u = 0; u < 3; u++) {
        for (let v = 0; v < 3; v++) {
          const a = img[or + u][oc + v], b = ker[u][v], p = a * b;
          sum += p;
          if (b !== 0) terms.push(`${a}×(${b})`);
        }
      }
      txt(ctx, `点积展开：${terms.join(' + ')} = ${sum}`, w / 2, h - 18, {
        size: 11.5, font: F_MONO, weight: 600, fill: C.ink2, align: 'center'
      });

      const signLabel = sum > 0 ? '正响应（亮→暗边缘）' : sum < 0 ? '负响应（暗→亮边缘）' : '零响应（平坦/抵消）';
      if (capEl) capEl.textContent = `当前窗口覆盖输入行 [${or}..${or + 2}] × 列 [${oc}..${oc + 2}]，逐元素乘积之和 = ${sum}（${signLabel}）。`;

      setMetrics('c1-metrics', [
        ['当前输出位置', `out[${or}, ${oc}]`, 'blue'],
        ['9 项点积总和', `${sum}`, sum > 0 ? 'green' : sum < 0 ? 'red' : ''],
        ['边缘方向判读', signLabel, sum > 0 ? 'green' : sum < 0 ? 'amber' : ''],
        ['输出尺寸 (n−f+1)', '4 × 4 (16 格)', '']
      ]);
    }

    canvas.addEventListener('click', ev => {
      const p = getCanvasPos(canvas, ev);
      const c = Math.floor((p.x - outOrigin.x) / outOrigin.cell);
      const r = Math.floor((p.y - outOrigin.y) / outOrigin.cell);
      if (r >= 0 && r < 4 && c >= 0 && c < 4) {
        step = r * 4 + c;
        draw();
      }
    });
    prevBtn.addEventListener('click', () => { step = (step + 15) % 16; draw(); });
    nextBtn.addEventListener('click', () => { step = (step + 1) % 16; draw(); });
    playBtn.addEventListener('click', () => {
      if (timer) {
        clearInterval(timer); timer = null;
        playBtn.textContent = '自动滑窗';
      } else {
        playBtn.textContent = '暂停滑窗';
        timer = setInterval(() => { step = (step + 1) % 16; draw(); }, 650);
      }
    });
    imgSel.addEventListener('change', draw);
    kerSel.addEventListener('change', draw);
    draw();
  })();

  // ==================== LAB 2: Padding & Stride 感受野与覆盖热力图 ====================
  (() => {
    const nEl = document.getElementById('c2-n');
    const nV = document.getElementById('c2-n-v');
    const fEl = document.getElementById('c2-f');
    const pEl = document.getElementById('c2-p');
    const pV = document.getElementById('c2-p-v');
    const sEl = document.getElementById('c2-s');
    const sV = document.getElementById('c2-s-v');
    const validBtn = document.getElementById('c2-valid');
    const sameBtn = document.getElementById('c2-same');
    const heatBtn = document.getElementById('c2-heat');
    const capEl = document.getElementById('c2-cap');
    const canvas = document.getElementById('cv-padstride');
    if (!canvas) return;

    let selR = 0, selC = 0;
    let showHeat = false;
    let outBox = { x: 440, y: 58, cell: 32, nOut: 4 };

    function draw() {
      const n = +nEl.value, f = +fEl.value, p = +pEl.value, s = +sEl.value;
      nV.textContent = n; pV.textContent = p; sV.textContent = s;

      const nPad = n + 2 * p;
      const raw = (nPad - f) / s;
      const nOut = raw < 0 ? 0 : Math.floor(raw) + 1;
      const rem = nOut > 0 ? (nPad - f) % s : 0;
      selR = Math.min(selR, Math.max(0, nOut - 1));
      selC = Math.min(selC, Math.max(0, nOut - 1));

      // Compute pixel coverage count on padded grid
      const cover = Array.from({ length: nPad }, () => Array(nPad).fill(0));
      for (let r = 0; r < nOut; r++) {
        for (let c = 0; c < nOut; c++) {
          for (let u = 0; u < f; u++) {
            for (let v = 0; v < f; v++) {
              cover[r * s + u][c * s + v]++;
            }
          }
        }
      }
      let maxCov = 1;
      for (let r = 0; r < nPad; r++)
        for (let c = 0; c < nPad; c++)
          if (cover[r][c] > maxCov) maxCov = cover[r][c];

      const { ctx, w, h } = prepCanvas(canvas);

      // Left: Padded input grid
      const maxLeft = 248;
      const cellL = Math.min(30, Math.floor(maxLeft / nPad));
      const gridL = cellL * nPad;
      const lx = 36 + Math.floor((maxLeft - gridL) / 2);
      const ly = 54 + Math.floor((236 - gridL) / 2);

      txt(ctx, `填充后输入 (${n}+2×${p}) = ${nPad}×${nPad}`, 160, 26, { size: 13, weight: 700, align: 'center' });

      const wr0 = selR * s, wc0 = selC * s;
      for (let r = 0; r < nPad; r++) {
        for (let c = 0; c < nPad; c++) {
          const isPad = r < p || r >= n + p || c < p || c >= n + p;
          const inWin = nOut > 0 && r >= wr0 && r < wr0 + f && c >= wc0 && c < wc0 + f;
          const x = lx + c * cellL, y = ly + r * cellL;

          if (showHeat) {
            const cnt = cover[r][c];
            const ratio = cnt / maxCov;
            ctx.fillStyle = cnt === 0 ? '#f3f1ec'
              : `rgba(29, 78, 216, ${(0.08 + ratio * 0.58).toFixed(2)})`;
          } else {
            ctx.fillStyle = inWin ? 'rgba(29, 78, 216, 0.16)' : isPad ? '#f1ede4' : '#ffffff';
          }
          ctx.fillRect(x, y, cellL, cellL);
          ctx.strokeStyle = isPad ? '#cfc7b8' : C.border;
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, cellL, cellL);

          if (showHeat) {
            txt(ctx, String(cover[r][c]), x + cellL / 2, y + cellL / 2, {
              size: Math.max(9, cellL * 0.42), font: F_MONO, weight: 700,
              fill: cover[r][c] / maxCov > 0.65 ? '#ffffff' : C.ink, align: 'center'
            });
          } else if (isPad) {
            txt(ctx, '0', x + cellL / 2, y + cellL / 2, {
              size: Math.max(9, cellL * 0.42), font: F_MONO, fill: C.soft, align: 'center'
            });
          }
        }
      }

      // Draw original image boundary if p > 0
      if (p > 0) {
        ctx.save();
        ctx.strokeStyle = C.greenDark;
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.8;
        ctx.strokeRect(lx + p * cellL, ly + p * cellL, n * cellL, n * cellL);
        ctx.restore();
      }
      // Draw dropped remainder highlight if rem > 0
      if (rem > 0 && nOut > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(217, 119, 6, 0.16)';
        const coveredSpan = (nOut - 1) * s + f;
        ctx.fillRect(lx + coveredSpan * cellL, ly, rem * cellL, gridL);
        ctx.fillRect(lx, ly + coveredSpan * cellL, coveredSpan * cellL, rem * cellL);
        ctx.restore();
      }
      // Sliding window border
      if (nOut > 0 && !showHeat) {
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 2.6;
        ctx.strokeRect(lx + wc0 * cellL + 1, ly + wr0 * cellL + 1, f * cellL - 2, f * cellL - 2);
      }

      // Middle arrow + formula
      txt(ctx, `f=${f}, s=${s}`, 366, 140, { size: 12.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
      txt(ctx, '───▶', 366, 166, { size: 18, font: F_MONO, fill: C.ink2, align: 'center' });
      txt(ctx, `⌊(${n}+${2 * p}−${f})/${s}⌋+1`, 366, 194, { size: 11, font: F_MONO, fill: C.soft, align: 'center' });
      txt(ctx, `= ${nOut}`, 366, 214, { size: 15, font: F_MONO, weight: 800, fill: C.greenDark, align: 'center' });

      // Right: Output grid
      const maxRight = 232;
      const cellR = nOut > 0 ? Math.min(34, Math.floor(maxRight / nOut)) : 28;
      const gridR = cellR * nOut;
      const rx = 468 + Math.floor((maxRight - gridR) / 2);
      const ry = 54 + Math.floor((236 - gridR) / 2);
      outBox = { x: rx, y: ry, cell: cellR, nOut };

      txt(ctx, `输出特征图 ${nOut}×${nOut}（点击选格）`, 584, 26, { size: 13, weight: 700, align: 'center' });
      for (let r = 0; r < nOut; r++) {
        for (let c = 0; c < nOut; c++) {
          const isCur = r === selR && c === selC;
          const x = rx + c * cellR, y = ry + r * cellR;
          ctx.fillStyle = isCur ? C.blueSoft : '#ffffff';
          ctx.fillRect(x, y, cellR, cellR);
          ctx.strokeStyle = isCur ? C.blue : C.border;
          ctx.lineWidth = isCur ? 2.5 : 1;
          ctx.strokeRect(x, y, cellR, cellR);
          if (cellR >= 22) {
            txt(ctx, `${r},${c}`, x + cellR / 2, y + cellR / 2, {
              size: 9.5, font: F_MONO, weight: isCur ? 700 : 500,
              fill: isCur ? C.blue : C.soft, align: 'center'
            });
          }
        }
      }

      const cornerCov = cover[p]?.[p] ?? 0;
      const midIdx = p + Math.floor(n / 2);
      const centerCov = cover[midIdx]?.[midIdx] ?? 0;
      const modeTag = p === 0 ? 'Valid (p=0)' : (nOut === n ? 'Same (尺寸不变)' : `自定义 p=${p}`);

      heatBtn.textContent = showHeat ? '返回感受野视图' : '切换像素覆盖热力图';
      if (capEl) {
        capEl.textContent = showHeat
          ? `热力图显示每个像素被滑窗采样的次数：原图左上角被采样 ${cornerCov} 次，原图中心像素被采样 ${centerCov} 次。增大 p 可明显提升角落覆盖！`
          : (rem > 0
            ? `注意：(${n}+2×${p}−${f})=${nPad - f} 不能被步长 s=${s} 整除，余数 ${rem} 列/行（橙色阴影）无法容纳完整 ${f}×${f} 窗口，按地板除法则舍弃。`
            : `整除无余数！当前输出 (${selR},${selC}) 对应填充图 [${wr0}..${wr0 + f - 1}] × [${wc0}..${wc0 + f - 1}] 局部感受野。`);
      }

      setMetrics('c2-metrics', [
        ['输出尺寸', `${nOut} × ${nOut}`, 'blue'],
        ['填充模式', modeTag, nOut === n ? 'green' : ''],
        ['角落像素采样次数', `${cornerCov} 次`, cornerCov <= 1 ? 'red' : 'green'],
        ['中心像素采样次数', `${centerCov} 次`, 'amber']
      ]);
    }

    canvas.addEventListener('click', ev => {
      const pt = getCanvasPos(canvas, ev);
      const c = Math.floor((pt.x - outBox.x) / outBox.cell);
      const r = Math.floor((pt.y - outBox.y) / outBox.cell);
      if (r >= 0 && r < outBox.nOut && c >= 0 && c < outBox.nOut) {
        selR = r; selC = c; showHeat = false; draw();
      }
    });
    [nEl, fEl, pEl, sEl].forEach(el => el.addEventListener('input', draw));
    validBtn.addEventListener('click', () => { pEl.value = '0'; draw(); });
    sameBtn.addEventListener('click', () => {
      sEl.value = '1';
      pEl.value = String((+fEl.value - 1) / 2);
      draw();
    });
    heatBtn.addEventListener('click', () => { showHeat = !showHeat; draw(); });
    draw();
  })();

  // ==================== LAB 3: 3D 立体卷积与参数量对比 ====================
  (() => {
    const nEl = document.getElementById('c3-n');
    const nc0El = document.getElementById('c3-nc0');
    const fEl = document.getElementById('c3-f');
    const nc1El = document.getElementById('c3-nc1');
    const padEl = document.getElementById('c3-pad');
    const sEl = document.getElementById('c3-s');
    const capEl = document.getElementById('c3-cap');
    const canvas = document.getElementById('cv-conv3d');
    if (!canvas) return;

    function drawBox3D(ctx, x, y, w, h, d, fillFront, fillTop, fillSide, stroke) {
      const dx = d * 0.62, dy = -d * 0.42;
      // Top face
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.lineTo(x + w + dx, y + dy);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fillStyle = fillTop; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke();
      // Right face
      ctx.beginPath();
      ctx.moveTo(x + w, y);
      ctx.lineTo(x + w + dx, y + dy);
      ctx.lineTo(x + w + dx, y + h + dy);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fillStyle = fillSide; ctx.fill(); ctx.stroke();
      // Front face
      ctx.fillStyle = fillFront;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    }

    function draw() {
      const n = +nEl.value, nc0 = +nc0El.value, f = +fEl.value, nc1 = +nc1El.value, s = +sEl.value;
      const p = padEl.value === 'same' ? Math.floor((f - 1) / 2) : 0;
      const nOut = Math.floor((n + 2 * p - f) / s) + 1;
      const perFilter = f * f * nc0 + 1;
      const totalConv = perFilter * nc1;
      const inActs = n * n * nc0;
      const outActs = nOut * nOut * nc1;
      const fcParams = inActs * outActs + outActs;
      const ratio = fcParams / totalConv;

      const { ctx, w, h } = prepCanvas(canvas);

      // Input cube
      const inSize = 92;
      const inDepth = Math.min(48, 14 + Math.log2(nc0 + 1) * 9);
      drawBox3D(ctx, 48, 108, inSize, inSize, inDepth, '#dbeafe', '#eff6ff', '#bfdbfe', C.blue);
      txt(ctx, '输入张量 a^[l-1]', 48 + inSize / 2 + inDepth * 0.25, 42, { size: 13, weight: 700, align: 'center', fill: C.blue });
      txt(ctx, `${n}×${n}×${nc0}`, 48 + inSize / 2, 154, { size: 13, font: F_MONO, weight: 700, align: 'center', fill: C.ink });
      txt(ctx, `共 ${fmtNum(inActs)} 像素`, 48 + inSize / 2, 224, { size: 11, font: F_MONO, align: 'center', fill: C.soft });

      // Star
      txt(ctx, '∗', 208, 154, { size: 26, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });

      // Filters stack (show up to 4 representative cubes)
      const shown = Math.min(4, nc1);
      const colors = [
        ['#fef3c7', '#fffbeb', '#fde68a', C.amberDark],
        ['#d1fae5', '#ecfdf5', '#a7f3d0', C.greenDark],
        ['#fee2e2', '#fef2f2', '#fecaca', C.red],
        ['#ede9fe', '#f5f3ff', '#ddd6fe', C.purple]
      ];
      const fSize = 36 + f * 3;
      const fDepth = Math.min(34, 12 + Math.log2(nc0 + 1) * 7);
      txt(ctx, `${nc1} 个三维过滤器 W^[l]`, 326, 42, { size: 13, weight: 700, align: 'center', fill: C.amberDark });
      for (let i = 0; i < shown; i++) {
        const cx = 252 + i * 32;
        const cy = 96 + i * 24;
        const [ff, ft, fs, st] = colors[i % colors.length];
        drawBox3D(ctx, cx, cy, fSize, fSize, fDepth, ff, ft, fs, st);
      }
      txt(ctx, `每核 ${f}×${f}×${nc0} + 1 偏置 = ${perFilter} 参数`, 326, 228, { size: 11.5, font: F_MONO, weight: 600, align: 'center', fill: C.ink2 });
      txt(ctx, `× ${nc1} 个核 = ${fmtNum(totalConv)} 参数`, 326, 248, { size: 12, font: F_MONO, weight: 700, align: 'center', fill: C.greenDark });

      // Arrow + ReLU
      txt(ctx, '+b, ReLU', 468, 134, { size: 11, font: F_MONO, weight: 600, fill: C.soft, align: 'center' });
      txt(ctx, '───▶', 468, 156, { size: 18, font: F_MONO, fill: C.ink2, align: 'center' });

      // Output cube
      const outSize = Math.max(52, Math.min(92, Math.round(92 * (nOut / Math.max(n, 1)))));
      const outDepth = Math.min(72, 16 + Math.log2(nc1 + 1) * 11);
      const oy = 108 + (92 - outSize) / 2;
      drawBox3D(ctx, 540, oy, outSize, outSize, outDepth, '#d1fae5', '#ecfdf5', '#a7f3d0', C.greenDark);
      txt(ctx, '输出激活张量 a^[l]', 540 + outSize / 2 + outDepth * 0.25, 42, { size: 13, weight: 700, align: 'center', fill: C.greenDark });
      txt(ctx, `${nOut}×${nOut}×${nc1}`, 540 + outSize / 2, oy + outSize / 2, { size: 12.5, font: F_MONO, weight: 700, align: 'center', fill: C.ink });
      txt(ctx, `激活总量 ${fmtNum(outActs)}`, 540 + outSize / 2 + 12, 224, { size: 11, font: F_MONO, align: 'center', fill: C.soft });

      // Bottom comparison bar
      rrect(ctx, 28, h - 34, w - 56, 24, 6);
      ctx.fillStyle = '#f3efe6'; ctx.fill();
      txt(ctx, `同等输入→输出尺寸下，全连接层需 ${fcParams.toExponential(2)} 参数；卷积层仅需 ${fmtNum(totalConv)} 参数（节省 ${ratio >= 1e6 ? ratio.toExponential(1) : Math.round(ratio).toLocaleString()} 倍！）`, w / 2, h - 22, {
        size: 11.5, font: F_MONO, weight: 600, fill: C.ink2, align: 'center'
      });

      if (capEl) capEl.textContent = `尝试把输入分辨率切到 1000×1000：输出尺寸暴涨，但 W^[l] 形状 (${f},${f},${nc0},${nc1}) 与总参数量 ${totalConv} 纹丝不动！`;

      setMetrics('c3-metrics', [
        ['输出张量形状', `${nOut} × ${nOut} × ${nc1}`, 'green'],
        ['卷积层总参数量', fmtNum(totalConv), 'blue'],
        ['单核参数 (f²·nc+1)', String(perFilter), ''],
        ['相对 FC 参数压缩比', ratio >= 1e6 ? ratio.toExponential(1) + '×' : Math.round(ratio).toLocaleString() + '×', 'amber']
      ]);
    }

    [nEl, nc0El, fEl, nc1El, padEl, sEl].forEach(el => el.addEventListener('change', draw));
    draw();
  })();

  // ==================== LAB 4: Max vs Average Pooling ====================
  (() => {
    const PRESETS = {
      ng4: { f: 2, s: 2, mat: [[1, 3, 2, 1], [2, 9, 1, 1], [1, 3, 2, 3], [5, 6, 1, 2]] },
      ng5: { f: 3, s: 1, mat: [[1, 3, 2, 1, 3], [2, 9, 1, 1, 5], [1, 3, 2, 3, 2], [8, 3, 5, 1, 0], [5, 6, 1, 2, 9]] },
      shift: { f: 2, s: 2, mat: [[0, 1, 0, 0], [9, 2, 0, 1], [0, 1, 7, 1], [1, 0, 1, 0]] }
    };

    const modeEl = document.getElementById('c4-mode');
    const preEl = document.getElementById('c4-preset');
    const shiftBtn = document.getElementById('c4-shift');
    const resetBtn = document.getElementById('c4-reset');
    const capEl = document.getElementById('c4-cap');
    const canvas = document.getElementById('cv-pool');
    if (!canvas) return;

    let mat = PRESETS.ng4.mat.map(r => [...r]);
    let f = 2, s = 2;
    let selR = 0, selC = 0;
    let inBox = { x: 46, y: 58, cell: 48, n: 4 };
    let outBox = { x: 472, y: 80, cell: 64, nOut: 2 };

    function loadPreset() {
      const p = PRESETS[preEl.value];
      mat = p.mat.map(r => [...r]);
      f = p.f; s = p.s;
      selR = 0; selC = 0;
      draw();
    }

    function draw() {
      const n = mat.length;
      const nOut = Math.floor((n - f) / s) + 1;
      selR = Math.min(selR, nOut - 1);
      selC = Math.min(selC, nOut - 1);
      const isMax = modeEl.value === 'max';

      const out = [];
      const winners = [];
      for (let r = 0; r < nOut; r++) {
        const row = [], wrow = [];
        for (let c = 0; c < nOut; c++) {
          let best = -Infinity, sum = 0, wr = r * s, wc = c * s;
          for (let u = 0; u < f; u++) {
            for (let v = 0; v < f; v++) {
              const val = mat[r * s + u][c * s + v];
              sum += val;
              if (val > best) { best = val; wr = r * s + u; wc = c * s + v; }
            }
          }
          row.push(isMax ? best : +(sum / (f * f)).toFixed(2));
          wrow.push([wr, wc]);
        }
        out.push(row);
        winners.push(wrow);
      }

      const { ctx, w, h } = prepCanvas(canvas);
      const cellL = n === 4 ? 48 : 40;
      inBox = { x: 56, y: 58, cell: cellL, n };

      txt(ctx, `输入特征图 ${n}×${n}（点击任意格 +1）`, inBox.x + (n * cellL) / 2, 30, { size: 13, weight: 700, align: 'center' });

      const wr0 = selR * s, wc0 = selC * s;
      const [winR, winC] = winners[selR][selC];
      const quadColors = ['rgba(29,78,216,0.08)', 'rgba(5,150,105,0.08)', 'rgba(217,119,6,0.09)', 'rgba(124,58,237,0.08)'];

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const x = inBox.x + c * cellL, y = inBox.y + r * cellL;
          const inWin = r >= wr0 && r < wr0 + f && c >= wc0 && c < wc0 + f;
          const isWin = isMax && r === winR && c === winC;
          if (f === 2 && s === 2 && n === 4) {
            const q = Math.floor(r / 2) * 2 + Math.floor(c / 2);
            ctx.fillStyle = isWin ? 'rgba(217, 119, 6, 0.28)' : inWin ? 'rgba(29, 78, 216, 0.16)' : quadColors[q];
          } else {
            ctx.fillStyle = isWin ? 'rgba(217, 119, 6, 0.28)' : inWin ? 'rgba(29, 78, 216, 0.15)' : '#ffffff';
          }
          ctx.fillRect(x, y, cellL, cellL);
          ctx.strokeStyle = isWin ? C.amberDark : C.border;
          ctx.lineWidth = isWin ? 2.4 : 1;
          ctx.strokeRect(x, y, cellL, cellL);
          txt(ctx, String(mat[r][c]), x + cellL / 2, y + cellL / 2, {
            size: 15, font: F_MONO, weight: isWin ? 800 : inWin ? 700 : 500,
            fill: isWin ? C.amberDark : inWin ? C.blue : C.ink2, align: 'center'
          });
        }
      }
      ctx.strokeStyle = C.blue;
      ctx.lineWidth = 2.6;
      ctx.strokeRect(inBox.x + wc0 * cellL + 1, inBox.y + wr0 * cellL + 1, f * cellL - 2, f * cellL - 2);

      // Middle operation description
      txt(ctx, isMax ? 'MAX POOL' : 'AVG POOL', 356, 128, { size: 13, font: F_MONO, weight: 800, fill: C.blue, align: 'center' });
      txt(ctx, `f=${f}, s=${s}`, 356, 150, { size: 12, font: F_MONO, fill: C.soft, align: 'center' });
      txt(ctx, '───▶', 356, 174, { size: 20, font: F_MONO, fill: C.ink2, align: 'center' });
      txt(ctx, '0 可学习参数', 356, 198, { size: 11.5, weight: 700, fill: C.greenDark, align: 'center' });

      // Output matrix
      const cellR = nOut === 2 ? 72 : 56;
      outBox = { x: 486, y: nOut === 2 ? 84 : 70, cell: cellR, nOut };
      txt(ctx, `池化输出 ${nOut}×${nOut}（点击选区）`, outBox.x + (nOut * cellR) / 2, 30, { size: 13, weight: 700, align: 'center' });
      for (let r = 0; r < nOut; r++) {
        for (let c = 0; c < nOut; c++) {
          const x = outBox.x + c * cellR, y = outBox.y + r * cellR;
          const isCur = r === selR && c === selC;
          ctx.fillStyle = isCur ? C.blueSoft : '#ffffff';
          ctx.fillRect(x, y, cellR, cellR);
          ctx.strokeStyle = isCur ? C.blue : C.border;
          ctx.lineWidth = isCur ? 2.6 : 1;
          ctx.strokeRect(x, y, cellR, cellR);
          txt(ctx, String(out[r][c]), x + cellR / 2, y + cellR / 2, {
            size: 16, font: F_MONO, weight: isCur ? 800 : 600,
            fill: isCur ? C.blue : C.ink, align: 'center'
          });
        }
      }

      // Window elements breakdown
      const elems = [];
      for (let u = 0; u < f; u++)
        for (let v = 0; v < f; v++)
          elems.push(mat[wr0 + u][wc0 + v]);
      const opExpr = isMax
        ? `max(${elems.join(', ')}) = ${out[selR][selC]}`
        : `mean(${elems.join(', ')}) = (${elems.reduce((a, b) => a + b, 0)}) / ${f * f} = ${out[selR][selC]}`;
      txt(ctx, `当前窗口计算：${opExpr}`, w / 2, h - 18, { size: 12, font: F_MONO, weight: 600, fill: C.ink2, align: 'center' });

      if (capEl) capEl.textContent = isMax
        ? `Max Pooling 仅保留区域内最强激活（金色框 ${mat[winR][winC]}）；即使把局部峰值在窗口内右移 1 格，池化输出仍完全不变！`
        : `Average Pooling 计算区域均值 ${out[selR][selC]}，对窗口内每个元素赋予同等 1/${f * f} 权重。`;

      setMetrics('c4-metrics', [
        ['当前窗口输出', String(out[selR][selC]), 'blue'],
        ['池化后空间尺寸', `${nOut} × ${nOut}（通道数不变）`, 'green'],
        ['窗口元素个数', `${f * f} 格`, ''],
        ['可学习参数量', '0 个', 'amber']
      ]);
    }

    canvas.addEventListener('click', ev => {
      const pt = getCanvasPos(canvas, ev);
      // Check input click
      const ic = Math.floor((pt.x - inBox.x) / inBox.cell);
      const ir = Math.floor((pt.y - inBox.y) / inBox.cell);
      if (ir >= 0 && ir < inBox.n && ic >= 0 && ic < inBox.n) {
        mat[ir][ic] = (mat[ir][ic] + 1) % 10;
        draw();
        return;
      }
      // Check output click
      const oc = Math.floor((pt.x - outBox.x) / outBox.cell);
      const or = Math.floor((pt.y - outBox.y) / outBox.cell);
      if (or >= 0 && or < outBox.nOut && oc >= 0 && oc < outBox.nOut) {
        selR = or; selC = oc; draw();
      }
    });
    shiftBtn.addEventListener('click', () => {
      mat = mat.map(row => [row[row.length - 1], ...row.slice(0, -1)]);
      draw();
    });
    resetBtn.addEventListener('click', loadPreset);
    modeEl.addEventListener('change', draw);
    preEl.addEventListener('change', loadPreset);
    loadPreset();
  })();

  // ==================== LAB 5: 经典 CNN 形状与参数瀑布解剖仪 ====================
  (() => {
    const NETS = {
      lenet: [
        { name: 'Input', type: 'INPUT', shape: '32×32×3', acts: 3072, params: 0, note: '原始 32×32 RGB 图像输入，无参数。', detail: '32 × 32 × 3 = 3,072' },
        { name: 'CONV1', type: 'CONV', shape: '28×28×6', acts: 4704, params: 456, note: '6 个 5×5×3 滤波器 (s=1, p=0)：(5×5×3 + 1)×6 = 456 参数。', detail: 'f=5, s=1, p=0, n_c=6' },
        { name: 'POOL1', type: 'POOL', shape: '14×14×6', acts: 1176, params: 0, note: 'Max Pooling (f=2, s=2)：宽高减半、通道数保持 6，零参数。', detail: 'f=2, s=2, params=0' },
        { name: 'CONV2', type: 'CONV', shape: '10×10×16', acts: 1600, params: 2416, note: '16 个 5×5×6 滤波器 (s=1, p=0)：(5×5×6 + 1)×16 = 2,416 参数。', detail: 'f=5, s=1, p=0, n_c=16' },
        { name: 'POOL2', type: 'POOL', shape: '5×5×16', acts: 400, params: 0, note: 'Max Pooling (f=2, s=2)：压成 5×5×16，展平为 400 维向量。', detail: 'Flatten → 400' },
        { name: 'FC3', type: 'FC', shape: '120', acts: 120, params: 48120, note: '全连接 400→120：400×120 + 120 = 48,120 参数（占全网 77.6%！）。', detail: 'W:(120,400), b:(120,1)' },
        { name: 'FC4', type: 'FC', shape: '84', acts: 84, params: 10164, note: '全连接 120→84：120×84 + 84 = 10,164 参数（占全网 16.4%）。', detail: 'W:(84,120), b:(84,1)' },
        { name: 'Softmax', type: 'FC', shape: '10', acts: 10, params: 850, note: '10 类手写数字概率输出：84×10 + 10 = 850 参数。', detail: 'W:(10,84), b:(10,1)' }
      ],
      simple: [
        { name: 'Input', type: 'INPUT', shape: '39×39×3', acts: 4563, params: 0, note: '原始 39×39 RGB 猫图输入。', detail: '39 × 39 × 3 = 4,563' },
        { name: 'CONV1', type: 'CONV', shape: '37×37×10', acts: 13690, params: 280, note: '10 个 3×3×3 滤波器 (s=1, p=0)：(27+1)×10 = 280 参数。', detail: 'f=3, s=1, p=0, n_c=10' },
        { name: 'CONV2', type: 'CONV', shape: '17×17×20', acts: 5780, params: 5020, note: '20 个 5×5×10 滤波器 (s=2, p=0)：(250+1)×20 = 5,020 参数。', detail: 'f=5, s=2, p=0, n_c=20' },
        { name: 'CONV3', type: 'CONV', shape: '7×7×40', acts: 1960, params: 20040, note: '40 个 5×5×20 滤波器 (s=2, p=0)：(500+1)×40 = 20,040 参数。', detail: 'f=5, s=2, p=0, n_c=40' },
        { name: 'Output', type: 'FC', shape: '1 (Sigmoid)', acts: 1, params: 1961, note: '将 7×7×40=1,960 维展平送入 Logistic 回归单元：1,960+1 = 1,961 参数。', detail: 'Flatten 1960 → 1' }
      ]
    };

    const netSel = document.getElementById('c5-net');
    const tabsEl = document.getElementById('c5-stage-tabs');
    const capEl = document.getElementById('c5-cap');
    const canvas = document.getElementById('cv-lenet');
    if (!canvas) return;

    let idx = 5; // Default highlight FC3 in LeNet to show parameter shock
    let hitRects = [];

    function renderTabs() {
      const stages = NETS[netSel.value];
      if (idx >= stages.length) idx = stages.length - 1;
      tabsEl.innerHTML = stages.map((st, i) =>
        `<button type="button" class="lab-tab ${i === idx ? 'active' : ''}" data-i="${i}">${st.name}</button>`
      ).join('');
      tabsEl.querySelectorAll('button').forEach(b => {
        b.addEventListener('click', () => { idx = +b.dataset.i; renderTabs(); draw(); });
      });
    }

    function draw() {
      const stages = NETS[netSel.value];
      const totalParams = stages.reduce((a, b) => a + b.params, 0);
      const maxActs = Math.max(...stages.map(s => s.acts));
      const maxParams = Math.max(...stages.map(s => s.params));
      const cur = stages[idx];

      const { ctx, w, h } = prepCanvas(canvas);
      const typeColor = {
        INPUT: ['#e2e8f0', C.ink2],
        CONV: ['#dbeafe', C.blue],
        POOL: ['#d1fae5', C.greenDark],
        FC: ['#fef3c7', C.amberDark]
      };

      // Top pipeline blocks
      const padX = 24;
      const gap = 10;
      const bw = Math.floor((w - 2 * padX - gap * (stages.length - 1)) / stages.length);
      hitRects = [];

      txt(ctx, '点击任意层查看详情（上方：张量流水线 · 下方：激活量 vs 参数量分布）', w / 2, 20, { size: 12, fill: C.soft, align: 'center' });

      stages.forEach((st, i) => {
        const x = padX + i * (bw + gap);
        const y = 40;
        const bh = 74;
        const isSel = i === idx;
        const [bg, fg] = typeColor[st.type];
        hitRects.push({ x, y, w: bw, h: 268, i });

        rrect(ctx, x, y, bw, bh, 8);
        ctx.fillStyle = isSel ? bg : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = isSel ? fg : C.border;
        ctx.lineWidth = isSel ? 2.4 : 1.1;
        ctx.stroke();

        txt(ctx, st.name, x + bw / 2, y + 20, { size: 12, font: F_MONO, weight: 800, fill: fg, align: 'center' });
        txt(ctx, st.shape, x + bw / 2, y + 42, { size: 11, font: F_MONO, weight: 600, fill: C.ink, align: 'center' });
        txt(ctx, st.type, x + bw / 2, y + 60, { size: 9.5, font: F_MONO, fill: C.soft, align: 'center' });

        // Middle bar: Activations
        const actBase = 200;
        const actH = Math.max(4, Math.round((st.acts / maxActs) * 58));
        ctx.fillStyle = isSel ? C.blue : 'rgba(29, 78, 216, 0.35)';
        rrect(ctx, x + 8, actBase - actH, bw - 16, actH, 4);
        ctx.fill();
        txt(ctx, fmtNum(st.acts), x + bw / 2, actBase - actH - 9, { size: 10, font: F_MONO, weight: isSel ? 700 : 500, fill: C.blue, align: 'center' });

        // Bottom bar: Parameters
        const parBase = 296;
        const parH = st.params === 0 ? 3 : Math.max(6, Math.round((st.params / maxParams) * 64));
        ctx.fillStyle = st.params === 0 ? '#cbd5e1' : (isSel ? C.amberDark : 'rgba(217, 119, 6, 0.45)');
        rrect(ctx, x + 8, parBase - parH, bw - 16, parH, 4);
        ctx.fill();
        txt(ctx, st.params === 0 ? '0' : fmtNum(st.params), x + bw / 2, parBase - parH - 9, {
          size: 10, font: F_MONO, weight: isSel ? 700 : 500,
          fill: st.params === 0 ? C.soft : C.amberDark, align: 'center'
        });

        txt(ctx, st.name, x + bw / 2, parBase + 13, { size: 10, font: F_MONO, weight: isSel ? 700 : 500, fill: isSel ? C.ink : C.soft, align: 'center' });
      });

      // Row legends
      txt(ctx, '▲ 激活值数量 (Activations)', 26, 130, { size: 10.5, weight: 700, fill: C.blue });
      txt(ctx, '▲ 可学习参数量 (Parameters)', 26, 222, { size: 10.5, weight: 700, fill: C.amberDark });

      const share = totalParams ? ((cur.params / totalParams) * 100).toFixed(1) + '%' : '0%';
      if (capEl) capEl.textContent = `【${cur.name}】${cur.note}`;

      setMetrics('c5-metrics', [
        ['当前选中层', `${cur.name} (${cur.detail})`, 'blue'],
        ['输出张量与激活量', `${cur.shape} = ${fmtNum(cur.acts)}`, 'green'],
        ['本层参数量 / 全网占比', `${fmtNum(cur.params)} (${share})`, cur.params > totalParams * 0.4 ? 'amber' : ''],
        ['全网总参数量', fmtNum(totalParams), '']
      ]);
    }

    canvas.addEventListener('click', ev => {
      const pt = getCanvasPos(canvas, ev);
      for (const r of hitRects) {
        if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
          idx = r.i; renderTabs(); draw(); break;
        }
      }
    });
    netSel.addEventListener('change', () => { idx = netSel.value === 'lenet' ? 5 : 3; renderTabs(); draw(); });
    renderTabs();
    draw();
  })();

  // ==================== 6 道自动判题随堂实算习题 ====================
  const solved = new Set();
  const totalEx = 6;
  function updateMastery() {
    const cnt = document.getElementById('mastery-count');
    const fill = document.getElementById('mastery-fill');
    if (cnt) cnt.textContent = `${solved.size} / ${totalEx}`;
    if (fill) fill.style.width = `${(solved.size / totalEx) * 100}%`;
  }
  function setFb(id, ok, msg) {
    const fb = document.getElementById('fb-' + id);
    const st = document.getElementById('st-' + id);
    if (fb) { fb.className = 'ex-fb show ' + (ok ? 'ok' : 'no'); fb.innerHTML = msg; }
    if (st) {
      if (ok) { solved.add(id); st.textContent = '已掌握 ✓'; st.className = 'ex-status pass'; }
      else if (!solved.has(id)) { st.textContent = '再检查一下'; st.className = 'ex-status fail'; }
    }
    updateMastery();
  }
  function parseNum(id) {
    const v = (document.getElementById(id)?.value || '').trim().replace(/,/g, '');
    return v === '' ? NaN : Number(v);
  }

  // Choice wiring
  const choiceSel = {};
  ['ex4', 'ex5'].forEach(id => {
    const box = document.getElementById('ch-' + id);
    if (!box) return;
    box.querySelectorAll('.ex-choice').forEach(btn => {
      btn.addEventListener('click', () => {
        box.querySelectorAll('.ex-choice').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        choiceSel[id] = btn.dataset.val;
      });
    });
  });

  const HINTS = {
    ex1: '提示：（1）第一列乘 +1，中间列乘 0，第三列乘 −1：(3+1+2) − (1+8+2)；（2）左列全是 0×1，右列全是 10×(−1)。',
    ex2: '提示：（1）⌊(7+0−3)/2⌋+1；（2）⌊(8+0−3)/2⌋+1 = ⌊2.5⌋+1；（3）Same 卷积公式 p = (f−1)/2。',
    ex3: '提示：输出边长 = 6−3+1 = 4；输出通道 = 过滤器个数 = 10；单个过滤器参数 = 3×3×3 + 1(偏置) = 28，乘以 10 个过滤器。',
    ex4: '提示：池化对每个通道独立执行，通道数 n_c 不变；且池化层不包含任何可学习权重或偏置。',
    ex5: '提示：计算 POOL2 (5×5×16 = 400) 连接到 FC3 (120 单元) 的权重矩阵规模与偏置数。',
    ex6: '提示：CONV1 输出边长 = 32−5+1；POOL1 宽高减半；RGB 三通道下每个 5×5×3 滤波器含 75 个权重 + 1 个偏置，共 6 个滤波器。'
  };

  const CHECKERS = {
    ex1() {
      const v1 = parseNum('in-ex1-v1'), v2 = parseNum('in-ex1-v2');
      if (v1 === -5 && v2 === -30) {
        setFb('ex1', true, '完全正确！左上角点积为 (3+1+2) − (1+8+2) = <b>−5</b>；左 0 右 10 的暗→亮阶跃边界响应为 0 − 30 = <b>−30</b>，正负号忠实区分了明暗过渡方向。');
      } else {
        setFb('ex1', false, '数值有误：请核对第一列之和减第三列之和，以及暗→亮过渡的负号（可在 LAB 1 切换相应预设验证）。');
      }
    },
    ex2() {
      const o1 = parseNum('in-ex2-o1'), o2 = parseNum('in-ex2-o2'), p = parseNum('in-ex2-p');
      if (o1 === 3 && o2 === 3 && p === 2) {
        setFb('ex2', true, '精准无误！n=7 与 n=8 在 f=3, s=2, p=0 时都输出 <b>3</b>（n=8 时余 1 像素按地板除舍弃）；f=5 的 Same 卷积需填充 p = (5−1)/2 = <b>2</b>。');
      } else {
        setFb('ex2', false, '请检查公式 ⌊(n+2p−f)/s⌋ + 1，特别注意 (8−3)/2 = 2.5 向下取整为 2，再加 1 得 3。');
      }
    },
    ex3() {
      const h = parseNum('in-ex3-h'), c = parseNum('in-ex3-c'), p = parseNum('in-ex3-p');
      if (h === 4 && c === 10 && p === 280) {
        setFb('ex3', true, '全对！输出为 <b>4 × 4 × 10</b>，总参数量为 (3×3×3 + 1) × 10 = <b>280</b>（与输入分辨率无关）。');
      } else {
        setFb('ex3', false, '再核对一下：每个 3×3×3 过滤器含 27 个权重 + 1 个偏置 = 28，共 10 个过滤器。');
      }
    },
    ex4() {
      if (choiceSel.ex4 === '1') {
        setFb('ex4', true, '答对了！Max Pooling 逐通道独立压缩空间尺寸为 <b>7 × 7 × 6</b>，且拥有 <b>0 个可学习参数</b>。');
      } else {
        setFb('ex4', false, '不正确。记住池化的两大铁律：通道数 n_c 不变，且没有任何需要梯度下降学习的权重或偏置。');
      }
    },
    ex5() {
      if (choiceSel.ex5 === '2') {
        setFb('ex5', true, '完全正确！FC3 一层就占了 400×120 + 120 = <b>48,120</b> 个参数，远超 CONV1 (456) 与 CONV2 (2,416) 之和；这正是经典 CNN 参数高度集中在末尾全连接层的写照。');
      } else {
        setFb('ex5', false, '请回看 LAB 5 的双瀑布图：空间尺寸随深度缩小、通道数增加、POOL 零参数，且绝大部分参数集中在 FC 层。');
      }
    },
    ex6() {
      const c1 = parseNum('in-ex6-c1'), p1 = parseNum('in-ex6-p1'), fc = parseNum('in-ex6-fc');
      if (c1 === 28 && p1 === 14 && fc === 456) {
        setFb('ex6', true, '通关！CONV1 输出 <b>28</b>×28×6，POOL1 减半为 <b>14</b>×14×6，RGB 三通道下 CONV1 精确参数量为 (5×5×3 + 1) × 6 = <b>456</b> 个！');
      } else {
        setFb('ex6', false, '请检查：CONV1 边长 = 32−5+1 = 28；POOL1 (f=2, s=2) = 14；三通道 RGB 下每核 5×5×3 = 75 权重外加 1 偏置，乘 6 个核。');
      }
    }
  };

  document.querySelectorAll('[data-check]').forEach(btn => {
    btn.addEventListener('click', () => CHECKERS[btn.dataset.check]?.());
  });
  document.querySelectorAll('[data-hint]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.hint;
      const fb = document.getElementById('fb-' + id);
      if (fb) { fb.className = 'ex-fb show'; fb.style.background = '#eff6ff'; fb.style.borderColor = '#bfdbfe'; fb.style.color = '#1e3a8a'; fb.textContent = HINTS[id]; }
    });
  });
})();
