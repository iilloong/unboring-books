/* c4w4/labs.js — 《人脸识别与神经风格转换（§4.1–§4.11）》5 套交互式实验室 + 自动判题 */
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
    for (const m of mods) if (m.getBoundingClientRect().top <= 140) active = m;
    tocLinks.forEach(a => a.classList.toggle('active', active && a.getAttribute('href') === '#' + active.id));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ==================== LAB 1: Siamese 门禁比对 & 1:K 误差放大 ====================
  (() => {
    const visEl = document.getElementById('s1-vis');
    const tauEl = document.getElementById('s1-tau'), tauV = document.getElementById('s1-tau-v');
    const kEl = document.getElementById('s1-k'), kV = document.getElementById('s1-k-v');
    const addBtn = document.getElementById('s1-add');
    const capEl = document.getElementById('s1-cap');
    const canvas = document.getElementById('cv-siamese');
    if (!canvas) return;

    // 4-D toy projection representing 128-D embeddings
    const BASE_DB = [
      { id: 'kian', name: 'Kian', vec: [0.85, 0.20, -0.40, 0.55] },
      { id: 'danielle', name: 'Danielle', vec: [-0.60, 0.80, 0.35, -0.20] },
      { id: 'younes', name: 'Younes', vec: [0.30, -0.75, 0.65, 0.40] },
      { id: 'tian', name: 'Tian', vec: [-0.25, -0.35, -0.80, -0.55] }
    ];
    const ALEX = { id: 'alex', name: 'Alex (新入职)', vec: [0.65, 0.70, 0.55, -0.60] };
    const VISITORS = {
      danielle: { name: 'Danielle (现场抓拍)', vec: [-0.48, 0.68, 0.45, -0.08] },
      kian: { name: 'Kian (戴眼镜抓拍)', vec: [0.72, 0.32, -0.25, 0.38] },
      stranger: { name: '陌生访客', vec: [-0.90, -0.80, 0.75, 0.85] },
      alex: { name: 'Alex (新员工首日刷脸)', vec: [0.58, 0.64, 0.48, -0.52] }
    };

    let alexEnrolled = false;
    const dist2 = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);

    function draw() {
      const tau = +tauEl.value;
      const K = +kEl.value;
      tauV.textContent = tau.toFixed(2);
      kV.textContent = K;

      const db = alexEnrolled ? [...BASE_DB, ALEX] : [...BASE_DB];
      const vis = VISITORS[visEl.value];
      const scores = db.map(emp => ({ emp, d: dist2(vis.vec, emp.vec) }));
      let best = scores[0];
      for (const s of scores) if (s.d < best.d) best = s;
      const matched = best.d <= tau;

      const { ctx, w, h } = prepCanvas(canvas);

      // Left: Live Visitor + Shared Siamese ConvNet box
      rrect(ctx, 20, 26, 174, 152, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 1.6; ctx.stroke();
      txt(ctx, '现场刷脸输入 x', 107, 46, { size: 12, weight: 700, fill: C.blue, align: 'center' });
      txt(ctx, vis.name, 107, 74, { size: 12, weight: 700, fill: C.ink, align: 'center' });
      rrect(ctx, 36, 94, 142, 34, 6);
      ctx.fillStyle = C.blueSoft; ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 1.2; ctx.stroke();
      txt(ctx, '共享权重 ConvNet f(x)', 107, 111, { size: 11, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
      txt(ctx, '→ 输出 128 维编码', 107, 148, { size: 11, font: F_MONO, fill: C.soft, align: 'center' });

      // Gate status badge
      rrect(ctx, 20, 194, 174, 86, 10);
      ctx.fillStyle = matched ? C.greenSoft : C.redSoft; ctx.fill();
      ctx.strokeStyle = matched ? C.green : C.red; ctx.lineWidth = 1.8; ctx.stroke();
      txt(ctx, matched ? '✓ 门禁放行' : '✗ 拒绝通行', 107, 218, { size: 14, weight: 800, fill: matched ? C.greenDark : C.red, align: 'center' });
      txt(ctx, matched ? `识别为：${best.emp.name}` : '陌生人 / 未入库', 107, 244, { size: 12, weight: 700, fill: C.ink, align: 'center' });
      txt(ctx, `最小距离 ${best.d.toFixed(2)} ${matched ? '≤' : '>'} τ=${tau.toFixed(2)}`, 107, 265, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });

      // Right top: Distance bars against precomputed employee DB
      const rx = 216, ry = 22, rw = 524, rh = 166;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `与数据库预存编码的 L2 平方距离 d(x, x_db)（虚线为阈值 τ=${tau.toFixed(2)}）`, rx + rw / 2, ry + 18, { size: 12, weight: 700, align: 'center' });

      const barX = rx + 114, barMaxW = rw - 178, maxD = 2.6;
      const tauX = barX + Math.min(1, tau / maxD) * barMaxW;
      scores.forEach((s, i) => {
        const y = ry + 38 + i * 24;
        const bw = Math.min(barMaxW, (s.d / maxD) * barMaxW);
        const pass = s.d <= tau;
        txt(ctx, s.emp.name, rx + 14, y + 7, { size: 11.5, font: F_MONO, weight: pass ? 800 : 500, fill: pass ? C.greenDark : C.ink2 });
        rrect(ctx, barX, y, Math.max(8, bw), 15, 4);
        ctx.fillStyle = pass ? C.green : 'rgba(100, 116, 139, 0.35)';
        ctx.fill();
        txt(ctx, s.d.toFixed(2), barX + bw + 8, y + 7, { size: 11, font: F_MONO, weight: 700, fill: pass ? C.greenDark : C.soft });
      });
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = C.red; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tauX, ry + 32); ctx.lineTo(tauX, ry + rh - 10); ctx.stroke(); ctx.restore();

      // Right bottom: 1:1 vs 1:K cumulative error probability
      const ey = 200, eh = 80;
      rrect(ctx, rx, ey, rw, eh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      const err99 = (1 - Math.pow(0.99, K)) * 100;
      const err999 = (1 - Math.pow(0.999, K)) * 100;
      txt(ctx, `1:K 识别误差放大效应（当前库规模 K = ${K} 人）：`, rx + 16, ey + 20, { size: 12, weight: 700, fill: C.ink });
      txt(ctx, `• 若 1:1 验证准确率 = 99.0% → 1:${K} 库总出错率高达 ${err99.toFixed(1)}%！`, rx + 16, ey + 44, { size: 11.5, font: F_MONO, weight: 700, fill: err99 > 20 ? C.red : C.amberDark });
      txt(ctx, `• 若 1:1 验证准确率 = 99.9% → 1:${K} 库总出错率压低至 ${err999.toFixed(1)}%`, rx + 16, ey + 64, { size: 11.5, font: F_MONO, weight: 700, fill: C.greenDark });

      addBtn.textContent = alexEnrolled ? '✓ Alex 已免重训入库（点此移出）' : '+ 将 Alex 编码免重训入库';
      if (capEl) capEl.textContent = visEl.value === 'alex' && !alexEnrolled
        ? 'Alex 尚未入库，门禁正确拒识！点右上角蓝色按钮把 Alex 的 128 维编码写入数据库（无需重训任何权重），门禁瞬间放行！'
        : `Siamese 网络一次编码即可完成 1:${db.length} 比对；将库人数 K 拉至 100 即可见 99% 验证准确率远不够用！`;

      setMetrics('s1-metrics', [
        ['最小欧氏平方距离', best.d.toFixed(2), matched ? 'green' : 'red'],
        ['门禁判定结果', matched ? `放行 (${best.emp.name})` : '拒识陌生人', matched ? 'green' : 'red'],
        ['99% 验证 → 1:K 出错率', `${err99.toFixed(1)}%`, err99 > 20 ? 'red' : 'amber'],
        ['99.9% 验证 → 1:K 出错率', `${err999.toFixed(1)}%`, 'blue']
      ]);
    }

    addBtn.addEventListener('click', () => { alexEnrolled = !alexEnrolled; draw(); });
    [visEl, tauEl, kEl].forEach(el => el.addEventListener('input', draw));
    draw();
  })();

  // ==================== LAB 2: 可拖拽 Triplet Loss 与难三元组沙盒 ====================
  (() => {
    const aEl = document.getElementById('s2-alpha'), aV = document.getElementById('s2-alpha-v');
    const stepBtn = document.getElementById('s2-step');
    const hardBtn = document.getElementById('s2-hard');
    const easyBtn = document.getElementById('s2-easy');
    const colBtn = document.getElementById('s2-collapse');
    const capEl = document.getElementById('s2-cap');
    const canvas = document.getElementById('cv-triplet');
    if (!canvas) return;

    // Anchor fixed at center of left embedding square; P and N draggable in world units [-1.5..1.5]
    const cx = 196, cy = 158, scale = 96; // 1.0 world unit = 96 px
    let P = { x: 0.52, y: -0.48 }; // d(A,P) = 0.50
    let N = { x: 0.72, y: 0.18 };  // d(A,N) = 0.55 -> Hard triplet!
    let drag = null;

    const toPx = pt => ({ x: cx + pt.x * scale, y: cy + pt.y * scale });
    const toWorld = (px, py) => ({
      x: Math.max(-1.6, Math.min(1.6, (px - cx) / scale)),
      y: Math.max(-1.35, Math.min(1.35, (py - cy) / scale))
    });

    function draw() {
      const alpha = +aEl.value;
      aV.textContent = alpha.toFixed(2);
      const dAP = P.x * P.x + P.y * P.y;
      const dAN = N.x * N.x + N.y * N.y;
      const raw = dAP - dAN + alpha;
      const loss = Math.max(0, raw);
      const rAP = Math.sqrt(dAP);
      const rMargin = Math.sqrt(dAP + alpha);

      const { ctx, w, h } = prepCanvas(canvas);

      // Left 2D embedding arena
      rrect(ctx, 18, 16, 356, 282, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '嵌入特征空间（可拖拽绿点 P 与红点 N）', 196, 34, { size: 12, weight: 700, align: 'center' });

      ctx.save();
      ctx.beginPath(); ctx.rect(20, 44, 352, 252); ctx.clip();

      // Margin ring (dAP + alpha)
      ctx.fillStyle = 'rgba(217, 119, 6, 0.08)';
      ctx.beginPath(); ctx.arc(cx, cy, rMargin * scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = C.amberDark; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.8;
      ctx.stroke(); ctx.setLineDash([]);

      // Inner circle (dAP)
      ctx.strokeStyle = C.green; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, rAP * scale, 0, Math.PI * 2); ctx.stroke();

      const pPx = toPx(P), nPx = toPx(N);
      // Connecting vectors
      ctx.strokeStyle = C.green; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(pPx.x, pPx.y); ctx.stroke();
      ctx.strokeStyle = C.red; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nPx.x, nPx.y); ctx.stroke();

      // Draw gradient arrows if loss > 0
      if (loss > 0) {
        ctx.strokeStyle = C.blue; ctx.lineWidth = 2.4;
        // Pull P toward A
        const pPullX = pPx.x - P.x * 24, pPullY = pPx.y - P.y * 24;
        ctx.beginPath(); ctx.moveTo(pPx.x, pPx.y); ctx.lineTo(pPullX, pPullY); ctx.stroke();
        // Push N away from A
        const nLen = Math.hypot(N.x, N.y) || 0.01;
        const nPushX = nPx.x + (N.x / nLen) * 26, nPushY = nPx.y + (N.y / nLen) * 26;
        ctx.beginPath(); ctx.moveTo(nPx.x, nPx.y); ctx.lineTo(nPushX, nPushY); ctx.stroke();
      }

      // Nodes A, P, N
      [[cx, cy, C.blue, 'A'], [pPx.x, pPx.y, C.greenDark, 'P'], [nPx.x, nPx.y, C.red, 'N']].forEach(([x, y, col, lbl]) => {
        ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
        txt(ctx, lbl, x, y, { size: 11, font: F_MONO, weight: 800, fill: '#ffffff', align: 'center' });
      });
      ctx.restore();

      // Right side: Formula & zone diagnosis
      const rx = 394, ry = 16, rw = 348, rh = 282;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();

      const zone = loss === 0
        ? (dAP < 0.002 && dAN < 0.002 && alpha === 0 ? '平凡零坍缩！(全压成 0 却 Loss=0)' : '简单三元组 (Easy · 梯度为 0)')
        : (dAN < dAP ? '极难三元组 (Hard · N 比 P 还近！)' : '半难三元组 (Semi-Hard · 有效学习区)');
      const zCol = loss === 0 ? (dAP < 0.002 && alpha === 0 ? C.red : C.soft) : C.greenDark;

      txt(ctx, 'Triplet 损失实时诊断', rx + rw / 2, 40, { size: 13.5, weight: 700, align: 'center' });
      txt(ctx, `L = ${loss.toFixed(3)}`, rx + rw / 2, 86, { size: 30, font: F_MONO, weight: 800, fill: loss > 0 ? C.amberDark : C.greenDark, align: 'center' });

      rrect(ctx, rx + 20, 112, rw - 40, 32, 8);
      ctx.fillStyle = loss > 0 ? C.amberSoft : '#f1f5f9'; ctx.fill();
      txt(ctx, zone, rx + rw / 2, 128, { size: 11.5, weight: 700, fill: zCol, align: 'center' });

      const rows = [
        ['同人距离 d(A, P) = ||A−P||²', dAP.toFixed(3), C.greenDark],
        ['异人距离 d(A, N) = ||A−N||²', dAN.toFixed(3), C.red],
        ['间隔超参数 α (Margin)', alpha.toFixed(2), C.amberDark],
        ['安全边界 d(A, P) + α', (dAP + alpha).toFixed(3), C.blue],
        ['括号内 d(A,P)−d(A,N)+α', raw.toFixed(3), raw > 0 ? C.red : C.greenDark]
      ];
      rows.forEach(([k, v, col], i) => {
        const y = 166 + i * 24;
        txt(ctx, k, rx + 20, y, { size: 11.5, font: F_MONO, fill: C.ink2 });
        txt(ctx, v, rx + rw - 20, y, { size: 12, font: F_MONO, weight: 800, fill: col, align: 'right' });
      });

      if (capEl) capEl.textContent = loss > 0
        ? `红点 N 落在了橙色安全边界 d(A,P)+α 内部！梯度非零（L=${loss.toFixed(3)}），点击「执行 1 步梯度更新」观察 P 被拉向 A、N 被推出边界！`
        : (dAP < 0.002 && alpha === 0
          ? '这就是原书 §4.4 警告的平凡坍缩：没有 α 间隔时，把所有点全映射到原点也能让 Loss=0，网络什么都没学到！'
          : '红点 N 早已远离橙色边界，Loss = 0 且梯度恒为 0——随机采样选到这类简单三元组会白白浪费算力！');

      setMetrics('s2-metrics', [
        ['d(A, P) 同人平方距', dAP.toFixed(3), 'green'],
        ['d(A, N) 异人平方距', dAN.toFixed(3), 'red'],
        ['Triplet 损失 L', loss.toFixed(3), loss > 0 ? 'amber' : 'blue'],
        ['反向梯度有效性', loss > 0 ? '非零梯度（正在学习 ✓）' : '零梯度（停止更新）', loss > 0 ? 'green' : '']
      ]);
    }

    canvas.addEventListener('pointerdown', ev => {
      const pt = getCanvasPos(canvas, ev);
      const pPx = toPx(P), nPx = toPx(N);
      if (Math.hypot(pt.x - pPx.x, pt.y - pPx.y) < 20) { drag = 'P'; canvas.setPointerCapture(ev.pointerId); }
      else if (Math.hypot(pt.x - nPx.x, pt.y - nPx.y) < 20) { drag = 'N'; canvas.setPointerCapture(ev.pointerId); }
    });
    canvas.addEventListener('pointermove', ev => {
      if (!drag) return;
      const wpt = toWorld(...Object.values(getCanvasPos(canvas, ev)));
      if (drag === 'P') P = wpt; else N = wpt;
      draw();
    });
    canvas.addEventListener('pointerup', () => { drag = null; });

    stepBtn.addEventListener('click', () => {
      const alpha = +aEl.value;
      const dAP = P.x * P.x + P.y * P.y;
      const dAN = N.x * N.x + N.y * N.y;
      if (dAP - dAN + alpha > 0) {
        const lr = 0.12;
        // Exact analytical gradients: dL/dP = 2P (pull toward A), dL/dN = -2N (push away from A)
        P.x -= lr * 2 * P.x;
        P.y -= lr * 2 * P.y;
        const nNorm = Math.hypot(N.x, N.y);
        if (nNorm < 0.05) { N.x += 0.15; N.y += 0.1; }
        else { N.x += lr * 2 * N.x; N.y += lr * 2 * N.y; }
        N.x = Math.max(-1.55, Math.min(1.55, N.x));
        N.y = Math.max(-1.30, Math.min(1.30, N.y));
      }
      draw();
    });
    hardBtn.addEventListener('click', () => { aEl.value = '0.20'; P = { x: 0.52, y: -0.48 }; N = { x: 0.72, y: 0.18 }; draw(); });
    easyBtn.addEventListener('click', () => { aEl.value = '0.20'; P = { x: 0.32, y: -0.25 }; N = { x: 1.15, y: 0.55 }; draw(); });
    colBtn.addEventListener('click', () => { aEl.value = '0.00'; P = { x: 0.01, y: 0.01 }; N = { x: -0.01, y: 0.01 }; draw(); });
    aEl.addEventListener('input', draw);
    draw();
  })();

  // ==================== LAB 3: 神经风格迁移像素迭代沙盒 ====================
  (() => {
    const layEl = document.getElementById('s3-layer');
    const ratEl = document.getElementById('s3-ratio'), ratV = document.getElementById('s3-ratio-v');
    const iterBtn = document.getElementById('s3-iter');
    const resetBtn = document.getElementById('s3-reset');
    const capEl = document.getElementById('s3-cap');
    const canvas = document.getElementById('cv-nst');
    if (!canvas) return;

    let step = 0; // 0..300
    let hist = [];

    function drawMiniScene(ctx, x, y, sz, kind, progress, styleWeight, layerMode) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, sz, sz); ctx.clip();
      const s = progress; // 0 (white noise) .. 1 (converged)
      const alphaW = 1 - styleWeight;

      if (kind === 'C') {
        // Content: Stanford arch + tower silhouette
        ctx.fillStyle = '#dbeafe'; ctx.fillRect(x, y, sz, sz);
        ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x, y + sz * 0.68, sz, sz * 0.32);
        ctx.fillStyle = '#9a3412';
        ctx.fillRect(x + sz * 0.42, y + sz * 0.18, sz * 0.16, sz * 0.52);
        ctx.beginPath(); ctx.moveTo(x + sz * 0.38, y + sz * 0.20); ctx.lineTo(x + sz * 0.50, y + sz * 0.08); ctx.lineTo(x + sz * 0.62, y + sz * 0.20); ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.fillRect(x + sz * 0.12, y + sz * 0.46, sz * 0.76, sz * 0.24);
        // Arches
        ctx.fillStyle = '#dbeafe';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.arc(x + sz * (0.26 + i * 0.24), y + sz * 0.70, sz * 0.08, Math.PI, 0); ctx.fill();
        }
      } else if (kind === 'S') {
        // Style: Starry Night swirling cobalt & golden strokes
        ctx.fillStyle = '#1e3a8a'; ctx.fillRect(x, y, sz, sz);
        for (let k = 0; k < 5; k++) {
          const cx = x + sz * (0.22 + (k * 0.19) % 0.65);
          const cy = y + sz * (0.24 + ((k * 0.31) % 0.58));
          for (let r = 8; r <= 24; r += 6) {
            ctx.strokeStyle = k % 2 === 0 ? '#facc15' : '#60a5fa';
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.arc(cx, cy, r, k, k + 4.4); ctx.stroke();
          }
        }
      } else {
        // Generated G: blend white noise → C + S based on step, layerMode, and styleWeight
        // Base interpolated sky
        const mixR = Math.round(219 * alphaW + 30 * styleWeight);
        const mixG = Math.round(234 * alphaW + 58 * styleWeight);
        const mixB = Math.round(254 * alphaW + 138 * styleWeight);
        ctx.fillStyle = `rgb(${mixR},${mixG},${mixB})`;
        ctx.fillRect(x, y, sz, sz);

        // Content structure emerges with progress (blurrier if deep, razor-copied if shallow)
        const cVis = s * (layerMode === 'shallow' ? 0.95 : layerMode === 'mid' ? (0.45 + 0.55 * alphaW) : 0.35 + 0.35 * alphaW);
        ctx.globalAlpha = Math.max(0.05, Math.min(1, cVis));
        ctx.fillStyle = styleWeight > 0.6 ? '#1e293b' : '#9a3412';
        ctx.fillRect(x + sz * 0.42, y + sz * 0.18, sz * 0.16, sz * 0.52);
        ctx.beginPath(); ctx.moveTo(x + sz * 0.38, y + sz * 0.20); ctx.lineTo(x + sz * 0.50, y + sz * 0.08); ctx.lineTo(x + sz * 0.62, y + sz * 0.20); ctx.fill();
        ctx.fillStyle = styleWeight > 0.6 ? '#334155' : '#b45309';
        ctx.fillRect(x + sz * 0.12, y + sz * 0.46, sz * 0.76, sz * 0.24);
        ctx.globalAlpha = 1;

        // Style swirls emerge with progress * styleWeight
        const stVis = s * (layerMode === 'shallow' ? styleWeight * 0.32 : styleWeight * 0.95);
        ctx.globalAlpha = Math.max(0, Math.min(0.95, stVis));
        for (let k = 0; k < 6; k++) {
          const cx = x + sz * (0.18 + (k * 0.17) % 0.68);
          const cy = y + sz * (0.20 + ((k * 0.29) % 0.60));
          for (let r = 6; r <= 20; r += 5) {
            ctx.strokeStyle = k % 2 === 0 ? '#fbbf24' : '#93c5fd';
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(cx, cy, r, k, k + 4.3); ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;

        // White noise fades out as step grows
        const noiseAlpha = Math.max(0, 1 - s * 1.15);
        if (noiseAlpha > 0.02) {
          const grid = 14;
          const cw = sz / grid;
          for (let r = 0; r < grid; r++) {
            for (let c = 0; c < grid; c++) {
              const hval = ((r * 73 + c * 151 + 19) * 37) % 255;
              ctx.fillStyle = `rgba(${hval},${(hval * 3) % 255},${(255 - hval)},${noiseAlpha.toFixed(2)})`;
              ctx.fillRect(x + c * cw, y + r * cw, cw + 0.5, cw + 0.5);
            }
          }
        }
      }
      ctx.restore();
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.4; ctx.strokeRect(x, y, sz, sz);
    }

    function computeCosts(st, ratio) {
      const p = Math.min(1, st / 250);
      const jc = 1.0 * Math.exp(-p * 3.1) + 0.08 * ratio;
      const js = 1.0 * Math.exp(-p * 2.8) + 0.08 * (1 - ratio);
      const total = (1 - ratio) * jc + ratio * js;
      return { jc, js, total };
    }

    function reset() {
      step = 0;
      hist = [computeCosts(0, +ratEl.value / 100)];
      draw();
    }

    function draw() {
      const ratio = +ratEl.value / 100;
      const layer = layEl.value;
      ratV.textContent = Math.round(ratio * 100) + '%';
      const prog = Math.min(1, step / 250);
      const cur = computeCosts(step, ratio);

      const { ctx, w, h } = prepCanvas(canvas);

      // C and S thumbnails on left
      drawMiniScene(ctx, 24, 34, 108, 'C', 1, ratio, layer);
      txt(ctx, '内容图 C', 78, 154, { size: 11.5, weight: 700, fill: C.blue, align: 'center' });

      drawMiniScene(ctx, 24, 174, 108, 'S', 1, ratio, layer);
      txt(ctx, '风格图 S', 78, 294, { size: 11.5, weight: 700, fill: C.amberDark, align: 'center' });

      // Generated G big center preview
      txt(ctx, `生成图像 G（像素已迭代 ${step} 步）`, 278, 28, { size: 13, weight: 700, align: 'center' });
      drawMiniScene(ctx, 174, 46, 208, 'G', prog, ratio, layer);
      txt(ctx, step === 0 ? '初始随机白噪声像素 G' : 'VGG 权重冻结 · 直接更新像素 G', 278, 272, { size: 11, font: F_MONO, weight: 600, fill: C.greenDark, align: 'center' });

      // Right: Cost convergence curve
      const rx = 414, ry = 22, rw = 324, rh = 264;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '总代价 J(G) = αJ_C + βJ_S 下降曲线', rx + rw / 2, 42, { size: 12.5, weight: 700, align: 'center' });

      const gx0 = rx + 40, gx1 = rx + rw - 20, gy0 = ry + 48, gy1 = ry + rh - 36;
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx0, gy1); ctx.lineTo(gx1, gy1); ctx.stroke();

      const plotLine = (key, col) => {
        ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath();
        for (let s = 0; s <= Math.max(10, step); s += 10) {
          const c = computeCosts(s, ratio);
          const px = gx0 + (s / 300) * (gx1 - gx0);
          const py = gy1 - Math.min(1.1, c[key]) / 1.1 * (gy1 - gy0);
          if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };
      plotLine('jc', C.blue);
      plotLine('js', C.amberDark);
      plotLine('total', C.greenDark);

      txt(ctx, '— 总代价 J(G)', gx0 + 8, gy0 + 12, { size: 10.5, weight: 700, fill: C.greenDark });
      txt(ctx, '— 内容代价 J_C', gx0 + 104, gy0 + 12, { size: 10.5, weight: 700, fill: C.blue });
      txt(ctx, '— 风格代价 J_S', gx0 + 200, gy0 + 12, { size: 10.5, weight: 700, fill: C.amberDark });
      txt(ctx, '像素梯度迭代步数 (0 → 300)', (gx0 + gx1) / 2, gy1 + 20, { size: 10.5, fill: C.soft, align: 'center' });

      const layerNote = layer === 'shallow' ? 'Layer 1 过浅：强迫 G 逐像素照抄 C，风格笔触难以融入！'
        : layer === 'deep' ? 'Layer 5 过深：只保留抽象物体概念，建筑精细轮廓变得模糊。'
        : 'Layer 3 中层均衡：既完整保留了建筑架构，又自然染上旋转星空笔触！';
      if (capEl) capEl.textContent = layerNote;

      setMetrics('s3-metrics', [
        ['像素迭代步数', `${step} 步`, 'blue'],
        ['当前内容代价 J_C', cur.jc.toFixed(3), ''],
        ['当前风格代价 J_S', cur.js.toFixed(3), 'amber'],
        ['总代价 J(G)', cur.total.toFixed(3), 'green']
      ]);
    }

    iterBtn.addEventListener('click', () => { step = Math.min(300, step + 50); draw(); });
    resetBtn.addEventListener('click', reset);
    [layEl, ratEl].forEach(el => el.addEventListener('input', draw));
    // Start at step 150 so the user immediately sees a rich blended example, and can reset to noise!
    step = 150;
    draw();
  })();

  // ==================== LAB 4: Gram 风格矩阵通道相关性实验室 ====================
  (() => {
    const preEl = document.getElementById('s4-preset');
    const capEl = document.getElementById('s4-cap');
    const canvas = document.getElementById('cv-gram');
    if (!canvas) return;

    const PRESETS = {
      corr: [
        [[3, 0, 2], [3, 0, 2], [2, 0, 3]], // C1: vertical stripes
        [[3, 0, 2], [2, 0, 2], [3, 0, 2]], // C2: orange tint co-occurs with C1!
        [[0, 2, 0], [0, 1, 0], [0, 2, 0]]  // C3: center circle
      ],
      disjoint: [
        [[3, 0, 0], [3, 0, 0], [3, 0, 0]], // C1: left column only
        [[0, 0, 3], [0, 0, 3], [0, 0, 3]], // C2: right column only -> zero overlap!
        [[0, 2, 0], [0, 3, 0], [0, 2, 0]]  // C3: middle column only
      ],
      all: [
        [[2, 2, 1], [2, 3, 1], [1, 2, 2]],
        [[2, 2, 1], [3, 2, 2], [1, 2, 2]],
        [[2, 1, 2], [2, 2, 1], [2, 2, 2]]
      ]
    };

    let chs = PRESETS.corr.map(m => m.map(r => [...r]));
    const chNames = ['通道 1: 竖纹', '通道 2: 暖橙', '通道 3: 圆弧'];
    const chCols = [C.blue, C.amberDark, C.greenDark];
    const chOrigins = [{ x: 24, y: 68 }, { x: 162, y: 68 }, { x: 300, y: 68 }];
    const cell = 38;

    function loadPreset() {
      chs = PRESETS[preEl.value].map(m => m.map(r => [...r]));
      draw();
    }

    function draw() {
      // Compute 3x3 Gram matrix
      const G = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let k = 0; k < 3; k++) {
        for (let kp = 0; kp < 3; kp++) {
          let s = 0;
          for (let i = 0; i < 3; i++)
            for (let j = 0; j < 3; j++)
              s += chs[k][i][j] * chs[kp][i][j];
          G[k][kp] = s;
        }
      }

      const { ctx, w, h } = prepCanvas(canvas);
      txt(ctx, '隐藏层 l 的 3×3×3 激活张量（点击任意格修改 0..3）', 218, 28, { size: 12.5, weight: 700, align: 'center' });

      // Draw 3 channels
      chs.forEach((mat, k) => {
        const ox = chOrigins[k].x, oy = chOrigins[k].y;
        txt(ctx, chNames[k], ox + 1.5 * cell, oy - 16, { size: 11.5, weight: 700, fill: chCols[k], align: 'center' });
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            const v = mat[i][j];
            const x = ox + j * cell, y = oy + i * cell;
            const alpha = (v / 3) * 0.36;
            ctx.fillStyle = k === 0 ? `rgba(29,78,216,${alpha})` : k === 1 ? `rgba(217,119,6,${alpha})` : `rgba(5,150,105,${alpha})`;
            ctx.fillRect(x, y, cell, cell);
            ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.strokeRect(x, y, cell, cell);
            txt(ctx, String(v), x + cell / 2, y + cell / 2, { size: 14, font: F_MONO, weight: v > 0 ? 800 : 400, fill: v > 0 ? chCols[k] : C.soft, align: 'center' });
          }
        }
        ctx.strokeStyle = chCols[k]; ctx.lineWidth = 1.8; ctx.strokeRect(ox, oy, 3 * cell, 3 * cell);
      });

      // Arrow
      txt(ctx, 'Gram', 452, 114, { size: 12, font: F_MONO, weight: 700, fill: C.purple, align: 'center' });
      txt(ctx, '───▶', 452, 134, { size: 18, font: F_MONO, fill: C.ink2, align: 'center' });

      // Right: 3×3 Gram Matrix
      const gx = 508, gy = 68, gc = 62;
      txt(ctx, '对称 Gram 风格矩阵 G^[l] (3×3)', gx + 1.5 * gc, 28, { size: 12.5, weight: 700, fill: C.purple, align: 'center' });
      const maxG = Math.max(1, ...G.flat());
      for (let k = 0; k < 3; k++) {
        txt(ctx, `C${k + 1}`, gx + k * gc + gc / 2, gy - 14, { size: 11.5, font: F_MONO, weight: 700, fill: chCols[k], align: 'center' });
        txt(ctx, `C${k + 1}`, gx - 16, gy + k * gc + gc / 2, { size: 11.5, font: F_MONO, weight: 700, fill: chCols[k], align: 'center' });
        for (let kp = 0; kp < 3; kp++) {
          const val = G[k][kp];
          const x = gx + kp * gc, y = gy + k * gc;
          const isDiag = k === kp;
          const isFocus = (k === 0 && kp === 1) || (k === 1 && kp === 0);
          ctx.fillStyle = isFocus ? `rgba(217,119,6,${(0.10 + (val / maxG) * 0.35).toFixed(2)})`
            : isDiag ? '#f3efe6' : `rgba(124,58,237,${((val / maxG) * 0.22).toFixed(2)})`;
          ctx.fillRect(x, y, gc, gc);
          ctx.strokeStyle = isFocus ? C.amberDark : C.border;
          ctx.lineWidth = isFocus ? 2.4 : 1;
          ctx.strokeRect(x, y, gc, gc);
          txt(ctx, String(val), x + gc / 2, y + gc / 2, {
            size: 16, font: F_MONO, weight: 800,
            fill: isFocus ? C.amberDark : C.ink, align: 'center'
          });
        }
      }

      txt(ctx, `G[1,2] = Σ_i Σ_j a_{i,j,1} · a_{i,j,2} = ${G[0][1]} （严格对称：G[1,2] ≡ G[2,1]）`, w / 2, h - 22, {
        size: 12, font: F_MONO, weight: 700, fill: C.ink2, align: 'center'
      });

      const cos12 = (G[0][0] > 0 && G[1][1] > 0) ? G[0][1] / Math.sqrt(G[0][0] * G[1][1]) : 0;
      if (capEl) capEl.textContent = G[0][1] === 0
        ? 'G[1,2] = 0！竖纹通道与暖橙通道在空间上完全错开，风格指纹显示“二者互不伴生”。'
        : `G[1,2] = ${G[0][1]}（余弦相关度 ${(cos12 * 100).toFixed(0)}%）：表明这幅画中竖纹笔触与暖橙色调高度同频共现！`;

      setMetrics('s4-metrics', [
        ['Gram 矩阵形状', '3 × 3 (n_c × n_c)', 'blue'],
        ['竖纹×暖橙 G[1,2]', String(G[0][1]), G[0][1] > 20 ? 'amber' : ''],
        ['通道 1–2 归一化相关', `${(cos12 * 100).toFixed(0)}%`, cos12 > 0.7 ? 'green' : 'red'],
        ['对角线能量 (C1,C2,C3)', `${G[0][0]}, ${G[1][1]}, ${G[2][2]}`, '']
      ]);
    }

    canvas.addEventListener('click', ev => {
      const pt = getCanvasPos(canvas, ev);
      for (let k = 0; k < 3; k++) {
        const ox = chOrigins[k].x, oy = chOrigins[k].y;
        const j = Math.floor((pt.x - ox) / cell);
        const i = Math.floor((pt.y - oy) / cell);
        if (i >= 0 && i < 3 && j >= 0 && j < 3) {
          chs[k][i][j] = (chs[k][i][j] + 1) % 4;
          draw();
          return;
        }
      }
    });
    preEl.addEventListener('change', loadPreset);
    loadPreset();
  })();

  // ==================== LAB 5: 1D / 2D / 3D 广义卷积实验室 ====================
  (() => {
    const tabsEl = document.getElementById('s5-tabs');
    const nEl = document.getElementById('s5-n'), nV = document.getElementById('s5-n-v');
    const fEl = document.getElementById('s5-f');
    const c1El = document.getElementById('s5-c1');
    const c2El = document.getElementById('s5-c2');
    const capEl = document.getElementById('s5-cap');
    const canvas = document.getElementById('cv-1d3d');
    if (!canvas) return;

    let dim = 3;

    function fmtShape(len, ch, d) {
      return Array(d).fill(String(len)).join('×') + '×' + ch;
    }

    function draw() {
      const n = +nEl.value, f = +fEl.value, c1 = +c1El.value, c2 = +c2El.value;
      nV.textContent = n;
      const c0 = dim === 2 ? 3 : 1;
      const o1 = n - f + 1;
      const o2 = o1 - f + 1;
      const kPow = Math.pow(f, dim);
      const p1 = (kPow * c0 + 1) * c1;
      const p2 = (kPow * c1 + 1) * c2;

      const { ctx, w, h } = prepCanvas(canvas);
      const meta = {
        1: { title: '1D 卷积：心电图 EKG / 音频时间序列', col: C.blue, bg: C.blueSoft, ex: '沿单一时间轴滑动 1D 核检测心跳波形峰谷' },
        2: { title: '2D 卷积：彩色 RGB 静态图像', col: C.greenDark, bg: C.greenSoft, ex: '沿高度和宽度双轴滑动 2D 核提取边缘与物体' },
        3: { title: '3D 卷积：医疗 CT 断层扫描体 / 视频动作切片', col: C.purple, bg: 'rgba(124,58,237,0.12)', ex: '沿长×宽×深度(或时间帧)三轴滑动 3D 核捕获立体特征' }
      }[dim];

      txt(ctx, meta.title, w / 2, 26, { size: 14, weight: 800, fill: meta.col, align: 'center' });
      txt(ctx, meta.ex, w / 2, 48, { size: 11.5, fill: C.soft, align: 'center' });

      const boxes = [
        { title: '输入数据', shape: fmtShape(n, c0, dim), sub: dim === 1 ? '时间步 × 通道' : dim === 2 ? '高 × 宽 × RGB' : '长 × 宽 × 深 × 通道', x: 32 },
        { title: `第 1 层输出 (${c1} 核)`, shape: fmtShape(o1, c1, dim), sub: `核：${fmtShape(f, c0, dim)} · 参数 ${p1.toLocaleString()}`, x: 286 },
        { title: `第 2 层输出 (${c2} 核)`, shape: fmtShape(o2, c2, dim), sub: `核：${fmtShape(f, c1, dim)} · 参数 ${p2.toLocaleString()}`, x: 540 }
      ];

      boxes.forEach((b, i) => {
        rrect(ctx, b.x, 86, 192, 130, 10);
        ctx.fillStyle = i === 0 ? '#ffffff' : meta.bg; ctx.fill();
        ctx.strokeStyle = i === 0 ? C.border : meta.col; ctx.lineWidth = i === 0 ? 1.4 : 1.8; ctx.stroke();

        txt(ctx, b.title, b.x + 96, 112, { size: 12, weight: 700, fill: i === 0 ? C.ink2 : meta.col, align: 'center' });
        txt(ctx, b.shape, b.x + 96, 152, { size: dim === 3 ? 13.5 : 16, font: F_MONO, weight: 800, fill: C.ink, align: 'center' });
        txt(ctx, b.sub, b.x + 96, 190, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });

        if (i < 2) {
          txt(ctx, '──▶', b.x + 223, 152, { size: 18, font: F_MONO, fill: C.ink2, align: 'center' });
        }
      });

      // Bottom summary formula
      rrect(ctx, 32, 236, w - 64, 34, 8);
      ctx.fillStyle = '#f3efe6'; ctx.fill();
      txt(ctx, `每核空间元素数 f^${dim} = ${f}^${dim} = ${kPow} · 两层总参数量 = ${(p1 + p2).toLocaleString()}（维度越高，核体积呈指数 f^d 增长！）`, w / 2, 253, {
        size: 11.5, font: F_MONO, weight: 700, fill: C.ink2, align: 'center'
      });

      if (capEl) capEl.textContent = `原书 §4.11 标准示例 (n=14, f=5, 16→32)：${fmtShape(n, c0, dim)} → ${fmtShape(o1, c1, dim)} → ${fmtShape(o2, c2, dim)}。`;

      setMetrics('s5-metrics', [
        ['当前卷积维数', `${dim}D Convolution`, 'blue'],
        ['第 1 层输出形状', fmtShape(o1, c1, dim), 'green'],
        ['第 2 层输出形状', fmtShape(o2, c2, dim), 'amber'],
        ['两层总参数 (含偏置)', (p1 + p2).toLocaleString(), '']
      ]);
    }

    tabsEl.querySelectorAll('.lab-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        dim = +btn.dataset.dim;
        tabsEl.querySelectorAll('.lab-tab').forEach(b => b.classList.toggle('active', b === btn));
        draw();
      });
    });
    [nEl, fEl, c1El, c2El].forEach(el => el.addEventListener('input', draw));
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

  const choiceSel = {};
  ['ex1', 'ex3', 'ex6'].forEach(id => {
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
    ex1: '提示：Siamese 网络两条支路严格共享同一套权重，通过输出通用编码向量距离彻底摆脱新员工入职重训难题。',
    ex2: '提示：（1）max(0.50 − 0.55 + 0.20, 0)；（2）max(0.50 − 0.80 + 0.20, 0) = max(−0.10, 0)。',
    ex3: '提示：神经风格迁移中预训练 CNN 权重被完全冻结，被梯度下降更新的是生成图像 G 的像素本身；内容层宜选网络中间层。',
    ex4: '提示：（1）Gram 矩阵大小永远是 n_c × n_c（与高宽无关）；（2）对应位置逐项相乘求和：1×2 + 2×1 + 0×3 + 1×0。',
    ex5: '提示：（1）14−5+1 = 10；（2）10−5+1 = 6；（3）16 个 5×5×5×1 滤波器权重数 = 125 × 16。',
    ex6: '提示：排查 A（随机抽样太简单梯度为 0）、B（训练阶段需要同人多张照构成 A/P 对）、D（3D 卷积正是用于 CT 与视频）。'
  };

  const CHECKERS = {
    ex1() {
      if (choiceSel.ex1 === '1') {
        setFb('ex1', true, '完全正确！Siamese 共享权重编码器将人脸映射到度量空间，彻底解决 One-Shot 与新员工免重训扩展问题。');
      } else {
        setFb('ex1', false, '再核对一下：Siamese 双分支共享同一套权重，且 1:K 识别比 1:1 验证难度高得多。');
      }
    },
    ex2() {
      const l1 = parseNum('in-ex2-l1'), l2 = parseNum('in-ex2-l2');
      if (Math.abs(l1 - 0.15) < 1e-4 && Math.abs(l2 - 0) < 1e-4) {
        setFb('ex2', true, '计算满分！难三元组产生有效正损失 <b>0.15</b> 驱动权重更新；简单三元组 max(−0.10, 0) = <b>0</b>（无梯度）。');
      } else {
        setFb('ex2', false, '请检查：0.50 − 0.55 + 0.20 = 0.15；0.50 − 0.80 + 0.20 = −0.10，与 0 取最大值后为 0。');
      }
    },
    ex3() {
      if (choiceSel.ex3 === '2') {
        setFb('ex3', true, '完全准确！冻结 VGG 权重、直接对生成图 G 的像素做梯度下降，并选取中间层提取内容特征，正是 Gatys 风格迁移的精髓！');
      } else {
        setFb('ex3', false, '不正确，请回看 Module 03 红色提醒框：风格迁移更新的是图像像素 G，而不是网络权重！');
      }
    },
    ex4() {
      const dim = parseNum('in-ex4-dim'), g12 = parseNum('in-ex4-g12');
      if (dim === 512 && g12 === 4) {
        setFb('ex4', true, '精准无误！Gram 矩阵尺寸仅取决于通道数 n_c = <b>512</b>（512×512）；两通道内积 1×2 + 2×1 + 0×3 + 1×0 = <b>4</b>。');
      } else {
        setFb('ex4', false, '请核对：Gram 矩阵是 n_c × n_c 方阵（512）；四个位置乘积之和为 2 + 2 + 0 + 0 = 4。');
      }
    },
    ex5() {
      const o1 = parseNum('in-ex5-o1'), o2 = parseNum('in-ex5-o2'), p = parseNum('in-ex5-p');
      if (o1 === 10 && o2 === 6 && p === 2000) {
        setFb('ex5', true, '全对！第 1 层输出 <b>10</b>×10×10×16，第 2 层输出 <b>6</b>×6×6×32，第 1 层权重数 = 5×5×5×1×16 = <b>2,000</b>！');
      } else {
        setFb('ex5', false, '请核对：14−5+1 = 10，10−5+1 = 6，权重总数 = 5³ × 1 × 16 = 2000。');
      }
    },
    ex6() {
      if (choiceSel.ex6 === '2') {
        setFb('ex6', true, '第四门课圆满通关！难三元组挖掘 + 预存人脸编码 + 多层加权 Gram 风格代价，全部直击实战核心！');
      } else {
        setFb('ex6', false, '请再核对选项，特别注意训练与部署时每人照片数的区别以及难样本挖掘的必要性。');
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
