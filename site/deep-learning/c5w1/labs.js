/* c5w1/labs.js — 《循环序列模型（§1.1–§1.12）》5 套交互式实验室 + 自动判题 */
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

  // ==================== LAB 1: RNN 时间展开与 BPTT 步进器 ====================
  (() => {
    const TOKENS = [
      { w: 'Harry', idx: 4075, y: 1, p: 0.96, a: 0.78 },
      { w: 'Potter', idx: 6830, y: 1, p: 0.94, a: 0.89 },
      { w: 'and', idx: 367, y: 0, p: 0.03, a: -0.25 },
      { w: 'Hermione', idx: 4210, y: 1, p: 0.92, a: 0.81 },
      { w: 'Granger', idx: 3892, y: 1, p: 0.91, a: 0.86 },
      { w: 'invented', idx: 4615, y: 0, p: 0.05, a: -0.44 },
      { w: 'a', idx: 1, y: 0, p: 0.01, a: -0.62 },
      { w: 'new', idx: 6012, y: 0, p: 0.04, a: -0.51 },
      { w: 'spell', idx: 8304, y: 0, p: 0.06, a: -0.38 }
    ];

    const prevBtn = document.getElementById('r1-prev');
    const nextBtn = document.getElementById('r1-next');
    const modeBtn = document.getElementById('r1-mode');
    const stepEl = document.getElementById('r1-step');
    const capEl = document.getElementById('r1-cap');
    const canvas = document.getElementById('cv-rnn');
    if (!canvas) return;

    let t = 1; // 1..9
    let bptt = false;

    function draw() {
      const { ctx, w, h } = prepCanvas(canvas);
      const cur = TOKENS[t - 1];
      if (stepEl) stepEl.textContent = `${bptt ? 'BPTT 倒推' : '前向传播'} t = ${t} / 9`;
      modeBtn.textContent = bptt ? '切回前向传播视角' : '切换到 BPTT 反向传播流';

      txt(ctx, bptt ? '穿越时间反向传播 (BPTT)：梯度从右向左倒流并累加进共享参数 W_a, W_y' : 'RNN 前向时间展开：每步共享同一套 (W_a, b_a, W_y, b_y)', w / 2, 22, {
        size: 12.5, weight: 700, fill: bptt ? C.red : C.blue, align: 'center'
      });

      const startX = 72, stepX = 76;
      const yOut = 72, yHid = 156, yIn = 242;

      // a<0> node
      rrect(ctx, 14, yHid - 18, 40, 36, 6);
      ctx.fillStyle = '#f1ede4'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, 'a<0>', 34, yHid - 4, { size: 10.5, font: F_MONO, weight: 700, fill: C.soft, align: 'center' });
      txt(ctx, '0', 34, yHid + 10, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });

      TOKENS.forEach((tk, i) => {
        const ti = i + 1;
        const cx = startX + i * stepX + 26;
        const visited = bptt ? ti >= t : ti <= t;
        const isCur = ti === t;

        // Horizontal arrow between hidden cells
        const ax0 = i === 0 ? 54 : cx - stepX + 24;
        const ax1 = cx - 24;
        ctx.save();
        if (bptt && ti > t) {
          ctx.strokeStyle = C.red; ctx.lineWidth = 2.2; ctx.setLineDash([4, 3]);
        } else {
          ctx.strokeStyle = visited ? C.blue : C.border;
          ctx.lineWidth = visited ? 2.0 : 1.2;
        }
        ctx.beginPath(); ctx.moveTo(ax0, yHid); ctx.lineTo(ax1, yHid); ctx.stroke();
        // Arrowhead
        const dir = bptt ? -1 : 1;
        const tipX = bptt ? ax0 + 2 : ax1 - 2;
        ctx.beginPath();
        ctx.moveTo(tipX, yHid);
        ctx.lineTo(tipX - dir * 6, yHid - 4);
        ctx.lineTo(tipX - dir * 6, yHid + 4);
        ctx.closePath();
        ctx.fillStyle = (bptt && ti > t) ? C.red : visited ? C.blue : C.border;
        ctx.fill();
        ctx.restore();

        // Output box y^<t>
        rrect(ctx, cx - 26, yOut - 22, 52, 44, 7);
        ctx.fillStyle = isCur ? (tk.y ? C.greenSoft : C.amberSoft) : visited ? '#ffffff' : '#f8f6f1';
        ctx.fill();
        ctx.strokeStyle = isCur ? (tk.y ? C.greenDark : C.amberDark) : visited ? C.border : '#e2ddd3';
        ctx.lineWidth = isCur ? 2.2 : 1;
        ctx.stroke();
        txt(ctx, `ŷ<${ti}>`, cx, yOut - 9, { size: 10, font: F_MONO, fill: C.soft, align: 'center' });
        txt(ctx, visited ? tk.p.toFixed(2) : '—', cx, yOut + 8, {
          size: 11.5, font: F_MONO, weight: 800,
          fill: visited ? (tk.y ? C.greenDark : C.ink2) : C.soft, align: 'center'
        });

        // Vertical arrow hidden -> out
        ctx.strokeStyle = isCur ? (bptt ? C.red : C.greenDark) : C.border;
        ctx.lineWidth = isCur ? 2 : 1.2;
        ctx.beginPath(); ctx.moveTo(cx, yHid - 22); ctx.lineTo(cx, yOut + 22); ctx.stroke();

        // Hidden cell a<t>
        rrect(ctx, cx - 24, yHid - 22, 48, 44, 8);
        ctx.fillStyle = isCur ? (bptt ? C.redSoft : C.blueSoft) : visited ? '#eff6ff' : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = isCur ? (bptt ? C.red : C.blue) : visited ? C.blue : C.border;
        ctx.lineWidth = isCur ? 2.6 : 1.2;
        ctx.stroke();
        txt(ctx, `a<${ti}>`, cx, yHid - 8, { size: 10.5, font: F_MONO, weight: 700, fill: isCur ? (bptt ? C.red : C.blue) : C.ink2, align: 'center' });
        txt(ctx, visited ? tk.a.toFixed(2) : '—', cx, yHid + 9, { size: 10.5, font: F_MONO, fill: C.soft, align: 'center' });

        // Vertical arrow input -> hidden
        ctx.strokeStyle = isCur ? C.blue : C.border;
        ctx.lineWidth = isCur ? 2 : 1.2;
        ctx.beginPath(); ctx.moveTo(cx, yIn - 20); ctx.lineTo(cx, yHid + 22); ctx.stroke();

        // Input word box x<t>
        rrect(ctx, cx - 32, yIn - 20, 64, 42, 6);
        ctx.fillStyle = isCur ? C.blueSoft : '#ffffff'; ctx.fill();
        ctx.strokeStyle = isCur ? C.blue : C.border; ctx.lineWidth = isCur ? 2 : 1; ctx.stroke();
        txt(ctx, tk.w, cx, yIn - 5, { size: 11, font: F_MONO, weight: isCur ? 800 : 600, fill: isCur ? C.blue : C.ink, align: 'center' });
        txt(ctx, `#${tk.idx}`, cx, yIn + 11, { size: 9.5, font: F_MONO, fill: C.soft, align: 'center' });
      });

      const lossT = -(cur.y * Math.log(cur.p) + (1 - cur.y) * Math.log(1 - cur.p));
      if (capEl) capEl.textContent = bptt
        ? `BPTT 第 t=${t} 步（"${cur.w}"）：本步误差 L<${t}>=${lossT.toFixed(3)} 的梯度与右侧未来步回传的梯度 da<${t}> 汇合，共同累加到共享权重 dW_a 与 dW_y！`
        : `前向第 t=${t} 步：读入 One-Hot 词 "${cur.w}" (词典索引 #${cur.idx}) 与上一步隐状态 a<${t - 1}>，输出人名预测概率 ŷ<${t}> = ${cur.p.toFixed(2)}（真实标签 y=${cur.y}）。`;

      setMetrics('r1-metrics', [
        ['当前单词 / 词表索引', `"${cur.w}" (#${cur.idx})`, 'blue'],
        ['人名预测 ŷ<t> vs 真实 y', `${cur.p.toFixed(2)} vs ${cur.y}`, cur.y ? 'green' : ''],
        ['单步交叉熵损失 L<t>', lossT.toFixed(4), 'amber'],
        ['参数共享规则', '全 9 步复用同一套 W_a, W_y', '']
      ]);
    }

    prevBtn.addEventListener('click', () => { t = t > 1 ? t - 1 : 9; draw(); });
    nextBtn.addEventListener('click', () => { t = t < 9 ? t + 1 : 1; draw(); });
    modeBtn.addEventListener('click', () => { bptt = !bptt; draw(); });
    draw();
  })();

  // ==================== LAB 2: 五大 RNN 拓扑 + 语言模型自回归采样器 ====================
  (() => {
    const TOPOS = {
      o2o: { name: '一对一 (One-to-One)', ex: '传统分类/回归', inN: 1, outN: 1, shift: 0, desc: 'T_x = T_y = 1，等价于标准前馈神经网络。' },
      o2m: { name: '一对多 (One-to-Many)', ex: '音乐生成 / 图像描述', inN: 1, outN: 4, shift: 0, desc: '仅首步输入风格/种子，每步输出 ŷ<t> 回流为下一步输入！' },
      m2o: { name: '多对一 (Many-to-One)', ex: '电影情感分类 (1–5 星)', inN: 4, outN: 1, shift: 3, desc: '读完整个序列，仅在最后时间步输出情感评分。' },
      m2me: { name: '多对多 (T_x = T_y)', ex: '命名实体识别 (NER)', inN: 4, outN: 4, shift: 0, desc: '每个输入时间步同步输出一个预测标签。' },
      m2mu: { name: '多对多 (T_x ≠ T_y)', ex: '机器翻译 (法→英)', inN: 3, outN: 3, shift: 3, desc: '编码器 (Encoder) 先读完源句，解码器 (Decoder) 再逐词生成目标句！' }
    };

    // Toy Markov-RNN next-token logits for interactive autoregressive sampling
    const NEXT_LOGITS = {
      '<BOS>': [['Cats', 2.4], ['The', 2.1], ['Deep', 1.6], ['A', 1.2]],
      'Cats': [['average', 2.5], ['sleep', 2.0], ['love', 1.5], ['often', 1.1]],
      'The': [['apple', 2.3], ['cat', 2.2], ['model', 1.6], ['sun', 1.0]],
      'Deep': [['learning', 2.8], ['models', 1.7], ['networks', 1.6], ['oceans', 0.4]],
      'A': [['new', 2.3], ['small', 1.8], ['recurrent', 1.7], ['cat', 1.2]],
      'average': [['15', 2.6], ['many', 1.5], ['about', 1.4], ['ten', 1.0]],
      '15': [['hours', 2.9], ['minutes', 1.4], ['days', 0.8], ['<EOS>', 0.2]],
      'hours': [['of', 2.5], ['daily', 1.7], ['<EOS>', 1.4], ['per', 1.2]],
      'of': [['sleep', 2.6], ['data', 1.7], ['rest', 1.4], ['work', 1.0]],
      'sleep': [['a', 2.3], ['daily', 1.8], ['<EOS>', 1.7], ['well', 1.1]],
      'a': [['day', 2.8], ['week', 1.4], ['lot', 1.3], ['night', 1.0]],
      'day': [['<EOS>', 3.2], ['and', 1.1], ['long', 0.8], ['again', 0.5]],
      'apple': [['and', 2.6], ['pie', 1.8], ['salad', 1.5], ['<EOS>', 0.7]],
      'and': [['pear', 2.6], ['orange', 1.7], ['pair', 0.2], ['banana', 1.4]],
      'pear': [['salad', 2.8], ['juice', 1.5], ['pie', 1.2], ['<EOS>', 0.9]],
      'pair': [['salad', 0.5], ['of', 2.6], ['<EOS>', 0.9], ['shoes', 1.1]],
      'salad': [['was', 2.5], ['is', 2.1], ['<EOS>', 1.8], ['tastes', 1.4]],
      'learning': [['powers', 2.2], ['transforms', 2.0], ['is', 1.9], ['<EOS>', 1.0]],
      'DEFAULT': [['is', 1.9], ['was', 1.8], ['amazing', 1.7], ['<EOS>', 2.1]]
    };

    const tabsEl = document.getElementById('r2-tabs');
    const tempEl = document.getElementById('r2-temp'), tempV = document.getElementById('r2-temp-v');
    const sampleBtn = document.getElementById('r2-sample');
    const resetBtn = document.getElementById('r2-reset');
    const capEl = document.getElementById('r2-cap');
    const canvas = document.getElementById('cv-lm');
    if (!canvas) return;

    let curTopo = 'm2mu';
    let seq = [];
    let jointP = 1.0;
    let rngSeed = 42;
    function nextRand() {
      rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
      return rngSeed / 4294967296;
    }

    function getDist(prevTok, temp) {
      const raw = NEXT_LOGITS[prevTok] || NEXT_LOGITS.DEFAULT;
      const exps = raw.map(([w, z]) => [w, Math.exp(z / temp)]);
      const Z = exps.reduce((s, [, e]) => s + e, 0);
      return exps.map(([w, e]) => [w, e / Z]);
    }

    function draw() {
      const temp = +tempEl.value;
      tempV.textContent = temp.toFixed(1);
      const tp = TOPOS[curTopo];
      const { ctx, w, h } = prepCanvas(canvas);

      // Left panel: Selected RNN Topology Diagram
      rrect(ctx, 18, 16, 336, 276, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, tp.name, 186, 38, { size: 13, weight: 800, fill: C.blue, align: 'center' });
      txt(ctx, `典型任务：${tp.ex}`, 186, 58, { size: 11.5, fill: C.soft, align: 'center' });

      const totalSteps = curTopo === 'm2mu' ? 6 : Math.max(tp.inN, tp.outN);
      const sx = 186 - ((totalSteps - 1) * 48) / 2;
      for (let i = 0; i < totalSteps; i++) {
        const cx = sx + i * 48;
        const isEnc = curTopo === 'm2mu' && i < 3;
        const isDec = curTopo === 'm2mu' && i >= 3;
        if (i > 0) {
          ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(cx - 32, 152); ctx.lineTo(cx - 16, 152); ctx.stroke();
        }
        // Hidden circle
        ctx.beginPath(); ctx.arc(cx, 152, 15, 0, Math.PI * 2);
        ctx.fillStyle = isDec ? C.greenSoft : C.blueSoft; ctx.fill();
        ctx.strokeStyle = isDec ? C.greenDark : C.blue; ctx.lineWidth = 1.8; ctx.stroke();
        txt(ctx, `a${i + 1}`, cx, 152, { size: 10, font: F_MONO, weight: 700, fill: isDec ? C.greenDark : C.blue, align: 'center' });

        // Input node?
        if (i < tp.inN) {
          ctx.strokeStyle = C.blue; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(cx, 194); ctx.lineTo(cx, 168); ctx.stroke();
          rrect(ctx, cx - 14, 194, 28, 22, 5);
          ctx.fillStyle = '#eff6ff'; ctx.fill(); ctx.stroke();
          txt(ctx, `x${i + 1}`, cx, 205, { size: 10, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
        }
        // Output node?
        const outIdx = i - tp.shift;
        if (outIdx >= 0 && outIdx < tp.outN) {
          ctx.strokeStyle = C.greenDark; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(cx, 136); ctx.lineTo(cx, 112); ctx.stroke();
          rrect(ctx, cx - 15, 88, 30, 24, 5);
          ctx.fillStyle = C.greenSoft; ctx.fill(); ctx.stroke();
          txt(ctx, `ŷ${outIdx + 1}`, cx, 100, { size: 10, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });
        }
      }
      if (curTopo === 'm2mu') {
        txt(ctx, '← Encoder →', sx + 48, 232, { size: 10.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });
        txt(ctx, '← Decoder →', sx + 192, 232, { size: 10.5, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });
      }
      txt(ctx, tp.desc, 186, 266, { size: 11, fill: C.ink2, align: 'center' });

      // Right panel: Live Autoregressive LM Sampler
      const rx = 372, ry = 16, rw = 370, rh = 276;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '自回归语言模型采样器 (np.random.choice)', rx + rw / 2, 38, { size: 12.5, weight: 800, fill: C.ink, align: 'center' });

      const ended = seq.length > 0 && seq[seq.length - 1].w === '<EOS>';
      const lastTok = seq.length === 0 ? '<BOS>' : seq[seq.length - 1].w;
      const dist = ended ? [] : getDist(lastTok, temp);

      // Generated sentence strip
      rrect(ctx, rx + 16, 56, rw - 32, 48, 7);
      ctx.fillStyle = '#faf8f4'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      const sentText = seq.length ? seq.map(s => s.w).join(' ') : '(等待从 x<1>=0 开始采样第一个词...)';
      txt(ctx, sentText, rx + 26, 80, { size: 12, font: F_MONO, weight: 700, fill: seq.length ? C.blue : C.soft });

      // Softmax probability bars for next step
      txt(ctx, ended ? '已采出 <EOS> 句尾标记，生成结束！' : `下一步 Softmax 分布 P(y<${seq.length + 1}> | "${lastTok}")：`, rx + 18, 124, {
        size: 11.5, font: F_MONO, weight: 700, fill: ended ? C.greenDark : C.ink2
      });
      dist.forEach(([tok, p], i) => {
        const by = 144 + i * 28;
        const bw = Math.max(8, p * 210);
        txt(ctx, tok, rx + 22, by + 9, { size: 11.5, font: F_MONO, weight: 700, fill: C.ink });
        rrect(ctx, rx + 104, by + 1, bw, 17, 4);
        ctx.fillStyle = tok === '<EOS>' ? C.amberDark : C.blue; ctx.fill();
        txt(ctx, `${(p * 100).toFixed(1)}%`, rx + 112 + bw, by + 9, { size: 11, font: F_MONO, weight: 700, fill: C.ink2 });
      });

      txt(ctx, `链式联合概率 P(句) = ${jointP < 1e-3 ? jointP.toExponential(2) : jointP.toFixed(4)}`, rx + 18, 270, {
        size: 11.5, font: F_MONO, weight: 700, fill: C.greenDark
      });

      if (capEl) capEl.textContent = ended
        ? `句子生成完成："${sentText}"，链式联合概率 = ${jointP.toExponential(2)}。点「重置句首」再采一句或调节温度感受随机性变化！`
        : `训练语言模型时喂入真实上一词 y<t-1>；而采样生成新句时，把上一步随机抽出的 ŷ<t-1> ("${lastTok}") 喂回下一步！`;

      setMetrics('r2-metrics', [
        ['当前浏览拓扑', tp.name, 'blue'],
        ['已采样词数', `${seq.length} 步`, ''],
        ['整句链式概率', jointP < 1e-3 ? jointP.toExponential(2) : jointP.toFixed(4), 'green'],
        ['采样温度 T', `${temp.toFixed(1)} (${temp < 0.7 ? '保守' : temp > 1.1 ? '奔放' : '均衡'})`, 'amber']
      ]);
    }

    sampleBtn.addEventListener('click', () => {
      if (seq.length > 0 && seq[seq.length - 1].w === '<EOS>') { seq = []; jointP = 1.0; }
      if (seq.length >= 8) { seq.push({ w: '<EOS>', p: 0.9 }); jointP *= 0.9; draw(); return; }
      const lastTok = seq.length === 0 ? '<BOS>' : seq[seq.length - 1].w;
      const dist = getDist(lastTok, +tempEl.value);
      let r = nextRand(), acc = 0, pick = dist[0];
      for (const item of dist) { acc += item[1]; if (r <= acc) { pick = item; break; } }
      seq.push({ w: pick[0], p: pick[1] });
      jointP *= pick[1];
      draw();
    });
    resetBtn.addEventListener('click', () => { seq = []; jointP = 1.0; draw(); });
    tempEl.addEventListener('input', draw);
    tabsEl.querySelectorAll('.lab-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        curTopo = btn.dataset.t;
        tabsEl.querySelectorAll('.lab-tab').forEach(b => b.classList.toggle('active', b === btn));
        draw();
      });
    });
    draw();
  })();

  // ==================== LAB 3: 梯度消失 / 爆炸 & Gradient Clipping ====================
  (() => {
    const lamEl = document.getElementById('r3-lam'), lamV = document.getElementById('r3-lam-v');
    const tEl = document.getElementById('r3-t'), tV = document.getElementById('r3-t-v');
    const thrEl = document.getElementById('r3-thr'), thrV = document.getElementById('r3-thr-v');
    const vanBtn = document.getElementById('r3-van');
    const expBtn = document.getElementById('r3-exp');
    const capEl = document.getElementById('r3-cap');
    const canvas = document.getElementById('cv-clip');
    if (!canvas) return;

    function draw() {
      const lam = +lamEl.value, T = +tEl.value, thr = +thrEl.value;
      lamV.textContent = lam.toFixed(2); tV.textContent = T; thrV.textContent = thr.toFixed(1);

      const rawVals = [], clipVals = [];
      for (let k = 0; k <= T; k++) {
        const g = Math.pow(lam, k);
        rawVals.push(g);
        clipVals.push(Math.min(g, thr));
      }
      const gEnd = rawVals[T], gClipEnd = clipVals[T];
      const maxPlot = Math.max(thr * 1.4, Math.min(thr * 3.2, Math.max(...rawVals)));

      const { ctx, w, h } = prepCanvas(canvas);
      const gx0 = 64, gx1 = w - 34, gy0 = 42, gy1 = h - 46;
      const mapX = k => gx0 + (k / T) * (gx1 - gx0);
      const mapY = v => gy1 - (Math.min(v, maxPlot) / maxPlot) * (gy1 - gy0);

      // Axes & grid
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = gy0 + (i / 4) * (gy1 - gy0);
        ctx.beginPath(); ctx.moveTo(gx0, y); ctx.lineTo(gx1, y); ctx.stroke();
        const val = maxPlot * (1 - i / 4);
        txt(ctx, val >= 10 ? val.toFixed(0) : val.toFixed(2), gx0 - 8, y, { size: 10.5, font: F_MONO, fill: C.soft, align: 'right' });
      }
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx0, gy1); ctx.lineTo(gx1, gy1); ctx.stroke();

      // Clipping threshold horizontal line
      const yThr = mapY(thr);
      ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = C.amberDark; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(gx0, yThr); ctx.lineTo(gx1, yThr); ctx.stroke(); ctx.restore();
      txt(ctx, `梯度裁剪上限 M = ${thr.toFixed(1)}`, gx1 - 6, yThr - 10, { size: 11, font: F_MONO, weight: 700, fill: C.amberDark, align: 'right' });

      // Raw gradient curve (red dashed)
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = C.red; ctx.lineWidth = 2.4; ctx.beginPath();
      rawVals.forEach((v, k) => {
        const px = mapX(k), py = mapY(v);
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke(); ctx.restore();

      // Clipped gradient curve (green solid)
      ctx.strokeStyle = C.greenDark; ctx.lineWidth = 2.8; ctx.beginPath();
      clipVals.forEach((v, k) => {
        const px = mapX(k), py = mapY(v);
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();

      txt(ctx, 'BPTT 倒推时间步数 k（从句尾 was/were 回传至句首 cat/cats）', (gx0 + gx1) / 2, h - 18, { size: 11.5, fill: C.ink2, align: 'center' });
      txt(ctx, '— 裁剪后梯度 ||g_clip||', gx0 + 12, 22, { size: 11.5, weight: 700, fill: C.greenDark });
      txt(ctx, '-- 原始梯度 λ^k', gx0 + 186, 22, { size: 11.5, weight: 700, fill: C.red });

      const regime = lam > 1.02 ? '梯度爆炸区（裁剪生效 ✓）' : lam < 0.98 ? '梯度消失区（裁剪无能为力！）' : '临界平稳区';
      if (capEl) capEl.textContent = lam > 1.02
        ? `λ=${lam.toFixed(2)} > 1：经过 ${T} 步原始梯度飙升至 ${gEnd > 999 ? gEnd.toExponential(1) : gEnd.toFixed(1)}（面临 NaN 崩溃），Gradient Clipping 将其稳稳封顶在 ${gClipEnd.toFixed(1)}！`
        : lam < 0.98
          ? `λ=${lam.toFixed(2)} < 1：经过 ${T} 步梯度已衰减至 ${gEnd < 1e-3 ? gEnd.toExponential(2) : gEnd.toFixed(4)}！由于从未碰到上限 M，Gradient Clipping 毫无作用——必须换用 GRU / LSTM！`
          : 'λ=1.00：理想恒等传播（正是 GRU/LSTM 记忆细胞高速路所模拟的目标！）。';

      setMetrics('r3-metrics', [
        [`第 ${T} 步原始梯度 λ^T`, gEnd > 999 || gEnd < 1e-3 ? gEnd.toExponential(2) : gEnd.toFixed(3), lam > 1.02 ? 'red' : lam < 0.98 ? 'amber' : 'green'],
        ['经裁剪后梯度', gClipEnd < 1e-3 ? gClipEnd.toExponential(2) : gClipEnd.toFixed(3), 'green'],
        ['当前梯度状态', regime, lam > 1.02 ? 'blue' : lam < 0.98 ? 'red' : 'green'],
        ['推荐修复武器', lam > 1.02 ? 'Gradient Clipping' : lam < 0.98 ? 'GRU / LSTM 门控' : '保持平稳', '']
      ]);
    }

    [lamEl, tEl, thrEl].forEach(el => el.addEventListener('input', draw));
    vanBtn.addEventListener('click', () => { lamEl.value = '0.75'; tEl.value = '24'; draw(); });
    expBtn.addEventListener('click', () => { lamEl.value = '1.25'; tEl.value = '20'; draw(); });
    draw();
  })();

  // ==================== LAB 4: GRU vs LSTM 门控记忆高速公路 ====================
  (() => {
    const WORDS = ['The', 'cat', 'which', 'already', 'ate', 'three', 'fish', 'was/were?'];
    const archEl = document.getElementById('r4-arch');
    const gfEl = document.getElementById('r4-gf'), gfV = document.getElementById('r4-gf-v');
    const guEl = document.getElementById('r4-gu'), guV = document.getElementById('r4-gu-v');
    const goEl = document.getElementById('r4-go'), goV = document.getElementById('r4-go-v');
    const idealBtn = document.getElementById('r4-ideal');
    const forgetBtn = document.getElementById('r4-forget');
    const capEl = document.getElementById('r4-cap');
    const canvas = document.getElementById('cv-gate');
    if (!canvas) return;

    function draw() {
      const arch = archEl.value;
      const gu = +guEl.value;
      const gf = arch === 'gru' ? +(1 - gu).toFixed(2) : +gfEl.value;
      const go = arch === 'gru' ? 1.0 : +goEl.value;
      gfV.textContent = gf.toFixed(2) + (arch === 'gru' ? ' (=1−Γu)' : '');
      guV.textContent = gu.toFixed(2);
      goV.textContent = go.toFixed(2);

      // Simulate cell memory c<t> encoding "subject is singular (+1.0)"
      // t=0 ("The"): c=0; t=1 ("cat"): write c=+1.0; t=2..6 (clause): c = gf*c_prev + gu*c_tilde (noise ~ -0.15)
      const cTrace = [0.0, 1.0];
      const clauseNoise = [-0.12, 0.05, -0.18, -0.10, -0.15, -0.05];
      for (let i = 2; i < WORDS.length; i++) {
        const cNext = gf * cTrace[i - 1] + gu * clauseNoise[i - 2];
        cTrace.push(cNext);
      }
      const cFinal = cTrace[WORDS.length - 1];
      const aFinal = arch === 'gru' ? cFinal : go * Math.tanh(cFinal);
      const pWas = 1 / (1 + Math.exp(-4.2 * aFinal));

      const { ctx, w, h } = prepCanvas(canvas);

      // Memory highway chart
      const gx0 = 54, gx1 = 548, gy0 = 46, gy1 = 232;
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      [0, 0.5, 1.0].forEach(v => {
        const y = gy1 - v * (gy1 - gy0);
        ctx.beginPath(); ctx.moveTo(gx0, y); ctx.lineTo(gx1, y); ctx.stroke();
        txt(ctx, v.toFixed(1), gx0 - 10, y, { size: 10.5, font: F_MONO, fill: C.soft, align: 'right' });
      });
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx0, gy1); ctx.lineTo(gx1, gy1); ctx.stroke();
      txt(ctx, `${arch.toUpperCase()} 记忆细胞 c<t> 沿句子的单复数记忆保真度`, (gx0 + gx1) / 2, 22, { size: 12.5, weight: 700, fill: C.blue, align: 'center' });

      // Plot cTrace highway
      const stepX = (gx1 - gx0) / (WORDS.length - 1);
      ctx.strokeStyle = C.blue; ctx.lineWidth = 3.2; ctx.beginPath();
      cTrace.forEach((v, i) => {
        const px = gx0 + i * stepX;
        const py = gy1 - Math.max(-0.15, Math.min(1.05, v)) * (gy1 - gy0);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();

      cTrace.forEach((v, i) => {
        const px = gx0 + i * stepX;
        const py = gy1 - Math.max(-0.15, Math.min(1.05, v)) * (gy1 - gy0);
        ctx.beginPath(); ctx.arc(px, py, i === 1 || i === WORDS.length - 1 ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = i === 1 ? C.greenDark : i === WORDS.length - 1 ? C.amberDark : C.blue;
        ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
        txt(ctx, v.toFixed(2), px, py - 14, { size: 10, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
        txt(ctx, WORDS[i], px, gy1 + 18, { size: 11, font: F_MONO, weight: i === 1 || i === WORDS.length - 1 ? 800 : 500, fill: i === 1 ? C.greenDark : C.ink2, align: 'center' });
      });
      txt(ctx, '★ 写入单数主语 (+1.0)', gx0 + stepX, gy1 + 38, { size: 10, weight: 700, fill: C.greenDark, align: 'center' });

      // Right prediction bar: P(was) vs P(were)
      const rx = 574, ry = 36, rw = 166, rh = 236;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, '句尾动词预测', rx + rw / 2, ry + 20, { size: 12.5, weight: 800, align: 'center' });

      const bars = [
        ['was (单数✓)', pWas, C.greenDark],
        ['were (复数✗)', 1 - pWas, C.red]
      ];
      bars.forEach(([lbl, p, col], i) => {
        const bx = rx + 26 + i * 68;
        const bh = Math.max(8, p * 124);
        rrect(ctx, bx, ry + 182 - bh, 46, bh, 5);
        ctx.fillStyle = col; ctx.fill();
        txt(ctx, `${(p * 100).toFixed(0)}%`, bx + 23, ry + 170 - bh, { size: 11.5, font: F_MONO, weight: 800, fill: col, align: 'center' });
        txt(ctx, lbl.split(' ')[0], bx + 23, ry + 198, { size: 11, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
      });
      txt(ctx, pWas >= 0.75 ? '✓ 牢记单数主语！' : '✗ 记忆衰减，猜错风险高', rx + rw / 2, ry + 220, {
        size: 11, weight: 700, fill: pWas >= 0.75 ? C.greenDark : C.red, align: 'center'
      });

      if (capEl) capEl.textContent = arch === 'gru'
        ? `GRU 模式（2 门耦合）：令从句更新门 Γ_u=${gu.toFixed(2)}，旧记忆保留率 (1−Γ_u)=${gf.toFixed(2)}；句尾记忆留存 c=${cFinal.toFixed(2)}，P("was")=${(pWas * 100).toFixed(1)}%。`
        : `LSTM 模式（3 门独立）：从句遗忘门 Γ_f=${gf.toFixed(2)}、更新门 Γ_u=${gu.toFixed(2)}、输出门 Γ_o=${go.toFixed(2)}；句尾 c=${cFinal.toFixed(2)} → a=${aFinal.toFixed(2)}，P("was")=${(pWas * 100).toFixed(1)}%。`;

      setMetrics('r4-metrics', [
        ['门控架构', arch === 'lstm' ? 'LSTM (3 门)' : 'GRU (2 门)', 'blue'],
        ['句尾记忆细胞 c<8>', cFinal.toFixed(3), cFinal > 0.6 ? 'green' : 'red'],
        ['句尾隐藏输出 a<8>', aFinal.toFixed(3), ''],
        ['正确预测 P("was")', `${(pWas * 100).toFixed(1)}%`, pWas >= 0.75 ? 'green' : 'red']
      ]);
    }

    [archEl, gfEl, guEl, goEl].forEach(el => el.addEventListener('input', draw));
    idealBtn.addEventListener('click', () => { gfEl.value = '1.00'; guEl.value = '0.00'; goEl.value = '1.00'; draw(); });
    forgetBtn.addEventListener('click', () => { archEl.value = 'lstm'; gfEl.value = '0.50'; guEl.value = '0.40'; draw(); });
    draw();
  })();

  // ==================== LAB 5: 双向 BRNN 消歧 & 深层 RNN 展开图 ====================
  (() => {
    const sentEl = document.getElementById('r5-sent');
    const dirEl = document.getElementById('r5-dir');
    const deepBtn = document.getElementById('r5-deep');
    const capEl = document.getElementById('r5-cap');
    const canvas = document.getElementById('cv-brnn');
    if (!canvas) return;

    let deepView = false;

    function draw() {
      const isPres = sentEl.value === 'pres';
      const isBi = dirEl.value === 'bi';
      const words = isPres
        ? ['He', 'said', 'Teddy', 'Roosevelt', 'was', 'great']
        : ['He', 'said', 'Teddy', 'bears', 'are', 'sale'];

      const { ctx, w, h } = prepCanvas(canvas);
      deepBtn.textContent = deepView ? '返回双向 BRNN 消歧视图' : '切换 3 层深层 RNN 架构图';

      if (!deepView) {
        txt(ctx, `${isBi ? '双向 BRNN' : '单向 RNN'} 命名实体判别：聚焦第 3 词 "Teddy" 是否为人名`, w / 2, 22, {
          size: 13, weight: 800, fill: isBi ? C.greenDark : C.amberDark, align: 'center'
        });

        const startX = 76, stepX = 122;
        const yOut = 66, yFwd = 142, yBwd = 194, yIn = 258;

        words.forEach((wd, i) => {
          const cx = startX + i * stepX;
          const isTarget = i === 2;
          const isClue = i === 3;

          // Forward links (blue ->)
          if (i > 0) {
            ctx.strokeStyle = C.blue; ctx.lineWidth = i <= 2 ? 2.6 : 1.4;
            ctx.beginPath(); ctx.moveTo(cx - stepX + 26, yFwd); ctx.lineTo(cx - 26, yFwd); ctx.stroke();
            txt(ctx, '▶', cx - 28, yFwd, { size: 9, fill: C.blue, align: 'center' });
          }
          // Backward links (green <-)
          if (isBi && i < words.length - 1) {
            ctx.strokeStyle = C.greenDark; ctx.lineWidth = i >= 2 ? 2.6 : 1.4;
            ctx.beginPath(); ctx.moveTo(cx + stepX - 26, yBwd); ctx.lineTo(cx + 26, yBwd); ctx.stroke();
            txt(ctx, '◀', cx + 28, yBwd, { size: 9, fill: C.greenDark, align: 'center' });
          }

          // Forward cell
          rrect(ctx, cx - 26, yFwd - 15, 52, 30, 6);
          ctx.fillStyle = isTarget ? C.blueSoft : '#ffffff'; ctx.fill();
          ctx.strokeStyle = C.blue; ctx.lineWidth = isTarget ? 2.2 : 1.2; ctx.stroke();
          txt(ctx, `→a<${i + 1}>`, cx, yFwd, { size: 10.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

          // Backward cell (if Bi)
          if (isBi) {
            rrect(ctx, cx - 26, yBwd - 15, 52, 30, 6);
            ctx.fillStyle = isTarget || isClue ? C.greenSoft : '#ffffff'; ctx.fill();
            ctx.strokeStyle = C.greenDark; ctx.lineWidth = isTarget || isClue ? 2.2 : 1.2; ctx.stroke();
            txt(ctx, `←a<${i + 1}>`, cx, yBwd, { size: 10.5, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });
          }

          // Input token
          rrect(ctx, cx - 42, yIn - 16, 84, 32, 6);
          ctx.fillStyle = isTarget ? C.amberSoft : isClue ? C.greenSoft : '#f8f6f1'; ctx.fill();
          ctx.strokeStyle = isTarget ? C.amberDark : isClue ? C.greenDark : C.border; ctx.lineWidth = isTarget || isClue ? 2 : 1; ctx.stroke();
          txt(ctx, wd, cx, yIn, { size: 12, font: F_MONO, weight: isTarget || isClue ? 800 : 600, fill: C.ink, align: 'center' });

          // Target output badge above Teddy
          if (isTarget) {
            const prob = !isBi ? 0.50 : isPres ? 0.97 : 0.03;
            rrect(ctx, cx - 54, yOut - 20, 108, 40, 8);
            ctx.fillStyle = !isBi ? C.amberSoft : isPres ? C.greenSoft : C.redSoft; ctx.fill();
            ctx.strokeStyle = !isBi ? C.amberDark : isPres ? C.greenDark : C.red; ctx.lineWidth = 2.2; ctx.stroke();
            txt(ctx, `P(人名)=${(prob * 100).toFixed(0)}%`, cx, yOut - 6, { size: 11.5, font: F_MONO, weight: 800, fill: !isBi ? C.amberDark : isPres ? C.greenDark : C.red, align: 'center' });
            txt(ctx, !isBi ? '无法区分！' : isPres ? '✓ 罗斯福(人名)' : '✓ 泰迪熊(非人名)', cx, yOut + 10, { size: 10.5, weight: 700, fill: C.ink, align: 'center' });
          }
        });

        const prob = !isBi ? '50%（盲猜）' : isPres ? '97%（准确判为人名 ✓）' : '3%（准确排除人名 ✓）';
        if (capEl) capEl.textContent = !isBi
          ? '单向 RNN 在 t=3 时只见过 "He said Teddy"，两句完全一模一样，无法分辨罗斯福总统还是泰迪熊！'
          : `双向 BRNN 借助反向链 ←a<4> 传来未来关键词 "${words[3]}"，瞬间化解歧义！`;

        setMetrics('r5-metrics', [
          ['聚焦目标词', '"Teddy" (t=3)', 'blue'],
          ['决定性后文线索', `"${words[3]}" (t=4)`, 'green'],
          ['人名判定置信度', prob, isBi ? 'green' : 'amber'],
          ['是否需要完整句子', isBi ? '是（不可流式单向抢跑）' : '否（可逐词流式输出）', '']
        ]);
      } else {
        // 3-layer Deep RNN diagram highlighting a^[2]<3>
        txt(ctx, '3 层深层循环神经网络（Deep RNN）：高亮 a^[2]<3> 的双路输入依赖', w / 2, 22, { size: 13, weight: 800, fill: C.purple, align: 'center' });
        const cols = [1, 2, 3, 4], layers = [1, 2, 3];
        const x0 = 156, dx = 148, yBase = 230, dy = 66;

        layers.forEach(l => {
          txt(ctx, `Layer ${l}`, 44, yBase - (l - 1) * dy, { size: 12, font: F_MONO, weight: 700, fill: l === 2 ? C.purple : C.soft });
          cols.forEach((c, ci) => {
            const cx = x0 + ci * dx;
            const cy = yBase - (l - 1) * dy;
            const isFocus = l === 2 && c === 3;
            const isSrc = (l === 2 && c === 2) || (l === 1 && c === 3);

            if (ci > 0) {
              ctx.strokeStyle = isFocus ? C.purple : C.border;
              ctx.lineWidth = isFocus ? 2.6 : 1.4;
              ctx.beginPath(); ctx.moveTo(cx - dx + 38, cy); ctx.lineTo(cx - 38, cy); ctx.stroke();
            }
            if (l > 1) {
              ctx.strokeStyle = isFocus ? C.greenDark : C.border;
              ctx.lineWidth = isFocus ? 2.6 : 1.4;
              ctx.beginPath(); ctx.moveTo(cx, cy + dy - 18); ctx.lineTo(cx, cy + 18); ctx.stroke();
            }

            rrect(ctx, cx - 38, cy - 18, 76, 36, 7);
            ctx.fillStyle = isFocus ? 'rgba(124,58,237,0.16)' : isSrc ? C.greenSoft : '#ffffff'; ctx.fill();
            ctx.strokeStyle = isFocus ? C.purple : isSrc ? C.greenDark : C.border;
            ctx.lineWidth = isFocus || isSrc ? 2.2 : 1.2; ctx.stroke();
            txt(ctx, `a^[${l}]<${c}>`, cx, cy, { size: 11.5, font: F_MONO, weight: 800, fill: isFocus ? C.purple : C.ink, align: 'center' });
          });
        });

        txt(ctx, 'a^[2]<3> = g( W_a^[2] [ a^[2]<2> (本层左邻),  a^[1]<3> (下层当前) ] + b_a^[2] )', w / 2, h - 22, {
          size: 12, font: F_MONO, weight: 700, fill: C.purple, align: 'center'
        });
        if (capEl) capEl.textContent = '由于时间维度已展开很深，RNN 纵向堆叠 3 层即属较深网络；每一层在全部时间步共享本层权重 W_a^[l]。';
        setMetrics('r5-metrics', [
          ['高亮节点', 'a^[2]<3>', 'blue'],
          ['水平历史输入', 'a^[2]<2> (同层上一刻)', 'amber'],
          ['垂直低层输入', 'a^[1]<3> (下层同时刻)', 'green'],
          ['典型循环深度', '2–3 层（而非 100 层）', '']
        ]);
      }
    }

    [sentEl, dirEl].forEach(el => el.addEventListener('change', () => { deepView = false; draw(); }));
    deepBtn.addEventListener('click', () => { deepView = !deepView; draw(); });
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
  ['ex3', 'ex5', 'ex6'].forEach(id => {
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
    ex1: '提示：W_aa 维度 (100, 100)，W_ax 维度 (100, 10000)，二者水平拼成 W_a 后行数不变、列数相加。',
    ex2: '提示：（1）10000 + 2 个特殊标记；（2）直接按条件概率链式法则把三个数相乘：0.2 × 0.5 × 0.1。',
    ex3: '提示：Gradient Clipping 专治梯度爆炸（NaN）；长程梯度消失必须靠 GRU/LSTM 门控记忆机制。',
    ex4: '提示：（1）0.2 × (−0.5) + 0.9 × 1.0 = −0.1 + 0.9；（2）0 × (−0.5) + 1.0 × 1.0。',
    ex5: '提示：BRNN 的反向层是前向推理中从右向左扫一遍句子，需先拿到完整句子，可搭配 RNN/GRU/LSTM。',
    ex6: '提示：记住门数对比（GRU 2 门、LSTM 3 门），以及深层 RNN 节点同时接受左侧同层和下方低层两路输入。'
  };

  const CHECKERS = {
    ex1() {
      const r = parseNum('in-ex1-r'), c = parseNum('in-ex1-c');
      if (r === 100 && c === 10100) {
        setFb('ex1', true, '精准无误！W_a 维度为 <b>(100, 10100)</b>，与纵向拼接的 10,100 维向量 [a<t-1>, x<t>] 相乘恰好输出 100 维新隐状态！');
      } else {
        setFb('ex1', false, '请检查：行数等于隐藏单元数 100，列数等于 100 + 10000 = 10100。');
      }
    },
    ex2() {
      const v = parseNum('in-ex2-v'), p = parseNum('in-ex2-p');
      if (v === 10002 && Math.abs(p - 0.01) < 1e-5) {
        setFb('ex2', true, '全对！词表加 <UNK>、<EOS> 共 <b>10,002</b> 维 Softmax；三词联合概率 = 0.2 × 0.5 × 0.1 = <b>0.01</b>。');
      } else {
        setFb('ex2', false, '请核对：10000 + 2 = 10002；0.2 × 0.5 × 0.1 = 0.01。');
      }
    },
    ex3() {
      if (choiceSel.ex3 === '1') {
        setFb('ex3', true, '完全正确！梯度修剪轻松驯服梯度爆炸，而门控细胞（GRU/LSTM）才是破解长程梯度消失的根本武器！');
      } else {
        setFb('ex3', false, '不正确，请回看 LAB 3 实验结论：梯度修剪对 λ<1 的梯度消失完全不起作用。');
      }
    },
    ex4() {
      const c1 = parseNum('in-ex4-c1'), c2 = parseNum('in-ex4-c2');
      if (Math.abs(c1 - 0.8) < 1e-4 && Math.abs(c2 - 1.0) < 1e-4) {
        setFb('ex4', true, '计算满分！0.2×(−0.5) + 0.9×1.0 = <b>0.8</b>；当 Γ_f=1, Γ_u=0 时原封不动保真传递 c<t> = <b>1.0</b>！');
      } else {
        setFb('ex4', false, '请核对算式：c<t> = Γ_u·c̃<t> + Γ_f·c<t-1> = −0.1 + 0.9 = 0.8。');
      }
    },
    ex5() {
      if (choiceSel.ex5 === '2') {
        setFb('ex5', true, '答对了！BRNN 同时融合左向右和右向左两路隐状态（常配 LSTM 构成 Bi-LSTM），前提是能先获取整条输入序列。');
      } else {
        setFb('ex5', false, '请重新辨析：BRNN 的反向链发生于前向推理阶段，且无法在句子没说完前抢跑预测。');
      }
    },
    ex6() {
      if (choiceSel.ex6 === '1') {
        setFb('ex6', true, '全章通关！清晰区分 GRU（2 门）/ LSTM（3 门）/ 词级与字符级权衡 / 深层 RNN 双路依赖，你就彻底拿下了循环序列模型！');
      } else {
        setFb('ex6', false, '再核对一下各选项：A 把 GRU 与 LSTM 门数说反了；C 中深层 RNN 通常仅 3 层左右；D 中字符级序列其实长得多、算力更贵。');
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
