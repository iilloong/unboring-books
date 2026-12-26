/* c5w2/labs.js — 《自然语言处理与词嵌入（§2.1–§2.10）》5 套交互式实验室 + 自动判题 */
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

  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const norm = a => Math.sqrt(dot(a, a));
  const cosSim = (a, b) => {
    const d = norm(a) * norm(b);
    return d > 1e-9 ? dot(a, b) / d : 0;
  };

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

  // ==================== LAB 1: One-Hot vs 词嵌入矩阵 E 查表 ====================
  (() => {
    const WORDS = {
      man:    { name: 'Man',    id: 5391, v: [-1.00, 0.01, 0.03, 0.09] },
      woman:  { name: 'Woman',  id: 9853, v: [ 1.00, 0.02, 0.02, 0.01] },
      king:   { name: 'King',   id: 4914, v: [-0.95, 0.93, 0.70, 0.02] },
      queen:  { name: 'Queen',  id: 7157, v: [ 0.97, 0.95, 0.69, 0.01] },
      apple:  { name: 'Apple',  id: 456,  v: [ 0.00, 0.01, 0.02, 0.95] },
      orange: { name: 'Orange', id: 6257, v: [ 0.01, 0.00, 0.03, 0.97] },
      durian: { name: 'Durian', id: 2710, v: [ 0.00, 0.02, 0.01, 0.91] }
    };
    const FEATS = ['Gender (性别)', 'Royal (皇室)', 'Age (年龄)', 'Food (食物)'];

    const aEl = document.getElementById('w1-a');
    const bEl = document.getElementById('w1-b');
    const capEl = document.getElementById('w1-cap');
    const canvas = document.getElementById('cv-embed');
    if (!canvas) return;

    function draw() {
      const wa = WORDS[aEl.value], wb = WORDS[bEl.value];
      const same = wa.id === wb.id;
      const ohDot = same ? 1 : 0;
      const sim = cosSim(wa.v, wb.v);

      const { ctx, w, h } = prepCanvas(canvas);

      // Left: One-Hot orthogonal prison
      rrect(ctx, 20, 20, 224, 254, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, 'One-Hot 稀疏表示 (10,000维)', 132, 42, { size: 12, weight: 800, fill: C.red, align: 'center' });
      txt(ctx, `O_${wa.id} ("${wa.name}")`, 132, 74, { size: 11.5, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
      txt(ctx, `[0, …, 1 (#${wa.id}), …, 0]ᵀ`, 132, 94, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });
      txt(ctx, `O_${wb.id} ("${wb.name}")`, 132, 128, { size: 11.5, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
      txt(ctx, `[0, …, 1 (#${wb.id}), …, 0]ᵀ`, 132, 148, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });

      rrect(ctx, 38, 178, 188, 76, 8);
      ctx.fillStyle = same ? C.greenSoft : C.redSoft; ctx.fill();
      ctx.strokeStyle = same ? C.green : C.red; ctx.lineWidth = 1.5; ctx.stroke();
      txt(ctx, `内积 O_Aᵀ · O_B = ${ohDot}`, 132, 204, { size: 15, font: F_MONO, weight: 800, fill: same ? C.greenDark : C.red, align: 'center' });
      txt(ctx, same ? '同一个词' : '完全正交！语义关系全丢', 132, 232, { size: 11, weight: 700, fill: same ? C.greenDark : C.red, align: 'center' });

      // Right: Dense Embedding Feature Table from Matrix E lookup
      const rx = 264, ry = 20, rw = 476, rh = 254;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `嵌入矩阵 E 查表对比：e_${wa.name} vs e_${wb.name}`, rx + rw / 2, 42, { size: 12.5, weight: 800, fill: C.blue, align: 'center' });

      const midX = rx + 278, halfW = 148;
      // Zero centerline
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(midX, 64); ctx.lineTo(midX, 230); ctx.stroke();
      txt(ctx, '-1.0', midX - halfW, 56, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
      txt(ctx, '0', midX, 56, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
      txt(ctx, '+1.0', midX + halfW, 56, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });

      FEATS.forEach((ft, i) => {
        const y = 84 + i * 38;
        txt(ctx, ft, rx + 16, y + 4, { size: 11.5, font: F_MONO, weight: 600, fill: C.ink2 });
        const va = wa.v[i], vb = wb.v[i];
        // Bar A (blue)
        const ax = va >= 0 ? midX : midX + va * halfW;
        rrect(ctx, ax, y - 10, Math.max(3, Math.abs(va) * halfW), 12, 3);
        ctx.fillStyle = C.blue; ctx.fill();
        // Bar B (amber)
        const bx = vb >= 0 ? midX : midX + vb * halfW;
        rrect(ctx, bx, y + 4, Math.max(3, Math.abs(vb) * halfW), 12, 3);
        ctx.fillStyle = C.amberDark; ctx.fill();

        txt(ctx, `${va.toFixed(2)} / ${vb.toFixed(2)}`, rx + rw - 14, y + 4, { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      });

      // Legend + Cosine Sim
      ctx.fillStyle = C.blue; ctx.fillRect(rx + 18, 246, 10, 10);
      txt(ctx, wa.name, rx + 34, 251, { size: 11.5, font: F_MONO, weight: 700, fill: C.blue });
      ctx.fillStyle = C.amberDark; ctx.fillRect(rx + 114, 246, 10, 10);
      txt(ctx, wb.name, rx + 130, 251, { size: 11.5, font: F_MONO, weight: 700, fill: C.amberDark });
      txt(ctx, `词嵌入余弦相似度 = ${sim.toFixed(3)}`, rx + rw - 18, 251, {
        size: 13, font: F_MONO, weight: 800, fill: sim > 0.7 ? C.greenDark : sim < 0 ? C.red : C.amberDark, align: 'right'
      });

      if (capEl) capEl.textContent = same
        ? `你选择了同一个词 "${wa.name}"，试着把词 B 换成 Orange、Durian 或 King 对比语义距离！`
        : `"${wa.name}" 与 "${wb.name}" 的 One-Hot 内积恒为 0；但稠密词嵌入余弦相似度为 ${sim.toFixed(3)}（${sim > 0.85 ? '高度语义近邻！可直接迁移泛化' : sim > 0.3 ? '共享部分语义特征' : '语义疏远或方向相反'}）。`;

      setMetrics('w1-metrics', [
        ['One-Hot 内积', String(ohDot), ohDot === 0 ? 'red' : 'green'],
        ['词嵌入余弦相似度', sim.toFixed(3), sim > 0.7 ? 'green' : sim < 0 ? 'red' : 'amber'],
        ['嵌入矩阵 E 查表列', `E[:, ${wa.id}] 与 E[:, ${wb.id}]`, 'blue'],
        ['稠密维度压缩', '10,000 维 → 300 维', '']
      ]);
    }

    [aEl, bEl].forEach(el => el.addEventListener('change', draw));
    draw();
  })();

  // ==================== LAB 2: 词类比推理平行四边形 ====================
  (() => {
    const SETS = {
      royal: {
        a: 'Man', b: 'Woman', c: 'King', ans: 'Queen',
        axes: ['Gender (男 ←→ 女)', 'Royalty (平民 ←→ 皇室)'],
        pts: {
          Man: [-0.85, -0.55], Woman: [0.85, -0.52], King: [-0.82, 0.72], Queen: [0.88, 0.74],
          Prince: [-0.62, 0.48], Princess: [0.68, 0.50], Boy: [-0.72, -0.78], Girl: [0.74, -0.76], Apple: [0.02, -0.10]
        }
      },
      child: {
        a: 'Man', b: 'Woman', c: 'Boy', ans: 'Girl',
        axes: ['Gender (男 ←→ 女)', 'Age (幼年 ←→ 成年)'],
        pts: {
          Man: [-0.82, 0.68], Woman: [0.84, 0.66], Boy: [-0.78, -0.64], Girl: [0.82, -0.66],
          King: [-0.75, 0.85], Queen: [0.78, 0.86], Baby: [0.04, -0.82], Sister: [0.66, -0.25]
        }
      },
      capital: {
        a: 'Canada', b: 'Ottawa', c: 'Kenya', ans: 'Nairobi',
        axes: ['类型 (国家 ←→ 首都)', '地理语义轴 (北美 ←→ 东非)'],
        pts: {
          Canada: [-0.78, -0.62], Ottawa: [0.76, -0.60], Kenya: [-0.74, 0.66], Nairobi: [0.80, 0.68],
          France: [-0.72, 0.05], Paris: [0.78, 0.08], Africa: [-0.52, 0.76], Toronto: [0.55, -0.72]
        }
      },
      currency: {
        a: 'Japan', b: 'Yen', c: 'Russia', ans: 'Ruble',
        axes: ['类型 (国家 ←→ 货币)', '地域语义轴 (东亚 ←→ 东欧)'],
        pts: {
          Japan: [-0.80, -0.58], Yen: [0.78, -0.55], Russia: [-0.76, 0.64], Ruble: [0.82, 0.67],
          USA: [-0.74, 0.02], Dollar: [0.80, 0.04], Tokyo: [0.22, -0.72], Moscow: [0.28, 0.76]
        }
      }
    };

    const preEl = document.getElementById('w2-preset');
    const capEl = document.getElementById('w2-cap');
    const canvas = document.getElementById('cv-analogy');
    if (!canvas) return;

    function draw() {
      const S = SETS[preEl.value];
      const va = S.pts[S.a], vb = S.pts[S.b], vc = S.pts[S.c];
      const target = [vc[0] - va[0] + vb[0], vc[1] - va[1] + vb[1]];

      // Rank all candidate words excluding a, b, c
      const ranked = Object.entries(S.pts)
        .filter(([k]) => k !== S.a && k !== S.b && k !== S.c)
        .map(([k, v]) => ({ word: k, sim: cosSim(v, target), dist: Math.hypot(v[0] - target[0], v[1] - target[1]) }))
        .sort((x, y) => y.sim - x.sim);

      const { ctx, w, h } = prepCanvas(canvas);

      // Left: 2D Semantic Parallelogram Plane
      const px0 = 26, py0 = 24, pw = 376, ph = 256;
      rrect(ctx, px0, py0, pw, ph, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      const cx = px0 + pw / 2, cy = py0 + ph / 2, sx = 148, sy = -102;
      const toC = p => [cx + p[0] * sx, cy + p[1] * sy];

      // Axes
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px0 + 14, cy); ctx.lineTo(px0 + pw - 14, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, py0 + 26); ctx.lineTo(cx, py0 + ph - 16); ctx.stroke();
      txt(ctx, S.axes[0], px0 + pw - 16, cy - 10, { size: 10, fill: C.soft, align: 'right' });
      txt(ctx, S.axes[1], cx + 6, py0 + 36, { size: 10, fill: C.soft });

      // Difference arrows a->b and c->target (parallelogram!)
      const pA = toC(va), pB = toC(vb), pC = toC(vc), pT = toC(target);
      ctx.save();
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(pA[0], pA[1]); ctx.lineTo(pB[0], pB[1]); ctx.stroke();
      ctx.strokeStyle = C.greenDark; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(pC[0], pC[1]); ctx.lineTo(pT[0], pT[1]); ctx.stroke();
      ctx.setLineDash([4, 4]); ctx.strokeStyle = C.border; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(pA[0], pA[1]); ctx.lineTo(pC[0], pC[1]); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pB[0], pB[1]); ctx.lineTo(pT[0], pT[1]); ctx.stroke();
      ctx.restore();

      // Plot all words
      Object.entries(S.pts).forEach(([wd, pt]) => {
        const [x, y] = toC(pt);
        const isMain = wd === S.a || wd === S.b || wd === S.c;
        const isAns = wd === ranked[0].word;
        ctx.beginPath(); ctx.arc(x, y, isAns ? 7 : isMain ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = isAns ? C.greenDark : isMain ? C.blue : '#cbd5e1';
        ctx.fill();
        txt(ctx, wd, x, y - 12, {
          size: isAns || isMain ? 11.5 : 10, font: F_MONO,
          weight: isAns || isMain ? 800 : 500,
          fill: isAns ? C.greenDark : isMain ? C.blue : C.soft, align: 'center'
        });
      });
      // Target crosshair
      ctx.strokeStyle = C.amberDark; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pT[0], pT[1], 11, 0, Math.PI * 2); ctx.stroke();

      // Right: Top-5 Cosine Similarity ranking
      const rx = 422, ry = 24, rw = 316, rh = 256;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `target = e_${S.c} − e_${S.a} + e_${S.b}`, rx + rw / 2, 46, { size: 12, font: F_MONO, weight: 800, fill: C.amberDark, align: 'center' });
      txt(ctx, '余弦相似度 Top-5 候选词排名', rx + rw / 2, 68, { size: 11.5, fill: C.soft, align: 'center' });

      ranked.slice(0, 5).forEach((item, i) => {
        const y = 96 + i * 34;
        const isTop = i === 0;
        const barW = Math.max(8, Math.max(0, item.sim) * 164);
        txt(ctx, `${i + 1}. ${item.word}`, rx + 16, y + 8, { size: 12, font: F_MONO, weight: isTop ? 800 : 600, fill: isTop ? C.greenDark : C.ink2 });
        rrect(ctx, rx + 114, y, barW, 17, 4);
        ctx.fillStyle = isTop ? C.green : 'rgba(100, 116, 139, 0.32)'; ctx.fill();
        txt(ctx, item.sim.toFixed(3), rx + 122 + barW, y + 8, { size: 11, font: F_MONO, weight: 700, fill: isTop ? C.greenDark : C.soft });
      });

      if (capEl) capEl.textContent = `类比求解："${S.a}" → "${S.b}" 犹如 "${S.c}" → "${ranked[0].word}"（余弦相似度 ${ranked[0].sim.toFixed(3)} 稳居第一！）。`;

      setMetrics('w2-metrics', [
        ['类比查询', `${S.a} : ${S.b} :: ${S.c} : ?`, 'blue'],
        ['Top-1 检索命中', `${ranked[0].word} ✓`, 'green'],
        ['Top-1 余弦相似度', ranked[0].sim.toFixed(3), 'green'],
        ['差向量几何', 'e_b − e_a ∥ e_? − e_c', 'amber']
      ]);
    }

    preEl.addEventListener('change', draw);
    draw();
  })();

  // ==================== LAB 3: 负采样算力 & f(w)^(3/4) 分布 ====================
  (() => {
    const vEl = document.getElementById('w3-v');
    const kEl = document.getElementById('w3-k'), kV = document.getElementById('w3-k-v');
    const gEl = document.getElementById('w3-gam'), gV = document.getElementById('w3-gam-v');
    const mikoBtn = document.getElementById('w3-miko');
    const capEl = document.getElementById('w3-cap');
    const canvas = document.getElementById('cv-negsamp');
    if (!canvas) return;

    const SAMPLE_WORDS = [
      { w: 'the (停用词)', f: 50000 },
      { w: 'of (停用词)', f: 30000 },
      { w: 'orange (常规)', f: 800 },
      { w: 'apple (常规)', f: 650 },
      { w: 'durian (罕见)', f: 20 }
    ];

    function draw() {
      const V = +vEl.value, K = +kEl.value, gam = +gEl.value;
      kV.textContent = K; gV.textContent = gam.toFixed(2);

      const fullCost = V;
      const hierCost = Math.ceil(Math.log2(V));
      const negCost = K + 1;
      const speedup = fullCost / negCost;

      const { ctx, w, h } = prepCanvas(canvas);

      // Left panel: Log10 per-step classifier updates comparison
      const lx = 20, ly = 18, lw = 342, lh = 264;
      rrect(ctx, lx, ly, lw, lh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `单步更新分类器数量（对数刻度，|V|=${V.toLocaleString()}）`, lx + lw / 2, 40, { size: 12, weight: 800, align: 'center' });

      const bars = [
        ['朴素 Softmax', fullCost, C.red],
        ['分级 Softmax (log₂V)', hierCost, C.amberDark],
        [`负采样 (K+1 = ${negCost})`, negCost, C.greenDark]
      ];
      bars.forEach(([lbl, val, col], i) => {
        const y = 76 + i * 62;
        const barW = Math.max(18, (Math.log10(val + 1) / Math.log10(1.2e6)) * (lw - 44));
        txt(ctx, `${lbl}：${val.toLocaleString()} 次/步`, lx + 18, y, { size: 11.5, font: F_MONO, weight: 700, fill: col });
        rrect(ctx, lx + 18, y + 14, barW, 22, 5);
        ctx.fillStyle = col; ctx.fill();
      });
      txt(ctx, `负采样提速倍率：${Math.round(speedup).toLocaleString()}× 倍！`, lx + lw / 2, 260, { size: 13, font: F_MONO, weight: 800, fill: C.greenDark, align: 'center' });

      // Right panel: Negative sampling distribution P(w) ∝ f(w)^gamma
      const rx = 382, ry = 18, rw = 358, rh = 264;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `负样本采样分布 P(w) ∝ f(w)^${gam.toFixed(2)}`, rx + rw / 2, 40, { size: 12.5, weight: 800, fill: C.blue, align: 'center' });

      const pows = SAMPLE_WORDS.map(s => Math.pow(s.f, gam));
      const Z = pows.reduce((a, b) => a + b, 0);
      const probs = pows.map(p => p / Z);
      const ratioTheDurian = probs[0] / probs[4];

      SAMPLE_WORDS.forEach((sw, i) => {
        const y = 70 + i * 36;
        const p = probs[i];
        const bw = Math.max(4, p * 185);
        txt(ctx, sw.w, rx + 14, y + 8, { size: 11, font: F_MONO, weight: i === 4 ? 800 : 600, fill: i === 4 ? C.greenDark : C.ink2 });
        rrect(ctx, rx + 124, y, bw, 17, 4);
        ctx.fillStyle = i < 2 ? C.amberDark : i === 4 ? C.greenDark : C.blue; ctx.fill();
        txt(ctx, `${(p * 100).toFixed(2)}%`, rx + 130 + bw, y + 8, { size: 10.5, font: F_MONO, weight: 700, fill: C.ink });
      });

      txt(ctx, `"the" / "durian" 采样频次比 = ${ratioTheDurian.toFixed(1)} : 1`, rx + rw / 2, 260, {
        size: 11.5, font: F_MONO, weight: 700, fill: C.purple, align: 'center'
      });

      if (capEl) capEl.textContent = gam === 1
        ? 'γ=1.00（原始词频）：the 被抽中概率是 durian 的 2,500 倍，高频停用词彻底垄断负样本！'
        : gam === 0
          ? 'γ=0.00（完全均匀 1/|V|）：忽略词频分布，与真实英语出现概率严重脱节。'
          : `γ=${gam.toFixed(2)}：Mikolov 推荐 0.75（3/4 次方）将 the/durian 悬殊比例从 2500:1 温和拉回至 ${ratioTheDurian.toFixed(0)}:1，两全其美！`;

      setMetrics('w3-metrics', [
        ['负采样每步更新', `${negCost} 个二分类器`, 'green'],
        ['相对全 Softmax 提速', `${Math.round(speedup).toLocaleString()} ×`, 'blue'],
        ['分级 Softmax 深度', `≈ ${hierCost} 步 (log₂|V|)`, 'amber'],
        ['durian 获采概率', `${(probs[4] * 100).toFixed(2)}%`, '']
      ]);
    }

    [vEl, kEl, gEl].forEach(el => el.addEventListener('input', draw));
    mikoBtn.addEventListener('click', () => { gEl.value = '0.75'; draw(); });
    draw();
  })();

  // ==================== LAB 4: 情感分类 平均模型 vs RNN ====================
  (() => {
    const REVIEWS = {
      trap: {
        text: 'Completely lacking in good taste, good service, and good ambiance.',
        trueStar: 1,
        tokens: [
          ['Completely', 0], ['lacking', -0.9], ['in', 0], ['good', +0.8], ['taste', +0.2],
          ['good', +0.8], ['service', +0.2], ['and', 0], ['good', +0.8], ['ambiance', +0.2]
        ],
        avgProbs: [0.04, 0.06, 0.12, 0.42, 0.36],
        rnnProbs: [0.84, 0.11, 0.03, 0.01, 0.01],
        note: '经典词序陷阱！句中出现 3 次 "good" 把简单平均向量拉成 +0.21 正分（误判 4 星）；RNN 牢记开头的否定词 "lacking in"，稳稳给出 1 星！'
      },
      absent: {
        text: 'Completely absent of good taste, good service, and good ambiance.',
        trueStar: 1,
        tokens: [
          ['Completely', 0], ['absent', -0.85], ['of', 0], ['good', +0.8], ['taste', +0.2],
          ['good', +0.8], ['service', +0.2], ['and', 0], ['good', +0.8], ['ambiance', +0.2]
        ],
        avgProbs: [0.05, 0.07, 0.13, 0.41, 0.34],
        rnnProbs: [0.79, 0.14, 0.04, 0.02, 0.01],
        note: '未见词迁移测试：即便 "absent" 从未出现在情感标注集里，预训练词嵌入把它映射到 "lacking" 附近，RNN 依然精准判出 1 星！'
      },
      great: {
        text: 'The dessert is excellent.',
        trueStar: 4,
        tokens: [['The', 0], ['dessert', +0.2], ['is', 0], ['excellent', +0.95]],
        avgProbs: [0.01, 0.02, 0.08, 0.56, 0.33],
        rnnProbs: [0.01, 0.02, 0.06, 0.61, 0.30],
        note: '不含否定转折的简单好评，两种模型均能准确给出 4 星高分。'
      },
      slow: {
        text: 'Service was quite slow.',
        trueStar: 2,
        tokens: [['Service', +0.1], ['was', 0], ['quite', -0.1], ['slow', -0.75]],
        avgProbs: [0.16, 0.54, 0.22, 0.06, 0.02],
        rnnProbs: [0.18, 0.62, 0.15, 0.04, 0.01],
        note: '简洁的负面评价，平均模型与 RNN 均能正确识别为 2 星。'
      }
    };

    const revEl = document.getElementById('w4-rev');
    const capEl = document.getElementById('w4-cap');
    const canvas = document.getElementById('cv-sent');
    if (!canvas) return;

    function drawStarPanel(ctx, x, y, w, h, title, probs, trueStar) {
      rrect(ctx, x, y, w, h, 10);
      const pred = probs.indexOf(Math.max(...probs)) + 1;
      const ok = pred === trueStar;
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = ok ? C.green : C.red; ctx.lineWidth = 1.6; ctx.stroke();

      txt(ctx, title, x + w / 2, y + 20, { size: 12.5, weight: 800, fill: C.ink, align: 'center' });
      txt(ctx, ok ? `预测 ${pred} 星 ✓（正确）` : `预测 ${pred} 星 ✗（真实 ${trueStar} 星！）`, x + w / 2, y + 42, {
        size: 12, font: F_MONO, weight: 800, fill: ok ? C.greenDark : C.red, align: 'center'
      });

      probs.forEach((p, i) => {
        const bx = x + 28 + i * 60;
        const bh = Math.max(5, p * 98);
        rrect(ctx, bx, y + 162 - bh, 38, bh, 4);
        ctx.fillStyle = (i + 1) === pred ? (ok ? C.green : C.red) : 'rgba(100,116,139,0.28)';
        ctx.fill();
        txt(ctx, `${Math.round(p * 100)}%`, bx + 19, y + 150 - bh, { size: 10.5, font: F_MONO, weight: 700, fill: C.ink2, align: 'center' });
        txt(ctx, `${i + 1}★`, bx + 19, y + 178, { size: 11.5, font: F_MONO, weight: 700, fill: (i + 1) === trueStar ? C.amberDark : C.soft, align: 'center' });
      });
    }

    function draw() {
      const R = REVIEWS[revEl.value];
      const { ctx, w, h } = prepCanvas(canvas);

      // Top token sentiment strip
      txt(ctx, '逐词情感极性预览（蓝=中性，绿=正向词，红=否定/负向词）：', 24, 22, { size: 11.5, weight: 700, fill: C.ink2 });
      let tx = 24;
      R.tokens.forEach(([wd, s]) => {
        const tw = Math.max(36, wd.length * 8 + 14);
        if (tx + tw > w - 20) return;
        rrect(ctx, tx, 36, tw, 28, 5);
        ctx.fillStyle = s > 0.3 ? C.greenSoft : s < -0.3 ? C.redSoft : '#f1ede4'; ctx.fill();
        ctx.strokeStyle = s > 0.3 ? C.green : s < -0.3 ? C.red : C.border; ctx.lineWidth = 1.2; ctx.stroke();
        txt(ctx, wd, tx + tw / 2, 50, { size: 11, font: F_MONO, weight: 700, fill: s > 0.3 ? C.greenDark : s < -0.3 ? C.red : C.ink, align: 'center' });
        tx += tw + 6;
      });

      drawStarPanel(ctx, 24, 82, 344, 196, '方案 1：词嵌入简单求平均（无词序）', R.avgProbs, R.trueStar);
      drawStarPanel(ctx, 392, 82, 344, 196, '方案 2：预训练词嵌入 + 多对一 RNN', R.rnnProbs, R.trueStar);

      const avgPred = R.avgProbs.indexOf(Math.max(...R.avgProbs)) + 1;
      const rnnPred = R.rnnProbs.indexOf(Math.max(...R.rnnProbs)) + 1;
      if (capEl) capEl.textContent = R.note;

      setMetrics('w4-metrics', [
        ['真实人工星级', `${R.trueStar} 星`, 'amber'],
        ['词向量平均预测', `${avgPred} 星`, avgPred === R.trueStar ? 'green' : 'red'],
        ['多对一 RNN 预测', `${rnnPred} 星 ✓`, 'green'],
        ['是否感知否定词序', '平均：否 / RNN：是', 'blue']
      ]);
    }

    revEl.addEventListener('change', draw);
    draw();
  })();

  // ==================== LAB 5: 三步词嵌入除偏几何模拟器 ====================
  (() => {
    const btns = [0, 1, 2, 3].map(i => document.getElementById('w5-s' + i));
    const capEl = document.getElementById('w5-cap');
    const canvas = document.getElementById('cv-debias');
    if (!canvas) return;

    let stage = 3; // start showing completed or let user step 0->3; let's start at stage 0 so user can click 1->2->3!
    stage = 0;

    // Coordinates in [bias_x (female - ←→ + male), neutral_y (g_perp)]
    const RAW = {
      babysitter:  { x: -0.52, y:  0.64, kind: 'neut', lbl: 'babysitter' },
      doctor:      { x:  0.56, y: -0.46, kind: 'neut', lbl: 'doctor' },
      programmer:  { x:  0.62, y:  0.22, kind: 'neut', lbl: 'programmer' },
      grandmother: { x: -0.66, y:  0.48, kind: 'pair', lbl: 'grandmother' },
      grandfather: { x:  0.64, y: -0.18, kind: 'pair', lbl: 'grandfather' },
      she:         { x: -0.82, y: -0.62, kind: 'ref',  lbl: 'she' },
      he:          { x:  0.82, y: -0.62, kind: 'ref',  lbl: 'he' }
    };

    function getCoords(st) {
      const pts = {};
      for (const [k, v] of Object.entries(RAW)) pts[k] = { ...v };
      if (st >= 2) {
        // Step 2: Neutralize non-definitional words (project bias_x -> 0)
        ['babysitter', 'doctor', 'programmer'].forEach(k => { pts[k].x = 0; });
      }
      if (st >= 3) {
        // Step 3: Equalize definitional pair grandmother / grandfather symmetrically around g_perp!
        const muY = (RAW.grandmother.y + RAW.grandfather.y) / 2;
        const eqX = 0.68;
        pts.grandmother.x = -eqX; pts.grandmother.y = muY;
        pts.grandfather.x =  eqX; pts.grandfather.y = muY;
      }
      return pts;
    }

    function draw() {
      btns.forEach((b, i) => {
        if (!b) return;
        b.classList.toggle('primary', i === stage);
      });

      const pts = getCoords(stage);
      const { ctx, w, h } = prepCanvas(canvas);

      // Left 2D Geometry Canvas
      const gx0 = 22, gy0 = 18, gw = 436, gh = 278;
      rrect(ctx, gx0, gy0, gw, gh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      const cx = gx0 + gw / 2, cy = gy0 + gh / 2, sx = 178, sy = -114;
      const toC = p => [cx + p.x * sx, cy + p.y * sy];

      // Draw axes (highlight bias axis g from stage >= 1)
      ctx.strokeStyle = stage >= 1 ? C.red : C.grid;
      ctx.lineWidth = stage >= 1 ? 2.2 : 1;
      ctx.beginPath(); ctx.moveTo(gx0 + 18, cy); ctx.lineTo(gx0 + gw - 18, cy); ctx.stroke();
      ctx.strokeStyle = stage >= 1 ? C.greenDark : C.grid;
      ctx.lineWidth = stage >= 1 ? 2.2 : 1;
      ctx.beginPath(); ctx.moveTo(cx, gy0 + 20); ctx.lineTo(cx, gy0 + gh - 20); ctx.stroke();

      txt(ctx, stage >= 1 ? '← 偏见方向 g (女 ↔ 男) →' : '水平维度', gx0 + gw - 16, cy + 14, { size: 10.5, weight: 700, fill: stage >= 1 ? C.red : C.soft, align: 'right' });
      txt(ctx, stage >= 1 ? '无偏子空间 g_⊥ (299D)' : '垂直维度', cx + 8, gy0 + 30, { size: 10.5, weight: 700, fill: stage >= 1 ? C.greenDark : C.soft });

      // Show projection trails for stage >= 2
      if (stage >= 2) {
        ['babysitter', 'doctor', 'programmer'].forEach(k => {
          const [ox, oy] = toC(RAW[k]);
          const [nx, ny] = toC(pts[k]);
          ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = C.amberDark; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(nx, ny); ctx.stroke(); ctx.restore();
          ctx.beginPath(); ctx.arc(ox, oy, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#cbd5e1'; ctx.fill();
        });
      }

      // Show distance triangles from babysitter to grandmother & grandfather
      const pBaby = toC(pts.babysitter), pGm = toC(pts.grandmother), pGf = toC(pts.grandfather);
      const dGm = Math.hypot(pts.babysitter.x - pts.grandmother.x, pts.babysitter.y - pts.grandmother.y);
      const dGf = Math.hypot(pts.babysitter.x - pts.grandfather.x, pts.babysitter.y - pts.grandfather.y);
      ctx.save();
      ctx.setLineDash([5, 3]);
      ctx.strokeStyle = Math.abs(dGm - dGf) < 1e-4 ? C.greenDark : C.purple;
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(pBaby[0], pBaby[1]); ctx.lineTo(pGm[0], pGm[1]); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pBaby[0], pBaby[1]); ctx.lineTo(pGf[0], pGf[1]); ctx.stroke();
      ctx.restore();

      // Plot words
      Object.values(pts).forEach(p => {
        const [x, y] = toC(p);
        const col = p.kind === 'neut' ? (stage >= 2 ? C.greenDark : C.amberDark)
          : p.kind === 'pair' ? C.blue : C.soft;
        ctx.beginPath(); ctx.arc(x, y, p.kind === 'ref' ? 4.5 : 6.5, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
        const dy = p.lbl === 'babysitter' ? -13 : 14;
        txt(ctx, p.lbl, x, y + dy, { size: 11, font: F_MONO, weight: 700, fill: col, align: 'center' });
      });

      // Right diagnosis panel
      const rx = 478, ry = 18, rw = 262, rh = 278;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();

      const titles = ['0. 原始有偏词嵌入', '1. 识别偏见轴 g', '2. 已中和职业词', '3. 已均衡性别词对 ✓'];
      const notes = [
        'doctor/programmer 严重偏向男性，babysitter 偏向女性，且 grandmother 离 babysitter 近得多！',
        '由 (e_he − e_she) 等词对平均出性别偏见轴 g（红）及其正交无偏子空间 g_⊥（绿）。',
        '职业词在 g 轴分量归零！但请看下方：grandmother 依然比 grandfather 更靠近 babysitter！',
        '完美对称！grandmother 与 grandfather 被拉至距 g_⊥ 等距处，与 babysitter 距离完全相等！'
      ];
      txt(ctx, titles[stage], rx + rw / 2, 44, { size: 13.5, weight: 800, fill: stage === 3 ? C.greenDark : C.blue, align: 'center' });

      const diff = Math.abs(dGm - dGf);
      const rows = [
        ['d(babysitter, grandmother)', dGm.toFixed(3), C.blue],
        ['d(babysitter, grandfather)', dGf.toFixed(3), C.blue],
        ['两者距离差 |Δd|', diff.toFixed(3), diff < 1e-4 ? C.greenDark : C.red],
        ['doctor 性别偏见分量', pts.doctor.x.toFixed(2), Math.abs(pts.doctor.x) < 1e-4 ? C.greenDark : C.red],
        ['babysitter 偏见分量', pts.babysitter.x.toFixed(2), Math.abs(pts.babysitter.x) < 1e-4 ? C.greenDark : C.red]
      ];
      rows.forEach(([k, v, col], i) => {
        const y = 84 + i * 28;
        txt(ctx, k, rx + 14, y, { size: 10.5, font: F_MONO, fill: C.ink2 });
        txt(ctx, v, rx + rw - 14, y, { size: 11.5, font: F_MONO, weight: 800, fill: col, align: 'right' });
      });

      rrect(ctx, rx + 14, 226, rw - 28, 56, 8);
      ctx.fillStyle = stage === 3 ? C.greenSoft : C.amberSoft; ctx.fill();
      txt(ctx, stage === 3 ? '✓ 偏见消除完成！' : stage === 2 ? '仍需第 3 步均衡！' : '请继续下一步除偏', rx + rw / 2, 245, {
        size: 12, weight: 800, fill: stage === 3 ? C.greenDark : C.amberDark, align: 'center'
      });
      txt(ctx, stage === 3 ? 'd(Gm, Baby) ≡ d(Gf, Baby)' : `Δd = ${diff.toFixed(3)} ≠ 0`, rx + rw / 2, 266, {
        size: 11, font: F_MONO, fill: C.ink2, align: 'center'
      });

      if (capEl) capEl.textContent = notes[stage];
      setMetrics('w5-metrics', [
        ['当前除偏阶段', titles[stage], stage === 3 ? 'green' : 'blue'],
        ['doctor 性别偏移', pts.doctor.x.toFixed(2), Math.abs(pts.doctor.x) < 1e-4 ? 'green' : 'red'],
        ['d(baby, grandmother)', dGm.toFixed(3), ''],
        ['d(baby, grandfather)', dGf.toFixed(3), diff < 1e-4 ? 'green' : 'amber']
      ]);
    }

    btns.forEach((b, i) => b && b.addEventListener('click', () => { stage = i; draw(); }));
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
  ['ex4', 'ex6'].forEach(id => {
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
    ex1: '提示：嵌入矩阵 E 每一列是一个词的 300 维向量，共 10,000 列；不同 One-Hot 向量唯一为 1 的位置不重合，内积恒为 0。',
    ex2: '提示：（1）分子 = 3×4 + 4×3 = 24，分母 = √(9+16)×√(16+9) = 5×5 = 25；（2）cos(180°) = −1。',
    ex3: '提示：（1）1 个正样本 + K=4 个负样本 = K+1 个二分类器；（2）10,000 ÷ 5。',
    ex4: '提示：GloVe 学出的单条轴受可逆线性变换影响不可直接解读；词向量平均能处理任意长度但忽略词序。',
    ex5: '提示：e · g = 0.6×1 + 0.8×0 = 0.6，||g||² = 1，故减掉 [0.6, 0]ᵀ 后横坐标归 0、纵坐标保持 0.8。',
    ex6: '提示：本质含性别的定义词（grandmother/grandfather）不能中和，而要在第 3 步做等距均衡！'
  };

  const CHECKERS = {
    ex1() {
      const r = parseNum('in-ex1-r'), c = parseNum('in-ex1-c'), d = parseNum('in-ex1-dot');
      if (r === 300 && c === 10000 && d === 0) {
        setFb('ex1', true, '完全正确！E 尺寸为 <b>300 × 10,000</b>；不同 One-Hot 向量内积恒为 <b>0</b>，这正是引入稠密词嵌入的根本动因。');
      } else {
        setFb('ex1', false, '请检查：E 的行数为嵌入维度 300，列数为词表大小 10,000；不同 One-Hot 向量内积恒为 0。');
      }
    },
    ex2() {
      const c1 = parseNum('in-ex2-c1'), c2 = parseNum('in-ex2-c2');
      if (Math.abs(c1 - 0.96) < 1e-4 && Math.abs(c2 - (-1)) < 1e-4) {
        setFb('ex2', true, '计算满分！24 / 25 = <b>0.96</b>；反向夹角 180° 的余弦相似度为 <b>−1</b>！');
      } else {
        setFb('ex2', false, '再核对一下：3×4 + 4×3 = 24，两向量模长均为 5，故 24/25 = 0.96；反向向量余弦为 −1。');
      }
    },
    ex3() {
      const k = parseNum('in-ex3-k'), sp = parseNum('in-ex3-sp');
      if (k === 5 && sp === 2000) {
        setFb('ex3', true, '精准无误！每步仅需更新 K+1 = <b>5</b> 个逻辑回归单元，相比全 10,000 路 Softmax 提速 <b>2,000</b> 倍！');
      } else {
        setFb('ex3', false, '请检查：1 个正样本 + 4 个负样本 = 5；10000 / 5 = 2000。');
      }
    },
    ex4() {
      if (choiceSel.ex4 === '1') {
        setFb('ex4', true, '答对了！GloVe 用 f(0)=0 处理零共现并取对称平均；多对一 RNN + 预训练词嵌入能同时化解词序否定陷阱并泛化到未见近义词！');
      } else {
        setFb('ex4', false, '不正确，请回顾 Module 03 的 GloVe 线性不变性解释与 LAB 4 的餐馆评论对比。');
      }
    },
    ex5() {
      const x = parseNum('in-ex5-x'), y = parseNum('in-ex5-y');
      if (Math.abs(x - 0) < 1e-4 && Math.abs(y - 0.8) < 1e-4) {
        setFb('ex5', true, '完美！中和剔除了沿偏见轴 g 的 0.6 分量，得到 strictly 落在无偏子空间上的 <b>[0, 0.8]ᵀ</b>！');
      } else {
        setFb('ex5', false, '请检查正交投影：[0.6, 0.8]ᵀ − 0.6·[1, 0]ᵀ = [0, 0.8]ᵀ。');
      }
    },
    ex6() {
      if (choiceSel.ex6 === '2') {
        setFb('ex6', true, '全章通关！你已经吃透了词嵌入迁移学习、t-SNE 降维局限与除偏均衡算法的核心几何原理！');
      } else {
        setFb('ex6', false, '请仔细排查：A 不能中和性别定义词；B 忽略了 t-SNE 非线性扭曲；D 工程上绝不该显式矩阵乘 One-Hot。');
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
