/* c5w3/labs.js — 《序列模型和注意力机制（§3.1–§3.11）》5 套旗舰交互式实验室 + 自动判题 */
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

  // ==================== LAB 1: Beam Search 搜索树 & 长度归一化 ====================
  (() => {
    const bEl = document.getElementById('a1-b');
    const alEl = document.getElementById('a1-alpha'), alV = document.getElementById('a1-alpha-v');
    const stEl = document.getElementById('a1-step'), stV = document.getElementById('a1-step-v');
    const capEl = document.getElementById('a1-cap');
    const canvas = document.getElementById('cv-beam');
    if (!canvas) return;

    // Stylized Beam Search tree for "Jane visite l'Afrique en septembre."
    // Notice greedy (B=1) picks "Jane" -> "is" -> "going" (locally slightly higher than "visiting"!), ending verbose/worse!
    const LEVELS = [
      // Step 1 candidates
      [
        { id: 's1_jane', txt: 'Jane', lp: -0.45, len: 1, parent: null, y: 80 },
        { id: 's1_in',   txt: 'In',   lp: -0.95, len: 1, parent: null, y: 174 },
        { id: 's1_sept', txt: 'September', lp: -1.40, len: 1, parent: null, y: 258 }
      ],
      // Step 2 candidates
      [
        { id: 's2_jis',  txt: 'Jane is',      lp: -0.92, len: 2, parent: 's1_jane', y: 66 },
        { id: 's2_jvis', txt: 'Jane visits',  lp: -1.10, len: 2, parent: 's1_jane', y: 138 },
        { id: 's2_insep',txt: 'In September', lp: -1.35, len: 2, parent: 's1_in',   y: 208 },
        { id: 's2_sjan', txt: 'Sept. Jane',   lp: -2.45, len: 2, parent: 's1_sept', y: 268 }
      ],
      // Step 3 candidates
      [
        { id: 's3_go',   txt: 'Jane is going',    lp: -1.48, len: 3, parent: 's2_jis',  y: 66 },
        { id: 's3_vis',  txt: 'Jane is visiting', lp: -1.56, len: 3, parent: 's2_jis',  y: 136 },
        { id: 's3_vafr', txt: 'Jane visits Africa',lp: -1.52, len: 3, parent: 's2_jvis', y: 204 },
        { id: 's3_inj',  txt: 'In Sept. Jane',    lp: -1.88, len: 3, parent: 's2_insep',y: 268 }
      ],
      // Step 4 completed hypotheses (<EOS>) — includes an overly short early-stop fragment to demonstrate length norm α!
      [
        { id: 's4_go',   txt: 'Jane is going to be visiting... (7词)', lp: -3.25, len: 7, parent: 's3_go',   y: 66 },
        { id: 's4_vis',  txt: 'Jane is visiting Africa in Sept. (6词)',lp: -2.05, len: 6, parent: 's3_vis',  y: 136 },
        { id: 's4_vafr', txt: 'Jane visits Africa in Sept. (5词)',     lp: -1.82, len: 5, parent: 's3_vafr', y: 204 },
        { id: 's4_short',txt: 'In September. [过早截断!] (2词)',        lp: -1.45, len: 2, parent: 's3_inj',  y: 268 }
      ]
    ];

    function normScore(node, alpha) {
      return node.lp / Math.pow(node.len, alpha);
    }

    function draw() {
      const B = +bEl.value, alpha = +alEl.value, maxStep = +stEl.value;
      alV.textContent = alpha.toFixed(2);
      stV.textContent = maxStep;

      // Simulate beam pruning across steps 1..maxStep
      const keptByStep = [];
      let prevKeptIds = new Set([null]);
      for (let s = 0; s < maxStep; s++) {
        const cands = LEVELS[s].filter(n => prevKeptIds.has(n.parent));
        const sorted = [...cands].sort((a, b) => normScore(b, alpha) - normScore(a, alpha));
        const kept = new Set(sorted.slice(0, B).map(n => n.id));
        keptByStep.push({ cands, kept, best: sorted[0] });
        prevKeptIds = kept;
      }

      const { ctx, w, h } = prepCanvas(canvas);
      txt(ctx, `源句："Jane visite l'Afrique en septembre." · Beam Search (B=${B}, α=${alpha.toFixed(1)})`, w / 2, 20, {
        size: 12.5, weight: 800, fill: C.ink, align: 'center'
      });

      const colX = [24, 152, 314, 504];
      const colW = [104, 136, 162, 236];
      const nodePos = {};

      for (let s = 0; s < maxStep; s++) {
        const { kept, best } = keptByStep[s];
        LEVELS[s].forEach(nd => {
          const x = colX[s], bw = colW[s], bh = 44, y = nd.y - bh / 2;
          nodePos[nd.id] = { x, y: nd.y, bw };
          const reachable = s === 0 || keptByStep[s - 1].kept.has(nd.parent);
          const isKept = kept.has(nd.id);
          const isWin = s === maxStep - 1 && best && best.id === nd.id;

          // Edge from parent
          if (nd.parent && nodePos[nd.parent]) {
            const p = nodePos[nd.parent];
            ctx.save();
            ctx.strokeStyle = isWin ? C.greenDark : isKept ? C.blue : 'rgba(220,38,38,0.28)';
            ctx.lineWidth = isWin ? 2.6 : isKept ? 1.8 : 1.1;
            if (!isKept) ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.moveTo(p.x + p.bw, p.y); ctx.lineTo(x, nd.y); ctx.stroke();
            ctx.restore();
          }

          rrect(ctx, x, y, bw, bh, 7);
          ctx.fillStyle = isWin ? C.greenSoft : isKept ? C.blueSoft : reachable ? '#fef2f2' : '#f4f1ea';
          ctx.fill();
          ctx.strokeStyle = isWin ? C.greenDark : isKept ? C.blue : reachable ? 'rgba(220,38,38,0.4)' : C.border;
          ctx.lineWidth = isWin ? 2.4 : isKept ? 1.6 : 1;
          ctx.stroke();

          txt(ctx, nd.txt, x + bw / 2, nd.y - 8, {
            size: s === 3 ? 10 : 11, font: F_MONO, weight: isWin || isKept ? 700 : 500,
            fill: isWin ? C.greenDark : isKept ? C.blue : C.soft, align: 'center'
          });
          const sc = normScore(nd, alpha);
          txt(ctx, `得分 ${sc.toFixed(2)} (Σ=${nd.lp.toFixed(2)})`, x + bw / 2, nd.y + 10, {
            size: 9.5, font: F_MONO, fill: isWin ? C.greenDark : C.soft, align: 'center'
          });
        });
      }

      const winner = keptByStep[maxStep - 1].best;
      let diag = '';
      if (maxStep === 4) {
        if (B === 1) diag = '贪心搜索 (B=1) 踩坑！第 3 步被局部高频 "Jane is going" 吸引，提前剪掉了更好的 "visiting/visits"，最终得到啰嗦劣译！';
        else if (alpha < 0.25 && B >= 3) diag = '警告！α 接近 0（无长度归一化）导致仅 2 词的残句 "In September." 凭较少负项作弊夺冠！调高 α ≈ 0.7 立即修复！';
        else diag = `B=${B}, α=${alpha.toFixed(1)} 完美胜出："${winner.txt}"（归一化得分 ${normScore(winner, alpha).toFixed(2)}），既避开贪心陷阱又排除超短残句！`;
      } else {
        diag = `第 ${maxStep} 步：保留前 B=${B} 条高分前缀，剪除低分分支；向右拖动展开步数至 4 观察最终句级选择。`;
      }
      if (capEl) capEl.textContent = diag;

      setMetrics('a1-metrics', [
        ['当前最高分译文', winner.txt.split(' (')[0], winner.id === 's4_go' || winner.id === 's4_short' ? 'red' : 'green'],
        ['归一化目标得分', normScore(winner, alpha).toFixed(3), 'blue'],
        ['原始对数和 ΣlogP', winner.lp.toFixed(2), ''],
        ['每步解码器副本数', `${B} 份（评估 ${B}×10k 候选）`, 'amber']
      ]);
    }

    [bEl, alEl, stEl].forEach(el => el.addEventListener('input', draw));
    draw();
  })();

  // ==================== LAB 2: 集束搜索误差分析诊断台 ====================
  (() => {
    const CASES = [
      { name: '案例 #1 (原书例)', ps: -22.3, ph: -23.0 }, // P(y*) > P(ŷ) -> B
      { name: '案例 #2 (长句漏译)', ps: -25.5, ph: -21.0 }, // R
      { name: '案例 #3 (专名误翻)', ps: -24.0, ph: -20.5 }, // R
      { name: '案例 #4 (时态反转)', ps: -21.0, ph: -22.5 }, // B
      { name: '案例 #5 (冠词冗余)', ps: -23.5, ph: -21.5 }  // R
    ];

    const caseEl = document.getElementById('a2-case');
    const psEl = document.getElementById('a2-ps'), psV = document.getElementById('a2-ps-v');
    const phEl = document.getElementById('a2-ph'), phV = document.getElementById('a2-ph-v');
    const capEl = document.getElementById('a2-cap');
    const canvas = document.getElementById('cv-berr');
    if (!canvas) return;

    function syncSliders() {
      const c = CASES[+caseEl.value];
      psEl.value = String(c.ps);
      phEl.value = String(c.ph);
      draw();
    }

    function draw() {
      const idx = +caseEl.value;
      CASES[idx].ps = +psEl.value;
      CASES[idx].ph = +phEl.value;
      psV.textContent = CASES[idx].ps.toFixed(1);
      phV.textContent = CASES[idx].ph.toFixed(1);

      let cntB = 0, cntR = 0;
      CASES.forEach(c => { if (c.ps > c.ph) cntB++; else cntR++; });

      const { ctx, w, h } = prepCanvas(canvas);

      // Left: 5-row Dev-set attribution table
      const tx = 20, ty = 18, tw = 472, th = 258;
      rrect(ctx, tx, ty, tw, th, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '开发集误译误差归因表（选中行可用滑块调校得分）', tx + tw / 2, 38, { size: 12, weight: 800, align: 'center' });

      // Header
      ctx.fillStyle = '#f3efe6'; ctx.fillRect(tx + 12, 54, tw - 24, 24);
      txt(ctx, '误译样本', tx + 22, 66, { size: 11, weight: 700, fill: C.ink2 });
      txt(ctx, 'log P(y*|x)', tx + 206, 66, { size: 11, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
      txt(ctx, 'log P(ŷ|x)', tx + 294, 66, { size: 11, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });
      txt(ctx, '归因判定', tx + 402, 66, { size: 11, weight: 700, fill: C.ink2, align: 'center' });

      CASES.forEach((c, i) => {
        const y = 96 + i * 34;
        const isSel = i === idx;
        const isB = c.ps > c.ph;
        if (isSel) {
          rrect(ctx, tx + 12, y - 14, tw - 24, 28, 5);
          ctx.fillStyle = C.blueSoft; ctx.fill();
        }
        txt(ctx, c.name, tx + 22, y, { size: 11.5, weight: isSel ? 800 : 500, fill: isSel ? C.blue : C.ink });
        txt(ctx, c.ps.toFixed(1), tx + 206, y, { size: 11.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
        txt(ctx, c.ph.toFixed(1), tx + 294, y, { size: 11.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });
        txt(ctx, isB ? 'B · 集束搜索' : 'R · RNN 模型', tx + 402, y, {
          size: 11.5, font: F_MONO, weight: 800, fill: isB ? C.purple : C.red, align: 'center'
        });
      });

      // Right: Aggregate attribution bar & recommendation
      const rx = 510, ry = 18, rw = 230, rh = 258;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '全局误差占比统计', rx + rw / 2, 40, { size: 12.5, weight: 800, align: 'center' });

      const pctB = (cntB / CASES.length) * 100;
      const pctR = (cntR / CASES.length) * 100;
      // Bars
      [[ 'B (Beam)', pctB, C.purple, 0 ], [ 'R (RNN)', pctR, C.red, 1 ]].forEach(([lbl, pct, col, i]) => {
        const bx = rx + 36 + i * 96;
        const bh = Math.max(8, (pct / 100) * 112);
        rrect(ctx, bx, 184 - bh, 58, bh, 6);
        ctx.fillStyle = col; ctx.fill();
        txt(ctx, `${pct.toFixed(0)}%`, bx + 29, 172 - bh, { size: 13, font: F_MONO, weight: 800, fill: col, align: 'center' });
        txt(ctx, lbl, bx + 29, 200, { size: 11, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
      });

      rrect(ctx, rx + 14, 218, rw - 28, 46, 8);
      const fixB = cntB > cntR;
      ctx.fillStyle = fixB ? 'rgba(124,58,237,0.12)' : C.redSoft; ctx.fill();
      txt(ctx, fixB ? '优先动作：增大束宽 B！' : '优先动作：改进 RNN 模型！', rx + rw / 2, 234, {
        size: 11.5, weight: 800, fill: fixB ? C.purple : C.red, align: 'center'
      });
      txt(ctx, fixB ? '搜索瓶颈占主导' : '增大 B 对 R 类错无效', rx + rw / 2, 253, {
        size: 10.5, fill: C.ink2, align: 'center'
      });

      const cur = CASES[idx];
      if (capEl) capEl.textContent = cur.ps > cur.ph
        ? `【${cur.name}】P(y*|x) > P(ŷ|x)：RNN 已经知道人工好译文更优，是 Beam Search 没找到 → 记作 B！`
        : `【${cur.name}】P(y*|x) ≤ P(ŷ|x)：RNN 竟然给糟糕的 ŷ 打了更高分 → 记作 R，增大束宽 B 也救不了！`;

      setMetrics('a2-metrics', [
        ['当前样本归因', cur.ps > cur.ph ? 'B (Beam Search)' : 'R (RNN 模型)', cur.ps > cur.ph ? 'blue' : 'red'],
        ['Beam Search 占比', `${cntB}/5 (${pctB.toFixed(0)}%)`, 'amber'],
        ['RNN 模型出错占比', `${cntR}/5 (${pctR.toFixed(0)}%)`, 'red'],
        ['工程决策建议', fixB ? '提高集束宽 B' : '加数据 / 换 Attention', 'green']
      ]);
    }

    caseEl.addEventListener('change', syncSliders);
    [psEl, phEl].forEach(el => el.addEventListener('input', draw));
    syncSliders();
  })();

  // ==================== LAB 3: 活 BLEU 得分计算实验室 ====================
  (() => {
    const REFS = [
      ['the', 'cat', 'is', 'on', 'the', 'mat'],
      ['there', 'is', 'a', 'cat', 'on', 'the', 'mat']
    ];
    const inEl = document.getElementById('a3-input');
    const b1 = document.getElementById('a3-p1');
    const b2 = document.getElementById('a3-p2');
    const b3 = document.getElementById('a3-p3');
    const b4 = document.getElementById('a3-p4');
    const capEl = document.getElementById('a3-cap');
    const canvas = document.getElementById('cv-bleu');
    if (!canvas) return;

    function ngrams(toks, n) {
      const map = new Map();
      for (let i = 0; i <= toks.length - n; i++) {
        const key = toks.slice(i, i + n).join(' ');
        map.set(key, (map.get(key) || 0) + 1);
      }
      return map;
    }

    function clippedPrec(toks, n) {
      const mt = ngrams(toks, n);
      const refMaps = REFS.map(r => ngrams(r, n));
      let clipSum = 0, total = 0;
      const rows = [];
      for (const [k, cnt] of mt.entries()) {
        const maxRef = Math.max(...refMaps.map(rm => rm.get(k) || 0));
        const clip = Math.min(cnt, maxRef);
        clipSum += clip;
        total += cnt;
        rows.push({ gram: k, cnt, maxRef, clip });
      }
      return { p: total > 0 ? clipSum / total : 0, clipSum, total, rows };
    }

    function draw() {
      const raw = (inEl.value || '').trim().toLowerCase().replace(/[^a-z0-9\s]/g, '');
      const toks = raw ? raw.split(/\s+/) : [];
      const u1 = clippedPrec(toks, 1);
      const u2 = clippedPrec(toks, 2);

      // Closest ref length (6 or 7)
      const cLen = toks.length;
      const rLen = Math.abs(cLen - 6) <= Math.abs(cLen - 7) ? 6 : 7;
      const bp = cLen === 0 ? 0 : cLen > rLen ? 1.0 : Math.exp(1 - rLen / cLen);
      const bleu2 = (u1.p > 0 && u2.p > 0) ? bp * Math.exp(0.5 * (Math.log(u1.p) + Math.log(u2.p))) : 0;

      const { ctx, w, h } = prepCanvas(canvas);
      txt(ctx, '参考 1: "The cat is on the mat" (6词)  |  参考 2: "There is a cat on the mat" (7词)', w / 2, 20, {
        size: 11.5, font: F_MONO, weight: 700, fill: C.ink2, align: 'center'
      });

      // Left table: Unigrams or Bigrams breakdown
      const showBigram = u2.rows.length > 0;
      const active = showBigram ? u2 : u1;
      const lx = 20, ly = 38, lw = 436, lh = 254;
      rrect(ctx, lx, ly, lw, lh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, showBigram ? `二元词组 (Bigram) 截断精确度拆解：p₂ = ${u2.clipSum} / ${u2.total}` : `一元词 (Unigram) 截断精确度拆解：p₁ = ${u1.clipSum} / ${u1.total}`, lx + lw / 2, 58, {
        size: 12, weight: 800, fill: C.blue, align: 'center'
      });

      ctx.fillStyle = '#f3efe6'; ctx.fillRect(lx + 12, 74, lw - 24, 22);
      txt(ctx, showBigram ? 'Bigram 词组' : 'Unigram 单词', lx + 20, 85, { size: 11, weight: 700, fill: C.ink2 });
      txt(ctx, '译文次数', lx + 210, 85, { size: 11, weight: 700, fill: C.ink2, align: 'center' });
      txt(ctx, '参考上限', lx + 292, 85, { size: 11, weight: 700, fill: C.ink2, align: 'center' });
      txt(ctx, 'Count_clip', lx + 378, 85, { size: 11, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });

      active.rows.slice(0, 7).forEach((r, i) => {
        const y = 112 + i * 24;
        const clipped = r.cnt > r.maxRef;
        txt(ctx, `"${r.gram}"`, lx + 20, y, { size: 11, font: F_MONO, weight: 600, fill: C.ink });
        txt(ctx, String(r.cnt), lx + 210, y, { size: 11.5, font: F_MONO, fill: C.ink2, align: 'center' });
        txt(ctx, String(r.maxRef), lx + 292, y, { size: 11.5, font: F_MONO, fill: C.soft, align: 'center' });
        txt(ctx, clipped ? `${r.clip} (截断!)` : String(r.clip), lx + 378, y, {
          size: 11.5, font: F_MONO, weight: 800, fill: r.clip === 0 ? C.red : clipped ? C.amberDark : C.greenDark, align: 'center'
        });
      });

      // Right: Score Summary & Brevity Penalty
      const rx = 474, ry = 38, rw = 266, rh = 254;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, 'BLEU-2 综合评分面板', rx + rw / 2, 60, { size: 13, weight: 800, align: 'center' });
      txt(ctx, bleu2.toFixed(3), rx + rw / 2, 104, {
        size: 34, font: F_MONO, weight: 800,
        fill: bleu2 >= 0.7 ? C.greenDark : bleu2 >= 0.3 ? C.amberDark : C.red, align: 'center'
      });

      const items = [
        ['一元截断 p₁', `${u1.clipSum}/${u1.total} = ${u1.p.toFixed(3)}`, C.blue],
        ['二元截断 p₂', `${u2.clipSum}/${u2.total} = ${u2.p.toFixed(3)}`, C.blue],
        ['译文/参考长度', `${cLen} 词 / ${rLen} 词`, C.ink2],
        ['简短惩罚 BP', bp.toFixed(3) + (bp < 0.99 ? ' (惩罚!)' : ' (无罚)'), bp < 0.99 ? C.red : C.greenDark]
      ];
      items.forEach(([k, v, col], i) => {
        const y = 152 + i * 28;
        txt(ctx, k, rx + 18, y, { size: 11.5, font: F_MONO, fill: C.ink2 });
        txt(ctx, v, rx + rw - 18, y, { size: 11.5, font: F_MONO, weight: 800, fill: col, align: 'right' });
      });

      txt(ctx, 'BLEU-2 = BP × √(p₁ · p₂)', rx + rw / 2, 272, { size: 11, font: F_MONO, weight: 700, fill: C.soft, align: 'center' });

      if (capEl) capEl.textContent = cLen > 0 && cLen < 4
        ? `译文仅 ${cLen} 词！尽管 p₁=${u1.p.toFixed(2)}, p₂=${u2.p.toFixed(2)} 极高，但简短惩罚 BP = ${bp.toFixed(3)} 狠狠压低了总分，堵死了“只说两词骗高分”的漏洞！`
        : `p₁ = ${u1.clipSum}/${u1.total} (${u1.p.toFixed(3)})，p₂ = ${u2.clipSum}/${u2.total} (${u2.p.toFixed(3)})，简短惩罚 BP = ${bp.toFixed(3)}，综合 BLEU-2 = ${bleu2.toFixed(3)}。`;

      setMetrics('a3-metrics', [
        ['一元截断精确度 p₁', `${u1.clipSum}/${u1.total} (${u1.p.toFixed(3)})`, 'blue'],
        ['二元截断精确度 p₂', `${u2.clipSum}/${u2.total} (${u2.p.toFixed(3)})`, 'blue'],
        ['简短惩罚因子 BP', bp.toFixed(3), bp < 0.99 ? 'red' : 'green'],
        ['综合 BLEU-2', bleu2.toFixed(3), bleu2 >= 0.7 ? 'green' : 'amber']
      ]);
    }

    inEl.addEventListener('input', draw);
    b1.addEventListener('click', () => { inEl.value = 'the the the the the the the'; draw(); });
    b2.addEventListener('click', () => { inEl.value = 'The cat the cat on the mat'; draw(); });
    b3.addEventListener('click', () => { inEl.value = 'The cat'; draw(); });
    b4.addEventListener('click', () => { inEl.value = 'The cat is on the mat'; draw(); });
    draw();
  })();

  // ==================== LAB 4: Attention 注意力对齐热力图 ====================
  (() => {
    const TASKS = {
      mt: {
        title: '法→英机器翻译注意力对齐',
        src: ['Jane', 'visite', "l'Afrique", 'en', 'septembre'],
        tgt: ['Jane', 'visits', 'Africa', 'in', 'September'],
        // Each row sums strictly to 1.00
        alpha: [
          [0.86, 0.08, 0.03, 0.02, 0.01],
          [0.09, 0.80, 0.07, 0.02, 0.02],
          [0.02, 0.08, 0.82, 0.05, 0.03],
          [0.01, 0.02, 0.07, 0.81, 0.09],
          [0.01, 0.02, 0.03, 0.08, 0.86]
        ],
        note: '每生成一个英文词 y<t>，解码器通过 Softmax 注意力 α<t,t\'> 自动对准对应的法语源词（对角高亮），无需把整句硬塞进单一向量！'
      },
      date: {
        title: '日期标准化（非单调跨序跳跃对齐！）',
        src: ['July', '20th', ',', '1969'],
        tgt: ['1969', '-', '07', '-', '20'],
        alpha: [
          [0.02, 0.03, 0.02, 0.93], // 1969 jumps straight to end of source!
          [0.10, 0.15, 0.55, 0.20], // separator
          [0.89, 0.05, 0.03, 0.03], // 07 jumps back to "July"!
          [0.15, 0.20, 0.55, 0.10], // separator
          [0.04, 0.88, 0.05, 0.03]  // 20 aligns with "20th"!
        ],
        note: '震撼的跨序对齐！生成标准日期 "1969-07-20" 时，第 1 步注意力直接跳到句尾 "1969"（α=0.93），第 3 步回跳句首 "July"（α=0.89）！'
      }
    };

    const taskEl = document.getElementById('a4-task');
    const tabsEl = document.getElementById('a4-t-tabs');
    const capEl = document.getElementById('a4-cap');
    const canvas = document.getElementById('cv-attn');
    if (!canvas) return;

    let curT = 0;
    let heatBox = { x: 96, y: 66, cw: 46, ch: 40, rows: 5, cols: 5 };

    function renderTabs() {
      const T = TASKS[taskEl.value];
      if (curT >= T.tgt.length) curT = 0;
      tabsEl.innerHTML = T.tgt.map((w, i) =>
        `<button type="button" class="lab-tab ${i === curT ? 'active' : ''}" data-i="${i}">t=${i + 1}: ${w}</button>`
      ).join('');
      tabsEl.querySelectorAll('button').forEach(b => {
        b.addEventListener('click', () => { curT = +b.dataset.i; renderTabs(); draw(); });
      });
    }

    function draw() {
      const T = TASKS[taskEl.value];
      const nS = T.src.length, nT = T.tgt.length;
      const row = T.alpha[curT];

      const { ctx, w, h } = prepCanvas(canvas);

      // Left: Attention Alignment Heatmap (clickable rows!)
      const cw = Math.floor(236 / nS), ch = Math.floor(204 / nT);
      const hx = 104, hy = 66;
      heatBox = { x: hx, y: hy, cw, ch, rows: nT, cols: nS };

      txt(ctx, `${T.title}（点击任意行切换 t）`, hx + (nS * cw) / 2, 22, { size: 12.5, weight: 800, align: 'center' });
      T.src.forEach((sw, j) => {
        txt(ctx, sw, hx + j * cw + cw / 2, hy - 14, { size: 10.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
      });
      T.tgt.forEach((tw, i) => {
        const isSel = i === curT;
        txt(ctx, tw, hx - 10, hy + i * ch + ch / 2, {
          size: 11, font: F_MONO, weight: isSel ? 800 : 600,
          fill: isSel ? C.amberDark : C.ink2, align: 'right'
        });
        for (let j = 0; j < nS; j++) {
          const a = T.alpha[i][j];
          const x = hx + j * cw, y = hy + i * ch;
          ctx.fillStyle = `rgba(29, 78, 216, ${(0.05 + a * 0.86).toFixed(2)})`;
          ctx.fillRect(x, y, cw, ch);
          ctx.strokeStyle = isSel ? C.amberDark : C.border;
          ctx.lineWidth = isSel ? 2 : 0.8;
          ctx.strokeRect(x, y, cw, ch);
          txt(ctx, a.toFixed(2), x + cw / 2, y + ch / 2, {
            size: 10.5, font: F_MONO, weight: a > 0.5 ? 800 : 500,
            fill: a > 0.5 ? '#ffffff' : C.ink, align: 'center'
          });
        }
      });
      // Highlight active row outer box
      ctx.strokeStyle = C.amberDark; ctx.lineWidth = 2.6;
      ctx.strokeRect(hx, hy + curT * ch, nS * cw, ch);
      txt(ctx, `当前行权重和 Σ α = ${row.reduce((a, b) => a + b, 0).toFixed(2)}`, hx + (nS * cw) / 2, hy + nT * ch + 18, {
        size: 11, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center'
      });

      // Right Top: Current step t attention bar chart for c<t>
      const rx = 382, ry = 18, rw = 356, rh = 148;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `第 t=${curT + 1} 步生成 "${T.tgt[curT]}" 的上下文 c<${curT + 1}> = Σ α · a<t'>`, rx + rw / 2, ry + 18, {
        size: 11.5, font: F_MONO, weight: 800, fill: C.amberDark, align: 'center'
      });

      const barStep = (rw - 36) / nS;
      row.forEach((a, j) => {
        const bx = rx + 22 + j * barStep;
        const bw = Math.min(44, barStep - 12);
        const bh = Math.max(4, a * 72);
        rrect(ctx, bx + (barStep - bw) / 2 - 4, ry + 114 - bh, bw, bh, 4);
        ctx.fillStyle = a > 0.4 ? C.blue : 'rgba(29,78,216,0.32)'; ctx.fill();
        txt(ctx, `${(a * 100).toFixed(0)}%`, bx + barStep / 2 - 4, ry + 104 - bh, { size: 10, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
        txt(ctx, T.src[j], bx + barStep / 2 - 4, ry + 128, { size: 10, font: F_MONO, weight: 600, fill: C.ink2, align: 'center' });
      });

      // Right Bottom: BLEU vs Sentence Length curve (Plain Seq2Seq vs Attention)
      const by = 178, bh = 130;
      rrect(ctx, rx, by, rw, bh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '原书 §3.7 核心动机：句长 vs BLEU 得分对比', rx + rw / 2, by + 16, { size: 11.5, weight: 800, align: 'center' });

      const gx0 = rx + 36, gx1 = rx + rw - 16, gy0 = by + 32, gy1 = by + bh - 24;
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx0, gy1); ctx.lineTo(gx1, gy1); ctx.stroke();

      // Plain Seq2Seq (red drops sharply after 30 words)
      ctx.strokeStyle = C.red; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let len = 5; len <= 65; len += 3) {
        const bleu = 0.25 + 0.55 * Math.exp(-Math.pow((len - 18) / 22, 2)) - Math.max(0, len - 28) * 0.012;
        const px = gx0 + ((len - 5) / 60) * (gx1 - gx0);
        const py = gy1 - Math.max(0.08, Math.min(0.95, bleu)) * (gy1 - gy0);
        if (len === 5) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Attention model (green stays high even at 60 words!)
      ctx.strokeStyle = C.greenDark; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let len = 5; len <= 65; len += 3) {
        const bleu = 0.80 - 0.38 * Math.exp(-len / 8);
        const px = gx0 + ((len - 5) / 60) * (gx1 - gx0);
        const py = gy1 - Math.max(0.1, Math.min(0.95, bleu)) * (gy1 - gy0);
        if (len === 5) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      txt(ctx, '— Attention（长句稳健）', gx0 + 10, gy0 + 10, { size: 10, weight: 700, fill: C.greenDark });
      txt(ctx, '— 普通 Seq2Seq（>30词暴跌）', gx0 + 150, gy0 + 10, { size: 10, weight: 700, fill: C.red });
      txt(ctx, '句子长度 (5 → 65 词)', (gx0 + gx1) / 2, gy1 + 14, { size: 10, fill: C.soft, align: 'center' });

      const bestJ = row.indexOf(Math.max(...row));
      if (capEl) capEl.textContent = T.note;

      setMetrics('a4-metrics', [
        ['当前生成目标词', `y<${curT + 1}> = "${T.tgt[curT]}"`, 'amber'],
        ['最聚焦源词', `a<${bestJ + 1}> = "${T.src[bestJ]}"`, 'blue'],
        ['峰值注意力权重 α', `${(row[bestJ] * 100).toFixed(0)}%`, 'green'],
        ['总权重规模 T_x×T_y', `${nS} × ${nT} = ${nS * nT} (平方级)`, '']
      ]);
    }

    canvas.addEventListener('click', ev => {
      const pt = getCanvasPos(canvas, ev);
      const r = Math.floor((pt.y - heatBox.y) / heatBox.ch);
      if (pt.x >= heatBox.x && pt.x <= heatBox.x + heatBox.cols * heatBox.cw && r >= 0 && r < heatBox.rows) {
        curT = r; renderTabs(); draw();
      }
    });
    taskEl.addEventListener('change', () => { curT = 0; renderTabs(); draw(); });
    renderTabs();
    draw();
  })();

  // ==================== LAB 5: CTC 折叠解码 & 触发词连续 1 时间轴 ====================
  (() => {
    const ctcEl = document.getElementById('a5-ctc');
    const c1 = document.getElementById('a5-c1');
    const c2 = document.getElementById('a5-c2');
    const c3 = document.getElementById('a5-c3');
    const bEl = document.getElementById('a5-burst'), bV = document.getElementById('a5-burst-v');
    const capEl = document.getElementById('a5-cap');
    const canvas = document.getElementById('cv-speech');
    if (!canvas) return;

    function ctcDecode(raw) {
      let step1 = '';
      for (let i = 0; i < raw.length; i++) {
        if (i === 0 || raw[i] !== raw[i - 1]) step1 += raw[i];
      }
      const step2 = step1.replace(/_/g, '');
      return { step1, step2 };
    }

    function draw() {
      const raw = ctcEl.value || '';
      const burst = +bEl.value;
      bV.textContent = burst;
      const { step1, step2 } = ctcDecode(raw);

      const { ctx, w, h } = prepCanvas(canvas);

      // Top panel: CTC 2-step collapse visual
      rrect(ctx, 20, 14, w - 40, 114, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '语音识别 CTC 折叠解码器（_ 代表特殊空白符，空格代表单词间隔）', w / 2, 32, { size: 12, weight: 800, fill: C.blue, align: 'center' });

      const stages = [
        { x: 34, w: 226, lbl: `原始帧 (${raw.length} 步)`, val: raw || '(空)', col: C.ink2, bg: '#f8f6f1' },
        { x: 288, w: 214, lbl: '① 合并相邻重复', val: step1 || '(空)', col: C.amberDark, bg: C.amberSoft },
        { x: 530, w: 196, lbl: '② 删除空白符 _', val: `"${step2}"`, col: C.greenDark, bg: C.greenSoft }
      ];
      stages.forEach((st, i) => {
        rrect(ctx, st.x, 48, st.w, 66, 8);
        ctx.fillStyle = st.bg; ctx.fill(); ctx.strokeStyle = st.col; ctx.lineWidth = 1.5; ctx.stroke();
        txt(ctx, st.lbl, st.x + st.w / 2, 64, { size: 11, weight: 700, fill: st.col, align: 'center' });
        txt(ctx, st.val.slice(0, 24), st.x + st.w / 2, 92, { size: 13.5, font: F_MONO, weight: 800, fill: C.ink, align: 'center' });
        if (i < 2) txt(ctx, '▶', st.x + st.w + 14, 81, { size: 14, fill: C.soft, align: 'center' });
      });

      // Bottom panel: Trigger Word Detection spectrogram & label timeline
      const by = 142, bh = 148;
      rrect(ctx, 20, by, w - 40, bh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '触发词检测（Trigger Word Detection）：在说完 "Alexa" 后连续标 1 缓解类别不平衡', w / 2, by + 18, {
        size: 12, weight: 800, fill: C.ink, align: 'center'
      });

      const N = 48;
      const wakeEnds = [13, 33]; // Two utterances of "Alexa" ending at frame 13 and 33
      const sx = 42, sw = w - 84, fw = sw / N;

      // Stylized spectrogram energy bars
      for (let i = 0; i < N; i++) {
        const inWake = (i >= 8 && i <= 13) || (i >= 28 && i <= 33);
        const energy = inWake ? (22 + ((i * 17) % 16)) : (5 + ((i * 11) % 8));
        ctx.fillStyle = inWake ? 'rgba(29, 78, 216, 0.55)' : 'rgba(148, 163, 184, 0.35)';
        ctx.fillRect(sx + i * fw + 1, by + 76 - energy, fw - 2, energy);
      }
      txt(ctx, '"Alexa" #1', sx + 10.5 * fw, by + 38, { size: 10.5, font: F_MONO, weight: 800, fill: C.blue, align: 'center' });
      txt(ctx, '"Alexa" #2', sx + 30.5 * fw, by + 38, { size: 10.5, font: F_MONO, weight: 800, fill: C.blue, align: 'center' });

      // Binary labels y<t> row
      let ones = 0;
      for (let i = 0; i < N; i++) {
        const isOne = wakeEnds.some(e => i > e && i <= e + burst);
        if (isOne) ones++;
        const x = sx + i * fw;
        ctx.fillStyle = isOne ? C.greenSoft : '#f8f6f1';
        ctx.fillRect(x, by + 90, fw - 1, 26);
        ctx.strokeStyle = isOne ? C.greenDark : C.border; ctx.lineWidth = isOne ? 1.5 : 0.7;
        ctx.strokeRect(x, by + 90, fw - 1, 26);
        txt(ctx, isOne ? '1' : '0', x + fw / 2, by + 103, {
          size: 9.5, font: F_MONO, weight: isOne ? 800 : 400, fill: isOne ? C.greenDark : C.soft, align: 'center'
        });
      }
      const posPct = ((ones / N) * 100).toFixed(1);
      txt(ctx, `标签 y<t> 时间轴：正样本 1 共 ${ones}/${N} 帧（占比 ${posPct}%）· ${burst === 1 ? '⚠ 仅标单帧 1 极度不平衡！' : '✓ 连续标 1 显著改善梯度信号'}`, w / 2, by + 132, {
        size: 11, font: F_MONO, weight: 700, fill: burst === 1 ? C.red : C.greenDark, align: 'center'
      });

      if (capEl) capEl.textContent = `CTC 解码结果："${step2}"（保留空白符 _ 分隔才能拼出双字母如 ll）；触发词连续标 ${burst} 个 1 使正样本占比升至 ${posPct}%！`;

      setMetrics('a5-metrics', [
        ['CTC 最终解码结果', `"${step2}"`, 'green'],
        ['帧压缩长度', `${raw.length} 帧 → ${step2.length} 字符`, 'blue'],
        ['触发词正样本比例', `${ones}/${N} (${posPct}%)`, burst === 1 ? 'red' : 'green'],
        ['连续 1 突发宽度', `${burst} 帧`, 'amber']
      ]);
    }

    ctcEl.addEventListener('input', draw);
    bEl.addEventListener('input', draw);
    c1.addEventListener('click', () => { ctcEl.value = 'ttt_h_eee___ ___qqq__'; draw(); });
    c2.addEventListener('click', () => { ctcEl.value = 'hh_ee_ll_ll_oo'; draw(); });
    c3.addEventListener('click', () => { ctcEl.value = 'hh_ee_llll_oo'; draw(); });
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
  ['ex2', 'ex6'].forEach(id => {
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
    ex1: '提示：（1）B × |V| = 3 × 10,000；（2）4^0.5 = √4 = 2，故 −4.0 ÷ 2。',
    ex2: '提示：如果连 RNN 自己都认为劣质译文 ŷ 的概率更高，那么就算用无穷大束宽的精确搜索也会挑出 ŷ！',
    ex3: '提示：（1）单词 the 在 Ref 1 出现 2 次、Ref 2 出现 1 次，上限为 2；（2）数一下 the cat(1)、cat the(0)、cat on(1)、on the(1)、the mat(1) 之和。',
    ex4: '提示：（1）0.7×10 + 0.2×5 + 0.1×0；（2）每个输出词都要对全部 5 个源词算一次权重，共 5 × 6 个。',
    ex5: '提示：（1）10 秒 × 100 帧/秒；（2）先合并相邻重复得 h_e_l_l_o，再删去全部下划线 _。',
    ex6: '提示：排查 A（正好说反）、B（BLEU 不用于语音识别）、D（空白符 _ 与空格 ␣ 是两个不同符号）。'
  };

  const CHECKERS = {
    ex1() {
      const cand = parseNum('in-ex1-cand'), norm = parseNum('in-ex1-norm');
      if (cand === 30000 && Math.abs(norm - (-2)) < 1e-4) {
        setFb('ex1', true, '精准无误！第 2 步评估 3×10,000 = <b>30,000</b> 对候选（仅需 3 个解码器副本）；归一化得分 = −4.0 / √4 = <b>−2.0</b>！');
      } else {
        setFb('ex1', false, '请检查：3 × 10000 = 30000；4^(0.5) = 2，−4.0 / 2 = −2（别忘了负号）。');
      }
    },
    ex2() {
      if (choiceSel.ex2 === '1') {
        setFb('ex2', true, '完全正确！当 P(y*|x) ≤ P(ŷ|x) 占主导时，罪魁祸首是 <b>RNN 模型本身</b>，增大束宽 B 无法修复，应转向数据、正则化或升级 Attention 架构！');
      } else {
        setFb('ex2', false, '再核对一下误差归因逻辑：P(y*|x) < P(ŷ|x) 说明模型给错译文打了更高分。');
      }
    },
    ex3() {
      const u = parseNum('in-ex3-u'), b = parseNum('in-ex3-b');
      if (u === 2 && b === 4) {
        setFb('ex3', true, '全对！7 个 the 截断为 <b>2</b>（p₁=2/7）；6 个二元词组截断之和为 1+0+1+1+1 = <b>4</b>（p₂=4/6=2/3）！');
      } else {
        setFb('ex3', false, '可在 LAB 3 点一键预设核对：the 在单条参考句中最多出现 2 次；二元词组截断分子和为 4。');
      }
    },
    ex4() {
      const c = parseNum('in-ex4-c'), cnt = parseNum('in-ex4-cnt');
      if (Math.abs(c - 8) < 1e-4 && cnt === 30) {
        setFb('ex4', true, '计算满分！加权上下文 c<t> = 0.7×10 + 0.2×5 + 0.1×0 = <b>8</b>；5×6 = <b>30</b> 个注意力权重！');
      } else {
        setFb('ex4', false, '请检查加权和 7 + 1 + 0 = 8 以及 5 × 6 = 30。');
      }
    },
    ex5() {
      const tx = parseNum('in-ex5-tx');
      const word = (document.getElementById('in-ex5-word')?.value || '').trim().toLowerCase();
      if (tx === 1000 && word === 'hello') {
        setFb('ex5', true, '完全正确！10 秒 × 100 Hz = <b>1,000</b> 帧；<code>hh_ee_ll_ll_oo</code> 经 CTC 折叠保留了被空白符隔开的双 l，精准解出 <b>hello</b>！');
      } else {
        setFb('ex5', false, '请检查：10 × 100 = 1000；把连续重复字符合并得 h_e_l_l_o，再去掉所有下划线 _。');
      }
    },
    ex6() {
      if (choiceSel.ex6 === '2') {
        setFb('ex6', true, '🎉 终极通关！恭喜你圆满完成《Deeplearning 深度学习笔记 v5.72》全书 5 门课 16 章的全部推演与交互实验！');
      } else {
        setFb('ex6', false, '请再仔细甄别 A/B/D 中的概念陷阱，重点核对 Attention 长句优势、BLEU 适用任务与 CTC 空白符定义。');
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
