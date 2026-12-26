/* c4w2/labs.js — 《深度卷积网络：实例探究（§2.1–§2.11）》5 套交互式实验室 + 自动判题 */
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

  function fmtM(n) {
    if (n >= 1e8) return (n / 1e8).toFixed(2) + ' 亿';
    if (n >= 1e4) return (n / 1e4).toFixed(1) + ' 万';
    return n.toLocaleString('en-US');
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

  // ==================== LAB 1: 经典 CNN 架构演变对比仪 ====================
  (() => {
    const DATA = {
      lenet: {
        name: 'LeNet-5 (1998)',
        params: 60000,
        layers: '5 个含权层',
        act: 'Sigmoid / Tanh',
        pool: 'AvgPool 2×2 (s=2)',
        note: 'Valid 5×5 卷积无补零，高宽从 32 缩至 5，通道 1→6→16，开创现代 ConvNet 骨架。',
        stages: [
          { lbl: 'Input', h: 32, c: 1 },
          { lbl: 'CONV1', h: 28, c: 6 },
          { lbl: 'POOL1', h: 14, c: 6 },
          { lbl: 'CONV2', h: 10, c: 16 },
          { lbl: 'POOL2', h: 5, c: 16 },
          { lbl: 'FC1', h: 1, c: 120 },
          { lbl: 'FC2', h: 1, c: 84 },
          { lbl: 'Out', h: 1, c: 10 }
        ]
      },
      alexnet: {
        name: 'AlexNet (2012)',
        params: 60000000,
        layers: '8 个含权层',
        act: 'ReLU (里程碑)',
        pool: 'MaxPool 3×3 (s=2)',
        note: '11×11 大步长起步，参数规模较 LeNet 暴增 1000 倍，以 ReLU 与 GPU 算力引爆 ImageNet 革命。',
        stages: [
          { lbl: 'Input', h: 227, c: 3 },
          { lbl: 'CONV1', h: 55, c: 96 },
          { lbl: 'POOL1', h: 27, c: 96 },
          { lbl: 'CONV2', h: 27, c: 256 },
          { lbl: 'POOL2', h: 13, c: 256 },
          { lbl: 'C3-5', h: 13, c: 384 },
          { lbl: 'POOL3', h: 6, c: 256 },
          { lbl: 'FC×2', h: 1, c: 4096 },
          { lbl: 'Out', h: 1, c: 1000 }
        ]
      },
      vgg16: {
        name: 'VGG-16 (2014)',
        params: 138000000,
        layers: '16 个含权层',
        act: 'ReLU',
        pool: 'MaxPool 2×2 (s=2)',
        note: '全网统一 3×3 Same 卷积与 2×2 MaxPool：高宽严格每次减半（224→112→56→28→14→7），通道翻倍（64→128→256→512）。',
        stages: [
          { lbl: 'Input', h: 224, c: 3 },
          { lbl: 'B1×2', h: 224, c: 64 },
          { lbl: 'B2×2', h: 112, c: 128 },
          { lbl: 'B3×3', h: 56, c: 256 },
          { lbl: 'B4×3', h: 28, c: 512 },
          { lbl: 'B5×3', h: 14, c: 512 },
          { lbl: 'Pool5', h: 7, c: 512 },
          { lbl: 'FC×2', h: 1, c: 4096 },
          { lbl: 'Out', h: 1, c: 1000 }
        ]
      }
    };

    const tabsEl = document.getElementById('l1-tabs');
    const capEl = document.getElementById('l1-cap');
    const canvas = document.getElementById('cv-classics');
    if (!canvas || !tabsEl) return;

    let curKey = 'vgg16';

    function draw() {
      const net = DATA[curKey];
      const { ctx, w, h } = prepCanvas(canvas);

      // Top chart: spatial H vs channels C across stages
      txt(ctx, `${net.name} — 逐阶段「空间边长 H」与「通道深度 C」反向演变`, 24, 22, { size: 13, weight: 700, fill: C.ink });

      const stages = net.stages;
      const maxH = Math.max(...stages.map(s => s.h));
      const maxC = Math.max(...stages.map(s => s.c));
      const padL = 42, padR = 26, areaW = w - padL - padR;
      const stepX = areaW / stages.length;

      const baseY = 186;
      ctx.strokeStyle = C.border;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL - 8, baseY); ctx.lineTo(w - padR, baseY); ctx.stroke();

      stages.forEach((st, i) => {
        const cx = padL + i * stepX + stepX / 2;
        const bw = Math.min(24, stepX * 0.34);
        // Spatial H bar (blue)
        const hh = Math.max(4, (st.h / maxH) * 116);
        rrect(ctx, cx - bw - 2, baseY - hh, bw, hh, 4);
        ctx.fillStyle = C.blue; ctx.fill();
        txt(ctx, String(st.h), cx - bw / 2 - 2, baseY - hh - 9, { size: 10, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

        // Channel C bar (log-ish scaled for visibility, green)
        const ch = Math.max(6, (Math.log2(st.c + 1) / Math.log2(maxC + 1)) * 116);
        rrect(ctx, cx + 2, baseY - ch, bw, ch, 4);
        ctx.fillStyle = C.green; ctx.fill();
        txt(ctx, String(st.c), cx + bw / 2 + 2, baseY - ch - 9, { size: 10, font: F_MONO, weight: 700, fill: C.greenDark, align: 'center' });

        txt(ctx, st.lbl, cx, baseY + 15, { size: 10.5, font: F_MONO, weight: 600, fill: C.ink2, align: 'center' });
      });

      // Legend
      ctx.fillStyle = C.blue; ctx.fillRect(w - 280, 15, 10, 10);
      txt(ctx, '空间边长 H (线性)', w - 264, 20, { size: 11, fill: C.blue });
      ctx.fillStyle = C.green; ctx.fillRect(w - 144, 15, 10, 10);
      txt(ctx, '通道数 C (对数尺度)', w - 128, 20, { size: 11, fill: C.greenDark });

      // Bottom parameter comparison across all 3 classic architectures (log10 scale)
      const cmpY = 226;
      txt(ctx, '三代经典网络总参数量对比（对数刻度：6万 → 6000万 → 1.38亿）：', 24, cmpY, { size: 11.5, weight: 700, fill: C.ink2 });
      const cmpList = [
        ['lenet', 'LeNet-5', 60000, '6 万'],
        ['alexnet', 'AlexNet', 60000000, '6,000 万'],
        ['vgg16', 'VGG-16', 138000000, '1.38 亿']
      ];
      cmpList.forEach(([k, label, val, vtxt], idx) => {
        const y = cmpY + 18 + idx * 21;
        const isSel = k === curKey;
        const ratio = (Math.log10(val) - 3.8) / (Math.log10(1.5e8) - 3.8);
        const barW = Math.max(24, ratio * (w - 220));
        txt(ctx, label, 24, y + 6, { size: 11.5, font: F_MONO, weight: isSel ? 800 : 500, fill: isSel ? C.amberDark : C.soft });
        rrect(ctx, 104, y, barW, 13, 4);
        ctx.fillStyle = isSel ? C.amberDark : 'rgba(100, 116, 139, 0.25)';
        ctx.fill();
        txt(ctx, vtxt, 112 + barW, y + 6, { size: 11, font: F_MONO, weight: isSel ? 700 : 500, fill: isSel ? C.amberDark : C.soft });
      });

      if (capEl) capEl.textContent = `【${net.name}】${net.note}`;
      setMetrics('l1-metrics', [
        ['当前经典网络', net.name, 'blue'],
        ['总参数规模', fmtM(net.params), 'amber'],
        ['含权重层数', net.layers, 'green'],
        ['激活与池化组合', `${net.act} · ${net.pool}`, '']
      ]);
    }

    tabsEl.querySelectorAll('.lab-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        curKey = btn.dataset.net;
        tabsEl.querySelectorAll('.lab-tab').forEach(b => b.classList.toggle('active', b === btn));
        draw();
      });
    });
    draw();
  })();

  // ==================== LAB 2: Plain Net vs ResNet 模拟器 ====================
  (() => {
    const depEl = document.getElementById('l2-depth');
    const depV = document.getElementById('l2-depth-v');
    const wEl = document.getElementById('l2-w');
    const wV = document.getElementById('l2-w-v');
    const aEl = document.getElementById('l2-a');
    const aV = document.getElementById('l2-a-v');
    const zeroBtn = document.getElementById('l2-zero');
    const resetBtn = document.getElementById('l2-reset');
    const capEl = document.getElementById('l2-cap');
    const canvas = document.getElementById('cv-resnet');
    if (!canvas) return;

    function draw() {
      const L = +depEl.value;
      const wVal = +wEl.value;
      const a0 = +aEl.value;
      depV.textContent = L;
      wV.textContent = wVal.toFixed(2);
      aV.textContent = a0.toFixed(1);

      // Single 2-layer block forward comparison (b=0, ReLU)
      const z1 = wVal * a0;
      const a1 = Math.max(0, z1);
      const z2 = wVal * a1;
      const plainOut = Math.max(0, z2);
      const resOut = Math.max(0, z2 + a0);

      // Multi-block gradient norm retention over L/2 blocks (each block derivative: w^2 vs 1 + w^2)
      const blocks = L / 2;
      const plainGrad = Math.pow(wVal, L);
      const resGrad = Math.min(999, Math.pow(1 + 0.15 * wVal * wVal, blocks));

      const { ctx, w, h } = prepCanvas(canvas);

      // Left panel: Residual Block schematic
      rrect(ctx, 18, 16, 354, 282, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();
      txt(ctx, '单个两层模块前向对比（ReLU, b=0）', 195, 36, { size: 12.5, weight: 700, align: 'center' });

      // Input node
      rrect(ctx, 34, 128, 62, 34, 6);
      ctx.fillStyle = C.blueSoft; ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 1.5; ctx.stroke();
      txt(ctx, `a^[l]=${a0.toFixed(1)}`, 65, 145, { size: 11, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

      // Main path two layers
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(96, 145); ctx.lineTo(122, 145); ctx.stroke();
      rrect(ctx, 122, 126, 78, 38, 6);
      ctx.fillStyle = '#f8f6f1'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `×w=${wVal.toFixed(2)}`, 161, 138, { size: 10.5, font: F_MONO, align: 'center', fill: C.ink2 });
      txt(ctx, `a1=${a1.toFixed(2)}`, 161, 154, { size: 10.5, font: F_MONO, weight: 700, align: 'center', fill: C.ink });

      ctx.beginPath(); ctx.moveTo(200, 145); ctx.lineTo(222, 145); ctx.stroke();
      rrect(ctx, 222, 126, 78, 38, 6);
      ctx.fillStyle = '#f8f6f1'; ctx.fill(); ctx.strokeStyle = C.border; ctx.stroke();
      txt(ctx, `×w=${wVal.toFixed(2)}`, 261, 138, { size: 10.5, font: F_MONO, align: 'center', fill: C.ink2 });
      txt(ctx, `z2=${z2.toFixed(2)}`, 261, 154, { size: 10.5, font: F_MONO, weight: 700, align: 'center', fill: C.ink });

      // Skip connection arc (green highway)
      ctx.save();
      ctx.strokeStyle = C.green;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(65, 128);
      ctx.quadraticCurveTo(195, 58, 330, 128);
      ctx.stroke();
      ctx.restore();
      txt(ctx, `捷径跳跃连接 +a^[l] (+${a0.toFixed(1)})`, 198, 82, { size: 11, weight: 700, fill: C.greenDark, align: 'center' });

      // Sum & ReLU node
      ctx.beginPath(); ctx.moveTo(300, 145); ctx.lineTo(316, 145); ctx.stroke();
      ctx.beginPath(); ctx.arc(330, 145, 14, 0, Math.PI * 2);
      ctx.fillStyle = C.greenSoft; ctx.fill(); ctx.strokeStyle = C.green; ctx.lineWidth = 2; ctx.stroke();
      txt(ctx, '+', 330, 145, { size: 16, font: F_MONO, weight: 800, fill: C.greenDark, align: 'center' });

      // Output comparison boxes
      rrect(ctx, 34, 198, 154, 82, 8);
      ctx.fillStyle = plainOut < 0.05 ? C.redSoft : '#f8f6f1'; ctx.fill();
      ctx.strokeStyle = plainOut < 0.05 ? C.red : C.border; ctx.lineWidth = 1.4; ctx.stroke();
      txt(ctx, 'Plain Net（无跳跃）', 111, 216, { size: 11.5, weight: 700, fill: C.red, align: 'center' });
      txt(ctx, `a^[l+2] = ${plainOut.toFixed(2)}`, 111, 242, { size: 15, font: F_MONO, weight: 800, fill: plainOut < 0.05 ? C.red : C.ink, align: 'center' });
      txt(ctx, plainOut < 0.05 ? '信号彻底归零死亡！' : `信号衰减 ${((plainOut / a0) * 100).toFixed(0)}%`, 111, 265, { size: 10.5, fill: C.soft, align: 'center' });

      rrect(ctx, 202, 198, 154, 82, 8);
      ctx.fillStyle = C.greenSoft; ctx.fill();
      ctx.strokeStyle = C.green; ctx.lineWidth = 1.6; ctx.stroke();
      txt(ctx, 'ResNet（带跳跃）', 279, 216, { size: 11.5, weight: 700, fill: C.greenDark, align: 'center' });
      txt(ctx, `a^[l+2] = ${resOut.toFixed(2)}`, 279, 242, { size: 15, font: F_MONO, weight: 800, fill: C.greenDark, align: 'center' });
      txt(ctx, wVal === 0 ? '完美恒等映射 = a^[l]！' : `保底 a^[l] + 残差 ${z2.toFixed(2)}`, 279, 265, { size: 10.5, fill: C.greenDark, align: 'center' });

      // Right panel: Depth vs Training Error curve (stylized empirical curve from He et al.)
      const rx = 392, ry = 16, rw = 350, rh = 282;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();
      txt(ctx, '深度 L 与训练误差演变（原书 §2.3）', rx + rw / 2, 36, { size: 12.5, weight: 700, align: 'center' });

      const gx0 = rx + 46, gx1 = rx + rw - 24, gy0 = ry + 56, gy1 = ry + rh - 42;
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx0, gy1); ctx.lineTo(gx1, gy1); ctx.stroke();
      txt(ctx, '训练误差', gx0 - 6, gy0 - 10, { size: 10.5, fill: C.soft, align: 'left' });
      txt(ctx, '网络层数 L (4 → 120 层)', (gx0 + gx1) / 2, gy1 + 24, { size: 10.5, fill: C.soft, align: 'center' });

      const errPlain = d => 0.14 + 0.34 * Math.exp(-d / 14) + 0.000048 * Math.pow(Math.max(0, d - 18), 2);
      const errRes = d => 0.055 + 0.38 * Math.exp(-d / 20);
      const mapX = d => gx0 + ((d - 4) / 116) * (gx1 - gx0);
      const mapY = e => gy1 - Math.min(0.65, e) / 0.65 * (gy1 - gy0);

      // Plain curve (red)
      ctx.strokeStyle = C.red; ctx.lineWidth = 2.4; ctx.beginPath();
      for (let d = 4; d <= 120; d += 2) {
        const px = mapX(d), py = mapY(errPlain(d));
        if (d === 4) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // ResNet curve (green)
      ctx.strokeStyle = C.green; ctx.lineWidth = 2.6; ctx.beginPath();
      for (let d = 4; d <= 120; d += 2) {
        const px = mapX(d), py = mapY(errRes(d));
        if (d === 4) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Vertical marker at current L
      const lx = mapX(L);
      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = C.blue; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(lx, gy0); ctx.lineTo(lx, gy1); ctx.stroke(); ctx.restore();

      const ep = errPlain(L), er = errRes(L);
      ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(lx, mapY(ep), 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.green; ctx.beginPath(); ctx.arc(lx, mapY(er), 5, 0, Math.PI * 2); ctx.fill();

      txt(ctx, '— Plain Net（过深退化）', gx0 + 10, gy0 + 12, { size: 11, weight: 700, fill: C.red });
      txt(ctx, '— ResNet（愈深愈稳）', gx0 + 10, gy0 + 28, { size: 11, weight: 700, fill: C.greenDark });
      txt(ctx, `L=${L}`, lx, gy1 + 10, { size: 10.5, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

      if (capEl) {
        capEl.textContent = wVal === 0
          ? `当主路径权重衰减为 0 时：Plain Net 输出直接归 0（梯度断裂），而 ResNet 通过捷径精确输出 ReLU(0 + ${a0.toFixed(1)}) = ${resOut.toFixed(1)}，毫不费力学会恒等映射！`
          : `在 ${L} 层深度下，普通深网连乘权重梯度缩减至 ${plainGrad < 1e-4 ? plainGrad.toExponential(1) : plainGrad.toFixed(4)}；而 ResNet 跳跃连接为反向梯度保留了“1 + 残差”直达高速公路！`;
      }

      setMetrics('l2-metrics', [
        ['Plain 单块输出', plainOut.toFixed(2), plainOut < 0.1 ? 'red' : ''],
        ['ResNet 单块输出', resOut.toFixed(2), 'green'],
        [`${L} 层 Plain 梯度系数`, plainGrad < 1e-4 ? plainGrad.toExponential(1) : plainGrad.toFixed(4), plainGrad < 0.05 ? 'red' : 'amber'],
        ['ResNet 梯度底线 (快捷支路)', `≥ 1.00 (×${resGrad.toFixed(1)})`, 'blue']
      ]);
    }

    [depEl, wEl, aEl].forEach(el => el.addEventListener('input', draw));
    zeroBtn.addEventListener('click', () => { wEl.value = '0'; draw(); });
    resetBtn.addEventListener('click', () => { depEl.value = '40'; wEl.value = '0.70'; aEl.value = '2.5'; draw(); });
    draw();
  })();

  // ==================== LAB 3: 1×1 瓶颈层 FLOPs 压缩计算器 ====================
  (() => {
    const hEl = document.getElementById('l3-h');
    const cinEl = document.getElementById('l3-cin');
    const cinV = document.getElementById('l3-cin-v');
    const fEl = document.getElementById('l3-f');
    const coutEl = document.getElementById('l3-cout');
    const coutV = document.getElementById('l3-cout-v');
    const cbEl = document.getElementById('l3-cb');
    const cbV = document.getElementById('l3-cb-v');
    const ngBtn = document.getElementById('l3-ng');
    const capEl = document.getElementById('l3-cap');
    const canvas = document.getElementById('cv-bottleneck');
    if (!canvas) return;

    function draw() {
      const H = +hEl.value, cin = +cinEl.value, f = +fEl.value, cout = +coutEl.value, cb = +cbEl.value;
      cinV.textContent = cin; coutV.textContent = cout; cbV.textContent = cb;

      const directOps = H * H * cout * f * f * cin;
      const stage1Ops = H * H * cb * 1 * 1 * cin;
      const stage2Ops = H * H * cout * f * f * cb;
      const bottleOps = stage1Ops + stage2Ops;
      const speedup = directOps / bottleOps;
      const savedPct = (1 - bottleOps / directOps) * 100;

      const { ctx, w, h } = prepCanvas(canvas);
      const maxOps = Math.max(directOps, bottleOps);
      const maxBarW = w - 210;

      // Top Pipeline: Direct
      txt(ctx, `方案 A：直接 ${f}×${f} 卷积  (${H}×${H}×${cin}  ──▶  ${H}×${H}×${cout})`, 24, 30, { size: 13, weight: 700, fill: C.red });
      const wDir = Math.max(12, (directOps / maxOps) * maxBarW);
      rrect(ctx, 24, 48, wDir, 34, 6);
      ctx.fillStyle = 'rgba(220, 38, 38, 0.82)'; ctx.fill();
      txt(ctx, `${(directOps / 1e6).toFixed(2)} M 次乘法`, 34 + wDir, 65, { size: 13, font: F_MONO, weight: 800, fill: C.red });
      txt(ctx, `算式：${H}×${H}×${cout} × (${f}×${f}×${cin}) = ${directOps.toLocaleString()}`, 24, 98, { size: 11.5, font: F_MONO, fill: C.soft });

      // Bottom Pipeline: Bottleneck
      txt(ctx, `方案 B：1×1 瓶颈层 (${H}×${H}×${cin} ─1×1→ ${H}×${H}×${cb} ─${f}×${f}→ ${H}×${H}×${cout})`, 24, 144, { size: 13, weight: 700, fill: C.greenDark });
      const wS1 = Math.max(6, (stage1Ops / maxOps) * maxBarW);
      const wS2 = Math.max(8, (stage2Ops / maxOps) * maxBarW);
      rrect(ctx, 24, 162, wS1, 34, 4);
      ctx.fillStyle = C.blue; ctx.fill();
      rrect(ctx, 24 + wS1 + 2, 162, wS2, 34, 4);
      ctx.fillStyle = C.green; ctx.fill();
      txt(ctx, `${(bottleOps / 1e6).toFixed(2)} M 次乘法`, 34 + wS1 + wS2 + 2, 179, { size: 13, font: F_MONO, weight: 800, fill: C.greenDark });
      txt(ctx, `阶段 1 (1×1 压缩)：${(stage1Ops / 1e6).toFixed(2)}M  +  阶段 2 (${f}×${f} 卷积)：${(stage2Ops / 1e6).toFixed(2)}M  =  ${bottleOps.toLocaleString()}`, 24, 212, { size: 11.5, font: F_MONO, fill: C.ink2 });

      // Legend + Summary Banner
      ctx.fillStyle = C.blue; ctx.fillRect(24, 232, 11, 11);
      txt(ctx, '蓝色：1×1 瓶颈压缩成本', 40, 238, { size: 11, fill: C.blue });
      ctx.fillStyle = C.green; ctx.fillRect(198, 232, 11, 11);
      txt(ctx, `绿色：窄通道 ${f}×${f} 卷积成本`, 214, 238, { size: 11, fill: C.greenDark });

      const beneficial = speedup >= 1;
      rrect(ctx, 24, 258, w - 48, 34, 8);
      ctx.fillStyle = beneficial ? C.greenSoft : C.redSoft; ctx.fill();
      ctx.strokeStyle = beneficial ? C.green : C.red; ctx.lineWidth = 1.4; ctx.stroke();
      txt(ctx, beneficial
        ? `算力压缩比：${speedup.toFixed(2)}× 倍加速（直接省去 ${savedPct.toFixed(1)}% 乘法运算！）`
        : `瓶颈通道 C_b=${cb} 过大，总算力反而比直接卷积多 ${(-savedPct).toFixed(1)}%！（应减小 C_b）`,
        w / 2, 275, { size: 12.5, font: F_MONO, weight: 800, fill: beneficial ? C.greenDark : C.red, align: 'center' }
      );

      if (capEl) capEl.textContent = `原书 28×28×192→32 (5×5, C_b=16) 精确计算：120.42M → 2.41M + 10.04M = 12.44M（直降 9.68× 倍！）。`;

      setMetrics('l3-metrics', [
        ['直接卷积乘法次数', `${(directOps / 1e6).toFixed(2)} M`, 'red'],
        ['瓶颈两阶段总乘法', `${(bottleOps / 1e6).toFixed(2)} M`, 'green'],
        ['算力加速倍率', `${speedup.toFixed(2)} ×`, speedup >= 2 ? 'blue' : 'amber'],
        ['节省算力比例', `${savedPct.toFixed(1)} %`, beneficial ? 'green' : 'red']
      ]);
    }

    [hEl, cinEl, fEl, coutEl, cbEl].forEach(el => el.addEventListener('input', draw));
    ngBtn.addEventListener('click', () => {
      hEl.value = '28'; cinEl.value = '192'; fEl.value = '5'; coutEl.value = '32'; cbEl.value = '16';
      draw();
    });
    draw();
  })();

  // ==================== LAB 4: Inception 模块四分支并行拼装 ====================
  (() => {
    const b1El = document.getElementById('l4-b1'), b1V = document.getElementById('l4-b1-v');
    const b3El = document.getElementById('l4-b3'), b3V = document.getElementById('l4-b3-v');
    const b5El = document.getElementById('l4-b5'), b5V = document.getElementById('l4-b5-v');
    const bpEl = document.getElementById('l4-bp'), bpV = document.getElementById('l4-bp-v');
    const toggleBtn = document.getElementById('l4-pool1x1');
    const capEl = document.getElementById('l4-cap');
    const canvas = document.getElementById('cv-inception');
    if (!canvas) return;

    let usePool1x1 = true;

    function draw() {
      const c1 = +b1El.value, c3 = +b3El.value, c5 = +b5El.value, cp = usePool1x1 ? +bpEl.value : 192;
      b1V.textContent = c1; b3V.textContent = c3; b5V.textContent = c5; bpV.textContent = bpEl.value;
      const totalC = c1 + c3 + c5 + cp;
      const poolShare = ((cp / totalC) * 100).toFixed(1);

      const { ctx, w, h } = prepCanvas(canvas);

      // Input block on left
      rrect(ctx, 22, 118, 108, 66, 8);
      ctx.fillStyle = '#f1ede4'; ctx.fill(); ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.6; ctx.stroke();
      txt(ctx, '前一层输入', 76, 140, { size: 12, weight: 700, align: 'center' });
      txt(ctx, '28×28×192', 76, 162, { size: 12, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

      // 4 parallel branches
      const branches = [
        { y: 42, title: '支路 1：1×1 卷积', sub: `→ 28×28×${c1}`, c: c1, col: C.blue, bg: C.blueSoft },
        { y: 112, title: '支路 2：1×1(96) → 3×3 Same', sub: `→ 28×28×${c3}`, c: c3, col: C.greenDark, bg: C.greenSoft },
        { y: 182, title: '支路 3：1×1(16) → 5×5 Same', sub: `→ 28×28×${c5}`, c: c5, col: C.amberDark, bg: C.amberSoft },
        { y: 252, title: usePool1x1 ? `支路 4：MaxPool(Same) → 1×1` : '支路 4：MaxPool(Same) [无1×1!]', sub: `→ 28×28×${cp}`, c: cp, col: usePool1x1 ? C.purple : C.red, bg: usePool1x1 ? 'rgba(124,58,237,0.12)' : C.redSoft }
      ];

      branches.forEach(br => {
        // Line from input to branch
        ctx.strokeStyle = C.border; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(130, 151); ctx.bezierCurveTo(170, 151, 170, br.y, 206, br.y); ctx.stroke();

        rrect(ctx, 206, br.y - 24, 248, 48, 8);
        ctx.fillStyle = br.bg; ctx.fill(); ctx.strokeStyle = br.col; ctx.lineWidth = 1.6; ctx.stroke();
        txt(ctx, br.title, 330, br.y - 7, { size: 11.5, weight: 700, fill: br.col, align: 'center' });
        txt(ctx, br.sub, 330, br.y + 11, { size: 11, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });

        // Line to depth concat
        ctx.strokeStyle = br.col; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(454, br.y); ctx.bezierCurveTo(494, br.y, 494, 151, 532, 151); ctx.stroke();
      });

      // Right: Stacked Channel Concat bar
      const sx = 540, sy = 36, sw = 196, sh = 230;
      txt(ctx, `Depth Concat 拼接输出`, sx + sw / 2, 20, { size: 12.5, weight: 700, align: 'center' });
      let curY = sy;
      branches.forEach(br => {
        const segH = Math.max(18, (br.c / totalC) * sh);
        ctx.fillStyle = br.bg;
        ctx.fillRect(sx, curY, sw, segH);
        ctx.strokeStyle = br.col; ctx.lineWidth = 1.5;
        ctx.strokeRect(sx, curY, sw, segH);
        txt(ctx, `${br.c} 通道 (${((br.c / totalC) * 100).toFixed(0)}%)`, sx + sw / 2, curY + segH / 2, {
          size: 11.5, font: F_MONO, weight: 700, fill: br.col, align: 'center'
        });
        curY += segH;
      });
      txt(ctx, `总计：28 × 28 × ${totalC}`, sx + sw / 2, curY + 18, { size: 12.5, font: F_MONO, weight: 800, fill: C.ink, align: 'center' });

      toggleBtn.textContent = usePool1x1 ? '关闭 Pool 后置 1×1 看看' : '恢复 Pool 后置 1×1 压缩';
      if (capEl) {
        capEl.textContent = usePool1x1
          ? `正常模式：MaxPool 后置 1×1 卷积把 192 通道压至 ${cp} 通道（仅占 ${poolShare}%），4 条尺度支路均衡协作。`
          : `警告！撤掉池化后置 1×1 卷积后，MaxPool 直接输出全部 192 通道，独自霸占了 ${poolShare}% 的输出通道，严重挤压卷积特征！`;
      }

      setMetrics('l4-metrics', [
        ['拼接后输出形状', `28 × 28 × ${totalC}`, 'blue'],
        ['Pool 分支通道占比', `${cp} / ${totalC} (${poolShare}%)`, usePool1x1 ? 'green' : 'red'],
        ['高宽一致性保障', '全分支 Same Padding (s=1)', ''],
        ['原书标准配比', '64 + 128 + 32 + 32 = 256', 'amber']
      ]);
    }

    [b1El, b3El, b5El, bpEl].forEach(el => el.addEventListener('input', draw));
    toggleBtn.addEventListener('click', () => { usePool1x1 = !usePool1x1; draw(); });
    draw();
  })();

  // ==================== LAB 5: 数据增强 / 10-Crop + 迁移学习冻结决策器 ====================
  (() => {
    const flipBtn = document.getElementById('l5-flip');
    const cropBtn = document.getElementById('l5-crop');
    const tenBtn = document.getElementById('l5-tencrop');
    const drEl = document.getElementById('l5-dr');
    const dgEl = document.getElementById('l5-dg');
    const dbEl = document.getElementById('l5-db');
    const dataEl = document.getElementById('l5-data');
    const dataV = document.getElementById('l5-data-v');
    const resetBtn = document.getElementById('l5-reset');
    const capEl = document.getElementById('l5-cap');
    const canvas = document.getElementById('cv-aug');
    if (!canvas) return;

    let flipped = false;
    let showTen = false;
    let cropIdx = 0;
    const CROPS = [
      { x: 0.08, y: 0.08, s: 0.80, name: '随机裁剪 #1 (左上偏)' },
      { x: 0.16, y: 0.10, s: 0.76, name: '随机裁剪 #2 (右上偏)' },
      { x: 0.12, y: 0.18, s: 0.74, name: '随机裁剪 #3 (中下焦)' },
      { x: 0.0, y: 0.0, s: 1.0, name: '完整全图 (未裁剪)' }
    ];

    function tint(r, g, b, dr, dg, db) {
      const c = v => Math.max(0, Math.min(255, Math.round(v)));
      return `rgb(${c(r + dr)},${c(g + dg)},${c(b + db)})`;
    }

    function drawCat(ctx, x, y, sz, flip, dr, dg, db) {
      ctx.save();
      ctx.translate(x + sz / 2, y + sz / 2);
      if (flip) ctx.scale(-1, 1);
      ctx.translate(-sz / 2, -sz / 2);

      // Background meadow + sky
      ctx.fillStyle = tint(218, 234, 248, dr, dg, db);
      ctx.fillRect(0, 0, sz, sz * 0.62);
      ctx.fillStyle = tint(182, 220, 172, dr, dg, db);
      ctx.fillRect(0, sz * 0.62, sz, sz * 0.38);

      // Sun on top-left (makes horizontal flip immediately obvious!)
      ctx.fillStyle = tint(250, 204, 80, dr, dg, db);
      ctx.beginPath(); ctx.arc(sz * 0.2, sz * 0.2, sz * 0.09, 0, Math.PI * 2); ctx.fill();

      // Cat ears
      ctx.fillStyle = tint(228, 152, 78, dr, dg, db);
      ctx.beginPath(); ctx.moveTo(sz * 0.30, sz * 0.44); ctx.lineTo(sz * 0.35, sz * 0.22); ctx.lineTo(sz * 0.48, sz * 0.37); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sz * 0.70, sz * 0.44); ctx.lineTo(sz * 0.65, sz * 0.22); ctx.lineTo(sz * 0.52, sz * 0.37); ctx.closePath(); ctx.fill();

      // Cat head & body
      ctx.fillStyle = tint(236, 168, 96, dr, dg, db);
      ctx.beginPath(); ctx.ellipse(sz * 0.50, sz * 0.56, sz * 0.23, sz * 0.20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sz * 0.56, sz * 0.80, sz * 0.20, sz * 0.14, 0, 0, Math.PI * 2); ctx.fill();

      // Eyes & nose & asymmetric spot (spot on left cheek shows mirroring clearly!)
      ctx.fillStyle = tint(146, 86, 40, dr, dg, db);
      ctx.beginPath(); ctx.arc(sz * 0.38, sz * 0.54, sz * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = tint(30, 40, 50, dr, dg, db);
      ctx.beginPath(); ctx.arc(sz * 0.42, sz * 0.53, sz * 0.028, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sz * 0.58, sz * 0.53, sz * 0.028, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = tint(218, 102, 108, dr, dg, db);
      ctx.beginPath(); ctx.arc(sz * 0.50, sz * 0.60, sz * 0.024, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    }

    function draw() {
      const dr = +drEl.value, dg = +dgEl.value, db = +dbEl.value;
      const dSlider = +dataEl.value; // 1..100 mapped log-ish 50 .. 1,000,000
      const datasetN = Math.round(50 * Math.pow(20000, (dSlider - 1) / 99));
      dataV.textContent = datasetN >= 10000 ? (datasetN / 10000).toFixed(1) + ' 万张' : datasetN + ' 张';

      const { ctx, w, h } = prepCanvas(canvas);

      // Left panel: Augmented Image Preview
      const ix = 34, iy = 48, isz = 210;
      txt(ctx, `数据增强预览 (${flipped ? '已水平镜像' : '原方向'} · ΔRGB=${dr},${dg},${db})`, ix + isz / 2, 26, { size: 12, weight: 700, align: 'center' });
      drawCat(ctx, ix, iy, isz, flipped, dr, dg, db);
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.6; ctx.strokeRect(ix, iy, isz, isz);

      const cr = CROPS[cropIdx];
      if (showTen) {
        // Draw 5 crop boxes (center + 4 corners) representing 5 × 2 = 10-crop
        const cs = isz * 0.72;
        const boxes = [
          [0, 0], [isz - cs, 0], [0, isz - cs], [isz - cs, isz - cs], [(isz - cs) / 2, (isz - cs) / 2]
        ];
        boxes.forEach(([bx, by], i) => {
          ctx.strokeStyle = i === 4 ? C.red : C.blue;
          ctx.lineWidth = i === 4 ? 2.2 : 1.4;
          ctx.strokeRect(ix + bx, iy + by, cs, cs);
        });
        txt(ctx, '10-Crop: 5 裁剪框 × (原图+镜像) = 10 次推理求均值', ix + isz / 2, iy + isz + 18, { size: 10.5, weight: 700, fill: C.red, align: 'center' });
      } else {
        ctx.save();
        ctx.strokeStyle = C.amberDark; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
        ctx.strokeRect(ix + cr.x * isz, iy + cr.y * isz, cr.s * isz, cr.s * isz);
        ctx.restore();
        txt(ctx, `${cr.name}（标签仍为：猫 ✓）`, ix + isz / 2, iy + isz + 18, { size: 11, font: F_MONO, fill: C.amberDark, align: 'center' });
      }

      // Right panel: Transfer Learning Freezing Map
      const rx = 290, ry = 18, rw = 446, rh = 272;
      rrect(ctx, rx, ry, rw, rh, 10);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = C.border; ctx.lineWidth = 1.2; ctx.stroke();

      let tier, freezeCount, stratNote;
      if (datasetN < 1500) {
        tier = '小数据集策略';
        freezeCount = 5;
        stratNote = '冻结全部 5 组预训练层 + 预计算特征落盘 + 只训新 3 类 Softmax';
      } else if (datasetN < 80000) {
        tier = '中等数据集策略';
        freezeCount = 3;
        stratNote = '冻结前 3 组通用底层特征，微调后 2 组深层语义层 + 新 Softmax';
      } else {
        tier = '大数据集策略';
        freezeCount = 0;
        stratNote = '全部 0 层冻结！用开源权重作优质初始化，端到端全网训练';
      }

      txt(ctx, `迁移学习分层策略（ImageNet → 3 类宠物猫）`, rx + rw / 2, 40, { size: 12.5, weight: 700, align: 'center' });
      txt(ctx, `当前自有标注量：${datasetN.toLocaleString()} 张 → 【${tier}】`, rx + rw / 2, 62, { size: 12, font: F_MONO, weight: 700, fill: C.blue, align: 'center' });

      const blocks = ['Conv1\n(边缘)', 'Conv2\n(纹理)', 'Conv3\n(部件)', 'Conv4\n(语义)', 'FC 层\n(特征)', '新 Softmax\n(3 类)'];
      const bw = 60, gap = 10, startX = rx + 18;
      blocks.forEach((lbl, i) => {
        const x = startX + i * (bw + gap);
        const y = 96;
        const frozen = i < freezeCount;
        const isNew = i === 5;
        rrect(ctx, x, y, bw, 104, 7);
        ctx.fillStyle = frozen ? '#e2e8f0' : isNew ? C.amberSoft : C.greenSoft;
        ctx.fill();
        ctx.strokeStyle = frozen ? '#94a3b8' : isNew ? C.amberDark : C.green;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        const lines = lbl.split('\n');
        txt(ctx, lines[0], x + bw / 2, y + 26, { size: 11, font: F_MONO, weight: 700, fill: C.ink, align: 'center' });
        txt(ctx, lines[1], x + bw / 2, y + 44, { size: 10, fill: C.soft, align: 'center' });
        txt(ctx, frozen ? '❄ 冻结' : isNew ? '★ 替换' : '🔥 微调', x + bw / 2, y + 78, {
          size: 11, weight: 700, fill: frozen ? '#475569' : isNew ? C.amberDark : C.greenDark, align: 'center'
        });
      });

      rrect(ctx, rx + 18, 222, rw - 36, 48, 7);
      ctx.fillStyle = C.blueSoft; ctx.fill();
      txt(ctx, stratNote, rx + rw / 2, 246, { size: 11.5, weight: 600, fill: C.blue, align: 'center' });

      if (capEl) capEl.textContent = `${stratNote}；数据增强通过 CPU 多线程异步完成，避免成为 GPU 瓶颈。`;

      setMetrics('l5-metrics', [
        ['镜像 / 裁剪状态', `${flipped ? '镜像' : '原向'} · ${showTen ? '10-Crop' : cr.name.split(' ')[0]}`, 'amber'],
        ['颜色扰动 (ΔR,ΔG,ΔB)', `(${dr}, ${dg}, ${db})`, ''],
        ['迁移学习冻结层数', `${freezeCount} / 5 组预训练层`, freezeCount === 5 ? 'blue' : freezeCount === 0 ? 'green' : 'amber'],
        ['推荐工程动作', freezeCount === 5 ? '预计算特征存硬盘' : freezeCount === 3 ? '低学习率微调深层' : '全网端到端训练', 'green']
      ]);
    }

    flipBtn.addEventListener('click', () => { flipped = !flipped; draw(); });
    cropBtn.addEventListener('click', () => { showTen = false; cropIdx = (cropIdx + 1) % CROPS.length; draw(); });
    tenBtn.addEventListener('click', () => { showTen = !showTen; draw(); });
    [drEl, dgEl, dbEl, dataEl].forEach(el => el.addEventListener('input', draw));
    resetBtn.addEventListener('click', () => {
      flipped = false; showTen = false; cropIdx = 0;
      drEl.value = '0'; dgEl.value = '0'; dbEl.value = '0'; dataEl.value = '15';
      draw();
    });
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
  ['ex1', 'ex5'].forEach(id => {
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
    ex1: '提示：AlexNet 的 LRN 已被证实作用不大；LeNet-5 只有约 6 万参数并用 Sigmoid/Tanh；VGG-16 最显著的特征就是极简规整。',
    ex2: '提示：（1）a^[l+2] = ReLU(0 + 3.5)；（2）矩阵乘法 (行, 列) × (128, 1) = (256, 1)。',
    ex3: '提示：（1）10×10×20 × (5×5×100) = 5,000,000 = 500 万；（2）10×10×10 × 100；（3）10×10×20 × (5×5×10)。',
    ex4: '提示：（1）直接把 4 条支路通道数相加 64+128+32+32；（2）32 个 1×1×192 卷积核的权重数 = 1×1×192×32。',
    ex5: '提示：权重平均会破坏特征对齐（绝不可行）；数据极少时冻结前置层可把倒数第二层特征落盘加速；10-Crop 不增加模型显存但推理耗时 ×10。',
    ex6: '提示：（1）224 连续除以 2 五次（224 / 32）；（2）输出通道数等于过滤器个数；（3）原图 5 裁剪 + 镜像 5 裁剪。'
  };

  const CHECKERS = {
    ex1() {
      if (choiceSel.ex1 === '1') {
        setFb('ex1', true, '完全准确！VGG-16 的魅力正在于极简规整的 <b>3×3 Same 卷积 + 2×2 MaxPool</b> 范式，含 16 个权重层、约 1.38 亿参数。');
      } else {
        setFb('ex1', false, '再核对一下各代经典网络的差异（可回到 Module 01 对比表或 LAB 1 查看）。');
      }
    },
    ex2() {
      const a = parseNum('in-ex2-a'), r = parseNum('in-ex2-r'), c = parseNum('in-ex2-c');
      if (Math.abs(a - 3.5) < 1e-6 && r === 256 && c === 128) {
        setFb('ex2', true, '精准无误！ReLU(0 + 3.5) = <b>3.5</b> 完美实现恒等映射；投影矩阵 W_s 维度为 <b>256 × 128</b>，把 128 维输入映射到 256 维与 z^[l+2] 相加。');
      } else {
        setFb('ex2', false, '请检查：ReLU(3.5) = 3.5；W_s 要将 (128, 1) 变成 (256, 1)，行数在前、列数在后。');
      }
    },
    ex3() {
      const d = parseNum('in-ex3-d'), b1 = parseNum('in-ex3-b1'), b2 = parseNum('in-ex3-b2');
      if (d === 500 && b1 === 10 && b2 === 50) {
        setFb('ex3', true, '全对！直接卷积 <b>500 万</b>次乘法，经 10 通道瓶颈层降至 <b>10 万 + 50 万 = 60 万</b>次——算力暴降 8.33 倍！');
      } else {
        setFb('ex3', false, '数值不对（注意单位是“万次”）：直接 = 2000×2500 = 500 万；瓶颈阶段 1 = 1000×100 = 10 万；阶段 2 = 2000×250 = 50 万。');
      }
    },
    ex4() {
      const ch = parseNum('in-ex4-ch'), p = parseNum('in-ex4-p');
      if (ch === 256 && p === 6144) {
        setFb('ex4', true, '完全正确！四支路拼接总通道数为 64+128+32+32 = <b>256</b>；32 个 1×1×192 卷积核仅含 192×32 = <b>6,144</b> 个权重就化解了池化通道膨胀问题。');
      } else {
        setFb('ex4', false, '请重新核对 64+128+32+32 以及 1×1×192×32 的乘积。');
      }
    },
    ex5() {
      if (choiceSel.ex5 === '2') {
        setFb('ex5', true, '答对了！小数据集迁移学习通过冻结前置层+预计算特征落盘可极速迭代；集成学习只能平均多个模型的输出预测 ŷ，切不可直接平均权重。');
      } else {
        setFb('ex5', false, '不正确，请回顾 Module 04 的冻结分层表与 Module 05 关于集成 / 10-Crop 的辨析。');
      }
    },
    ex6() {
      const v = parseNum('in-ex6-v'), b = parseNum('in-ex6-b'), c = parseNum('in-ex6-c');
      if (v === 7 && b === 16 && c === 10) {
        setFb('ex6', true, '全章通关！VGG-16 经 5 次池化 224/32 = <b>7</b>（输出 7×7×512）；压缩至 16 通道需要 <b>16</b> 个 1×1×192 滤波器；10-Crop 共推理 <b>10</b> 次！');
      } else {
        setFb('ex6', false, '请检查三项：224 ÷ 2⁵ = 7；输出通道数 = 过滤器个数 = 16；10-Crop = 5×2 = 10。');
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
