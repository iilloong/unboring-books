/* c4w3/labs.js — 《目标检测（§3.1–§3.10）》5 套可拖拽交互式实验室 + 自动判题 */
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
    amberSoft: 'rgba(217, 119, 6, 0.16)',
    green: '#059669',
    greenDark: '#047857',
    greenSoft: 'rgba(5, 150, 105, 0.14)',
    red: '#dc2626',
    redSoft: 'rgba(220, 38, 38, 0.13)',
    purple: '#7c3aed',
    purpleSoft: 'rgba(124, 58, 237, 0.15)'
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

  function getCanvasPos(canvas, ev) {
    const rect = canvas.getBoundingClientRect();
    const lw = +canvas.dataset.lw || canvas.width;
    const lh = +canvas.dataset.lh || canvas.height;
    return {
      x: (ev.clientX - rect.left) * (lw / rect.width),
      y: (ev.clientY - rect.top) * (lh / rect.height)
    };
  }

  function calcIoU(a, b) {
    const ix1 = Math.max(a.x1, b.x1), iy1 = Math.max(a.y1, b.y1);
    const ix2 = Math.min(a.x2, b.x2), iy2 = Math.min(a.y2, b.y2);
    const iw = Math.max(0, ix2 - ix1), ih = Math.max(0, iy2 - iy1);
    const inter = iw * ih;
    const areaA = Math.max(0, a.x2 - a.x1) * Math.max(0, a.y2 - a.y1);
    const areaB = Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
    const union = areaA + areaB - inter;
    return { inter, union, areaA, areaB, iou: union > 0 ? inter / union : 0, ix1, iy1, iw, ih };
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
    for (const m of mods) if (m.getBoundingClientRect().top <= 140) active = m;
    tocLinks.forEach(a => a.classList.toggle('active', active && a.getAttribute('href') === '#' + active.id));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ==================== LAB 1: 目标定位向量 & 关键点实验室 ====================
  (() => {
    const modeEl = document.getElementById('d1-mode');
    const clsEl = document.getElementById('d1-cls');
    const bxEl = document.getElementById('d1-bx');
    const byEl = document.getElementById('d1-by');
    const bwEl = document.getElementById('d1-bw');
    const bhEl = document.getElementById('d1-bh');
    const kEl = document.getElementById('d1-k');
    const kV = document.getElementById('d1-k-v');
    const capEl = document.getElementById('d1-cap');
    const canvas = document.getElementById('cv-loc');
    if (!canvas) return;

    function draw() {
      const mode = modeEl.value;
      const cls = clsEl.value;
      const bx = +bxEl.value, by = +byEl.value, bw = +bwEl.value, bh = +bhEl.value;
      const K = +kEl.value;
      kV.textContent = K;

      const { ctx, w, h } = prepCanvas(canvas);
      const sx = 34, sy = 34, sw = 320, sh = 236;

      if (mode === 'box') {
        // Road scene box
        ctx.fillStyle = '#dbeafe'; ctx.fillRect(sx, sy, sw, sh * 0.45);
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(sx, sy + sh * 0.45, sw, sh * 0.55);
        ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx, sy + sh * 0.72); ctx.lineTo(sx + sw, sy + sh * 0.72); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.5; ctx.strokeRect(sx, sy, sw, sh);

        txt(ctx, '(0,0)', sx + 2, sy - 11, { size: 10.5, font: F_MONO, fill: C.soft });
        txt(ctx, '(1,1)', sx + sw, sy + sh + 13, { size: 10.5, font: F_MONO, fill: C.soft, align: 'right' });

        const hasObj = cls !== 'bg';
        if (hasObj) {
          const cx = sx + bx * sw, cy = sy + by * sh;
          const rw = bw * sw, rh = bh * sh;
          // Draw stylized silhouette inside box
          ctx.fillStyle = cls === 'car' ? '#ef4444' : cls === 'ped' ? '#2563eb' : '#d97706';
          rrect(ctx, cx - rw * 0.42, cy - rh * 0.36, rw * 0.84, rh * 0.72, 8);
          ctx.fill();
          txt(ctx, cls === 'car' ? '汽车 Car' : cls === 'ped' ? '行人 Ped' : '摩托 Moto', cx, cy, { size: 12, weight: 700, fill: '#fff', align: 'center' });

          // Bounding box
          ctx.strokeStyle = C.red; ctx.lineWidth = 2.6;
          ctx.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh);
          ctx.fillStyle = C.amber;
          ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
          txt(ctx, `(${bx.toFixed(2)}, ${by.toFixed(2)})`, cx + 8, cy - 10, { size: 10.5, font: F_MONO, weight: 700, fill: C.ink });
        } else {
          txt(ctx, '空旷道路背景（无前景目标）', sx + sw / 2, sy + sh / 2, { size: 13, weight: 700, fill: C.soft, align: 'center' });
        }

        // Right side: 8-dim vector y table
        const vx = 396, vy = 26, vw = 336, vh = 252;
        rrect(ctx, vx, vy, vw, vh, 10);
        ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();
        txt(ctx, '监督学习目标标签向量 y ∈ ℝ⁸', vx + vw / 2, vy + 20, { size: 13, weight: 700, align: 'center' });

        const vals = hasObj
          ? [
            ['p_c (存在目标)', '1', C.greenDark],
            ['b_x (中心横坐标)', bx.toFixed(2), C.blue],
            ['b_y (中心纵坐标)', by.toFixed(2), C.blue],
            ['b_h (相对高度)', bh.toFixed(2), C.amberDark],
            ['b_w (相对宽度)', bw.toFixed(2), C.amberDark],
            ['c_1 (行人)', cls === 'ped' ? '1' : '0', cls === 'ped' ? C.greenDark : C.soft],
            ['c_2 (汽车)', cls === 'car' ? '1' : '0', cls === 'car' ? C.greenDark : C.soft],
            ['c_3 (摩托车)', cls === 'moto' ? '1' : '0', cls === 'moto' ? C.greenDark : C.soft]
          ]
          : [
            ['p_c (存在目标)', '0', C.red],
            ['b_x', '? (忽略)', C.soft],
            ['b_y', '? (忽略)', C.soft],
            ['b_h', '? (忽略)', C.soft],
            ['b_w', '? (忽略)', C.soft],
            ['c_1', '? (忽略)', C.soft],
            ['c_2', '? (忽略)', C.soft],
            ['c_3', '? (忽略)', C.soft]
          ];

        vals.forEach(([k, v, col], i) => {
          const rowY = vy + 46 + i * 24;
          ctx.fillStyle = i % 2 === 0 ? '#faf8f4' : '#ffffff';
          ctx.fillRect(vx + 14, rowY - 10, vw - 28, 22);
          txt(ctx, k, vx + 24, rowY + 1, { size: 11.5, font: F_MONO, fill: C.ink2 });
          txt(ctx, v, vx + vw - 24, rowY + 1, { size: 12, font: F_MONO, weight: 800, fill: col, align: 'right' });
        });

        if (capEl) capEl.textContent = hasObj
          ? `p_c = 1：全部 8 个分量均参与损失计算 L = Σ(ŷ_i − y_i)²，同时监督存在性、边界框坐标与类别。`
          : `p_c = 0（背景）：后 7 个元素全部为 Don't Care (?)，损失函数退化为单一项 L = (ŷ_1 − 0)²！`;

        setMetrics('d1-metrics', [
          ['目标存在标志 p_c', hasObj ? '1 (有目标)' : '0 (纯背景)', hasObj ? 'green' : 'red'],
          ['边界框 [bx,by,bh,bw]', hasObj ? `[${bx.toFixed(2)}, ${by.toFixed(2)}, ${bh.toFixed(2)}, ${bw.toFixed(2)}]` : '[?, ?, ?, ?]', 'blue'],
          ['参与梯度回传维度', hasObj ? '全部 8 维' : '仅第 1 维 (p_c)', hasObj ? 'green' : 'amber'],
          ['输出层单元总数', '8 维向量', '']
        ]);
      } else {
        // Landmark mode: stylized face with K landmarks
        ctx.fillStyle = '#fffbeb'; ctx.fillRect(sx, sy, sw, sh);
        ctx.strokeStyle = C.border; ctx.lineWidth = 1.5; ctx.strokeRect(sx, sy, sw, sh);
        const cx = sx + sw / 2, cy = sy + sh / 2;
        // Face oval
        ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx, cy, 74, 92, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Generate K consistent landmarks around jaw, eyes, nose, mouth
        const pts = [];
        // 4 eye corners first (l1..l4)
        pts.push([cx - 46, cy - 20], [cx - 16, cy - 20], [cx + 16, cy - 20], [cx + 46, cy - 20]);
        // Add mouth, nose, jaw points up to K
        const jawN = Math.max(0, Math.floor((K - 4) * 0.45));
        for (let i = 0; i < jawN; i++) {
          const ang = Math.PI * 0.12 + (Math.PI * 0.76 * i) / Math.max(1, jawN - 1);
          pts.push([cx + Math.cos(ang) * 72, cy + Math.sin(ang) * 90]);
        }
        const rem = K - pts.length;
        for (let i = 0; i < rem; i++) {
          const t = i / Math.max(1, rem - 1);
          if (i % 3 === 0) pts.push([cx - 30 + t * 60, cy + 36 + Math.sin(t * Math.PI) * 12]); // mouth
          else if (i % 3 === 1) pts.push([cx - 42 + t * 84, cy - 36]); // brows
          else pts.push([cx, cy - 10 + t * 28]); // nose bridge
        }
        pts.slice(0, K).forEach(([px, py], i) => {
          ctx.fillStyle = i < 4 ? C.red : C.blue;
          ctx.beginPath(); ctx.arc(px, py, i < 4 ? 3.8 : 2.6, 0, Math.PI * 2); ctx.fill();
        });
        txt(ctx, `人脸特征点预览（红点 = 眼角 l1..l4，共 ${K} 点）`, cx, sy + sh + 14, { size: 11, font: F_MONO, fill: C.ink2, align: 'center' });

        // Right summary panel
        const vx = 396, vy = 34, vw = 336, vh = 236;
        rrect(ctx, vx, vy, vw, vh, 10);
        ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
        const totalUnits = 1 + 2 * K;
        txt(ctx, '关键点回归输出层结构', vx + vw / 2, vy + 28, { size: 13.5, weight: 700, align: 'center' });
        txt(ctx, `输出单元数 = 1 + 2 × ${K} = ${totalUnits}`, vx + vw / 2, vy + 74, { size: 16, font: F_MONO, weight: 800, fill: C.blue, align: 'center' });
        txt(ctx, '• 第 1 维：是否含人脸 (0/1)', vx + 26, vy + 116, { size: 12, fill: C.ink2 });
        txt(ctx, `• 第 2–${totalUnits} 维：(l_1x, l_1y) … (l_${K}x, l_${K}y)`, vx + 26, vy + 144, { size: 12, font: F_MONO, fill: C.ink2 });
        txt(ctx, '• 约束：每个编号的语义在全数据集必须严格一致！', vx + 26, vy + 174, { size: 11.5, weight: 700, fill: C.amberDark });
        txt(ctx, '应用：AR 皇冠滤镜、表情识别、人体骨架姿态估计', vx + 26, vy + 206, { size: 11.5, fill: C.soft });

        if (capEl) capEl.textContent = `原书经典配置 K=64 个人脸关键点 → 需要 1 + 64×2 = 129 个输出单元；人体姿态常用 K=32 个关节点。`;
        setMetrics('d1-metrics', [
          ['关键点个数 K', `${K} 个点`, 'blue'],
          ['坐标输出数 (2K)', `${2 * K} 维`, ''],
          ['含存在标志总输出', `${totalUnits} 维`, 'green'],
          ['典型应用', 'AR 滤镜 / 表情 / 姿态', 'amber']
        ]);
      }
    }

    [modeEl, clsEl, bxEl, byEl, bwEl, bhEl, kEl].forEach(el => el.addEventListener('input', draw));
    draw();
  })();

  // ==================== LAB 2: OverFeat 全卷积化滑动窗口 ====================
  (() => {
    const sizeEl = document.getElementById('d2-size');
    const capEl = document.getElementById('d2-cap');
    const canvas = document.getElementById('cv-convslide');
    if (!canvas) return;

    let selR = 0, selC = 0;
    let outHit = { x: 492, y: 60, cell: 30, g: 2 };

    function draw() {
      const N = +sizeEl.value; // 14, 16, 28
      const c1 = N - 4;        // 5x5 valid -> 10, 12, 24
      const p1 = c1 / 2;       // 2x2 pool s=2 -> 5, 6, 12
      const g = p1 - 4;        // 5x5 valid -> 1, 2, 8
      selR = Math.min(selR, g - 1);
      selC = Math.min(selC, g - 1);

      const { ctx, w, h } = prepCanvas(canvas);

      // Left: Input image with 14×14 highlighted sliding window
      const boxMax = 196;
      const px = boxMax / N;
      const ix = 32, iy = 54;
      txt(ctx, `输入大图 ${N}×${N}×3`, ix + boxMax / 2, 28, { size: 13, weight: 700, align: 'center' });

      ctx.fillStyle = '#f8f6f1'; ctx.fillRect(ix, iy, boxMax, boxMax);
      // Grid lines
      ctx.strokeStyle = '#e2ddd3'; ctx.lineWidth = 0.7;
      for (let i = 0; i <= N; i += (N === 28 ? 2 : 1)) {
        ctx.beginPath(); ctx.moveTo(ix + i * px, iy); ctx.lineTo(ix + i * px, iy + boxMax); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ix, iy + i * px); ctx.lineTo(ix + boxMax, iy + i * px); ctx.stroke();
      }
      // Highlight corresponding 14×14 receptive window (stride 2!)
      const wx = ix + (selC * 2) * px;
      const wy = iy + (selR * 2) * px;
      const ww = 14 * px;
      ctx.fillStyle = 'rgba(29, 78, 216, 0.16)';
      ctx.fillRect(wx, wy, ww, ww);
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.6;
      ctx.strokeRect(wx, wy, ww, ww);
      txt(ctx, `14×14 滑窗`, wx + ww / 2, wy + ww / 2 - 8, { size: 11, font: F_MONO, weight: 800, fill: C.blue, align: 'center' });
      txt(ctx, `起点 (${selR * 2},${selC * 2})`, wx + ww / 2, wy + ww / 2 + 9, { size: 10, font: F_MONO, fill: C.blue, align: 'center' });

      // Middle: Fully Convolutional Pipeline
      const stages = [
        { lbl: 'CONV 5×5', dim: `${c1}×${c1}×16`, y: 66 },
        { lbl: 'MaxPool 2×2', dim: `${p1}×${p1}×16`, y: 120 },
        { lbl: 'FC→5×5 (400)', dim: `${g}×${g}×400`, y: 174 },
        { lbl: 'FC→1×1 (4)', dim: `${g}×${g}×4`, y: 228 }
      ];
      stages.forEach((st, i) => {
        rrect(ctx, 276, st.y - 18, 174, 36, 7);
        ctx.fillStyle = i >= 2 ? C.amberSoft : C.blueSoft; ctx.fill();
        ctx.strokeStyle = i >= 2 ? C.amberDark : C.blue; ctx.lineWidth = 1.4; ctx.stroke();
        txt(ctx, st.lbl, 286, st.y, { size: 11, font: F_MONO, weight: 700, fill: i >= 2 ? C.amberDark : C.blue });
        txt(ctx, st.dim, 442, st.y, { size: 11, font: F_MONO, weight: 700, fill: C.ink, align: 'right' });
        if (i < 3) {
          txt(ctx, '↓', 363, st.y + 27, { size: 13, font: F_MONO, fill: C.soft, align: 'center' });
        }
      });
      txt(ctx, '───▶', 252, 152, { size: 14, font: F_MONO, fill: C.ink2, align: 'center' });
      txt(ctx, '───▶', 474, 152, { size: 14, font: F_MONO, fill: C.ink2, align: 'center' });

      // Right: Output g×g×4 grid (clickable)
      const outMax = 196;
      const cell = Math.floor(outMax / g);
      const gridSz = cell * g;
      const ox = 508 + Math.floor((outMax - gridSz) / 2);
      const oy = 54 + Math.floor((outMax - gridSz) / 2);
      outHit = { x: ox, y: oy, cell, g };

      txt(ctx, `输出 ${g}×${g}×4（点击选窗）`, 508 + outMax / 2, 28, { size: 13, weight: 700, align: 'center' });
      for (let r = 0; r < g; r++) {
        for (let c = 0; c < g; c++) {
          const isCur = r === selR && c === selC;
          const x = ox + c * cell, y = oy + r * cell;
          ctx.fillStyle = isCur ? C.greenSoft : '#ffffff';
          ctx.fillRect(x, y, cell, cell);
          ctx.strokeStyle = isCur ? C.greenDark : C.border;
          ctx.lineWidth = isCur ? 2.5 : 1;
          ctx.strokeRect(x, y, cell, cell);
          if (cell >= 24) {
            txt(ctx, `${r},${c}`, x + cell / 2, y + cell / 2, {
              size: cell >= 48 ? 13 : 9.5, font: F_MONO, weight: isCur ? 800 : 500,
              fill: isCur ? C.greenDark : C.soft, align: 'center'
            });
          }
        }
      }

      const totalWins = g * g;
      if (capEl) capEl.textContent = `全卷积化后，单次前向传播即可一次性算出全部 ${totalWins} 个步长为 2 的 14×14 滑窗结果；当前输出 (${selR},${selC}) 对应输入区域 [${selR * 2}..${selR * 2 + 13}] × [${selC * 2}..${selC * 2 + 13}]。`;

      setMetrics('d2-metrics', [
        ['最终输出张量', `${g} × ${g} × 4`, 'green'],
        ['传统滑窗前向次数', `${totalWins} 次独立前向`, 'red'],
        ['全卷积共享前向次数', '仅 1 次！', 'blue'],
        ['等效滑窗步长', 's = 2（由 2×2 池化决定）', 'amber']
      ]);
    }

    canvas.addEventListener('click', ev => {
      const pt = getCanvasPos(canvas, ev);
      const c = Math.floor((pt.x - outHit.x) / outHit.cell);
      const r = Math.floor((pt.y - outHit.y) / outHit.cell);
      if (r >= 0 && r < outHit.g && c >= 0 && c < outHit.g) {
        selR = r; selC = c; draw();
      }
    });
    sizeEl.addEventListener('change', () => { selR = 0; selC = 0; draw(); });
    draw();
  })();

  // ==================== LAB 3: YOLO 3×3 网格与 Anchor Box 拖拽编码器 ====================
  (() => {
    const overlapBtn = document.getElementById('d3-overlap');
    const sepBtn = document.getElementById('d3-sep');
    const capEl = document.getElementById('d3-cap');
    const canvas = document.getElementById('cv-yolo');
    if (!canvas) return;

    const gx = 28, gy = 38, gsz = 258, cell = gsz / 3; // 3×3 grid, each 86×86
    // Two draggable objects in normalized image coords [0..1]
    const objs = [
      { id: 'ped', name: '行人', cx: 0.48, cy: 0.78, w: 0.16, h: 0.42, col: C.blue, cls: [1, 0, 0] },
      { id: 'car', name: '汽车', cx: 0.54, cy: 0.80, w: 0.46, h: 0.24, col: C.red, cls: [0, 1, 0] }
    ];
    // Two anchor templates (relative to full image): Anchor1 tall-thin, Anchor2 wide-flat
    const anchors = [
      { name: 'Anchor 1 (高瘦)', w: 0.18, h: 0.40 },
      { name: 'Anchor 2 (扁宽)', w: 0.44, h: 0.22 }
    ];

    let dragObj = null;
    let activeCell = [2, 1]; // [row, col]

    function shapeIoU(w1, h1, w2, h2) {
      const iw = Math.min(w1, w2), ih = Math.min(h1, h2);
      const inter = iw * ih;
      return inter / (w1 * h1 + w2 * h2 - inter);
    }

    function draw() {
      const { ctx, w, h } = prepCanvas(canvas);

      // Road scene background
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(gx, gy, gsz, gsz * 0.42);
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(gx, gy + gsz * 0.42, gsz, gsz * 0.58);

      // Compute object cell + best anchor assignments
      const assign = objs.map(o => {
        const col = Math.min(2, Math.max(0, Math.floor(o.cx * 3)));
        const row = Math.min(2, Math.max(0, Math.floor(o.cy * 3)));
        const bx = o.cx * 3 - col;
        const by = o.cy * 3 - row;
        const bw = o.w * 3;
        const bh = o.h * 3;
        const iou1 = shapeIoU(o.w, o.h, anchors[0].w, anchors[0].h);
        const iou2 = shapeIoU(o.w, o.h, anchors[1].w, anchors[1].h);
        const anchorIdx = iou1 >= iou2 ? 0 : 1;
        return { o, row, col, bx, by, bw, bh, anchorIdx, iou1, iou2 };
      });

      // Highlight active cell
      const [ar, ac] = activeCell;
      ctx.fillStyle = 'rgba(217, 119, 6, 0.18)';
      ctx.fillRect(gx + ac * cell, gy + ar * cell, cell, cell);

      // Draw 3×3 YOLO grid lines
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.4;
      for (let i = 0; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(gx + i * cell, gy); ctx.lineTo(gx + i * cell, gy + gsz); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx, gy + i * cell); ctx.lineTo(gx + gsz, gy + i * cell); ctx.stroke();
      }
      txt(ctx, '3×3 YOLO 网格（可拖拽行人/汽车）', gx + gsz / 2, 20, { size: 12.5, weight: 700, align: 'center' });

      // Draw both objects and their midpoints
      objs.forEach(o => {
        const px = gx + o.cx * gsz, py = gy + o.cy * gsz;
        const pw = o.w * gsz, ph = o.h * gsz;
        ctx.fillStyle = o.id === 'car' ? 'rgba(220,38,38,0.16)' : 'rgba(29,78,216,0.16)';
        ctx.fillRect(px - pw / 2, py - ph / 2, pw, ph);
        ctx.strokeStyle = o.col; ctx.lineWidth = 2.4;
        ctx.strokeRect(px - pw / 2, py - ph / 2, pw, ph);
        // Midpoint dot
        ctx.fillStyle = o.col;
        ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
        txt(ctx, o.name, px, py - ph / 2 - 9, { size: 11, weight: 700, fill: o.col, align: 'center' });
      });

      // Highlight active cell border
      ctx.strokeStyle = C.amberDark; ctx.lineWidth = 2.8;
      ctx.strokeRect(gx + ac * cell + 1, gy + ar * cell + 1, cell - 2, cell - 2);
      txt(ctx, `当前检视格 (${ar},${ac})`, gx + gsz / 2, gy + gsz + 16, { size: 11.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });

      // Right side: Anchor templates + 16-dim vector for activeCell
      const rx = 314, ry = 20, rw = 422, rh = 286;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `格子 (${ar}, ${ac}) 的 16 维 Anchor 目标向量（2 × 8）`, rx + rw / 2, ry + 22, { size: 12.5, weight: 700, align: 'center' });

      // Find which objects landed in activeCell for Anchor 0 and Anchor 1
      const slot = [null, null];
      assign.forEach(a => {
        if (a.row === ar && a.col === ac) slot[a.anchorIdx] = a;
      });

      [0, 1].forEach(ai => {
        const bx0 = rx + 16 + ai * 202;
        const by0 = ry + 44;
        const bw0 = 188, bh0 = 224;
        const hit = slot[ai];
        const col = ai === 0 ? C.blue : C.red;
        rrect(ctx, bx0, by0, bw0, bh0, 8);
        ctx.fillStyle = hit ? (ai === 0 ? C.blueSoft : C.redSoft) : '#f8f6f1';
        ctx.fill();
        ctx.strokeStyle = hit ? col : C.border; ctx.lineWidth = hit ? 1.8 : 1.1; ctx.stroke();

        txt(ctx, anchors[ai].name, bx0 + bw0 / 2, by0 + 18, { size: 11.5, weight: 800, fill: hit ? col : C.soft, align: 'center' });

        // Mini anchor silhouette icon
        const aw = anchors[ai].w * 54, ah = anchors[ai].h * 54;
        ctx.strokeStyle = col; ctx.lineWidth = 1.6;
        ctx.strokeRect(bx0 + bw0 / 2 - aw / 2, by0 + 38 - ah / 2, aw, ah);

        const rows = hit
          ? [
            ['p_c', '1 (' + hit.o.name + ')'],
            ['b_x (格内)', hit.bx.toFixed(2)],
            ['b_y (格内)', hit.by.toFixed(2)],
            ['b_h (相对格)', hit.bh.toFixed(2)],
            ['b_w (相对格)', hit.bw.toFixed(2)],
            ['[c1,c2,c3]', `[${hit.o.cls.join(',')}]`]
          ]
          : [
            ['p_c', '0 (空)'],
            ['b_x', '?'],
            ['b_y', '?'],
            ['b_h', '?'],
            ['b_w', '?'],
            ['[c1,c2,c3]', '[?,?,?]']
          ];
        rows.forEach(([k, v], i) => {
          const y = by0 + 68 + i * 24;
          txt(ctx, k, bx0 + 12, y, { size: 11, font: F_MONO, fill: C.ink2 });
          txt(ctx, v, bx0 + bw0 - 12, y, {
            size: 11, font: F_MONO, weight: 700,
            fill: hit ? (k.startsWith('b_w') && hit.bw > 1 ? C.amberDark : col) : C.soft, align: 'right'
          });
        });
      });

      const sameCell = assign[0].row === assign[1].row && assign[0].col === assign[1].col;
      if (capEl) capEl.textContent = sameCell
        ? `两目标中点同落 (${assign[0].row},${assign[0].col}) 格！幸亏有 Anchor Boxes：行人匹配 Anchor 1，汽车匹配 Anchor 2，二者和平共存于 16 维向量！`
        : `行人归属格 (${assign[0].row},${assign[0].col})，汽车归属格 (${assign[1].row},${assign[1].col})；点击网格或拖动目标可随时切换检视格。`;

      setMetrics('d3-metrics', [
        ['行人归属 (格, Anchor)', `(${assign[0].row},${assign[0].col}) · A1`, 'blue'],
        ['汽车归属 (格, Anchor)', `(${assign[1].row},${assign[1].col}) · A2`, 'red'],
        ['汽车相对宽度 b_w', `${assign[1].bw.toFixed(2)}（>1 正常！）`, 'amber'],
        ['同格双目标冲突状态', sameCell ? '已用 Anchor 完美化解 ✓' : '分居不同网格', 'green']
      ]);
    }

    canvas.addEventListener('pointerdown', ev => {
      const pt = getCanvasPos(canvas, ev);
      for (const o of objs) {
        const px = gx + o.cx * gsz, py = gy + o.cy * gsz;
        if (Math.hypot(pt.x - px, pt.y - py) < 28) {
          dragObj = o;
          canvas.setPointerCapture(ev.pointerId);
          return;
        }
      }
      // Click on grid cell to inspect it
      const c = Math.floor((pt.x - gx) / cell);
      const r = Math.floor((pt.y - gy) / cell);
      if (r >= 0 && r < 3 && c >= 0 && c < 3) {
        activeCell = [r, c];
        draw();
      }
    });
    canvas.addEventListener('pointermove', ev => {
      if (!dragObj) return;
      const pt = getCanvasPos(canvas, ev);
      dragObj.cx = Math.max(0.05, Math.min(0.95, (pt.x - gx) / gsz));
      dragObj.cy = Math.max(0.05, Math.min(0.95, (pt.y - gy) / gsz));
      activeCell = [Math.min(2, Math.floor(dragObj.cy * 3)), Math.min(2, Math.floor(dragObj.cx * 3))];
      draw();
    });
    canvas.addEventListener('pointerup', () => { dragObj = null; });

    overlapBtn.addEventListener('click', () => {
      objs[0].cx = 0.48; objs[0].cy = 0.78;
      objs[1].cx = 0.54; objs[1].cy = 0.80;
      activeCell = [2, 1];
      draw();
    });
    sepBtn.addEventListener('click', () => {
      objs[0].cx = 0.22; objs[0].cy = 0.56;
      objs[1].cx = 0.80; objs[1].cy = 0.58;
      activeCell = [1, 2];
      draw();
    });
    draw();
  })();

  // ==================== LAB 4: 可拖拽交并比 IoU 实验室 ====================
  (() => {
    const dxEl = document.getElementById('d4-dx'), dxV = document.getElementById('d4-dx-v');
    const dyEl = document.getElementById('d4-dy'), dyV = document.getElementById('d4-dy-v');
    const scEl = document.getElementById('d4-sc'), scV = document.getElementById('d4-sc-v');
    const thrEl = document.getElementById('d4-thr');
    const resetBtn = document.getElementById('d4-reset');
    const capEl = document.getElementById('d4-cap');
    const canvas = document.getElementById('cv-iou');
    if (!canvas) return;

    const gt = { x1: 112, y1: 76, x2: 272, y2: 216 }; // 160×140
    let dragging = false;
    let dragOffset = { x: 0, y: 0 };

    function getPred() {
      const dx = +dxEl.value, dy = +dyEl.value, sc = +scEl.value;
      const w = 160 * sc, h = 140 * sc;
      const cx = (gt.x1 + gt.x2) / 2 + dx;
      const cy = (gt.y1 + gt.y2) / 2 + dy;
      return { x1: cx - w / 2, y1: cy - h / 2, x2: cx + w / 2, y2: cy + h / 2 };
    }

    function draw() {
      const dx = +dxEl.value, dy = +dyEl.value, sc = +scEl.value, thr = +thrEl.value;
      dxV.textContent = (dx >= 0 ? '+' : '') + dx;
      dyV.textContent = (dy >= 0 ? '+' : '') + dy;
      scV.textContent = sc.toFixed(2) + '×';

      const pred = getPred();
      const res = calcIoU(gt, pred);
      const pass = res.iou >= thr;

      const { ctx, w, h } = prepCanvas(canvas);

      // Left interactive arena
      rrect(ctx, 18, 16, 404, 268, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '按住拖拽紫色预测框 B 观察交集与并集变化', 220, 34, { size: 12, fill: C.soft, align: 'center' });

      // Shade union background subtly (both boxes in green tint)
      ctx.fillStyle = 'rgba(5, 150, 105, 0.11)';
      ctx.fillRect(gt.x1, gt.y1, gt.x2 - gt.x1, gt.y2 - gt.y1);
      ctx.fillRect(pred.x1, pred.y1, pred.x2 - pred.x1, pred.y2 - pred.y1);

      // Shade intersection brightly (amber/orange)
      if (res.inter > 0) {
        ctx.fillStyle = 'rgba(217, 119, 6, 0.36)';
        ctx.fillRect(res.ix1, res.iy1, res.iw, res.ih);
        if (res.iw > 36 && res.ih > 22) {
          txt(ctx, '交集 A∩B', res.ix1 + res.iw / 2, res.iy1 + res.ih / 2, { size: 11.5, weight: 800, fill: C.amberDark, align: 'center' });
        }
      }

      // Draw GT box A (red)
      ctx.strokeStyle = C.red; ctx.lineWidth = 2.6;
      ctx.strokeRect(gt.x1, gt.y1, gt.x2 - gt.x1, gt.y2 - gt.y1);
      txt(ctx, '真实框 A (Ground Truth)', gt.x1 + 4, gt.y1 - 9, { size: 11, weight: 700, fill: C.red });

      // Draw Pred box B (purple dashed/solid draggable)
      ctx.strokeStyle = C.purple; ctx.lineWidth = 2.6;
      ctx.strokeRect(pred.x1, pred.y1, pred.x2 - pred.x1, pred.y2 - pred.y1);
      txt(ctx, '预测框 B (可拖拽)', pred.x1 + 4, pred.y2 + 12, { size: 11, weight: 700, fill: C.purple });

      // Right calculation breakdown panel
      const rx = 442, ry = 16, rw = 300, rh = 268;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();

      txt(ctx, '实时交并比（IoU）计算', rx + rw / 2, 40, { size: 13.5, weight: 700, align: 'center' });
      txt(ctx, res.iou.toFixed(3), rx + rw / 2, 92, { size: 34, font: F_MONO, weight: 800, fill: pass ? C.greenDark : C.red, align: 'center' });

      rrect(ctx, rx + 42, 122, rw - 84, 30, 999);
      ctx.fillStyle = pass ? C.greenSoft : C.redSoft; ctx.fill();
      ctx.strokeStyle = pass ? C.green : C.red; ctx.lineWidth = 1.5; ctx.stroke();
      txt(ctx, pass ? `✓ 定位正确 (≥ ${thr.toFixed(2)})` : `✗ 定位未达标 (< ${thr.toFixed(2)})`, rx + rw / 2, 137, {
        size: 12, font: F_MONO, weight: 800, fill: pass ? C.greenDark : C.red, align: 'center'
      });

      const items = [
        ['面积 Area(A)', Math.round(res.areaA).toLocaleString() + ' px²'],
        ['面积 Area(B)', Math.round(res.areaB).toLocaleString() + ' px²'],
        ['交集 Area(A∩B)', Math.round(res.inter).toLocaleString() + ' px²'],
        ['并集 Area(A∪B)', Math.round(res.union).toLocaleString() + ' px²']
      ];
      items.forEach(([k, v], i) => {
        const y = 176 + i * 24;
        txt(ctx, k, rx + 20, y, { size: 11.5, font: F_MONO, fill: C.ink2 });
        txt(ctx, v, rx + rw - 20, y, { size: 11.5, font: F_MONO, weight: 700, fill: C.ink, align: 'right' });
      });

      if (capEl) capEl.textContent = `IoU = ${Math.round(res.inter)} / ${Math.round(res.union)} = ${res.iou.toFixed(3)}（相对阈值 ${thr.toFixed(2)}：${pass ? '通过' : '未通过'}）。`;

      setMetrics('d4-metrics', [
        ['交并比 IoU', res.iou.toFixed(3), pass ? 'green' : 'red'],
        ['交集面积 (橙)', Math.round(res.inter).toLocaleString(), 'amber'],
        ['并集面积 (绿)', Math.round(res.union).toLocaleString(), 'blue'],
        ['定位判定', pass ? `正确 (≥ ${thr})` : `偏离 (< ${thr})`, pass ? 'green' : 'red']
      ]);
    }

    canvas.addEventListener('pointerdown', ev => {
      const pt = getCanvasPos(canvas, ev);
      const pred = getPred();
      if (pt.x >= pred.x1 && pt.x <= pred.x2 && pt.y >= pred.y1 && pt.y <= pred.y2) {
        dragging = true;
        dragOffset = { x: pt.x - (pred.x1 + pred.x2) / 2, y: pt.y - (pred.y1 + pred.y2) / 2 };
        canvas.setPointerCapture(ev.pointerId);
      }
    });
    canvas.addEventListener('pointermove', ev => {
      if (!dragging) return;
      const pt = getCanvasPos(canvas, ev);
      const gcx = (gt.x1 + gt.x2) / 2, gcy = (gt.y1 + gt.y2) / 2;
      dxEl.value = String(Math.round(Math.max(-180, Math.min(180, pt.x - dragOffset.x - gcx))));
      dyEl.value = String(Math.round(Math.max(-120, Math.min(120, pt.y - dragOffset.y - gcy))));
      draw();
    });
    canvas.addEventListener('pointerup', () => { dragging = false; });

    [dxEl, dyEl, scEl, thrEl].forEach(el => el.addEventListener('input', draw));
    resetBtn.addEventListener('click', () => { dxEl.value = '0'; dyEl.value = '0'; scEl.value = '1.00'; draw(); });
    draw();
  })();

  // ==================== LAB 5: 非极大值抑制（NMS）步进器 ====================
  (() => {
    const pthrEl = document.getElementById('d5-pthr'), pthrV = document.getElementById('d5-pthr-v');
    const ithrEl = document.getElementById('d5-ithr'), ithrV = document.getElementById('d5-ithr-v');
    const stepBtn = document.getElementById('d5-step');
    const runBtn = document.getElementById('d5-run');
    const resetBtn = document.getElementById('d5-reset');
    const capEl = document.getElementById('d5-cap');
    const canvas = document.getElementById('cv-nms');
    if (!canvas) return;

    const INIT_BOXES = [
      { id: 'B1', label: '右车 #1', p: 0.90, x1: 420, y1: 86, x2: 656, y2: 222 },
      { id: 'B2', label: '右车 #2', p: 0.70, x1: 438, y1: 96, x2: 668, y2: 230 },
      { id: 'B3', label: '右车 #3', p: 0.60, x1: 398, y1: 78, x2: 632, y2: 214 },
      { id: 'B4', label: '左车 #1', p: 0.80, x1: 88, y1: 92, x2: 318, y2: 224 },
      { id: 'B5', label: '左车 #2', p: 0.65, x1: 108, y1: 102, x2: 334, y2: 232 },
      { id: 'B6', label: '背景误报', p: 0.35, x1: 274, y1: 46, x2: 416, y2: 146 }
    ];

    let boxes = [];
    let phase = 0; // 0=init, 1=filtered, 2+=greedy iterations
    let lastMsg = '';

    function reset() {
      boxes = INIT_BOXES.map(b => ({ ...b, state: 'pending', reason: '' }));
      phase = 0;
      lastMsg = '初始状态：网格共输出 6 个候选汽车边框（包含每辆车的多次重叠报警和 1 个低置信度误报）。';
      draw();
    }

    function stepOnce() {
      const pthr = +pthrEl.value, ithr = +ithrEl.value;
      if (phase === 0) {
        let dropped = [];
        boxes.forEach(b => {
          if (b.p <= pthr) { b.state = 'dropped'; b.reason = `p=${b.p.toFixed(2)}≤${pthr.toFixed(2)}`; dropped.push(`${b.id}(${b.p.toFixed(2)})`); }
        });
        phase = 1;
        lastMsg = dropped.length
          ? `第 1 步（置信度过滤）：丢弃 p_c ≤ ${pthr.toFixed(2)} 的低分框：${dropped.join('、')}。`
          : `第 1 步（置信度过滤）：所有 6 个框的 p_c 均高于 ${pthr.toFixed(2)}，暂无过滤。`;
        draw();
        return true;
      }
      const pending = boxes.filter(b => b.state === 'pending');
      if (pending.length === 0) {
        lastMsg = 'NMS 已全部完成！剩余绿色框即为每辆车唯一保留的最终检测输出。';
        draw();
        return false;
      }
      pending.sort((a, b) => b.p - a.p);
      const best = pending[0];
      best.state = 'kept';
      best.reason = '最高分胜出 ✓';
      const supp = [];
      pending.slice(1).forEach(other => {
        const iou = calcIoU(best, other).iou;
        if (iou >= ithr) {
          other.state = 'suppressed';
          other.reason = `IoU(${best.id})=${iou.toFixed(2)}≥${ithr.toFixed(2)}`;
          supp.push(`${other.id}(IoU=${iou.toFixed(2)})`);
        }
      });
      phase++;
      lastMsg = `第 ${phase} 步：锁定当前最高分 ${best.id} (p=${best.p.toFixed(2)})；` +
        (supp.length ? `抑制高重叠冗余框：${supp.join('、')}。` : '无其他框与其 IoU 达到抑制阈值。');
      draw();
      return boxes.some(b => b.state === 'pending');
    }

    function draw() {
      const pthr = +pthrEl.value, ithr = +ithrEl.value;
      pthrV.textContent = pthr.toFixed(2);
      ithrV.textContent = ithr.toFixed(2);

      const { ctx, w, h } = prepCanvas(canvas);
      // Road background
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(22, 22, w - 44, 102);
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(22, 124, w - 44, 148);
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.4; ctx.strokeRect(22, 22, w - 44, 250);

      // Stylized left car & right car silhouettes
      [[102, 114, 200, 96, '左侧车辆'], [432, 108, 210, 100, '右侧车辆']].forEach(([x, y, cw, ch, name]) => {
        rrect(ctx, x, y, cw, ch, 14);
        ctx.fillStyle = '#cbd5e1'; ctx.fill();
        txt(ctx, name, x + cw / 2, y + ch / 2, { size: 13, weight: 700, fill: '#475569', align: 'center' });
      });

      // Draw boxes (suppressed/dropped first, then pending, then kept on top)
      const order = { dropped: 0, suppressed: 1, pending: 2, kept: 3 };
      [...boxes].sort((a, b) => order[a.state] - order[b.state]).forEach(b => {
        ctx.save();
        if (b.state === 'kept') {
          ctx.fillStyle = 'rgba(5, 150, 105, 0.14)';
          ctx.fillRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1);
          ctx.strokeStyle = C.greenDark; ctx.lineWidth = 3.2;
          ctx.strokeRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1);
        } else if (b.state === 'pending') {
          ctx.strokeStyle = C.blue; ctx.lineWidth = 2.0;
          ctx.strokeRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1);
        } else {
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)'; ctx.lineWidth = 1.5;
          ctx.strokeRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1);
        }
        ctx.restore();

        const tagCol = b.state === 'kept' ? C.greenDark : b.state === 'pending' ? C.blue : 'rgba(185, 28, 28, 0.65)';
        const tagTxt = `${b.id}: ${b.p.toFixed(2)}` + (b.reason ? ` (${b.reason})` : '');
        const ly = b.id === 'B2' || b.id === 'B5' ? b.y2 + 10 : b.y1 - 9;
        txt(ctx, tagTxt, b.x1 + 2, ly, { size: 10.5, font: F_MONO, weight: b.state === 'kept' ? 800 : 600, fill: tagCol });
      });

      const keptN = boxes.filter(b => b.state === 'kept').length;
      const pendN = boxes.filter(b => b.state === 'pending').length;
      const suppN = boxes.filter(b => b.state === 'suppressed' || b.state === 'dropped').length;
      if (capEl) capEl.textContent = lastMsg;

      setMetrics('d5-metrics', [
        ['已锁定输出框 (绿)', `${keptN} 个`, 'green'],
        ['待处理候选框 (蓝)', `${pendN} 个`, 'blue'],
        ['已过滤 / 抑制框 (红)', `${suppN} 个`, 'red'],
        ['当前步数', `Step ${phase}`, 'amber']
      ]);
    }

    stepBtn.addEventListener('click', stepOnce);
    runBtn.addEventListener('click', () => {
      if (phase > 0 && !boxes.some(b => b.state === 'pending')) reset();
      while (stepOnce()) {}
    });
    resetBtn.addEventListener('click', reset);
    [pthrEl, ithrEl].forEach(el => el.addEventListener('input', reset));
    reset();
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

  const choiceSel = {};
  ['ex5', 'ex6'].forEach(id => {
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
    ex1: '提示：（1）64 个点 × 2 个坐标 + 1 个人脸存在标志；（2）当 y_1=0 时，后 7 项是 ? 不计损失，只算 (0.2 − 0)²。',
    ex2: '提示：（1）为把 5×5×16 一次卷成 1×1，卷积核边长必须等于 5；（2）28×28 → 5×5 Valid 得 24 → 2×2 池化得 12 → 5×5 Valid 得 12−5+1。',
    ex3: '提示：每个 Anchor 需 5 + 3 = 8 维；2 个 Anchor 即 2×8，5 个 Anchor 即 5×8。',
    ex4: '提示：两框高度均为 4，横向重叠区间为 [1, 4]（宽 3），交集 = 3×4；并集 = 16 + 16 − 交集。',
    ex5: '提示：多类别目标检测中，必须按类别各自独立跑一次 NMS，避免不同类目标互相误杀。',
    ex6: '提示：检查物体跨多格时只分配给「中点所在格」的规则，以及 b_h, b_w 相对格子尺寸可以大于 1 的特性。'
  };

  const CHECKERS = {
    ex1() {
      const lm = parseNum('in-ex1-lm'), loss = parseNum('in-ex1-loss');
      if (lm === 129 && Math.abs(loss - 0.04) < 1e-4) {
        setFb('ex1', true, '完全正确！64 个关键点加人脸存在标志共 <b>129</b> 维；纯背景样本仅对 p_c 计损：(0.2 − 0)² = <b>0.04</b>！');
      } else {
        setFb('ex1', false, '请检查：1 + 64×2 = 129；背景样本后 7 维全为 Don\'t Care，只需计算 (0.2 − 0)²。');
      }
    },
    ex2() {
      const f = parseNum('in-ex2-f'), g = parseNum('in-ex2-g');
      if (f === 5 && g === 8) {
        setFb('ex2', true, '精准无误！用 400 个 <b>5</b>×5×16 卷积核等价替换首个 FC 层；输入 28×28×3 经 24→12→<b>8</b> 一步共享算出全部 64 个滑窗！');
      } else {
        setFb('ex2', false, '请重新核对：5×5×16 卷成 1×1 需要 f=5；28−5+1=24，池化减半得 12，再经 5×5 Valid 得 12−5+1=8。');
      }
    },
    ex3() {
      const d1 = parseNum('in-ex3-d1'), d2 = parseNum('in-ex3-d2');
      if (d1 === 16 && d2 === 40) {
        setFb('ex3', true, '全对！2×8 = <b>16</b>（3×3×16），5×8 = <b>40</b>（19×19×40）。');
      } else {
        setFb('ex3', false, '每个 Anchor 占 5+3=8 维，请分别乘以 Anchor 个数 2 和 5。');
      }
    },
    ex4() {
      const inter = parseNum('in-ex4-inter'), union = parseNum('in-ex4-union'), iou = parseNum('in-ex4-iou');
      if (inter === 12 && union === 20 && Math.abs(iou - 0.6) < 1e-3) {
        setFb('ex4', true, '计算满分！交集 = 3×4 = <b>12</b>，并集 = 16+16−12 = <b>20</b>，IoU = 12/20 = <b>0.6</b>（达到 ≥ 0.50 正确阈值！）。');
      } else {
        setFb('ex4', false, '请核对重叠区间 [1,4]×[0,4] 面积 12，并集 16+16−12 = 20，比值 12/20 = 0.6。');
      }
    },
    ex5() {
      if (choiceSel.ex5 === '2') {
        setFb('ex5', true, '完全正确！NMS 必须先滤低分，再对每个前景类别<strong>独立执行一次</strong>，防止车框把车前的行人框错误抑制掉。');
      } else {
        setFb('ex5', false, '不正确，请回顾 Module 05 的 NMS 三步算法与多类别执行原则。');
      }
    },
    ex6() {
      if (choiceSel.ex6 === '1') {
        setFb('ex6', true, '全章通关！YOLO 单次前向结合中点归属 + Anchor IoU 匹配，允许 b_h, b_w > 1，兼顾高精度边框与实时速度。');
      } else {
        setFb('ex6', false, '再仔细辨析：A 错在 b_h/b_w 可大于 1；C 错在只分配给中点所在的唯一格子；D 错在那是 Faster R-CNN 而非 Fast R-CNN。');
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
