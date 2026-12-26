/* c3w2/labs.js — 《机器学习策略（2）（§2.1–§2.10）》5 套交互实验室 + 6 道自动判题引擎 */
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

  /* ==================== Scroll Progress & TOC Spy ==================== */
  const readBar = document.getElementById('read-bar');
  const tocLinks = [...document.querySelectorAll('#toc-list a')];
  const mods = tocLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  function onScroll() {
    const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (readBar) readBar.style.transform = `scaleX(${clamp(window.scrollY / maxY, 0, 1)})`;
    let act = 0;
    const probe = window.scrollY + 130;
    mods.forEach((m, i) => { if (m.offsetTop <= probe) act = i; });
    tocLinks.forEach((a, i) => a.classList.toggle('active', i === act));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ==================== LAB 1: Error Analysis Ceiling & Mislabeled Tradeoff ==================== */
  (() => {
    const cv = document.getElementById('cv-err');
    const slDev = document.getElementById('err-dev');
    const vDev = document.getElementById('err-dev-v');
    const chkLock = document.getElementById('err-lock-abs');
    const verdict = document.getElementById('err-verdict');

    const CATS = [
      { key: 'dog', name: '误认狗为猫', col: C.blue },
      { key: 'great', name: '大型猫科动物', col: C.amber },
      { key: 'blur', name: '模糊图像', col: C.green },
      { key: 'ig', name: 'Instagram 滤镜', col: C.purple },
      { key: 'mis', name: '人类错标噪声', col: C.red }
    ];
    let lockedAbsMis = 0.6;

    function update() {
      const dev = +slDev.value;
      vDev.textContent = dev.toFixed(1) + '%';
      const misIn = document.getElementById('err-c-mis');
      if (chkLock.checked) {
        const pct = clamp(Math.round((lockedAbsMis / Math.max(0.1, dev)) * 100), 0, 100);
        misIn.value = pct;
      } else {
        lockedAbsMis = dev * (clamp(+misIn.value || 0, 0, 100) / 100);
      }

      const items = CATS.map(c => {
        const cnt = clamp(+document.getElementById(`err-c-${c.key}`).value || 0, 0, 100);
        const ceil = dev * (cnt / 100);
        const post = Math.max(0, dev - ceil);
        document.getElementById(`ceil-${c.key}`).textContent = ceil.toFixed(2) + '%';
        document.getElementById(`post-${c.key}`).textContent = post.toFixed(2) + '%';
        return { ...c, cnt, ceil, post };
      });

      const sorted = [...items].sort((a, b) => b.ceil - a.ceil);
      const misItem = items.find(x => x.key === 'mis');

      // Draw dual panel canvas
      const { ctx, w, h } = prepCanvas(cv);
      const splitX = 465;

      // Left: sorted ceiling horizontal bars
      txt(ctx, '各方向性能提升上限 ΔE_max（自动降序排序）', 18, 22, { size: 12.5, weight: 700 });
      const maxCeil = Math.max(dev, 1);
      sorted.forEach((it, i) => {
        const y = 48 + i * 42;
        txt(ctx, `${i + 1}. ${it.name}`, 18, y + 14, { size: 12, weight: i === 0 ? 700 : 500, fill: i === 0 ? C.ink : C.ink2 });
        const bx = 136, bw = 248;
        rrect(ctx, bx, y + 4, bw, 20, 5);
        ctx.fillStyle = '#f3efe6'; ctx.fill();
        const fw = clamp((it.ceil / maxCeil) * bw, 2, bw);
        rrect(ctx, bx, y + 4, fw, 20, 5);
        ctx.fillStyle = it.col; ctx.fill();
        txt(ctx, `${it.ceil.toFixed(2)}% (${it.cnt}%)`, bx + bw + 8, y + 14, { size: 11.5, font: F_MONO, weight: 700, fill: it.col });
      });

      // Divider
      ctx.strokeStyle = C.border; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(splitX, 16); ctx.lineTo(splitX, h - 16); ctx.stroke();

      // Right: Mislabeled share vs real model error stacked bar
      const rx = splitX + 24, rw = w - rx - 20;
      txt(ctx, '开发集总误差构成：错标噪声 vs 真实误差', rx, 22, { size: 12.5, weight: 700 });
      const barY = 72, barH = 44;
      const misRatio = clamp(misItem.cnt / 100, 0, 1);
      rrect(ctx, rx, barY, rw, barH, 8);
      ctx.fillStyle = C.blueSoft; ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 1.4; ctx.stroke();
      if (misRatio > 0.005) {
        rrect(ctx, rx, barY, rw * misRatio, barH, 8);
        ctx.fillStyle = C.red; ctx.fill();
      }
      txt(ctx, `错标占 ${misItem.cnt}%`, rx + 8, barY + barH + 18, { size: 11.5, font: F_MONO, weight: 700, fill: C.red });
      txt(ctx, `其他真实误差 ${(100 - misItem.cnt)}%`, rx + rw, barY + barH + 18, { size: 11.5, font: F_MONO, weight: 600, fill: C.blue, align: 'right' });

      const worthFix = misItem.cnt >= 20;
      rrect(ctx, rx, 158, rw, 94, 9);
      ctx.fillStyle = worthFix ? C.redSoft : C.greenSoft; ctx.fill();
      ctx.strokeStyle = worthFix ? C.red : C.green; ctx.lineWidth = 1.5; ctx.stroke();
      txt(ctx, worthFix ? '⚠ 强烈建议：立刻清洗 Dev & Test 错标！' : '✓ 当前错标占比偏低：暂缓修标签，优先攻核心误差', rx + 12, 182, {
        size: 12, weight: 700, fill: worthFix ? C.red : C.greenDark
      });
      txt(ctx, `错标绝对误差 = ${misItem.ceil.toFixed(2)}% / 总误差 ${dev.toFixed(1)}%`, rx + 12, 208, { size: 11.5, font: F_MONO, fill: C.ink });
      txt(ctx, worthFix ? '错标已吞噬高比例误差，会干扰算法选型！' : '即便花大量精力修完错标，误差最多仅降 ' + misItem.ceil.toFixed(2) + '%。', rx + 12, 232, { size: 11.5, fill: C.ink2 });

      const top = sorted[0];
      verdict.innerHTML = `<strong>最高性价比优先方向：</strong>优先攻克「<b>${top.name}</b>」（性能上限 <code>ΔE_max = ${top.ceil.toFixed(2)}%</code>，彻底解决后总误差可由 <code>${dev.toFixed(1)}%</code> 降至 <code>${top.post.toFixed(2)}%</code>）。`;
      setMetrics('err-metrics', [
        ['当前总体 Dev 误差', dev.toFixed(1) + '%', 'blue'],
        ['头号收益上限', `${top.name} (${top.ceil.toFixed(2)}%)`, 'green'],
        ['错标绝对误差', misItem.ceil.toFixed(2) + '%', 'red'],
        ['错标占总误差比重', misItem.cnt + '%', worthFix ? 'red' : 'amber']
      ]);
    }

    const PRESETS = {
      cat10: { dev: 10, lock: false, dog: 8, great: 43, blur: 61, ig: 12, mis: 6 },
      cat2: { dev: 2, lock: false, dog: 8, great: 25, blur: 35, ig: 10, mis: 30 },
      dog50: { dev: 10, lock: false, dog: 50, great: 18, blur: 20, ig: 5, mis: 4 },
      dog5: { dev: 10, lock: false, dog: 5, great: 43, blur: 61, ig: 12, mis: 6 }
    };
    document.querySelectorAll('[data-ep]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-ep]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn');
      const p = PRESETS[b.dataset.ep];
      chkLock.checked = p.lock;
      slDev.value = p.dev;
      CATS.forEach(c => { document.getElementById(`err-c-${c.key}`).value = p[c.key]; });
      lockedAbsMis = p.dev * p.mis / 100;
      update();
    }));
    slDev.addEventListener('input', update);
    chkLock.addEventListener('change', update);
    CATS.forEach(c => document.getElementById(`err-c-${c.key}`).addEventListener('input', () => {
      if (c.key === 'mis') chkLock.checked = false;
      update();
    }));
    update();
  })();

  /* ==================== LAB 2: Train-Dev 4-Segment Waterfall ==================== */
  (() => {
    const cv = document.getElementById('cv-wf');
    const ids = ['hum', 'tr', 'td', 'dev', 'test'];
    const sl = Object.fromEntries(ids.map(k => [k, document.getElementById(`wf-${k}`)]));
    const vl = Object.fromEntries(ids.map(k => [k, document.getElementById(`wf-${k}-v`)]));
    const plan = document.getElementById('wf-plan');

    function draw() {
      const v = Object.fromEntries(ids.map(k => [k, +sl[k].value]));
      ids.forEach(k => { vl[k].textContent = v[k].toFixed(1) + '%'; });

      const bias = v.tr - v.hum;
      const vari = v.td - v.tr;
      const mism = v.dev - v.td;
      const ovft = v.test - v.dev;

      const { ctx, w, h } = prepCanvas(cv);
      const pad = { l: 48, r: 24, t: 32, b: 48 };
      const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
      const maxVal = Math.max(15, v.hum, v.tr, v.td, v.dev, v.test) * 1.15;
      const sy = val => pad.t + (1 - clamp(val, 0, maxVal) / maxVal) * ph;

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      for (let t = 0; t <= maxVal; t += 5) {
        ctx.beginPath(); ctx.moveTo(pad.l, sy(t)); ctx.lineTo(pad.l + pw, sy(t)); ctx.stroke();
        txt(ctx, `${t}%`, pad.l - 8, sy(t), { size: 10.5, font: F_MONO, fill: C.soft, align: 'right' });
      }
      ctx.strokeStyle = C.border; ctx.strokeRect(pad.l, pad.t, pw, ph);

      const cols = [
        { name: '人类基线', from: 0, to: v.hum, col: '#64748b', tag: `${v.hum.toFixed(1)}%` },
        { name: '可避免偏差', from: v.hum, to: v.tr, col: C.blue, tag: `${bias >= 0 ? '+' : ''}${bias.toFixed(1)}%` },
        { name: '方差', from: v.tr, to: v.td, col: C.amber, tag: `${vari >= 0 ? '+' : ''}${vari.toFixed(1)}%` },
        { name: '数据不匹配', from: v.td, to: v.dev, col: mism < 0 ? C.green : C.red, tag: `${mism >= 0 ? '+' : ''}${mism.toFixed(1)}%` },
        { name: 'Dev 过拟合', from: v.dev, to: v.test, col: C.purple, tag: `${ovft >= 0 ? '+' : ''}${ovft.toFixed(1)}%` },
        { name: '最终 Test', from: 0, to: v.test, col: C.ink, tag: `${v.test.toFixed(1)}%` }
      ];

      const bw = Math.min(72, pw / cols.length - 18);
      const stepX = pw / cols.length;
      cols.forEach((c, i) => {
        const cx = pad.l + i * stepX + (stepX - bw) / 2;
        const y0 = sy(Math.max(c.from, c.to)), y1 = sy(Math.min(c.from, c.to));
        const bh = Math.max(4, y1 - y0);
        rrect(ctx, cx, y0, bw, bh, 5);
        ctx.fillStyle = c.col; ctx.fill();
        txt(ctx, c.tag, cx + bw / 2, y0 - 10, { size: 11.5, font: F_MONO, weight: 700, fill: c.col, align: 'center' });
        txt(ctx, c.name, cx + bw / 2, h - 22, { size: 11.5, weight: 600, fill: C.ink, align: 'center' });

        // Connecting dashed line
        if (i < cols.length - 1) {
          ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(cx + bw, sy(c.to)); ctx.lineTo(cx + stepX, sy(c.to)); ctx.stroke(); ctx.restore();
        }
      });

      // Diagnosis recommendation
      const comps = [
        { k: '可避免偏差', v: bias, act: '训练更大网络、延长训练、使用 Adam/RMSprop 或改进架构。' },
        { k: '方差（过拟合）', v: vari, act: '收集更多训练集同分布数据、加 L2/Dropout 正则化或数据增强。' },
        { k: '数据分布不匹配', v: mism, act: '人工审查 Dev 与 Train 差异，采集更贴近 Dev 分布的数据或做多样化合成。' },
        { k: '开发集过拟合', v: ovft, act: '当前在 Dev 上调参过度，需要扩充更大规模的开发集！' }
      ].sort((a, b) => b.v - a.v);

      let msg = '';
      if (mism < -1) {
        msg = `<strong>反常倒挂现象（Dev 低于 Train-Dev ${Math.abs(mism).toFixed(1)}%）：</strong>说明目标开发集分布本身比训练集更容易识别！建议构建 2×3 诊断表进一步评估目标分布上的人类误差与已训练误差。主瓶颈当前指向 <b>${comps[0].k}</b>（${comps[0].v.toFixed(1)}%）：${comps[0].act}`;
      } else {
        msg = `<strong>首要诊断瓶颈：${comps[0].k}（+${comps[0].v.toFixed(1)}%）</strong> —— ${comps[0].act}`;
      }
      plan.innerHTML = msg;

      setMetrics('wf-metrics', [
        ['可避免偏差', `${bias.toFixed(1)}%`, bias >= 4 ? 'red' : 'blue'],
        ['方差', `${vari.toFixed(1)}%`, vari >= 4 ? 'red' : 'amber'],
        ['数据不匹配', `${mism.toFixed(1)}%`, mism >= 4 ? 'red' : (mism < 0 ? 'green' : '')],
        ['Dev 过拟合', `${ovft.toFixed(1)}%`, ovft >= 3 ? 'red' : '']
      ]);
    }

    const WF_PRESETS = {
      var: [0, 1, 9, 10, 10.5],
      mismatch: [0, 1, 1.5, 10, 10.5],
      bias: [0, 10, 11, 12, 12.5],
      dual: [0, 10, 11, 20, 20.5],
      devover: [0, 1, 1.5, 2, 8],
      invert: [4, 7, 10, 6, 6]
    };
    document.querySelectorAll('[data-wf]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-wf]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn');
      const arr = WF_PRESETS[b.dataset.wf];
      ids.forEach((k, i) => { sl[k].value = arr[i]; });
      draw();
    }));
    ids.forEach(k => sl[k].addEventListener('input', draw));
    draw();
  })();

  /* ==================== LAB 3: Artificial Data Synthesis Overfit Trap ==================== */
  (() => {
    const cv = document.getElementById('cv-synth');
    const slDiv = document.getElementById('syn-div');
    const vDiv = document.getElementById('syn-div-v');
    const lblDiv = document.getElementById('syn-div-lbl');
    const chkRev = document.getElementById('syn-reverb');
    let dom = 'speech';

    const SPEECH_LV = ['1 小时', '5 小时', '25 小时', '100 小时', '500 小时', '2,500 小时', '10,000 小时'];
    const CAR_LV = ['20 款车型', '50 款车型', '150 款车型', '400 款车型', '1,200 款车型', '3,500 款车型', '10,000+ 实车'];

    function draw() {
      const lv = +slDiv.value;
      const rev = chkRev.checked;
      vDiv.textContent = dom === 'speech' ? SPEECH_LV[lv] : CAR_LV[lv];

      const { ctx, w, h } = prepCanvas(cv);
      const splitX = 390;

      // Left: 2D manifold coverage box
      const bx = 24, by = 40, bw = 340, bh = 230;
      txt(ctx, dom === 'speech' ? '高维真实车内声学空间 vs 合成覆盖角' : '真实道路车型外观空间 vs 3D 渲染覆盖角', bx, 20, { size: 12.5, weight: 700 });
      rrect(ctx, bx, by, bw, bh, 8);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.lineWidth = 1.4; ctx.stroke();

      // True target distribution points (green background scatter)
      let s = 12345;
      const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let i = 0; i < 120; i++) {
        const px = bx + 16 + rnd() * (bw - 32);
        const py = by + 16 + rnd() * (bh - 32);
        ctx.fillStyle = 'rgba(5, 150, 105, 0.25)';
        ctx.beginPath(); ctx.arc(px, py, 3.8, 0, 7); ctx.fill();
      }

      // Synthetic coverage sub-region
      const frac = clamp(0.08 + (lv / 6) * 0.84 + (rev ? 0.08 : 0), 0.08, 0.96);
      const sw = (bw - 24) * Math.sqrt(frac);
      const sh = (bh - 24) * Math.sqrt(frac);
      const sx0 = bx + 12 + (bw - 24 - sw) * 0.15;
      const sy0 = by + 12 + (bh - 24 - sh) * 0.15;
      rrect(ctx, sx0, sy0, sw, sh, 8);
      ctx.fillStyle = lv <= 1 ? C.redSoft : (lv <= 3 ? C.amberSoft : C.blueSoft);
      ctx.fill();
      ctx.strokeStyle = lv <= 1 ? C.red : (lv <= 3 ? C.amber : C.blue);
      ctx.lineWidth = 2; ctx.stroke();

      for (let i = 0; i < 45; i++) {
        const px = sx0 + 8 + rnd() * Math.max(4, sw - 16);
        const py = sy0 + 8 + rnd() * Math.max(4, sh - 16);
        ctx.fillStyle = lv <= 1 ? C.red : (lv <= 3 ? C.amber : C.blue);
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, 7); ctx.fill();
      }
      txt(ctx, `空间覆盖率 ≈ ${Math.round(frac * 100)}%`, bx + bw - 10, by + bh - 12, { size: 11, font: F_MONO, weight: 700, fill: C.ink, align: 'right' });

      // Right: Bar comparison (Human realism vs Synth Train Error vs Real Dev Error)
      const rx = splitX + 20, rw = w - rx - 20;
      txt(ctx, '人类直觉错觉 vs 模型真实泛化表现', rx, 20, { size: 12.5, weight: 700 });

      const humanRealism = Math.min(98, 86 + lv * 2 + (rev ? 3 : 0));
      const synthTrainErr = 1.2 + lv * 0.3;
      const realDevErr = clamp(16.5 - lv * 2.2 - (rev ? 1.8 : 0), 2.1, 18);

      const bars = [
        { k: '人耳/人眼主观逼真度', val: humanRealism, max: 100, unit: '%', col: C.green },
        { k: '合成训练集误差（极易被骗）', val: synthTrainErr, max: 20, unit: '%', col: C.blue },
        { k: '真实车内/道路 Dev 误差', val: realDevErr, max: 20, unit: '%', col: realDevErr > 8 ? C.red : C.green }
      ];
      bars.forEach((b, i) => {
        const y = 62 + i * 68;
        txt(ctx, b.k, rx, y, { size: 12, weight: 600, fill: C.ink });
        txt(ctx, b.val.toFixed(1) + b.unit, rx + rw, y, { size: 12.5, font: F_MONO, weight: 700, fill: b.col, align: 'right' });
        rrect(ctx, rx, y + 14, rw, 22, 6);
        ctx.fillStyle = '#f3efe6'; ctx.fill();
        rrect(ctx, rx, y + 14, clamp(b.val / b.max, 0.03, 1) * rw, 22, 6);
        ctx.fillStyle = b.col; ctx.fill();
      });

      setMetrics('syn-metrics', [
        ['素材多样性', dom === 'speech' ? SPEECH_LV[lv] : CAR_LV[lv], lv <= 1 ? 'red' : 'green'],
        ['合成集覆盖度', Math.round(frac * 100) + '%', lv <= 1 ? 'red' : 'blue'],
        ['合成 Train 误差', synthTrainErr.toFixed(1) + '%', 'blue'],
        ['真实 Dev 误差', realDevErr.toFixed(1) + '%', realDevErr > 8 ? 'red' : 'green']
      ]);
    }

    document.querySelectorAll('#syn-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#syn-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); dom = b.dataset.dom;
      lblDiv.childNodes[0].textContent = dom === 'speech' ? '独立噪音时长：' : '独立 3D 车型数：';
      draw();
    }));
    const SP_MAP = { trap1h: 0, mid100h: 3, div10kh: 6 };
    document.querySelectorAll('[data-sp]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-sp]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn'); slDiv.value = SP_MAP[b.dataset.sp]; draw();
    }));
    slDiv.addEventListener('input', draw);
    chkRev.addEventListener('change', draw);
    draw();
  })();

  /* ==================== LAB 4: Transfer Learning vs Multi-Task Learning ==================== */
  (() => {
    const svg = document.getElementById('svg-tlmt');
    const note = document.getElementById('tlmt-note');
    const cap = document.getElementById('tlmt-cap');
    const mtGrid = document.getElementById('mt-grid');

    let mode = 'tl';
    let tlSc = 'xray', tlStrat = 'head';
    const TL_SIZES = ['100 样本', '500 样本', '2,500 样本', '20,000 样本', '200,000 样本'];
    const slTlSize = document.getElementById('tl-size'), vTlSize = document.getElementById('tl-size-v');

    // Multi-task interactive partial-label table (4 tasks × 3 images)
    const MT_TASKS = ['行人 Pedestrian', '车辆 Car', '停车标志 Stop', '交通灯 Light'];
    let mtLabels = [
      ['1', '0', '?'],
      ['0', '1', '1'],
      ['1', '?', '0'],
      ['0', '0', '?']
    ];
    const slMtCap = document.getElementById('mt-cap'), vMtCap = document.getElementById('mt-cap-v');

    function renderMtGrid() {
      const capNames = ['', '过小网络（可能掉点！）', '中等共享网络', '大型共享网络（推荐）'];
      vMtCap.textContent = capNames[+slMtCap.value];
      let html = `<table class="cal-table"><thead><tr><th>任务 \\ 街景图（点击切换 1/0/?）</th><th>样本 x^(1)</th><th>样本 x^(2)</th><th>样本 x^(3)</th></tr></thead><tbody>`;
      MT_TASKS.forEach((t, r) => {
        html += `<tr><th>${t}</th>`;
        for (let c = 0; c < 3; c++) {
          const val = mtLabels[r][c];
          const bg = val === '1' ? 'var(--green-soft)' : val === '0' ? 'var(--blue-soft)' : 'var(--amber-soft)';
          const fg = val === '1' ? 'var(--green)' : val === '0' ? 'var(--blue)' : 'var(--amber)';
          html += `<td><button type="button" class="btn" data-mt-r="${r}" data-mt-c="${c}" style="min-width:52px;background:${bg};color:${fg};border-color:${fg};">${val}</button></td>`;
        }
        html += '</tr>';
      });
      html += '</tbody></table>';
      mtGrid.innerHTML = html;
      mtGrid.querySelectorAll('[data-mt-r]').forEach(btn => btn.addEventListener('click', () => {
        const r = +btn.dataset.mtR, c = +btn.dataset.mtC;
        const next = mtLabels[r][c] === '1' ? '0' : mtLabels[r][c] === '0' ? '?' : '1';
        mtLabels[r][c] = next;
        renderMtGrid();
        renderSVG();
      }));
    }

    function renderSVG() {
      const ns = 'http://www.w3.org/2000/svg';
      const el = (tag, attrs = {}, text = '') => {
        const n = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        if (text) n.textContent = text;
        return n;
      };
      svg.innerHTML = '';

      if (mode === 'tl') {
        const szIdx = +slTlSize.value;
        vTlSize.textContent = TL_SIZES[szIdx];
        const frozenCount = tlStrat === 'head' ? 4 : tlStrat === 'last2' ? 3 : 0;
        const labels = ['输入 x', '浅层 1', '中层 2', '深层 3', '深层 4', '新输出头 B'];
        const xs = [36, 154, 272, 390, 508, 636];
        for (let i = 0; i < labels.length; i++) {
          const isIn = i === 0, isHead = i === 5;
          const frozen = !isIn && !isHead && i <= frozenCount;
          const fill = isIn ? '#f3efe6' : isHead ? '#ecfdf5' : (frozen ? '#eff6ff' : '#fffbeb');
          const stroke = isIn ? C.border : isHead ? C.green : (frozen ? C.blue : C.amber);
          if (i < labels.length - 1) {
            svg.append(el('line', { x1: xs[i] + 92, y1: 148, x2: xs[i + 1] - 4, y2: 148, stroke: '#94a3b8', 'stroke-width': 2 }));
          }
          svg.append(el('rect', { x: xs[i], y: 84, width: 92, height: 128, rx: 10, fill, stroke, 'stroke-width': 2 }));
          svg.append(el('text', { x: xs[i] + 46, y: 138, 'text-anchor': 'middle', 'font-family': F_UI, 'font-size': 12.5, 'font-weight': 700, fill: stroke === C.border ? C.ink : stroke }, labels[i]));
          const stTxt = isIn ? (tlSc === 'wake' ? '音频特征' : '图像像素') : isHead ? '随机重置·训练' : (frozen ? '🔒 冻结权重' : '🔥 参与微调');
          svg.append(el('text', { x: xs[i] + 46, y: 162, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 10.5, fill: C.ink2 }, stTxt));
        }
        const isRev = tlSc === 'reverse';
        const rec = szIdx <= 1 ? '仅训练最后 1 层（防过拟合）' : szIdx === 2 ? '训练最后 2 层' : '全网 Fine-tuning';
        note.innerHTML = isRev
          ? '<strong>⚠ 反例警示（|D_A| &lt; |D_B|）：</strong>用 100 张猫狗图去迁移给 1,000 张 X 光片违背了“源数据远多于目标数据”原则，几乎没有迁移增益！'
          : `<strong>当前推荐策略：</strong>目标任务数据量处于 <code>${TL_SIZES[szIdx]}</code>，最佳做法为「<b>${rec}</b>」。`;
        cap.textContent = '蓝色带锁层冻结预训练底层通用表征；橙色层参与全网微调；绿色层为针对目标任务 B 重新随机初始化的输出头。';
        setMetrics('tlmt-metrics', [
          ['场景匹配度', isRev ? '不建议迁移 ✕' : '高度适用 ✓', isRev ? 'red' : 'green'],
          ['目标任务 B 数据量', TL_SIZES[szIdx], 'blue'],
          ['冻结层数 / 更新层数', `${frozenCount} 冻结 / ${5 - frozenCount} 更新`, 'amber'],
          ['推荐策略', rec, 'green']
        ]);
      } else {
        // Multi-task SVG: shared trunk + 4 independent logistic heads + masked loss counter
        const capLv = +slMtCap.value;
        let known = 0, unknown = 0;
        mtLabels.forEach(row => row.forEach(v => { if (v === '?') unknown++; else known++; }));

        const xs = [30, 162, 294, 426];
        const lNames = ['街景输入 x', '共享浅层 1', '共享中层 2', '共享深层 3'];
        xs.forEach((x, i) => {
          if (i < xs.length - 1) svg.append(el('line', { x1: x + 98, y1: 148, x2: xs[i + 1], y2: 148, stroke: '#94a3b8', 'stroke-width': 2 }));
          const hBox = i === 0 ? 110 : (80 + capLv * 24);
          svg.append(el('rect', { x, y: 148 - hBox / 2, width: 98, height: hBox, rx: 10, fill: i === 0 ? '#f3efe6' : '#eff6ff', stroke: i === 0 ? C.border : C.blue, 'stroke-width': 2 }));
          svg.append(el('text', { x: x + 49, y: 144, 'text-anchor': 'middle', 'font-family': F_UI, 'font-size': 12, 'font-weight': 700, fill: i === 0 ? C.ink : C.blue }, lNames[i]));
          svg.append(el('text', { x: x + 49, y: 164, 'text-anchor': 'middle', 'font-family': F_MONO, 'font-size': 10.5, fill: C.soft }, i === 0 ? '单张图像' : `容量×${capLv}`));
        });

        const ys = [46, 114, 182, 250];
        MT_TASKS.forEach((t, r) => {
          const v0 = mtLabels[r][0];
          const isSkip = v0 === '?';
          svg.append(el('line', { x1: 524, y1: 148, x2: 590, y2: ys[r], stroke: isSkip ? '#cbd5e1' : C.green, 'stroke-width': 2, 'stroke-dasharray': isSkip ? '4 3' : '' }));
          svg.append(el('rect', { x: 590, y: ys[r] - 22, width: 168, height: 44, rx: 8, fill: isSkip ? '#fffbeb' : '#ecfdf5', stroke: isSkip ? C.amber : C.green, 'stroke-width': 1.8 }));
          svg.append(el('text', { x: 602, y: ys[r] - 3, 'font-family': F_UI, 'font-size': 12, 'font-weight': 700, fill: C.ink }, t));
          svg.append(el('text', { x: 602, y: ys[r] + 13, 'font-family': F_MONO, 'font-size': 10.5, fill: isSkip ? C.amberDark : C.greenDark }, `x^(1)=${v0} → ${isSkip ? '跳过求和' : '计入 L(ŷ,y)'}`));
        });

        note.innerHTML = capLv === 1
          ? '<strong>⚠ Rich Caruana 警示：</strong>共享网络容量过小，4 个任务会互相抢占参数导致效果不如各自单训！请把网络容量调大。'
          : `<strong>多任务掩码损失生效中：</strong>3 张图共 12 个标签槽位中，<strong>${known} 项有效标签</strong>参与梯度求和，<strong>${unknown} 项 <code>?</code></strong> 自动跳过不丢弃样本！`;
        cap.textContent = '4 个输出头采用独立 Sigmoid + Logistic 损失求和（而非互斥 Softmax），允许同一张图同时包含车和停车标志。';
        setMetrics('tlmt-metrics', [
          ['计入损失的有效标签', `${known} / 12`, 'green'],
          ['自动跳过的 ? 标签', `${unknown} 项`, 'amber'],
          ['共享网络容量状态', capLv === 1 ? '容量不足 ⚠' : '足够充裕 ✓', capLv === 1 ? 'red' : 'green'],
          ['输出层激活选型', '4 × 独立 Sigmoid', 'blue']
        ]);
      }
    }

    document.querySelectorAll('#tlmt-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#tlmt-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); mode = b.dataset.mode;
      document.getElementById('tl-panel').style.display = mode === 'tl' ? '' : 'none';
      document.getElementById('mt-panel').style.display = mode === 'mt' ? '' : 'none';
      if (mode === 'mt') renderMtGrid();
      renderSVG();
    }));
    document.querySelectorAll('[data-tl-sc]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-tl-sc]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn'); tlSc = b.dataset.tlSc; renderSVG();
    }));
    document.querySelectorAll('#tl-strat .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#tl-strat .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); tlStrat = b.dataset.st; renderSVG();
    }));
    slTlSize.addEventListener('input', renderSVG);
    slMtCap.addEventListener('input', () => { renderMtGrid(); renderSVG(); });

    const MT_PRESETS = {
      mixed: [['1', '0', '?'], ['0', '1', '1'], ['1', '?', '0'], ['0', '0', '?']],
      full: [['1', '0', '1'], ['0', '1', '1'], ['1', '1', '0'], ['0', '0', '1']],
      sparse: [['1', '?', '?'], ['?', '1', '?'], ['?', '?', '1'], ['?', '?', '?']]
    };
    document.querySelectorAll('[data-mt-sc]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-mt-sc]').forEach(x => x.classList.remove('active-btn'));
      b.classList.add('active-btn');
      mtLabels = MT_PRESETS[b.dataset.mtSc].map(r => [...r]);
      renderMtGrid(); renderSVG();
    }));
    renderSVG();
  })();

  /* ==================== LAB 5: End-to-End vs Pipeline Decision Engine ==================== */
  (() => {
    const cv = document.getElementById('cv-e2e');
    const slData = document.getElementById('e2e-data'), vData = document.getElementById('e2e-data-v');
    const verdict = document.getElementById('e2e-verdict');

    const SCENES = {
      speech: {
        name: '语音识别', unit: '小时音频', today: 78, cross: 52,
        scale: p => `${Math.round(50 * Math.pow(2000, p / 100)).toLocaleString()} 小时`,
        pipe: ['音频波形', 'MFCC特征', '音位 Phonemes', '单词', '文本转录'],
        e2e: ['音频波形', '端到端深度网络', '文本转录'],
        note: '3,000 小时时传统音位流水线仍很强；达到 10,000–100,000 小时级后，端到端系统甩开手工音位设计直接胜出。'
      },
      face: {
        name: '人脸门禁识别', unit: '张员工端到端照', today: 22, cross: 72,
        scale: p => `${Math.round(100 * Math.pow(10000, p / 100)).toLocaleString()} 样本`,
        pipe: ['广角门禁图', '① 人脸检测裁剪', '② Siamese 双脸比对', '身份通行'],
        e2e: ['广角门禁图', '直接输出员工 ID', '身份通行'],
        note: '现实中两步分解大获全胜：子任务①和②各自都有海量公开数据，且裁剪后不受距离角度干扰。'
      },
      xray: {
        name: '手部 X 光骨龄估计', unit: '张标注 X 光片', today: 18, cross: 76,
        scale: p => `${Math.round(50 * Math.pow(20000, p / 100)).toLocaleString()} 张`,
        pipe: ['手部 X 光片', '① 分割测量每段骨长', '② 查表比对发育均值', '估计年龄'],
        e2e: ['手部 X 光片', '端到端直接回归年龄', '估计年龄'],
        note: '医疗标注稀缺，拆成“骨骼分割测量 + 医学平均骨长查表”大幅降低了样本需求。'
      },
      drive: {
        name: '自动驾驶规划', unit: '小时实路数据', today: 25, cross: 85,
        scale: p => `${Math.round(100 * Math.pow(10000, p / 100)).toLocaleString()} 小时`,
        pipe: ['图像+雷达', '① 感知车辆行人', '② 路径规划算法', '③ 转向控制'],
        e2e: ['图像+雷达', '直接映射方向盘转角', '转向控制'],
        note: '纯端到端学习极其复杂，目前工业界主流仍采用“深度学习做感知 + 经典控制/规划模块”的多阶段架构。'
      },
      mt: {
        name: '神经机器翻译', unit: '万句平行语料', today: 82, cross: 45,
        scale: p => `${Math.round(2 * Math.pow(5000, p / 100)).toLocaleString()} 万句`,
        pipe: ['源句', '分词/句法树', '短语对齐表', '重排解码', '译文'],
        e2e: ['源句', 'Seq2Seq + Attention', '译文'],
        note: '互联网拥有海量平行翻译语料 (x, y)，端到端神经翻译全面超越手工句法流水线。'
      }
    };
    let curSc = 'speech';

    function draw() {
      const sc = SCENES[curSc];
      const p = +slData.value;
      vData.textContent = sc.scale(p);
      const e2eWins = p >= sc.cross;

      const { ctx, w, h } = prepCanvas(cv);

      // Top half: Pipeline vs E2E architecture strips
      const drawFlow = (y, title, nodes, win, col) => {
        rrect(ctx, 18, y, w - 36, 54, 9);
        ctx.fillStyle = win ? (col === C.green ? C.greenSoft : C.blueSoft) : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = win ? col : C.border;
        ctx.lineWidth = win ? 2 : 1.2; ctx.stroke();
        txt(ctx, (win ? '★ 胜出 · ' : '') + title, 30, y + 15, { size: 11.5, weight: 700, fill: win ? col : C.soft });
        const step = (w - 84) / nodes.length;
        nodes.forEach((nd, i) => {
          const nx = 30 + i * step;
          rrect(ctx, nx, y + 25, step - 14, 22, 5);
          ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = win ? col : '#cbd5e1'; ctx.lineWidth = 1.2; ctx.stroke();
          txt(ctx, nd, nx + (step - 14) / 2, y + 36, { size: 11, weight: 600, fill: C.ink, align: 'center' });
          if (i < nodes.length - 1) txt(ctx, '→', nx + step - 7, y + 36, { size: 12, fill: C.soft, align: 'center' });
        });
      };
      drawFlow(12, '多阶段流水线 (Pipeline)', sc.pipe, !e2eWins, C.blue);
      drawFlow(74, '端到端深度学习 (End-to-End)', sc.e2e, e2eWins, C.green);

      // Bottom half: Data-Performance crossover curves
      const gx = 54, gy = 148, gw = w - 80, gh = h - gy - 30;
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [0.25, 0.5, 0.75, 1].forEach(v => {
        const y = gy + (1 - v) * gh;
        ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke();
      });
      ctx.strokeStyle = C.border; ctx.strokeRect(gx, gy, gw, gh);
      txt(ctx, '端到端 (x, y) 可用数据规模 →', gx + gw / 2, h - 12, { size: 11, font: F_MONO, fill: C.soft, align: 'center' });

      const fPipe = u => 0.52 + 0.30 * (1 - Math.exp(-u / 28));
      const fE2E = u => 0.14 + 0.82 / (1 + Math.exp(-(u - sc.cross + 8) / 14));

      const drawCurve = (fn, col) => {
        ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const x = gx + (i / 100) * gw, y = gy + (1 - clamp(fn(i), 0, 1)) * gh;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      };
      drawCurve(fPipe, C.blue);
      drawCurve(fE2E, C.green);

      const px = gx + (p / 100) * gw;
      ctx.save(); ctx.strokeStyle = C.amber; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px, gy + gh); ctx.stroke(); ctx.restore();
      ctx.fillStyle = C.blue; ctx.beginPath(); ctx.arc(px, gy + (1 - fPipe(p)) * gh, 5, 0, 7); ctx.fill();
      ctx.fillStyle = C.green; ctx.beginPath(); ctx.arc(px, gy + (1 - fE2E(p)) * gh, 5, 0, 7); ctx.fill();

      txt(ctx, 'Pipeline（手工先验强，小数据稳）', gx + 10, gy + 16, { size: 11, weight: 700, fill: C.blue });
      txt(ctx, 'End-to-End（大数据上限更高）', gx + gw - 10, gy + 16, { size: 11, weight: 700, fill: C.greenDark, align: 'right' });

      verdict.innerHTML = `<strong>${sc.name}架构结论：</strong>当前规模下推荐「<b>${e2eWins ? '端到端深度学习' : '多阶段流水线分解'}</b>」。${sc.note}`;
      setMetrics('e2e-metrics', [
        ['当前场景', sc.name, 'blue'],
        ['当前数据规模', sc.scale(p), ''],
        ['架构胜出方', e2eWins ? 'End-to-End ✓' : '多阶段 Pipeline ✓', e2eWins ? 'green' : 'blue'],
        ['超越拐点位置', `进度 ${sc.cross}% 处`, 'amber']
      ]);
    }

    document.querySelectorAll('#e2e-tabs .lab-tab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#e2e-tabs .lab-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); curSc = b.dataset.sc; slData.value = SCENES[curSc].today; draw();
    }));
    document.getElementById('e2e-today').addEventListener('click', () => { slData.value = SCENES[curSc].today; draw(); });
    slData.addEventListener('input', draw);
    slData.value = SCENES[curSc].today;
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
      const s = document.getElementById(id).value.trim().replace(/[%％]/g, '').replace(/−/g, '-');
      return s === '' ? NaN : Number(s);
    };
    const near = (v, t, tol = 0.15) => Number.isFinite(v) && Math.abs(v - t) <= tol;

    ['ex2', 'ex4', 'ex5', 'ex6'].forEach(exId => {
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
        hint: '① 性能上限 ΔE = 10% × 43% = 4.3%，故最低可降至 10% − 4.3% = 5.7%；② 后期错标占比 = 0.6% / 2% = 30%。',
        check: () => {
          const c = parseNum('in-ex1-ceil'), m = parseNum('in-ex1-mis');
          if (near(c, 5.7, 0.1) && near(m, 30, 0.5)) {
            return [true, '全对！① 完美解决大猫最多减少 4.3% 误差，总错误率最低降至 5.7%；② 当总误差缩到 2% 时，固定的 0.6% 错标立刻占到总误差的 30%，此时清洗标签变得非常划算。'];
          }
          return [false, '再核对一下：① 10% × (1 − 43%) = 5.7%；② 0.6% ÷ 2% = 30%。'];
        }
      },
      ex2: {
        hint: '开发集与测试集必须精确瞄准你未来在产品（手机 App）中真正关心的目标分布！网页图只能加入训练集。',
        check: () => {
          const v = chosen.ex2; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex2 .ex-choice'); btns[2].classList.add('right');
          if (v === 2) return [true, '完全正确！把开发集与测试集 100% 锁定在目标手机 App 分布，同时把 20 万网页图 + 剩余 5,000 手机图放进训练集以充分榨取数据规模。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 C：切忌把网页图混入 Dev/Test（否则靶心会歪向网页高清图），也不能浪费 20 万张网页图。'];
        }
      },
      ex3: {
        hint: '可避免偏差 = Train − Human；方差 = Train-Dev − Train；数据不匹配 = Dev − Train-Dev。',
        check: () => {
          const b = parseNum('in-ex3-bias'), va = parseNum('in-ex3-var'), mi = parseNum('in-ex3-mis');
          if (near(b, 1.0, 0.05) && near(va, 0.5, 0.05) && near(mi, 9.0, 0.05)) {
            return [true, '全对！可避免偏差 = 2.0 − 1.0 = 1.0%，方差 = 2.5 − 2.0 = 0.5%，数据不匹配 = 11.5 − 2.5 = 9.0% —— 清晰锁定头号敌人是数据分布不匹配！'];
          }
          return [false, '再算一下：偏差=2.0−1.0=1.0%，方差=2.5−2.0=0.5%，数据不匹配=11.5−2.5=9.0%。'];
        }
      },
      ex4: {
        hint: '1 小时重复噪音会导致合成集覆盖面极窄而严重过拟合；且清洗错标时 Dev 与 Test 必须保持同流程以防分布割裂。',
        check: () => {
          const v = chosen.ex4; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex4 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '完全正确！人耳听起来“逼真”不代表声学空间覆盖充分；同时若决定修 Dev 错标，必须用一致流程同步修 Test。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：切记不能翻看 Test 做误差分析，也不可只修 Dev 而不修 Test。'];
        }
      },
      ex5: {
        hint: '迁移学习要求 |D_A| ≫ |D_B| 且输入同模态；多任务使用独立 Logistic 损失求和并直接跳过 ?。',
        check: () => {
          const v = chosen.ex5; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex5 .ex-choice'); btns[2].classList.add('right');
          if (v === 2) return [true, '完全正确！迁移学习在业界应用远比多任务更普遍，多任务面对部分标注 ? 只需在损失求和中跳过未知项。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 C：反过来小迁大几乎无效，且多任务不能用互斥 Softmax。'];
        }
      },
      ex6: {
        hint: '判断端到端是否胜出的核心问题是：你有没有足够海量的数据直接学从 x 到 y 的映射？分解子任务通常能大幅降低复杂度并获得更多子任务数据。',
        check: () => {
          const v = chosen.ex6; if (v === undefined) return [false, '请先点选一个选项。'];
          const btns = document.querySelectorAll('#ch-ex6 .ex-choice'); btns[1].classList.add('right');
          if (v === 1) return [true, '通关！端到端需要海量直接 (x, y) 对，在数据有限的门禁人脸或医疗骨龄任务中，两阶段分解往往遥遥领先。'];
          btns[v].classList.add('wrong');
          return [false, '正确项为 B：关键在子任务更简单、各子任务数据更易获取，且保留了有效的人类工程先验。'];
        }
      }
    };

    document.querySelectorAll('[data-check]').forEach(btn => btn.addEventListener('click', () => {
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
    }));
    document.querySelectorAll('[data-hint]').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.hint;
      const fb = document.getElementById(`fb-${id}`);
      fb.textContent = '提示：' + SPECS[id].hint;
      fb.className = 'ex-fb show hint';
    }));
  })();
})();
