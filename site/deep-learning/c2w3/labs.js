/* c2w3/labs.js — 《超参数调试、Batch Norm 与 Softmax（§3.1–§3.11）》5 套交互实验室 + 6 道自动判题 */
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
    purpleSoft: 'rgba(124, 58, 237, 0.13)'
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

  function makeUniformRng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
  }

  function makeNormalRng(seed) {
    const u = makeUniformRng(seed);
    return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
  }

  function drawArrow(ctx, x1, y1, x2, y2, col, width = 1.8, dash = []) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const len = 7.5;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - len * Math.cos(ang - 0.42), y2 - len * Math.sin(ang - 0.42));
    ctx.lineTo(x2 - len * Math.cos(ang + 0.42), y2 - len * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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

  /* ==================== LAB 1: Grid vs Random + Coarse-to-Fine + Log-Scale Sampler ==================== */
  (() => {
    const cvG = document.getElementById('cv-grid');
    const cvR = document.getElementById('cv-rand');
    const btnResample = document.getElementById('hp-resample');
    const btnC2F = document.getElementById('hp-c2f');
    const lblC2F = document.getElementById('hp-c2f-state');

    let seed = 2025;
    let c2fOn = false;
    let randPts = [];
    let finePts = [];
    let zoomBox = null;

    // 合成验证误差曲面：x (学习率 α) 有狭窄最优谷 x* ≈ 0.62，y (Adam ε) 几乎无影响！
    const valError = (x, y) => {
      const dx = x - 0.618;
      const dy = y - 0.48;
      const primary = 0.055 + 0.42 * (1 - Math.exp(-(dx * dx) / 0.0085));
      const secondary = 0.012 * dy * dy;
      return clamp(primary + secondary, 0.05, 0.55);
    };

    const gridPts = [];
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 5; j++) {
        const x = 0.1 + i * 0.2;
        const y = 0.1 + j * 0.2;
        gridPts.push({ x, y, err: valError(x, y) });
      }
    }

    function sampleRandom() {
      const rng = makeUniformRng(seed);
      randPts = Array.from({ length: 25 }, () => {
        const x = 0.04 + rng() * 0.92;
        const y = 0.04 + rng() * 0.92;
        return { x, y, err: valError(x, y) };
      });
      // 找到粗搜最优点并构造 Coarse-to-Fine 蓝色局部放大框
      let best = randPts[0];
      for (const p of randPts) if (p.err < best.err) best = p;
      const half = 0.135;
      const x0 = clamp(best.x - half, 0.02, 1 - 2 * half - 0.02);
      const y0 = clamp(best.y - half, 0.02, 1 - 2 * half - 0.02);
      zoomBox = { x0, y0, x1: x0 + 2 * half, y1: y0 + 2 * half };
      const rng2 = makeUniformRng(seed + 7919);
      finePts = Array.from({ length: 16 }, () => {
        const x = zoomBox.x0 + 0.015 + rng2() * (zoomBox.x1 - zoomBox.x0 - 0.03);
        const y = zoomBox.y0 + 0.015 + rng2() * (zoomBox.y1 - zoomBox.y0 - 0.03);
        return { x, y, err: valError(x, y) };
      });
    }

    function drawSearchPanel(cv, pts, isRandom) {
      const { ctx, w, h } = prepCanvas(cv);
      const pl = 42, pr = 16, pt = 54, pb = 34;
      const pw = w - pl - pr, ph = h - pt - pb;
      const sx = x => pl + x * pw;
      const sy = y => pt + (1 - y) * ph;

      // 顶部 1D α 投影条（凸显 5 点 vs 25 点覆盖率）
      const stripY = 14, stripH = 26;
      rrect(ctx, pl, stripY, pw, stripH, 5);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.stroke();

      // 顶部 1D 最优目标函数曲线（浅绿阴影）
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pl, stripY + stripH);
      for (let k = 0; k <= 80; k++) {
        const x = k / 80;
        const score = 1 - (valError(x, 0.5) - 0.05) / 0.45;
        ctx.lineTo(sx(x), stripY + stripH - clamp(score, 0, 1) * (stripH - 4));
      }
      ctx.lineTo(pl + pw, stripY + stripH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(5, 150, 105, 0.18)';
      ctx.fill();
      ctx.restore();

      // 顶部投影点
      const xVals = isRandom ? pts.map(p => p.x) : [0.1, 0.3, 0.5, 0.7, 0.9];
      xVals.forEach(xv => {
        ctx.strokeStyle = isRandom ? C.blue : C.amberDark;
        ctx.lineWidth = isRandom ? 1.5 : 2.3;
        ctx.beginPath();
        ctx.moveTo(sx(xv), stripY + 3);
        ctx.lineTo(sx(xv), stripY + stripH - 3);
        ctx.stroke();
      });
      if (isRandom && c2fOn) {
        finePts.forEach(p => {
          ctx.strokeStyle = C.purple;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx(p.x), stripY + 6);
          ctx.lineTo(sx(p.x), stripY + stripH - 2);
          ctx.stroke();
        });
      }
      txt(ctx, isRandom ? `α 试探：${c2fOn ? '25+16' : '25'} 个独立值` : 'α 试探：仅 5 个值', pl + 6, stripY + 9, {
        size: 10.5, font: F_MONO, weight: 700, fill: isRandom ? C.blue : C.amberDark
      });

      // 二维背景热图（越绿越优，表示验证误差低）
      const step = 6;
      for (let gx = 0; gx < pw; gx += step) {
        for (let gy = 0; gy < ph; gy += step) {
          const x = (gx + step / 2) / pw;
          const y = 1 - (gy + step / 2) / ph;
          const e = valError(x, y);
          const good = clamp(1 - (e - 0.055) / 0.42, 0, 1);
          ctx.fillStyle = `rgba(5, 150, 105, ${(0.04 + good * 0.32).toFixed(3)})`;
          ctx.fillRect(pl + gx, pt + gy, step, step);
        }
      }

      // 网格参考线（仅 Grid 显示虚线）
      if (!isRandom) {
        ctx.save();
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.22)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
          const v = 0.1 + i * 0.2;
          ctx.beginPath(); ctx.moveTo(sx(v), pt); ctx.lineTo(sx(v), pt + ph); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(pl, sy(v)); ctx.lineTo(pl + pw, sy(v)); ctx.stroke();
        }
        ctx.restore();
      }

      // 真实最优竖线参考
      ctx.save();
      ctx.strokeStyle = 'rgba(4, 120, 87, 0.55)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(sx(0.618), pt); ctx.lineTo(sx(0.618), pt + ph); ctx.stroke();
      ctx.restore();

      // Coarse-to-Fine 蓝色局部放大框
      if (isRandom && c2fOn && zoomBox) {
        const bx = sx(zoomBox.x0), by = sy(zoomBox.y1);
        const bw = sx(zoomBox.x1) - bx, bh = sy(zoomBox.y0) - by;
        ctx.fillStyle = 'rgba(29, 78, 216, 0.10)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 2.1;
        ctx.strokeRect(bx, by, bw, bh);
        txt(ctx, '粗到精蓝框', bx + bw / 2, Math.max(pt + 10, by - 7), {
          size: 10.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center'
        });
      }

      ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.strokeRect(pl, pt, pw, ph);

      // 找最优点
      const allPts = (isRandom && c2fOn) ? [...pts, ...finePts] : pts;
      let best = allPts[0];
      for (const p of allPts) if (p.err < best.err) best = p;

      // 绘制主采样点
      pts.forEach(p => {
        ctx.beginPath();
        ctx.arc(sx(p.x), sy(p.y), 4.2, 0, Math.PI * 2);
        ctx.fillStyle = isRandom ? C.blue : C.amber;
        ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke();
      });

      // 绘制阶段 2 精细采样点
      if (isRandom && c2fOn) {
        finePts.forEach(p => {
          ctx.beginPath();
          ctx.arc(sx(p.x), sy(p.y), 3.6, 0, Math.PI * 2);
          ctx.fillStyle = C.purple;
          ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
        });
      }

      // 高亮最优点
      ctx.beginPath();
      ctx.arc(sx(best.x), sy(best.y), 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = C.greenDark; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx(best.x), sy(best.y), 4.3, 0, Math.PI * 2);
      ctx.fillStyle = C.green; ctx.fill();

      // 轴标签
      txt(ctx, '超参 1：学习率 α（极关键）→', pl + pw / 2, h - 13, { size: 11, font: F_UI, weight: 600, fill: C.ink2, align: 'center' });
      ctx.save();
      ctx.translate(14, pt + ph / 2);
      ctx.rotate(-Math.PI / 2);
      txt(ctx, '超参 2：ε（弱影响）', 0, 0, { size: 10.5, font: F_UI, weight: 600, fill: C.soft, align: 'center' });
      ctx.restore();

      return best.err;
    }

    function renderSearch() {
      const gBest = drawSearchPanel(cvG, gridPts, false);
      const rBest = drawSearchPanel(cvR, randPts, true);
      lblC2F.textContent = c2fOn ? '模式：阶段 2 粗到精密集搜索（+16 蓝框点）' : '模式：阶段 1 全局粗搜（25 点）';
      btnC2F.textContent = c2fOn ? '关闭由粗到细放大框' : '开启由粗到细放大框 (Coarse-to-Fine)';
      setMetrics('hp-metrics', [
        ['Grid 独立 α 值', '5 个 (重复 5×)', 'amber'],
        ['Random 独立 α 值', c2fOn ? '41 个 (25+16)' : '25 个', 'blue'],
        ['Grid 最优验证误差', `${(gBest * 100).toFixed(2)}%`, 'amber'],
        ['Random 最优验证误差', `${(rBest * 100).toFixed(2)}%`, rBest <= gBest ? 'green' : 'blue']
      ]);
    }

    btnResample.addEventListener('click', () => { seed += 137; sampleRandom(); renderSearch(); });
    btnC2F.addEventListener('click', () => { c2fOn = !c2fOn; renderSearch(); });
    sampleRandom();
    renderSearch();

    /* ---- Part B: Linear vs Log-Scale Sampler ---- */
    const cvScale = document.getElementById('cv-scale');
    const slN = document.getElementById('scale-n');
    const vN = document.getElementById('scale-n-v');
    const capScale = document.getElementById('scale-cap');
    let scaleMode = 'alpha';
    let scaleSeed = 909;

    function drawScale() {
      const N = +slN.value;
      vN.textContent = N;
      const rng = makeUniformRng(scaleSeed + N * 19 + (scaleMode === 'alpha' ? 0 : 500));
      const { ctx, w, h } = prepCanvas(cvScale);

      const pl = 112, pr = 26;
      const trackW = w - pl - pr;

      if (scaleMode === 'alpha') {
        // alpha in [1e-4, 1], 4 decades: [-4,-3], [-3,-2], [-2,-1], [-1,0]
        const linVals = Array.from({ length: N }, () => 1e-4 + rng() * (1 - 1e-4));
        const logVals = Array.from({ length: N }, () => Math.pow(10, -4 * rng()));
        const linCounts = [0, 0, 0, 0], logCounts = [0, 0, 0, 0];
        const bucketIdx = v => clamp(Math.floor(Math.log10(v)) + 4, 0, 3);
        linVals.forEach(v => linCounts[bucketIdx(v)]++);
        logVals.forEach(v => logCounts[bucketIdx(v)]++);

        const ticks = ['10⁻⁴', '10⁻³', '10⁻²', '10⁻¹', '1'];
        const drawTrack = (yTop, label, vals, counts, col, warnLast) => {
          const trackH = 66;
          txt(ctx, label, 14, yTop + trackH / 2 - 8, { size: 12.5, weight: 700, fill: col });
          txt(ctx, warnLast ? '均匀撒在 [10⁻⁴, 1]' : 'r∈[-4,0], α=10^r', 14, yTop + trackH / 2 + 12, { size: 10.5, font: F_MONO, fill: C.soft });

          for (let b = 0; b < 4; b++) {
            const bx = pl + (b / 4) * trackW;
            const bw = trackW / 4;
            const pct = (counts[b] / N) * 100;
            const isWaste = warnLast && b === 3;
            rrect(ctx, bx + 2, yTop, bw - 4, trackH, 6);
            ctx.fillStyle = isWaste ? C.redSoft : '#ffffff';
            ctx.fill();
            ctx.strokeStyle = isWaste ? C.red : C.border;
            ctx.lineWidth = isWaste ? 1.7 : 1;
            ctx.stroke();

            // 百分比小柱
            const barH = clamp((pct / 100) * (trackH - 24), 2, trackH - 24);
            ctx.fillStyle = isWaste ? 'rgba(220,38,38,0.22)' : 'rgba(29,78,216,0.14)';
            ctx.fillRect(bx + 6, yTop + trackH - 4 - barH, bw - 12, barH);

            txt(ctx, `${counts[b]} 点 (${pct.toFixed(0)}%)`, bx + bw / 2, yTop + 14, {
              size: 11, font: F_MONO, weight: 700, fill: isWaste ? C.red : (counts[b] === 0 ? C.soft : col), align: 'center'
            });
          }
          // 散点落在对数刻度轴上
          vals.forEach((v, idx) => {
            const frac = clamp((Math.log10(v) + 4) / 4, 0, 1);
            const px = pl + frac * trackW;
            const py = yTop + 34 + ((idx * 37) % 24);
            ctx.beginPath();
            ctx.arc(px, py, 2.7, 0, Math.PI * 2);
            ctx.fillStyle = warnLast && v >= 0.1 ? C.red : col;
            ctx.fill();
          });
        };

        drawTrack(24, '① 线性采样', linVals, linCounts, C.red, true);
        drawTrack(132, '② 对数采样', logVals, logCounts, C.blue, false);

        // 刻度轴标注
        ticks.forEach((t, i) => {
          const x = pl + (i / 4) * trackW;
          txt(ctx, t, x, 224, { size: 11.5, font: F_MONO, weight: 700, fill: C.ink2, align: 'center' });
        });
        txt(ctx, '← 对数标尺横轴（每格跨越 10 倍数量级）→', pl + trackW / 2, 240, { size: 10.5, fill: C.soft, align: 'center' });

        capScale.textContent = `实测 ${N} 个样本：线性采样把 ${((linCounts[3] / N) * 100).toFixed(1)}% 扎堆在 [0.1, 1]，而 [10⁻⁴, 10⁻²] 几乎无人问津；对数采样 10^r 均匀覆盖全部 4 个数量级！`;
        setMetrics('scale-metrics', [
          ['线性采样落在 [0.1, 1]', `${((linCounts[3] / N) * 100).toFixed(1)}% (严重浪费)`, 'red'],
          ['线性采样落在 [10⁻⁴, 10⁻²]', `${(((linCounts[0] + linCounts[1]) / N) * 100).toFixed(1)}%`, 'amber'],
          ['对数采样各格占比', `${Math.round(logCounts[0]/N*100)}% / ${Math.round(logCounts[1]/N*100)}% / ${Math.round(logCounts[2]/N*100)}% / ${Math.round(logCounts[3]/N*100)}%`, 'blue'],
          ['Python 核心式', 'r=-4*rand(); α=10**r', 'green']
        ]);
      } else {
        // beta in [0.9, 0.999], 2 decades of (1-beta): [0.1, 0.01] and [0.01, 0.001]
        const linVals = Array.from({ length: N }, () => 0.9 + rng() * 0.099);
        const logVals = Array.from({ length: N }, () => 1 - Math.pow(10, -3 + 2 * rng()));
        const linCounts = [0, 0], logCounts = [0, 0];
        linVals.forEach(b => linCounts[b < 0.99 ? 0 : 1]++);
        logVals.forEach(b => logCounts[b < 0.99 ? 0 : 1]++);

        const drawBetaTrack = (yTop, label, sub, vals, counts, col, warnLeft) => {
          const trackH = 66;
          txt(ctx, label, 14, yTop + trackH / 2 - 8, { size: 12.5, weight: 700, fill: col });
          txt(ctx, sub, 14, yTop + trackH / 2 + 12, { size: 10.5, font: F_MONO, fill: C.soft });

          for (let b = 0; b < 2; b++) {
            const bx = pl + (b / 2) * trackW;
            const bw = trackW / 2;
            const pct = (counts[b] / N) * 100;
            const isWaste = warnLeft && b === 0;
            rrect(ctx, bx + 3, yTop, bw - 6, trackH, 6);
            ctx.fillStyle = isWaste ? C.redSoft : '#ffffff';
            ctx.fill();
            ctx.strokeStyle = isWaste ? C.red : C.border;
            ctx.lineWidth = isWaste ? 1.7 : 1;
            ctx.stroke();

            txt(ctx, `${counts[b]} 点 (${pct.toFixed(0)}%) · ${b === 0 ? '窗口 10~100 步' : '窗口 100~1000 步'}`, bx + bw / 2, yTop + 14, {
              size: 11, font: F_MONO, weight: 700, fill: isWaste ? C.red : col, align: 'center'
            });
          }
          vals.forEach((beta, idx) => {
            // map 1-beta from 10^-1 (left) to 10^-3 (right)
            const log1m = Math.log10(Math.max(1e-4, 1 - beta)); // -1 to -3
            const frac = clamp((-1 - log1m) / 2, 0, 1);
            const px = pl + frac * trackW;
            const py = yTop + 34 + ((idx * 31) % 24);
            ctx.beginPath();
            ctx.arc(px, py, 2.7, 0, Math.PI * 2);
            ctx.fillStyle = warnLeft && beta < 0.99 ? C.red : col;
            ctx.fill();
          });
        };

        drawBetaTrack(24, '① 线性采样', '直接均匀采 β', linVals, linCounts, C.red, true);
        drawBetaTrack(132, '② 对数采样', 'β = 1 − 10^r', logVals, logCounts, C.blue, false);

        const ticks = [
          { x: 0, t: 'β=0.9 (1-β=10⁻¹, ~10步)' },
          { x: 0.5, t: 'β=0.99 (1-β=10⁻², ~100步)' },
          { x: 1, t: 'β=0.999 (1-β=10⁻³, ~1000步)' }
        ];
        ticks.forEach(tk => {
          txt(ctx, tk.t, pl + tk.x * trackW, 224, {
            size: 10.5, font: F_MONO, weight: 700, fill: C.ink2,
            align: tk.x === 0 ? 'left' : tk.x === 1 ? 'right' : 'center'
          });
        });
        txt(ctx, '← 对 1 − β 取对数标尺：靠近 1 处有效窗口 1/(1−β) 急剧膨胀 →', pl + trackW / 2, 240, { size: 10.5, fill: C.soft, align: 'center' });

        capScale.textContent = `实测 ${N} 个样本：线性采样把 ${((linCounts[0] / N) * 100).toFixed(1)}% 浪费在 [0.9, 0.99]，极敏感的 [0.99, 0.999] 仅分得 ${((linCounts[1] / N) * 100).toFixed(1)}%；而 β = 1−10^r 实现两区间均衡覆盖！`;
        setMetrics('scale-metrics', [
          ['线性落在 [0.9, 0.99]', `${((linCounts[0] / N) * 100).toFixed(1)}% (约 91%)`, 'red'],
          ['线性落在 [0.99, 0.999]', `${((linCounts[1] / N) * 100).toFixed(1)}% (严重不足)`, 'amber'],
          ['对数采样两区间占比', `${((logCounts[0] / N) * 100).toFixed(0)}% vs ${((logCounts[1] / N) * 100).toFixed(0)}%`, 'blue'],
          ['Python 核心式', 'r∈[-3,-1]; β=1-10**r', 'green']
        ]);
      }
    }

    document.querySelectorAll('#scale-tabs .lab-tab').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('#scale-tabs .lab-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      scaleMode = btn.dataset.mode;
      drawScale();
    }));
    slN.addEventListener('input', drawScale);
    document.getElementById('scale-resample').addEventListener('click', () => { scaleSeed += 73; drawScale(); });
    drawScale();
  })();

  /* ==================== LAB 2: Batch Normalization Live Reshaper (Train vs Test EWMA) ==================== */
  (() => {
    const cv = document.getElementById('cv-bn');
    const slG = document.getElementById('bn-gamma'), slB = document.getElementById('bn-beta'), slBias = document.getElementById('bn-bias');
    const vG = document.getElementById('bn-gamma-v'), vB = document.getElementById('bn-beta-v'), vBias = document.getElementById('bn-bias-v');
    const rowNorm = document.getElementById('bn-row-znorm');
    const rowTilde = document.getElementById('bn-row-ztilde');
    const cap = document.getElementById('bn-cap');
    const btnEwma = document.getElementById('bn-ewma-step');
    const inputs = [...document.querySelectorAll('.bn-z')];
    const EPS = 1e-6;

    let mode = 'train';
    let ewmaMu = 6.50, ewmaVar = 12.25, ewmaSteps = 12;

    function getRawZ() {
      const bias = +slBias.value;
      return inputs.map(el => {
        const v = parseFloat(el.value);
        return (Number.isFinite(v) ? v : 0) + bias;
      });
    }

    function stats(arr) {
      const mu = arr.reduce((s, v) => s + v, 0) / arr.length;
      const vr = arr.reduce((s, v) => s + (v - mu) * (v - mu), 0) / arr.length;
      return { mu, vr };
    }

    function draw() {
      const gamma = +slG.value, beta = +slB.value, bias = +slBias.value;
      vG.textContent = gamma.toFixed(1);
      vB.textContent = beta.toFixed(1);
      vBias.textContent = (bias >= 0 ? '+' : '') + bias.toFixed(1);
      btnEwma.style.display = mode === 'test' ? 'inline-block' : 'none';

      const zArr = getRawZ();
      const batchSt = stats(zArr);
      const useMu = mode === 'train' ? batchSt.mu : ewmaMu;
      const useVar = mode === 'train' ? batchSt.vr : ewmaVar;
      const denom = Math.sqrt(useVar + EPS);

      const zNorm = zArr.map(z => (z - useMu) / denom);
      const zTilde = zNorm.map(zn => gamma * zn + beta);
      const tildeSt = stats(zTilde);

      rowNorm.innerHTML = `<td><strong>$z_{\\text{norm}}$</strong></td>`.replace('$z_{\\text{norm}}$', 'z_norm') +
        zNorm.map(v => `<td>${v.toFixed(2)}</td>`).join('');
      rowTilde.innerHTML = `<td><strong>z̃ = γ·z_norm + β</strong></td>` +
        zTilde.map(v => `<td>${v.toFixed(2)}</td>`).join('');

      const { ctx, w, h } = prepCanvas(cv);
      const pl = 112, pr = 24, pw = w - pl - pr;
      const XMIN = -10, XMAX = 18;
      const sx = x => pl + (clamp(x, XMIN, XMAX) - XMIN) / (XMAX - XMIN) * pw;

      // 共享纵向刻度网格
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      for (let t = -8; t <= 16; t += 4) {
        const px = sx(t);
        ctx.beginPath(); ctx.moveTo(px, 16); ctx.lineTo(px, h - 26); ctx.stroke();
        txt(ctx, String(t), px, h - 13, { size: 10.5, font: F_MONO, fill: t === 0 ? C.ink : C.soft, weight: t === 0 ? 700 : 500, align: 'center' });
      }
      // 0 基准虚线
      ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(sx(0), 14); ctx.lineTo(sx(0), h - 26); ctx.stroke(); ctx.restore();

      const drawTrack = (yBase, title, sub, pts, muDraw, sdDraw, col, fillSoft) => {
        const bellH = 54;
        txt(ctx, title, 12, yBase - 30, { size: 12, weight: 700, fill: col });
        txt(ctx, sub, 12, yBase - 12, { size: 10.2, font: F_MONO, fill: C.soft });

        // 底轴
        ctx.strokeStyle = C.border; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(pl, yBase); ctx.lineTo(pl + pw, yBase); ctx.stroke();

        // 高斯包络示意曲线
        const sd = Math.max(0.22, sdDraw);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pl, yBase);
        for (let k = 0; k <= 140; k++) {
          const x = XMIN + (XMAX - XMIN) * k / 140;
          const gVal = Math.exp(-0.5 * Math.pow((x - muDraw) / sd, 2));
          ctx.lineTo(sx(x), yBase - gVal * bellH);
        }
        ctx.lineTo(pl + pw, yBase);
        ctx.closePath();
        ctx.fillStyle = fillSoft; ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 1.9; ctx.stroke();
        ctx.restore();

        // 均值竖线
        ctx.save();
        ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.setLineDash([3, 2]);
        ctx.beginPath(); ctx.moveTo(sx(muDraw), yBase - bellH - 6); ctx.lineTo(sx(muDraw), yBase); ctx.stroke();
        ctx.restore();
        txt(ctx, `μ=${muDraw.toFixed(2)}`, clamp(sx(muDraw), pl + 28, pl + pw - 28), yBase - bellH - 12, {
          size: 10.2, font: F_MONO, weight: 700, fill: col, align: 'center'
        });

        // 6 个样本圆点
        pts.forEach((v, i) => {
          const px = sx(v);
          ctx.beginPath();
          ctx.arc(px, yBase - 8, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = col; ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
          txt(ctx, String(i + 1), px, yBase - 8, { size: 8.5, font: F_MONO, weight: 700, fill: '#fff', align: 'center' });
        });
      };

      const normSt = stats(zNorm);
      drawTrack(84, '① 原始 z + b', `μ=${batchSt.mu.toFixed(2)}, σ=${Math.sqrt(batchSt.vr).toFixed(2)}`, zArr, batchSt.mu, Math.sqrt(batchSt.vr), C.amberDark, C.amberSoft);
      drawTrack(174, '② 归一化 z_norm', mode === 'train' ? '固定 μ=0, σ=1' : '用 EWMA 统计量', zNorm, normSt.mu, Math.sqrt(normSt.vr), C.blue, C.blueSoft);
      drawTrack(262, '③ 重塑 z̃', `目标 β=${beta.toFixed(1)}, γ=${gamma.toFixed(1)}`, zTilde, tildeSt.mu, Math.sqrt(tildeSt.vr), C.greenDark, C.greenSoft);

      if (mode === 'train') {
        cap.textContent = Math.abs(bias) > 0.01
          ? `已叠加偏置 b = ${(bias >= 0 ? '+' : '') + bias.toFixed(1)}：原始均值漂移至 ${batchSt.mu.toFixed(2)}，但 z_norm 与 z̃ 丝毫未变！这就是 §3.5 中 b^[l] 完全多余的直接证明。`
          : `Train 模式：实时使用本批 6 个样本的 μ = ${useMu.toFixed(2)}, σ² = ${useVar.toFixed(2)} 归一化，再经 (γ=${gamma.toFixed(1)}, β=${beta.toFixed(1)}) 精确重塑为均值 ${tildeSt.mu.toFixed(2)}、标准差 ${Math.sqrt(tildeSt.vr).toFixed(2)}。`;
      } else {
        cap.textContent = `Test 模式（推理期）：冻结调用训练期追踪的 EWMA 统计量（μ_run=${ewmaMu.toFixed(2)}, σ²_run=${ewmaVar.toFixed(2)}，已累计 ${ewmaSteps} 批），即使单样本输入也能稳定输出 z̃！`;
      }

      setMetrics('bn-metrics', [
        [mode === 'train' ? '当前 Mini-Batch μ' : '冻结 EWMA μ_run', useMu.toFixed(3), 'amber'],
        [mode === 'train' ? '当前 Mini-Batch σ²' : '冻结 EWMA σ²_run', useVar.toFixed(3), 'amber'],
        ['输出 z̃ 实际均值', tildeSt.mu.toFixed(3), 'green'],
        ['输出 z̃ 实际方差', tildeSt.vr.toFixed(3), 'blue']
      ]);
    }

    inputs.forEach(el => el.addEventListener('input', draw));
    [slG, slB, slBias].forEach(el => el.addEventListener('input', draw));
    document.querySelectorAll('#bn-mode-tabs .lab-tab').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('#bn-mode-tabs .lab-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
      draw();
    }));
    document.getElementById('bn-identity').addEventListener('click', () => {
      const zArr = getRawZ();
      const st = mode === 'train' ? stats(zArr) : { mu: ewmaMu, vr: ewmaVar };
      slG.value = clamp(Math.sqrt(st.vr + EPS), 0.2, 4.5).toFixed(1);
      slB.value = clamp(st.mu, -5, 8).toFixed(1);
      draw();
    });
    btnEwma.addEventListener('click', () => {
      const st = stats(getRawZ());
      ewmaMu = 0.85 * ewmaMu + 0.15 * st.mu;
      ewmaVar = 0.85 * ewmaVar + 0.15 * st.vr;
      ewmaSteps++;
      draw();
    });
    document.getElementById('bn-reset').addEventListener('click', () => {
      [2.0, 4.5, 6.0, 8.5, 11.0, 13.0].forEach((v, i) => { inputs[i].value = v.toFixed(1); });
      slG.value = '1.0'; slB.value = '0.0'; slBias.value = '0.0';
      ewmaMu = 6.50; ewmaVar = 12.25; ewmaSteps = 12;
      draw();
    });
    draw();
  })();

  /* ==================== LAB 3: Covariate Shift & BN Decoupling ==================== */
  (() => {
    const cvNo = document.getElementById('cv-cs-nobn');
    const cvBn = document.getElementById('cv-cs-bn');
    const slSh = document.getElementById('cs-shift'), slSc = document.getElementById('cs-scale');
    const slBt = document.getElementById('cs-beta'), slGm = document.getElementById('cs-gamma');
    const vSh = document.getElementById('cs-shift-v'), vSc = document.getElementById('cs-scale-v');
    const vBt = document.getElementById('cs-beta-v'), vGm = document.getElementById('cs-gamma-v');

    // 生成基础双类隐层分布（均值为 0，方差约为 1，真实边界 z1 + z2 = 0）
    const g = makeNormalRng(31415);
    const basePts = [];
    for (let i = 0; i < 26; i++) {
      basePts.push({ x: 0.72 + g() * 0.45, y: 0.68 + g() * 0.45, c: 1 });
      basePts.push({ x: -0.72 + g() * 0.45, y: -0.68 + g() * 0.45, c: 0 });
    }

    function computeStats2D(pts) {
      const n = pts.length;
      const mx = pts.reduce((s, p) => s + p.x, 0) / n;
      const my = pts.reduce((s, p) => s + p.y, 0) / n;
      const vx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0) / n;
      const vy = pts.reduce((s, p) => s + (p.y - my) ** 2, 0) / n;
      return { mx, my, sx: Math.sqrt(vx + 1e-6), sy: Math.sqrt(vy + 1e-6) };
    }

    function drawScatter(cv, pts, st, boundaryOffset, titleTag, isBN) {
      const { ctx, w, h } = prepCanvas(cv);
      const pad = 34, pw = w - pad * 2, ph = h - pad * 2;
      const LIM = 5.2;
      const toX = x => pad + (clamp(x, -LIM, LIM) + LIM) / (2 * LIM) * pw;
      const toY = y => pad + (LIM - clamp(y, -LIM, LIM)) / (2 * LIM) * ph;

      // 网格与原点轴
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      for (let v = -4; v <= 4; v += 2) {
        ctx.beginPath(); ctx.moveTo(toX(v), pad); ctx.lineTo(toX(v), pad + ph); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pad, toY(v)); ctx.lineTo(pad + pw, toY(v)); ctx.stroke();
      }
      ctx.strokeStyle = C.border; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(toX(0), pad); ctx.lineTo(toX(0), pad + ph);
      ctx.moveTo(pad, toY(0)); ctx.lineTo(pad + pw, toY(0));
      ctx.stroke();

      // 原始基准椭圆（虚线，圆心 (0,0)）
      ctx.save();
      ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(toX(0), toY(0), (1.7 / (2 * LIM)) * pw, (1.7 / (2 * LIM)) * ph, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 第 3 层既有决策边界：z1 + z2 = boundaryOffset（即过 (b/2, b/2) 的斜率 -1 直线）
      const bSum = boundaryOffset;
      ctx.save();
      ctx.strokeStyle = C.greenDark; ctx.lineWidth = 2.2; ctx.setLineDash([6, 4]);
      const p1x = -LIM, p1y = bSum - p1x;
      const p2x = LIM, p2y = bSum - p2x;
      ctx.beginPath();
      ctx.moveTo(toX(p1x), toY(p1y));
      ctx.lineTo(toX(p2x), toY(p2y));
      ctx.stroke();
      ctx.restore();
      txt(ctx, '第 3 层既有决策边界', pad + 8, pad + 14, { size: 10.5, font: F_MONO, weight: 700, fill: C.greenDark });

      // 当前分布 1.7σ 椭圆
      ctx.save();
      ctx.fillStyle = isBN ? 'rgba(5, 150, 105, 0.09)' : 'rgba(220, 38, 38, 0.08)';
      ctx.strokeStyle = isBN ? C.green : C.red;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(
        toX(st.mx), toY(st.my),
        clamp((st.sx * 1.7 / (2 * LIM)) * pw, 8, pw * 0.48),
        clamp((st.sy * 1.7 / (2 * LIM)) * ph, 8, ph * 0.48),
        0, 0, Math.PI * 2
      );
      ctx.fill(); ctx.stroke();
      ctx.restore();

      // 均值偏移箭头（无 BN 明显）
      if (Math.hypot(st.mx, st.my) > 0.25) {
        drawArrow(ctx, toX(0), toY(0), toX(st.mx), toY(st.my), isBN ? C.greenDark : C.red, 2);
      }

      // 散点 + 统计正确率
      let ok = 0;
      pts.forEach(p => {
        const pred = (p.x + p.y >= bSum) ? 1 : 0;
        if (pred === p.c) ok++;
        ctx.beginPath();
        ctx.arc(toX(p.x), toY(p.y), 4.1, 0, Math.PI * 2);
        ctx.fillStyle = p.c === 1 ? C.blue : C.amber;
        ctx.fill();
        ctx.strokeStyle = pred === p.c ? '#ffffff' : C.red;
        ctx.lineWidth = pred === p.c ? 1.1 : 2.1;
        ctx.stroke();
      });

      ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.strokeRect(pad, pad, pw, ph);
      const acc = (ok / pts.length) * 100;
      txt(ctx, `${titleTag} · 准确率 ${acc.toFixed(0)}%`, pad + pw - 6, pad + ph - 12, {
        size: 11, font: F_MONO, weight: 700, fill: acc >= 85 ? C.greenDark : C.red, align: 'right'
      });
      txt(ctx, 'z₁^[2]', pad + pw - 6, toY(0) - 9, { size: 10, font: F_MONO, fill: C.soft, align: 'right' });
      txt(ctx, 'z₂^[2]', toX(0) + 6, pad + 26, { size: 10, font: F_MONO, fill: C.soft });
      return acc;
    }

    function draw() {
      const sh = +slSh.value, sc = +slSc.value, bt = +slBt.value, gm = +slGm.value;
      vSh.textContent = (sh >= 0 ? '+' : '') + sh.toFixed(1);
      vSc.textContent = sc.toFixed(1) + '×';
      vBt.textContent = (bt >= 0 ? '+' : '') + bt.toFixed(1);
      vGm.textContent = gm.toFixed(1);

      // 模拟上游权重变化：平移 + 各向异性缩放 + 轻微角度微扰
      const ang = sh * 0.06;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const shifted = basePts.map(p => ({
        x: (p.x * ca - p.y * sa) * sc + sh,
        y: (p.x * sa + p.y * ca) * (0.75 + 0.25 * sc) + sh * 0.85,
        c: p.c
      }));
      const stNo = computeStats2D(shifted);

      // BN 归一化后再按 (gamma, beta) 重塑
      const bnPts = shifted.map(p => ({
        x: gm * ((p.x - stNo.mx) / stNo.sx) + bt,
        y: gm * ((p.y - stNo.my) / stNo.sy) + bt,
        c: p.c
      }));
      const stBn = computeStats2D(bnPts);

      const accNo = drawScatter(cvNo, shifted, stNo, 0, '无 BN', false);
      // BN 后第 3 层已经适配锚定均值 (bt, bt)，边界位于 z1 + z2 = 2*bt
      const accBn = drawScatter(cvBn, bnPts, stBn, 2 * bt, '启用 BN', true);

      setMetrics('cs-metrics', [
        ['无 BN 均值漂移距离', Math.hypot(stNo.mx, stNo.my).toFixed(2), Math.hypot(stNo.mx, stNo.my) > 1.2 ? 'red' : 'amber'],
        ['无 BN 第 3 层准确率', `${accNo.toFixed(0)}%`, accNo < 75 ? 'red' : 'green'],
        ['BN 锚定后 (μ, σ)', `(${stBn.mx.toFixed(2)}, ${stBn.sx.toFixed(2)})`, 'blue'],
        ['启用 BN 第 3 层准确率', `${accBn.toFixed(0)}%`, 'green']
      ]);
    }

    [slSh, slSc, slBt, slGm].forEach(el => el.addEventListener('input', draw));
    document.getElementById('cs-drift').addEventListener('click', () => {
      slSh.value = '2.4'; slSc.value = '1.9'; draw();
    });
    document.getElementById('cs-reset').addEventListener('click', () => {
      slSh.value = '0.0'; slSc.value = '1.0'; slBt.value = '0.0'; slGm.value = '1.0'; draw();
    });
    draw();
  })();

  /* ==================== LAB 4: Softmax Multi-Class & Cross-Entropy Calculator ==================== */
  (() => {
    const cv = document.getElementById('cv-softmax');
    const sliders = [0, 1, 2, 3].map(i => document.getElementById(`sm-z${i}`));
    const outs = [0, 1, 2, 3].map(i => document.getElementById(`sm-z${i}-v`));
    const tbody = document.getElementById('sm-tbody');
    const cap = document.getElementById('sm-cap');
    const NAMES = ['类 0 · 其它', '类 1 · 猫', '类 2 · 狗', '类 3 · 小鸡'];
    let trueY = 0;

    function draw() {
      const z = sliders.map((s, i) => {
        const v = +s.value;
        outs[i].textContent = v.toFixed(1);
        return v;
      });
      const t = z.map(v => Math.exp(v));
      const sumT = t.reduce((a, b) => a + b, 0);
      const yhat = t.map(v => v / sumT);
      let argmax = 0;
      for (let i = 1; i < 4; i++) if (z[i] > z[argmax]) argmax = i;
      const yVec = [0, 1, 2, 3].map(i => (i === trueY ? 1 : 0));
      const dz = yhat.map((p, i) => p - yVec[i]);
      const loss = -Math.log(Math.max(1e-12, yhat[trueY]));

      // 填充数值实算表
      tbody.innerHTML = [0, 1, 2, 3].map(i => {
        const isY = i === trueY;
        const style = isY ? 'background:var(--green-soft);font-weight:700;' : '';
        return `<tr style="${style}">
          <td>${NAMES[i]}${isY ? ' ★' : ''}</td>
          <td>${z[i].toFixed(2)}</td>
          <td>${t[i].toFixed(t[i] >= 100 ? 1 : 3)}</td>
          <td style="color:var(--blue);font-weight:700;">${yhat[i].toFixed(3)} (${(yhat[i] * 100).toFixed(1)}%)</td>
          <td>${i === argmax ? '1' : '0'}</td>
          <td>${yVec[i]}</td>
          <td style="color:${dz[i] < 0 ? 'var(--green)' : 'var(--red)'};font-weight:700;">${dz[i] >= 0 ? '+' : ''}${dz[i].toFixed(3)}</td>
        </tr>`;
      }).join('');

      // 绘图：左半区 Softmax vs Hardmax 柱图；右半区梯度 dz = ŷ - y 双向柱图
      const { ctx, w, h } = prepCanvas(cv);
      const midX = w * 0.52;

      // 左区：概率柱图
      const lx = 46, ly = 36, lw = midX - lx - 24, lh = h - 78;
      txt(ctx, '① Softmax 概率 ŷ（实心）vs Hardmax（橙框）', lx, 18, { size: 12, weight: 700, fill: C.ink });
      [0, 0.25, 0.5, 0.75, 1.0].forEach(v => {
        const py = ly + (1 - v) * lh;
        ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(lx, py); ctx.lineTo(lx + lw, py); ctx.stroke();
        txt(ctx, v.toFixed(2), lx - 6, py, { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      });
      ctx.strokeStyle = C.border; ctx.strokeRect(lx, ly, lw, lh);

      const barGap = lw / 4;
      const bw = Math.min(48, barGap * 0.58);
      for (let i = 0; i < 4; i++) {
        const cx = lx + (i + 0.5) * barGap;
        const bh = yhat[i] * lh;
        // Softmax bar
        rrect(ctx, cx - bw / 2, ly + lh - bh, bw, Math.max(2, bh), 4);
        ctx.fillStyle = i === trueY ? C.green : C.blue;
        ctx.fill();
        // Hardmax outline
        if (i === argmax) {
          ctx.save();
          ctx.strokeStyle = C.amberDark; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
          ctx.strokeRect(cx - bw / 2 - 4, ly, bw + 8, lh);
          ctx.restore();
          txt(ctx, 'Hardmax=1', cx, ly + 11, { size: 9.5, font: F_MONO, weight: 700, fill: C.amberDark, align: 'center' });
        }
        txt(ctx, `${(yhat[i] * 100).toFixed(1)}%`, cx, ly + lh - bh - 10, { size: 10.5, font: F_MONO, weight: 700, fill: i === trueY ? C.greenDark : C.blue, align: 'center' });
        txt(ctx, NAMES[i].split(' · ')[1], cx, ly + lh + 15, { size: 11, weight: i === trueY ? 700 : 500, fill: i === trueY ? C.greenDark : C.ink2, align: 'center' });
        if (i === trueY) txt(ctx, '真实 y=1', cx, ly + lh + 30, { size: 9.5, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });
      }

      // 右区：梯度 dZ = ŷ - y
      const rx = midX + 54, ry = 36, rw = w - rx - 22, rh = h - 78;
      const zeroX = rx + rw / 2;
      txt(ctx, '② 反向传播梯度 dZ^[L] = ŷ − y', rx - 28, 18, { size: 12, weight: 700, fill: C.ink });
      ctx.strokeStyle = C.border; ctx.strokeRect(rx, ry, rw, rh);
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(zeroX, ry); ctx.lineTo(zeroX, ry + rh); ctx.stroke();
      txt(ctx, '-1.0 (抬高 z)', rx + 4, ry + rh + 14, { size: 9.5, font: F_MONO, fill: C.greenDark });
      txt(ctx, '0', zeroX, ry + rh + 14, { size: 9.5, font: F_MONO, fill: C.soft, align: 'center' });
      txt(ctx, '+1.0 (压低 z)', rx + rw - 4, ry + rh + 14, { size: 9.5, font: F_MONO, fill: C.red, align: 'right' });

      const rowH = rh / 4;
      for (let i = 0; i < 4; i++) {
        const cy = ry + (i + 0.5) * rowH;
        const val = dz[i];
        const barLen = Math.abs(val) * (rw * 0.45);
        const bx = val < 0 ? zeroX - barLen : zeroX;
        rrect(ctx, bx, cy - 12, Math.max(2, barLen), 24, 4);
        ctx.fillStyle = val < 0 ? C.green : C.red;
        ctx.fill();
        txt(ctx, NAMES[i].split(' · ')[1], rx - 8, cy, { size: 11, weight: i === trueY ? 700 : 500, fill: i === trueY ? C.greenDark : C.ink2, align: 'right' });
        txt(ctx, `${val >= 0 ? '+' : ''}${val.toFixed(3)}`, val < 0 ? bx - 5 : bx + barLen + 5, cy, {
          size: 10.5, font: F_MONO, weight: 700, fill: val < 0 ? C.greenDark : C.red, align: val < 0 ? 'right' : 'left'
        });
      }

      cap.textContent = `真实标签为「${NAMES[trueY]}」：交叉熵损失 L = −ln(${yhat[trueY].toFixed(3)}) = ${loss.toFixed(3)}；梯度更新 z ← z − α·dz 将把真实类 logit 抬高、其余三类压低。`;
      setMetrics('sm-metrics', [
        ['分母 Σt = Σe^z', sumT.toFixed(2), 'amber'],
        ['概率总和 Σŷ', yhat.reduce((a, b) => a + b, 0).toFixed(3), 'blue'],
        ['交叉熵损失 −ln(ŷ_c)', loss.toFixed(4), loss < 0.35 ? 'green' : (loss > 1.2 ? 'red' : 'amber')],
        ['梯度校验和 Σdz', dz.reduce((a, b) => a + b, 0).toFixed(4), '']
      ]);
    }

    sliders.forEach(s => s.addEventListener('input', draw));
    document.querySelectorAll('#sm-y-tabs .lab-tab').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('#sm-y-tabs .lab-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      trueY = +btn.dataset.y;
      draw();
    }));
    document.getElementById('sm-p1').addEventListener('click', () => {
      [5.0, 2.0, -1.0, 3.0].forEach((v, i) => { sliders[i].value = v; });
      trueY = 0;
      document.querySelectorAll('#sm-y-tabs .lab-tab').forEach((b, i) => b.classList.toggle('active', i === 0));
      draw();
    });
    document.getElementById('sm-p2').addEventListener('click', () => {
      // [1.1, 0.7, 0.0, 1.4] 对应 ŷ ≈ [0.30, 0.20, 0.10, 0.40]，选猫 y=1
      [1.1, 0.7, 0.0, 1.4].forEach((v, i) => { sliders[i].value = v; });
      trueY = 1;
      document.querySelectorAll('#sm-y-tabs .lab-tab').forEach((b, i) => b.classList.toggle('active', i === 1));
      draw();
    });
    document.getElementById('sm-p3').addEventListener('click', () => {
      [0, 0, 0, 0].forEach((v, i) => { sliders[i].value = v; });
      draw();
    });
    draw();
  })();

  /* ==================== LAB 5: TensorFlow Computation Graph & Auto-Backprop ==================== */
  (() => {
    const cvG = document.getElementById('cv-tf-graph');
    const cvC = document.getElementById('cv-tf-curve');
    const slLr = document.getElementById('tf-lr');
    const vLr = document.getElementById('tf-lr-v');
    const capG = document.getElementById('tf-graph-cap');
    const capC = document.getElementById('tf-curve-cap');

    let coef = [1, -10, 25]; // J = x0*w^2 + x1*w + x2
    let targetW = 5;
    let styleMode = 'val'; // 'val' | 'op'
    let wVal = 0;
    let step = 0;
    let hist = [{ s: 0, w: 0, j: 25 }];
    let timer = null;

    const evalCost = w => coef[0] * w * w + coef[1] * w + coef[2];
    const evalGrad = w => 2 * coef[0] * w + coef[1];

    function doSteps(n) {
      const lr = +slLr.value;
      for (let i = 0; i < n; i++) {
        const g = evalGrad(wVal);
        wVal = wVal - lr * g;
        step++;
        if (n <= 50 || i % 10 === 0 || i === n - 1) {
          hist.push({ s: step, w: wVal, j: evalCost(wVal) });
        }
      }
      if (hist.length > 160) hist = hist.slice(-160);
    }

    function drawGraph() {
      const { ctx, w, h } = prepCanvas(cvG);
      const x0 = coef[0], x1 = coef[1], x2 = coef[2];
      const u1 = wVal * wVal;
      const u2 = x0 * u1;
      const u3 = x1 * wVal;
      const u4 = u2 + u3;
      const cost = u4 + x2;

      // 自动反向导数 dJ/d(node)
      const dCost = 1;
      const du4 = 1;
      const du2 = 1;
      const du3 = 1;
      const du1 = x0 * du2;
      const dwUpper = 2 * wVal * du1;
      const dwLower = x1 * du3;
      const dwTot = dwUpper + dwLower;

      const node = (cx, cy, bw, bh, titleVal, titleOp, fwdStr, bwdStr, col, fill) => {
        rrect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 8);
        ctx.fillStyle = fill; ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
        const head = styleMode === 'val' ? titleVal : titleOp;
        txt(ctx, head, cx, cy - 11, { size: 11.2, font: F_MONO, weight: 700, fill: col, align: 'center' });
        txt(ctx, fwdStr, cx, cy + 4, { size: 11, font: F_MONO, weight: 600, fill: C.ink, align: 'center' });
        if (bwdStr) {
          txt(ctx, bwdStr, cx, cy + 18, { size: 9.8, font: F_MONO, weight: 700, fill: C.red, align: 'center' });
        }
      };

      // 连线（蓝：前向；红虚线：反向）
      const link = (xA, yA, xB, yB, redOffset = 10) => {
        drawArrow(ctx, xA, yA - 3, xB, yB - 3, C.blue, 1.7);
        drawArrow(ctx, xB, yB + redOffset, xA, yA + redOffset, C.red, 1.3, [4, 3]);
      };

      // Coordinates
      const X = [78, 224, 376, 528, 676];
      // Edges
      link(X[0] + 46, 114, X[1] - 48, 62, 7);   // w -> w^2
      link(X[0] + 46, 122, X[2] - 52, 166, 7);  // w -> x1*w
      drawArrow(ctx, X[1] + 48, 32, X[2] - 52, 54, C.soft, 1.4); // x0 -> x0*w^2
      link(X[1] + 48, 64, X[2] - 52, 66, 7);    // w^2 -> x0*w^2
      drawArrow(ctx, X[1] + 48, 186, X[2] - 52, 174, C.soft, 1.4); // x1 -> x1*w
      link(X[2] + 52, 68, X[3] - 52, 108, 7);   // u2 -> u4
      link(X[2] + 52, 164, X[3] - 52, 122, 7);  // u3 -> u4
      link(X[3] + 52, 115, X[4] - 56, 115, 8);  // u4 -> cost
      drawArrow(ctx, X[3] + 52, 192, X[4] - 56, 134, C.soft, 1.4); // x2 -> cost

      // Feed_dict 小标签节点
      const miniNode = (cx, cy, lbl) => {
        rrect(ctx, cx - 44, cy - 14, 88, 28, 6);
        ctx.fillStyle = '#f3efe6'; ctx.fill();
        ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();
        txt(ctx, lbl, cx, cy, { size: 10.5, font: F_MONO, weight: 700, fill: C.ink2, align: 'center' });
      };
      miniNode(X[1], 24, `x[0]=${x0}`);
      miniNode(X[1], 192, `x[1]=${x1}`);
      miniNode(X[3], 196, `x[2]=${x2}`);

      // 主计算节点
      node(X[0], 116, 92, 56, 'Variable w', 'Var w', `w = ${wVal.toFixed(3)}`, `dJ/dw=${dwTot.toFixed(2)}`, C.greenDark, C.greenSoft);
      node(X[1], 72, 96, 52, 'u₁ = w²', 'OP: Square', `= ${u1.toFixed(2)}`, `d=${du1.toFixed(1)}`, C.blue, '#ffffff');
      node(X[2], 66, 104, 52, 'u₂ = x₀w²', 'OP: Mul', `= ${u2.toFixed(2)}`, `d=${du2.toFixed(1)}`, C.blue, '#ffffff');
      node(X[2], 166, 104, 52, 'u₃ = x₁w', 'OP: Mul', `= ${u3.toFixed(2)}`, `d=${du3.toFixed(1)}`, C.blue, '#ffffff');
      node(X[3], 115, 104, 52, 'u₄ = u₂+u₃', 'OP: Add', `= ${u4.toFixed(2)}`, `d=${du4.toFixed(1)}`, C.amberDark, C.amberSoft);
      node(X[4], 115, 112, 56, 'J = cost', 'OP: Add → J', `J = ${cost.toFixed(3)}`, `dJ/dJ = ${dCost}`, C.purple, C.purpleSoft);

      // 支路梯度标注
      txt(ctx, `上路: ${dwUpper.toFixed(2)}`, 146, 75, { size: 9.5, font: F_MONO, weight: 700, fill: C.red, align: 'center' });
      txt(ctx, `下路: ${dwLower.toFixed(2)}`, 216, 152, { size: 9.5, font: F_MONO, weight: 700, fill: C.red, align: 'center' });
    }

    function drawCurve() {
      const { ctx, w, h } = prepCanvas(cvC);
      const mid = w * 0.50;

      // 左图：抛物线 J(w)
      const lx = 48, ly = 26, lw = mid - lx - 24, lh = h - 56;
      const WMIN = -1, WMAX = targetW === 5 ? 11 : 18;
      const JMAX = targetW === 5 ? 36 : 120;
      const sx = x => lx + (clamp(x, WMIN, WMAX) - WMIN) / (WMAX - WMIN) * lw;
      const sy = y => ly + (1 - clamp(y, 0, JMAX) / JMAX) * lh;

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [0, 0.25, 0.5, 0.75, 1].forEach(f => {
        const yv = f * JMAX;
        ctx.beginPath(); ctx.moveTo(lx, sy(yv)); ctx.lineTo(lx + lw, sy(yv)); ctx.stroke();
        txt(ctx, yv.toFixed(0), lx - 6, sy(yv), { size: 9.5, font: F_MONO, fill: C.soft, align: 'right' });
      });
      ctx.strokeStyle = C.border; ctx.strokeRect(lx, ly, lw, lh);

      // 最优竖线
      ctx.save(); ctx.strokeStyle = C.green; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(sx(targetW), ly); ctx.lineTo(sx(targetW), ly + lh); ctx.stroke(); ctx.restore();
      txt(ctx, `最优 w*=${targetW}`, sx(targetW), ly + 11, { size: 10, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });

      // 抛物线
      ctx.strokeStyle = C.blue; ctx.lineWidth = 2.3; ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const wx = WMIN + (WMAX - WMIN) * i / 120;
        const py = sy(evalCost(wx));
        i ? ctx.lineTo(sx(wx), py) : ctx.moveTo(sx(wx), py);
      }
      ctx.stroke();

      // 历史轨迹小点
      hist.forEach((pt, idx) => {
        if (idx % Math.max(1, Math.floor(hist.length / 25)) !== 0) return;
        ctx.beginPath();
        ctx.arc(sx(pt.w), sy(pt.j), 2.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(217, 119, 6, 0.55)'; ctx.fill();
      });

      // 当前切线与小球
      const curJ = evalCost(wVal), curG = evalGrad(wVal);
      const dw = targetW === 5 ? 1.6 : 2.5;
      ctx.strokeStyle = C.red; ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(sx(wVal - dw), sy(curJ - curG * dw));
      ctx.lineTo(sx(wVal + dw), sy(curJ + curG * dw));
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx(wVal), sy(curJ), 6.2, 0, Math.PI * 2);
      ctx.fillStyle = C.amber; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();

      txt(ctx, `J(w) = (w − ${targetW})² 抛物线与切线`, lx + 6, 13, { size: 11.5, weight: 700, fill: C.ink });
      txt(ctx, 'w', lx + lw / 2, h - 11, { size: 11, font: F_MONO, weight: 700, fill: C.soft, align: 'center' });

      // 右图：w 随迭代步数收敛曲线
      const rx = mid + 46, ry = 26, rw = w - rx - 20, rh = h - 56;
      const YHI = targetW * 1.25;
      const ryMap = v => ry + (1 - clamp(v, 0, YHI) / YHI) * rh;

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [0, targetW * 0.5, targetW].forEach(v => {
        ctx.beginPath(); ctx.moveTo(rx, ryMap(v)); ctx.lineTo(rx + rw, ryMap(v)); ctx.stroke();
        txt(ctx, v.toFixed(1), rx - 6, ryMap(v), { size: 9.5, font: F_MONO, fill: v === targetW ? C.greenDark : C.soft, align: 'right' });
      });
      ctx.save(); ctx.strokeStyle = C.green; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(rx, ryMap(targetW)); ctx.lineTo(rx + rw, ryMap(targetW)); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = C.border; ctx.strokeRect(rx, ry, rw, rh);

      if (hist.length > 1) {
        ctx.strokeStyle = C.greenDark; ctx.lineWidth = 2.4; ctx.beginPath();
        hist.forEach((pt, idx) => {
          const px = rx + (idx / (hist.length - 1)) * rw;
          idx ? ctx.lineTo(px, ryMap(pt.w)) : ctx.moveTo(px, ryMap(pt.w));
        });
        ctx.stroke();
      }
      txt(ctx, `参数 w 收敛轨迹（目标 w* = ${targetW}.0）`, rx + 6, 13, { size: 11.5, weight: 700, fill: C.ink });
      txt(ctx, `迭代步数 (当前 ${step} 步)`, rx + rw / 2, h - 11, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });
    }

    function render() {
      const lr = +slLr.value;
      vLr.textContent = lr.toFixed(3);
      drawGraph();
      drawCurve();
      const g = evalGrad(wVal);
      const nextW = wVal - lr * g;
      capG.textContent = styleMode === 'val'
        ? `数值节点视图：前向得 J(${wVal.toFixed(3)}) = ${evalCost(wVal).toFixed(4)}；自动反传回 w 的两路梯度相加得 dJ/dw = 2·${coef[0]}·w + (${coef[1]}) = ${g.toFixed(3)}。`
        : `TensorFlow 算子节点视图（同 PDF p.269）：Square / Mul / Add 每个算子均内置反向函数，无需手写导数公式！`;
      capC.textContent = step === 0
        ? `点击「单步 session.run(train)」：当 α=0.01 且 w=0 时，一步梯度下降精确得出 w = 0 − 0.01×(${coef[1]}) = ${(-0.01 * coef[1]).toFixed(2)}！`
        : `已完成 ${step} 步迭代，当前 w = ${wVal.toFixed(5)}，距最优解 w* = ${targetW} 仅差 ${Math.abs(targetW - wVal).toFixed(5)}。`;

      setMetrics('tf-metrics', [
        ['迭代步数 step', `${step} 步`, ''],
        ['当前参数 w', wVal.toFixed(5), Math.abs(targetW - wVal) < 0.01 ? 'green' : 'blue'],
        ['当前代价 J(w)', evalCost(wVal).toFixed(5), evalCost(wVal) < 0.01 ? 'green' : 'amber'],
        ['自动梯度 dJ/dw', g.toFixed(4), 'red'],
        ['下一步预测 w_next', nextW.toFixed(4), 'blue']
      ]);
    }

    function stopT() { if (timer) { clearInterval(timer); timer = null; } }
    function reset() {
      stopT();
      wVal = 0; step = 0;
      hist = [{ s: 0, w: 0, j: evalCost(0) }];
      render();
    }

    document.getElementById('tf-step1').addEventListener('click', () => { stopT(); doSteps(1); render(); });
    document.getElementById('tf-run50').addEventListener('click', () => {
      stopT();
      let left = 25;
      timer = setInterval(() => {
        doSteps(2);
        render();
        if (--left <= 0) stopT();
      }, 36);
    });
    document.getElementById('tf-run1000').addEventListener('click', () => {
      stopT();
      const remain = Math.max(1, 1000 - step);
      doSteps(remain);
      render();
    });
    document.getElementById('tf-reset').addEventListener('click', reset);
    slLr.addEventListener('input', render);

    document.querySelectorAll('#tf-style-tabs .lab-tab').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('#tf-style-tabs .lab-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      styleMode = btn.dataset.style;
      render();
    }));
    document.querySelectorAll('#tf-preset-tabs .lab-tab').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('#tf-preset-tabs .lab-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (btn.dataset.p === '5') { coef = [1, -10, 25]; targetW = 5; }
      else { coef = [1, -20, 100]; targetW = 10; }
      reset();
    }));
    reset();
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
        hint: '① r = -4 × 0.5 = -2，α = 10^(-2) = 0.01；② β = 1 − 10^(-2) = 1 − 0.01 = 0.99。',
        check: () => {
          const r = parseNum('in-ex1-r'), a = parseNum('in-ex1-a'), b = parseNum('in-ex1-b');
          if (near(r, -2, 0.01) && near(a, 0.01, 0.001) && near(b, 0.99, 0.001)) {
            return [true, '完全正确！r = -4 × 0.5 = -2，α = 10⁻² = 0.01（正好落在对数轴正中央！）；同理 r = -2 时 β = 1 − 10⁻² = 0.99（恰好平分 [0.9, 0.99] 与 [0.99, 0.999] 两段搜索预算）。'];
          }
          const errs = [];
          if (!near(r, -2, 0.01)) errs.push('r = -4 × 0.5 = -2');
          if (!near(a, 0.01, 0.001)) errs.push('α = 10^(-2) = 0.01');
          if (!near(b, 0.99, 0.001)) errs.push('β = 1 − 10^(-2) = 0.99');
          return [false, `核对计算：${errs.join('；')}。`];
        }
      },
      ex2: {
        hint: '算力紧张、数据量极大、一次只能跑 1 个模型时，对应“精心照料唯一幼崽”的熊猫方式（Panda）。',
        check: () => {
          const v = chosen.ex2; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex2 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！算力受限且数据庞大时采用熊猫方式（Panda），日日照看学习曲线并动态微调；算力充裕可并行跑多组超参数时再选鱼子酱方式（Caviar）。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：在线广告与大规模 CV 往往受限于单模型算力，最常用熊猫方式动态照料单个模型。'];
        }
      },
      ex3: {
        hint: '写出 z^(i) − μ：给每个 z^(i) 都加上同一个常数 b^[l] 后，均值 μ 也会同步增加 b^[l]，两者相减发生什么？',
        check: () => {
          const v = chosen.ex3; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex3 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！因为 (z + b) − (μ + b) = z − μ，任何常数偏置 b^[l] 都会在 BN 减均值时被精准抵消，最终平移由 β^[l] 控制。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：去均值操作完全抵消了 b^[l]，你可以回到上方 LAB 2 拖动「冗余偏置 +b」亲眼验证！'];
        }
      },
      ex4: {
        hint: '单样本方差为 0 没有统计意义；训练期间我们跨所有 mini-batch 用流动平均（EWMA）悄悄维护着每层的均值与方差估计值。',
        check: () => {
          const v = chosen.ex4; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex4 .ex-choice'); btns[2].classList.add('right');
          if (v === 2) return [true, '完全正确！测试时使用训练期跨 mini-batch 通过 EWMA 追踪得到的 μ 与 σ²，配合训练好的 γ 和 β 计算 z̃，确保单样本推理完全确定且稳健。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 C：单样本算均值方差毫无意义（复制 64 份同样全相等、方差仍为 0），必须使用训练期 EWMA 运行统计量。'];
        }
      },
      ex5: {
        hint: 'Softmax 是“软”最大化（输出总和为 1 的平滑概率向量），Hardmax 是“硬”最大化（仅最大位置为 1）；Softmax 的分母包含所有分量之和。',
        check: () => {
          const v = chosen.ex5; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex5 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！Softmax 输入向量、输出总和严格为 1 的概率分布 [0.842, 0.042, 0.002, 0.114]；Hardmax 则硬截断为 [1, 0, 0, 0]。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：注意区分 Softmax 与 Hardmax，且 Softmax 是向量到向量耦合映射，无隐藏层时只能产生线性边界。'];
        }
      },
      ex6: {
        hint: '① 真实标签只有 y_2 = 1，故 L = −ln(ŷ_2) = −ln(0.2) ≈ 1.61；② dz^[L] = ŷ − y，第 2 维 0.2 − 1 = -0.8，第 4 维 0.4 − 0 = 0.4。',
        check: () => {
          const loss = parseNum('in-ex6-loss'), d2 = parseNum('in-ex6-dz2'), d4 = parseNum('in-ex6-dz4');
          if (near(loss, 1.609, 0.02) && near(d2, -0.8, 0.01) && near(d4, 0.4, 0.01)) {
            return [true, '全章通关！L = −ln(0.2) ≈ 1.61；猫类梯度 dz_2 = 0.2 − 1 = −0.8（负梯度在梯度下降中拉高猫的得分），小鸡类梯度 dz_4 = 0.4 − 0 = +0.4（正梯度压低误判得分）！'];
          }
          const errs = [];
          if (!near(loss, 1.609, 0.02)) errs.push('L = −ln(0.2) ≈ 1.61');
          if (!near(d2, -0.8, 0.01)) errs.push('dz_2 = 0.2 − 1 = -0.8');
          if (!near(d4, 0.4, 0.01)) errs.push('dz_4 = 0.4 − 0 = 0.4');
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
