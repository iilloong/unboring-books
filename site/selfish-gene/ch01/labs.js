/* ==========================================================================
   《自私的基因》第 01 章 · 3 座实时起源与复制子仿真仪
   - LAB 1A: 原始汤复制子竞赛池（有限建材守恒 + 三品系 R* 竞争 + 动画池）
   - LAB 1B: 复制保真度与艾根错误悬崖（N-μ 相图 + 母本份额断崖 + 突变云谱）
   - LAB 1C: 原始汤军备竞赛（裸露快复制子 / 化学掠夺者 / 护盾细胞膜三方演化）
   ========================================================================== */
(function () {
  "use strict";

  var COLORS = {
    bg: "#0c1210",
    grid: "#1b2822",
    axis: "#4b6658",
    text: "#d6e2db",
    muted: "#8ea398",
    coral: "#f26b5b",
    emerald: "#52d1a0",
    gold: "#f2b349",
    violet: "#b78bfa",
    blue: "#5eb8e8"
  };

  function setupHiDPI(canvas, logicalW, logicalH) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var tw = Math.round(logicalW * dpr);
    var th = Math.round(logicalH * dpr);
    if (canvas.width !== tw) canvas.width = tw;
    if (canvas.height !== th) canvas.height = th;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function zeroStr(n) {
    var out = "";
    for (var i = 0; i < n; i++) out += "0";
    return out;
  }

  function fmtSigned(n, digits) {
    var d = typeof digits === "number" ? digits : 1;
    var s = n.toFixed(d);
    if (n > 0.0001) return "+" + s;
    if (n < -0.0001) return "−" + Math.abs(n).toFixed(d);
    return d > 0 ? "0." + zeroStr(d) : "0";
  }

  /* ========================================================================
     LAB 1A: Primordial Soup Replicator Arena (Monomer Conservation + R* Competition)
     ======================================================================== */
  var lab1a = (function () {
    var cvPool = document.getElementById("cv-1a-pool");
    var cvChart = document.getElementById("cv-1a-chart");
    if (!cvPool || !cvChart) return null;

    var sK = document.getElementById("s1a-k");
    var sR = document.getElementById("s1a-r");
    var sD = document.getElementById("s1a-d");
    var oK = document.getElementById("o1a-k");
    var oR = document.getElementById("o1a-r");
    var oD = document.getElementById("o1a-d");

    var btnPlay = document.getElementById("btn-1a-play");
    var btnStep = document.getElementById("btn-1a-step");
    var btnReset = document.getElementById("btn-1a-reset");
    var presetBtns = document.querySelectorAll("[data-1a-preset]");

    var tGen = document.getElementById("t1a-gen");
    var tStatus = document.getElementById("t1a-status");
    var tDom = document.getElementById("t1a-dom");
    var tDomSub = document.getElementById("t1a-dom-sub");
    var tMono = document.getElementById("t1a-mono");
    var tMonoSub = document.getElementById("t1a-mono-sub");
    var tThresh = document.getElementById("t1a-thresh");
    var tThreshSub = document.getElementById("t1a-thresh-sub");
    var coach = document.getElementById("coach-1a");
    var verdict = document.getElementById("verdict-1a");

    // Lineage constants:
    // L = 长寿惰性分子 (spontaneous assembly, ultra-low decay, no template copying)
    // F = 高速复制子 (fast copying 1.55*r, fragile decay 1.65*d)
    // B = 高保真均衡复制子 (balanced copying 1.00*r, durable decay 0.65*d)
    var ALPHA_L = 2.0;
    var DECAY_L = 0.18;
    var RATE_F = 1.55;
    var DECAY_F = 1.65;
    var RATE_B = 1.00;
    var DECAY_B = 0.65;

    var PRESETS = {
      no_rep:         { K: 180, r: 0.00, d: 0.15, init: { L: 16, F: 0,  B: 0 }, preRun: 35 },
      first_boom:     { K: 220, r: 0.80, d: 0.15, init: { L: 42, F: 3,  B: 0 }, preRun: 30 },
      monomer_crunch: { K: 100, r: 0.75, d: 0.15, init: { L: 16, F: 10, B: 6 }, preRun: 45 },
      tradeoff:       { K: 200, r: 0.75, d: 0.35, init: { L: 20, F: 14, B: 8 }, preRun: 40 }
    };

    var params = { K: 100, r: 0.75, d: 0.15 };
    var initPop = { L: 16, F: 10, B: 6 };
    var pop = { L: 16, F: 10, B: 6 };
    var activePreset = "monomer_crunch";
    var gen = 0;
    var stopGen = 120;
    var history = [];
    var running = false;
    var rafId = null;
    var lastStepAt = 0;

    // Animated soup particles
    var POOL_W = 380, POOL_H = 330;
    var PARTICLES_N = 84;
    var particles = [];
    var sparks = [];

    function freeMonomers() {
      return Math.max(0, params.K - pop.L - pop.F - pop.B);
    }

    function initParticles() {
      particles = [];
      for (var i = 0; i < PARTICLES_N; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 0.35 + Math.random() * 0.65;
        particles.push({
          x: 16 + Math.random() * (POOL_W - 32),
          y: 28 + Math.random() * (POOL_H - 46),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          rot: Math.random() * Math.PI * 2,
          kind: "M"
        });
      }
    }

    function syncParticles() {
      if (particles.length === 0) initParticles();
      var K = Math.max(1, params.K);
      var M = freeMonomers();
      var nL = Math.round((pop.L / K) * PARTICLES_N);
      var nF = Math.round((pop.F / K) * PARTICLES_N);
      var nB = Math.round((pop.B / K) * PARTICLES_N);
      if (pop.L > 0.4 && nL === 0) nL = 1;
      if (pop.F > 0.4 && nF === 0) nF = 1;
      if (pop.B > 0.4 && nB === 0) nB = 1;
      var used = nL + nF + nB;
      if (used > PARTICLES_N) {
        var scale = PARTICLES_N / used;
        nL = Math.floor(nL * scale);
        nF = Math.floor(nF * scale);
        nB = Math.floor(nB * scale);
      }
      var nM = Math.max(0, PARTICLES_N - nL - nF - nB);
      if (M < 1 && nM > 2) nM = 2;

      var idx = 0;
      var j;
      for (j = 0; j < nL && idx < PARTICLES_N; j++) particles[idx++].kind = "L";
      for (j = 0; j < nF && idx < PARTICLES_N; j++) particles[idx++].kind = "F";
      for (j = 0; j < nB && idx < PARTICLES_N; j++) particles[idx++].kind = "B";
      while (idx < PARTICLES_N) particles[idx++].kind = "M";
    }

    function recordHistory() {
      history.push({
        gen: gen,
        L: pop.L,
        F: pop.F,
        B: pop.B,
        M: freeMonomers()
      });
      if (history.length > 130) history.shift();
    }

    function stepSoup(gens) {
      var n = gens || 1;
      var subSteps = 5;
      var dt = 0.08;
      for (var g = 0; g < n; g++) {
        for (var s = 0; s < subSteps; s++) {
          var M = freeMonomers();
          var gL = ALPHA_L * (M / 100);
          var gF = params.r > 0 ? RATE_F * params.r * (M / 100) * pop.F : 0;
          var gB = params.r > 0 ? RATE_B * params.r * (M / 100) * pop.B : 0;
          var totalGrow = (gL + gF + gB) * dt;
          var capScale = totalGrow > M && totalGrow > 0 ? (M / totalGrow) : 1;

          var dL = (gL * capScale - DECAY_L * params.d * pop.L) * dt;
          var dF = (gF * capScale - DECAY_F * params.d * pop.F) * dt;
          var dB = (gB * capScale - DECAY_B * params.d * pop.B) * dt;

          pop.L = Math.max(0, pop.L + dL);
          pop.F = Math.max(0, pop.F + dF);
          pop.B = Math.max(0, pop.B + dB);

          if (pop.F < 0.03) pop.F = 0;
          if (pop.B < 0.03) pop.B = 0;

          // Keep sum strictly within K
          var sum = pop.L + pop.F + pop.B;
          if (sum > params.K && sum > 0) {
            var shrink = params.K / sum;
            pop.L *= shrink;
            pop.F *= shrink;
            pop.B *= shrink;
          }
        }
        gen++;
        recordHistory();
      }
      syncParticles();
      updateTelemetry();
    }

    function updateTelemetry() {
      var M = freeMonomers();
      var totalBio = pop.L + pop.F + pop.B;
      var mStarF = params.r > 0.001 ? (100 * DECAY_F * params.d) / (RATE_F * params.r) : Infinity;
      var mStarB = params.r > 0.001 ? (100 * DECAY_B * params.d) / (RATE_B * params.r) : Infinity;

      if (oK) oK.textContent = Math.round(params.K) + " 块";
      if (oR) oR.textContent = params.r.toFixed(2);
      if (oD) oD.textContent = params.d.toFixed(2);

      if (tGen) tGen.textContent = "第 " + gen + " 代";
      if (tStatus) tStatus.textContent = running ? "化学演化运行中…" : (gen === 0 ? "就绪 · 点击开始演化" : "已暂停 · 可调参观察");

      if (tDom && tDomSub) {
        if (totalBio < 0.5) {
          tDom.textContent = "几近空池";
          tDom.style.color = COLORS.muted;
          tDomSub.textContent = "衰变率过高或建材不足";
        } else {
          var arr = [
            { name: "长寿惰性", v: pop.L, col: COLORS.blue },
            { name: "高速复制子", v: pop.F, col: COLORS.coral },
            { name: "高保真均衡", v: pop.B, col: COLORS.emerald }
          ];
          arr.sort(function (a, b) { return b.v - a.v; });
          var pct = Math.round((arr[0].v / totalBio) * 100);
          tDom.textContent = arr[0].name + " " + pct + "%";
          tDom.style.color = arr[0].col;
          tDomSub.textContent = "占已组装分子比例（共 " + totalBio.toFixed(1) + " 块）";
        }
      }

      if (tMono) tMono.textContent = M.toFixed(1) + " / " + Math.round(params.K);
      if (tMonoSub) {
        if (params.r <= 0.001) tMonoSub.textContent = "无自复制 · 建材宽裕";
        else if (M < mStarB) tMonoSub.textContent = "低于所有复制子底线，种群萎缩";
        else if (M < mStarF) tMonoSub.textContent = "已跌破高速派底线，均衡派仍净增";
        else tMonoSub.textContent = "建材充裕，高速派正抢跑扩张";
      }

      if (tThresh && tThreshSub) {
        if (params.r <= 0.001) {
          tThresh.textContent = "无模板复制 (r=0)";
          tThresh.style.color = COLORS.blue;
          tThreshSub.textContent = "仅剩物理化学稳定平衡";
        } else {
          tThresh.textContent = "均衡 " + mStarB.toFixed(1) + " < 高速 " + mStarF.toFixed(1);
          tThresh.style.color = COLORS.emerald;
          tThreshSub.textContent = "M* = 100·d/r，越低越耐稀缺";
        }
      }

      if (coach) {
        if (params.r <= 0.001) {
          coach.textContent = "当前 r = 0，没有自我复制机制：池里只有长寿惰性分子靠偶发碰撞维持温和平衡，游离建材保持宽裕，不会触发达尔文式竞争。";
        } else if (pop.B < 0.1 && pop.F > 0.5) {
          coach.textContent = "第一代复制子正在爆发！即便只投进 3 颗高速复制子，也会迅速把游离建材从高位抽到 " + M.toFixed(1) + "，把不复制的惰性分子压到边缘。";
        } else if (pop.B > pop.F && M < mStarF + 4) {
          coach.textContent = "反转已发生：游离建材跌至 " + M.toFixed(1) + "（低于高速派收支线 " + mStarF.toFixed(1) + "），高衰变率反噬高速派，耐耗的均衡复制子稳步接管海域。";
        } else if (pop.F > pop.B && pop.B > 0.5) {
          coach.textContent = "建材尚且充裕（M = " + M.toFixed(1) + "），高速复制子凭借 1.55× 复制速度暂时领先；继续推进代数，看建材跌破 " + mStarF.toFixed(1) + " 后局势如何逆转！";
        } else {
          coach.textContent = "当前衰变率 d = " + params.d.toFixed(2) + "、建材总量 K = " + Math.round(params.K) + "：拖动 r 或 d，观察两条虚线 M* 如何实时上下移动。";
        }
      }

      if (verdict) {
        if (params.r <= 0.001) {
          verdict.textContent = "没有自我复制机制时，只有低衰变惰性分子温和存留，建材不会枯竭。";
        } else if (pop.B < 0.1 && pop.F > 10) {
          verdict.textContent = "第一批复制子指数扩增，瞬间抽干游离建材，把化学平衡推进演化竞争。";
        } else if (params.d >= 0.30) {
          verdict.textContent = "高破坏环境下高速派率先入不敷出，长寿均衡派凭更低收支线稳步反超。";
        } else {
          verdict.textContent = "建材充裕时拼速度，建材见底时拼耐耗；谁能在更低浓度下净增，谁就接管海洋。";
        }
      }
    }

    function drawPool() {
      var ctx = setupHiDPI(cvPool, POOL_W, POOL_H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, POOL_W, POOL_H);

      // Subtle oceanic depth gradient
      var grad = ctx.createRadialGradient(POOL_W * 0.5, POOL_H * 0.55, 24, POOL_W * 0.5, POOL_H * 0.55, 220);
      grad.addColorStop(0, "rgba(31, 92, 71, 0.14)");
      grad.addColorStop(1, "rgba(12, 18, 16, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, POOL_W, POOL_H);

      // Subtle lab grid
      ctx.strokeStyle = "#16221c";
      ctx.lineWidth = 1;
      for (var gx = 38; gx < POOL_W; gx += 38) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, POOL_H); ctx.stroke();
      }
      for (var gy = 33; gy < POOL_H; gy += 33) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(POOL_W, gy); ctx.stroke();
      }

      // Move particles gently when running
      for (var i = 0; i < particles.length; i++) {
        var pt = particles[i];
        if (running) {
          var speedBoost = pt.kind === "F" ? 1.5 : (pt.kind === "M" ? 1.2 : 0.8);
          pt.x += pt.vx * speedBoost;
          pt.y += pt.vy * speedBoost;
          pt.rot += 0.03;
          if (pt.x < 12 || pt.x > POOL_W - 12) pt.vx *= -1;
          if (pt.y < 30 || pt.y > POOL_H - 22) pt.vy *= -1;
        }
      }

      // Spawn replication sparks when running and replicators exist
      if (running && params.r > 0.05 && Math.random() < 0.32) {
        var cands = [];
        for (var c = 0; c < particles.length; c++) {
          if (particles[c].kind === "F" || particles[c].kind === "B") cands.push(particles[c]);
        }
        if (cands.length > 0) {
          var picked = cands[Math.floor(Math.random() * cands.length)];
          sparks.push({ x: picked.x, y: picked.y, kind: picked.kind, life: 1.0 });
          if (sparks.length > 14) sparks.shift();
        }
      }

      // Draw sparks
      for (var s = sparks.length - 1; s >= 0; s--) {
        var sp = sparks[s];
        var rad = 6 + (1 - sp.life) * 16;
        ctx.strokeStyle = sp.kind === "F"
          ? "rgba(242, 107, 91, " + (sp.life * 0.7).toFixed(2) + ")"
          : "rgba(82, 209, 160, " + (sp.life * 0.75).toFixed(2) + ")";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        sp.life -= 0.06;
        if (sp.life <= 0) sparks.splice(s, 1);
      }

      // Draw particles by kind
      for (var j = 0; j < particles.length; j++) {
        var p = particles[j];
        if (p.kind === "M") {
          // Free monomer bead
          ctx.fillStyle = "rgba(242, 179, 73, 0.48)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "L") {
          // Stable inert hex crystal
          ctx.fillStyle = COLORS.blue;
          ctx.beginPath();
          for (var h = 0; h < 6; h++) {
            var ha = p.rot * 0.2 + (Math.PI / 3) * h;
            var hx = p.x + Math.cos(ha) * 4.8;
            var hy = p.y + Math.sin(ha) * 4.8;
            if (h === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
        } else if (p.kind === "F") {
          // Fast replicator: crisp coral 3-bead chain
          ctx.strokeStyle = COLORS.coral;
          ctx.lineWidth = 2.0;
          var dx = Math.cos(p.rot) * 6.5;
          var dy = Math.sin(p.rot) * 6.5;
          ctx.beginPath();
          ctx.moveTo(p.x - dx, p.y - dy);
          ctx.lineTo(p.x + dx, p.y + dy);
          ctx.stroke();
          ctx.fillStyle = COLORS.coral;
          ctx.beginPath(); ctx.arc(p.x - dx, p.y - dy, 2.4, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy, 2.4, 0, Math.PI * 2); ctx.fill();
        } else {
          // Balanced durable replicator: emerald paired-strand capsule
          ctx.strokeStyle = COLORS.emerald;
          ctx.lineWidth = 2.2;
          var bx = Math.cos(p.rot) * 6.0;
          var by = Math.sin(p.rot) * 6.0;
          var nx = -Math.sin(p.rot) * 2.5;
          var ny = Math.cos(p.rot) * 2.5;
          ctx.beginPath();
          ctx.moveTo(p.x - bx + nx, p.y - by + ny);
          ctx.lineTo(p.x + bx + nx, p.y + by + ny);
          ctx.moveTo(p.x - bx - nx, p.y - by - ny);
          ctx.lineTo(p.x + bx - nx, p.y + by - ny);
          ctx.stroke();
          ctx.fillStyle = COLORS.emerald;
          ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Header & legend strip
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("PRIMEVAL SOUP TANK · K=" + Math.round(params.K), 12, 18);

      ctx.fillStyle = "rgba(12, 18, 16, 0.82)";
      ctx.fillRect(0, POOL_H - 22, POOL_W, 22);
      ctx.font = "10.5px sans-serif";
      ctx.textBaseline = "middle";
      var ly = POOL_H - 11;
      ctx.fillStyle = COLORS.gold;    ctx.fillText("● 游离建材", 10, ly);
      ctx.fillStyle = COLORS.blue;    ctx.fillText("⬡ 长寿惰性", 86, ly);
      ctx.fillStyle = COLORS.coral;   ctx.fillText("━ 高速派", 168, ly);
      ctx.fillStyle = COLORS.emerald; ctx.fillText("═ 均衡派", 242, ly);
    }

    function drawChart() {
      var W = 460, H = 330;
      var ctx = setupHiDPI(cvChart, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 44, r: 16, t: 24, b: 22 };
      var topH = 166;
      var gapY = 28;
      var botTop = pad.t + topH + gapY;
      var botH = H - botTop - pad.b;
      var gw = W - pad.l - pad.r;
      var maxY = Math.max(60, params.K);

      // Top panel title
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("分子品系生物量（蓝=惰性 / 红=高速 / 绿=均衡）", pad.l, 15);

      for (var p = 0; p <= 4; p++) {
        var yy = pad.t + (1 - p / 4) * topH;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(W - pad.r, yy); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(String(Math.round((p / 4) * maxY)), pad.l - 6, yy);
      }

      var maxPts = Math.max(45, history.length - 1);
      function xAt(idx) { return pad.l + (idx / maxPts) * gw; }
      function yTop(val) { return pad.t + (1 - Math.min(1, val / maxY)) * topH; }

      var keys = [
        { k: "L", col: COLORS.blue },
        { k: "F", col: COLORS.coral },
        { k: "B", col: COLORS.emerald }
      ];
      for (var ki = 0; ki < keys.length; ki++) {
        var key = keys[ki].k;
        var hasAny = false;
        for (var c = 0; c < history.length; c++) {
          if (history[c][key] > 0.1) { hasAny = true; break; }
        }
        if (!hasAny) continue;
        ctx.strokeStyle = keys[ki].col;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var i = 0; i < history.length; i++) {
          var hx = xAt(i);
          var hy = yTop(history[i][key]);
          if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.stroke();
        var li = history.length - 1;
        if (li >= 0) {
          ctx.fillStyle = keys[ki].col;
          ctx.beginPath();
          ctx.arc(xAt(li), yTop(history[li][key]), 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bottom panel: Free Monomer Pool M(t) + M* thresholds
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("游离建材余量 M(t) 与收支临界线 M*", pad.l, botTop - 6);

      function yBot(val) { return botTop + (1 - Math.max(0, Math.min(1, val / maxY))) * botH; }

      // Threshold dashed lines
      if (params.r > 0.001) {
        var mF = (100 * DECAY_F * params.d) / (RATE_F * params.r);
        var mB = (100 * DECAY_B * params.d) / (RATE_B * params.r);
        if (mF <= maxY) {
          var yf = yBot(mF);
          ctx.strokeStyle = "rgba(242, 107, 91, 0.55)";
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(pad.l, yf); ctx.lineTo(W - pad.r, yf); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = COLORS.coral;
          ctx.font = "10px monospace";
          ctx.textAlign = "right";
          ctx.textBaseline = "bottom";
          ctx.fillText("M_F*=" + mF.toFixed(1), W - pad.r - 4, Math.max(botTop + 12, yf - 2));
        }
        if (mB <= maxY) {
          var yb = yBot(mB);
          ctx.strokeStyle = "rgba(82, 209, 160, 0.60)";
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(pad.l, yb); ctx.lineTo(W - pad.r, yb); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = COLORS.emerald;
          ctx.font = "10px monospace";
          ctx.textAlign = "right";
          ctx.textBaseline = "top";
          ctx.fillText("M_B*=" + mB.toFixed(1), W - pad.r - 4, Math.min(botTop + botH - 12, yb + 2));
        }
      }

      // Y ticks bottom
      ctx.fillStyle = COLORS.muted;
      ctx.font = "10.5px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText("0", pad.l - 6, botTop + botH);
      ctx.fillText(String(Math.round(maxY)), pad.l - 6, botTop);

      // Border frames
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(pad.l, pad.t, gw, topH);
      ctx.strokeRect(pad.l, botTop, gw, botH);

      // M(t) line + subtle fill
      if (history.length > 0) {
        ctx.fillStyle = "rgba(242, 179, 73, 0.12)";
        ctx.beginPath();
        ctx.moveTo(xAt(0), botTop + botH);
        for (var j = 0; j < history.length; j++) {
          ctx.lineTo(xAt(j), yBot(history[j].M));
        }
        ctx.lineTo(xAt(history.length - 1), botTop + botH);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        for (var m = 0; m < history.length; m++) {
          var mx = xAt(m);
          var my = yBot(history[m].M);
          if (m === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
        }
        ctx.stroke();

        var lm = history.length - 1;
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath();
        ctx.arc(xAt(lm), yBot(history[lm].M), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop(ts) {
      if (running) {
        if (ts - lastStepAt > 125) {
          stepSoup(1);
          lastStepAt = ts;
          if (gen >= stopGen) {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 继续演化";
            updateTelemetry();
          }
        }
      }
      drawPool();
      drawChart();
      if (running || sparks.length > 0) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function resetSoup(preRunSteps, autoStart) {
      running = false;
      gen = 0;
      stopGen = 120;
      history = [];
      sparks = [];
      pop = { L: initPop.L, F: initPop.F, B: initPop.B };
      recordHistory();
      if (preRunSteps && preRunSteps > 0) {
        stepSoup(preRunSteps);
        if (btnPlay) btnPlay.textContent = "▶ 继续演化";
      } else {
        syncParticles();
        updateTelemetry();
        if (btnPlay) btnPlay.textContent = "▶ 开始演化";
      }
      drawPool();
      drawChart();
      if (autoStart) {
        running = true;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停演化";
        lastStepAt = performance.now();
        ensureLoop();
      }
    }

    function applyPreset(name, autoStart, markTried, preRunOnInit) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      activePreset = name;
      params.K = cfg.K;
      params.r = cfg.r;
      params.d = cfg.d;
      initPop = { L: cfg.init.L, F: cfg.init.F, B: cfg.init.B };
      if (sK) sK.value = cfg.K;
      if (sR) sR.value = cfg.r;
      if (sD) sD.value = cfg.d;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-1a-preset") === name);
      }
      resetSoup(preRunOnInit ? cfg.preRun : 0, !!autoStart);
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-1a");
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (!running && gen >= stopGen) stopGen = gen + 80;
        running = !running;
        btnPlay.textContent = running ? "⏸ 暂停演化" : "▶ 继续演化";
        updateTelemetry();
        if (running) {
          lastStepAt = performance.now();
          ensureLoop();
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-1a");
      });
    }
    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 继续演化";
        stepSoup(5);
        drawPool();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-1a");
      });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        resetSoup(0, false);
        if (window.Unboring) window.Unboring.markLabTried("lab-1a");
      });
    }

    function bindSlider(el, key) {
      if (!el) return;
      el.addEventListener("input", function () {
        params[key] = parseFloat(el.value);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        // If user shrinks K below current biomass, rescale cleanly to preserve mass conservation
        if (key === "K") {
          var curSum = pop.L + pop.F + pop.B;
          if (curSum > params.K && curSum > 0) {
            var ratio = params.K / curSum;
            pop.L *= ratio;
            pop.F *= ratio;
            pop.B *= ratio;
          }
        }
        // If user turns r up from 0 when no replicators were seeded, seed a small pair so they see life kick in
        if (key === "r" && params.r > 0 && pop.F < 0.05 && pop.B < 0.05) {
          pop.F = 4;
          pop.B = 4;
          initPop = { L: 16, F: 8, B: 6 };
        }
        syncParticles();
        updateTelemetry();
        drawPool();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-1a");
      });
    }
    bindSlider(sK, "K");
    bindSlider(sR, "r");
    bindSlider(sD, "d");

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-1a-preset"), true, true, false);
        });
      })(presetBtns[i]);
    }

    window.addEventListener("resize", function () { drawPool(); drawChart(); });
    initParticles();
    applyPreset(activePreset, false, false, true);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 1B: Eigen Error Threshold Lab (Phase Diagram + Master Share Cliff)
     ======================================================================== */
  var lab1b = (function () {
    var cv = document.getElementById("cv-1b");
    if (!cv) return null;

    var sN = document.getElementById("s1b-n");
    var sMu = document.getElementById("s1b-mu");
    var sS = document.getElementById("s1b-s");
    var oN = document.getElementById("o1b-n");
    var oMu = document.getElementById("o1b-mu");
    var oS = document.getElementById("o1b-s");

    var tQ = document.getElementById("t1b-q");
    var tQSub = document.getElementById("t1b-q-sub");
    var tMuStar = document.getElementById("t1b-mustar");
    var tNMax = document.getElementById("t1b-nmax");
    var tMaster = document.getElementById("t1b-master");
    var tCloud = document.getElementById("t1b-cloud");
    var tState = document.getElementById("t1b-state");
    var tNmu = document.getElementById("t1b-nmu");
    var coach = document.getElementById("coach-1b");
    var verdict = document.getElementById("verdict-1b");
    var presetBtns = document.querySelectorAll("[data-1b-preset]");

    var PRESETS = {
      safe:     { N: 50, mu: 1.0, s: 4.0 },
      cliff:    { N: 50, mu: 2.4, s: 4.0 },
      meltdown: { N: 60, mu: 2.8, s: 4.0 },
      high_s:   { N: 60, mu: 2.8, s: 10.0 }
    };

    var st = { N: 50, muPct: 1.0, s: 4.0 };

    function masterShare(N, mu, s) {
      var Q = Math.pow(Math.max(0, 1 - mu), N);
      var sq = s * Q;
      if (sq <= 1) return 0;
      return (sq - 1) / (s - 1);
    }

    function muStarExact(N, s) {
      return 1 - Math.pow(s, -1 / N);
    }

    function draw() {
      var N = st.N;
      var mu = st.muPct / 100;
      var s = st.s;
      var lnS = Math.log(s);
      var Q = Math.pow(Math.max(0, 1 - mu), N);
      var qCrit = 1 / s;
      var muStar = muStarExact(N, s);
      var x0 = masterShare(N, mu, s);
      var nMax = mu > 1e-6 ? Math.floor(lnS / (-Math.log(Math.max(1e-6, 1 - mu)))) : 9999;
      var nMu = N * mu;
      var melted = x0 <= 0.0001;
      var nearCliff = !melted && (muStar - mu) / muStar < 0.18;

      // Update outputs & telemetry
      if (oN) oN.textContent = N + " 单元";
      if (oMu) oMu.textContent = st.muPct.toFixed(1) + "%";
      if (oS) oS.textContent = s.toFixed(1) + "×";

      if (tQ) {
        tQ.textContent = (Q * 100).toFixed(1) + "%";
        tQ.style.color = melted ? COLORS.coral : (nearCliff ? COLORS.gold : COLORS.emerald);
      }
      if (tQSub) tQSub.textContent = "生存底线 1/s = " + (qCrit * 100).toFixed(1) + "%";
      if (tMuStar) tMuStar.textContent = (muStar * 100).toFixed(2) + "%";
      if (tNMax) tNMax.textContent = mu > 1e-6 ? ("当前 μ 最大链长 Nmax = " + Math.min(999, nMax)) : "零误差：无长度上限";

      if (tMaster) {
        tMaster.textContent = (x0 * 100).toFixed(1) + "%";
        tMaster.style.color = melted ? COLORS.coral : COLORS.blue;
      }
      if (tCloud) tCloud.textContent = "突变云占 " + ((1 - x0) * 100).toFixed(1) + "%";

      if (tState) {
        if (melted) {
          tState.textContent = "错误灾难 · 信息融化";
          tState.style.color = COLORS.coral;
        } else if (nearCliff) {
          tState.textContent = "悬崖边缘 · 岌岌可危";
          tState.style.color = COLORS.gold;
        } else {
          tState.textContent = "稳态保真 · 信息可传";
          tState.style.color = COLORS.emerald;
        }
      }
      if (tNmu) tNmu.textContent = "N·μ = " + nMu.toFixed(2) + (melted ? " ≥ " : " < ") + "ln s = " + lnS.toFixed(2);

      if (coach) {
        if (melted) {
          coach.textContent = "已越过错误悬崖！整条链精确复制概率 Q = " + (Q * 100).toFixed(1) + "% 跌破生存底线 1/s = " + (qCrit * 100).toFixed(1) + "%，母本信息彻底融化为 0%。试着把优势 s 拉高，或缩短序列 N，看红点怎么退回绿色安全区！";
        } else if (nearCliff) {
          coach.textContent = "危险！当前出错率 " + st.muPct.toFixed(1) + "% 已紧贴临界悬崖 " + (muStar * 100).toFixed(2) + "%，母本只剩 " + (x0 * 100).toFixed(1) + "% 的微弱份额。只需把 μ 再往右挪 0.4%，就会目睹断崖崩塌。";
        } else {
          coach.textContent = "处于安全准种区：N·μ = " + nMu.toFixed(2) + " 明显低于 ln s = " + lnS.toFixed(2) + "，母本稳守 " + (x0 * 100).toFixed(1) + "% 核心份额，其余 " + ((1 - x0) * 100).toFixed(1) + "% 形成围绕母本的近邻突变云。";
        }
      }

      if (verdict) {
        if (melted) {
          verdict.textContent = "突破错误阈值后，拷贝失真压过选择优势，母本彻底淹没在随机突变云里。";
        } else if (nearCliff) {
          verdict.textContent = "已贴近艾根错误悬崖，保真度再降一丝，整条遗传信息就会瞬间融化归零。";
        } else {
          verdict.textContent = "拷贝保真度跨过优势倒数线，母本序列稳住信息核心，仅在周围留少量近邻。";
        }
      }

      // Draw Dual-Panel HiDPI Canvas
      var W = 800, H = 330;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var splitX = 438;

      // ---- Left Panel: Phase Diagram N (10..200) vs mu (0%..12%) ----
      var lp = { l: 52, r: splitX - 20, t: 30, b: H - 48 };
      var lw = lp.r - lp.l, lh = lp.b - lp.t;
      var nMin = 10, nMaxAxis = 200;
      var muMaxAxis = 0.12;

      function lx(nVal) { return lp.l + ((nVal - nMin) / (nMaxAxis - nMin)) * lw; }
      function ly(mVal) { return lp.b - (Math.min(muMaxAxis, Math.max(0, mVal)) / muMaxAxis) * lh; }

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("错误悬崖相图：链长 N vs 出错率 μ（s=" + s.toFixed(1) + "×）", lp.l, 18);

      // Safe (below boundary) & Meltdown (above boundary) shaded zones
      ctx.fillStyle = "rgba(242, 107, 91, 0.12)";
      ctx.fillRect(lp.l, lp.t, lw, lh);

      ctx.fillStyle = "rgba(82, 209, 160, 0.16)";
      ctx.beginPath();
      ctx.moveTo(lx(nMin), lp.b);
      for (var ni = nMin; ni <= nMaxAxis; ni += 2) {
        var bm = Math.min(muMaxAxis, muStarExact(ni, s));
        ctx.lineTo(lx(ni), ly(bm));
      }
      ctx.lineTo(lx(nMaxAxis), lp.b);
      ctx.closePath();
      ctx.fill();

      // Grid lines
      ctx.font = "10.5px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var mp = 0; mp <= 12; mp += 3) {
        var my = ly(mp / 100);
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(lp.l, my); ctx.lineTo(lp.r, my); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(mp + "%", lp.l - 6, my);
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      var nTicks = [10, 50, 100, 150, 200];
      for (var ti = 0; ti < nTicks.length; ti++) {
        var nx = lx(nTicks[ti]);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(nx, lp.t); ctx.lineTo(nx, lp.b); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(String(nTicks[ti]), nx, lp.b + 8);
      }
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px sans-serif";
      ctx.fillText("序列长度 N（碱基/单元数）", lp.l + lw / 2, H - 18);

      // Threshold hyperbola curve (start cleanly on top edge if curve exits top)
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      var started = false;
      var nAtTop = lnS / (-Math.log(1 - muMaxAxis));
      if (nAtTop >= nMin && nAtTop <= nMaxAxis) {
        ctx.moveTo(lx(nAtTop), lp.t);
        started = true;
      }
      for (var nj = nMin; nj <= nMaxAxis; nj += 2) {
        var mCrit = muStarExact(nj, s);
        if (mCrit > muMaxAxis) continue;
        var cx = lx(nj);
        var cy = ly(mCrit);
        if (!started) { ctx.moveTo(cx, cy); started = true; }
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();

      // Zone labels
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("错误灾难区（信息融化）", lp.r - 8, lp.t + 8);
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("稳态保真区（N·μ < ln s）", lp.l + 8, lp.b - 6);

      // Current (N, mu) crosshair & dot
      var dotX = lx(N);
      var dotY = ly(mu);
      ctx.strokeStyle = "rgba(232, 239, 233, 0.35)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(dotX, lp.t); ctx.lineTo(dotX, lp.b);
      ctx.moveTo(lp.l, dotY); ctx.lineTo(lp.r, dotY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = COLORS.bg;
      ctx.strokeStyle = melted ? COLORS.coral : COLORS.emerald;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = melted ? COLORS.coral : COLORS.emerald;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Left axes frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(lp.l, lp.t, lw, lh);

      // ---- Right Panel Top: Master Share x0*(mu) Cliff Curve ----
      var rp = { l: splitX + 42, r: W - 18, t: 30, b: 196 };
      var rw = rp.r - rp.l, rh = rp.b - rp.t;
      var muPlotMax = Math.max(0.06, Math.min(0.12, muStar * 2.2));
      if (mu > muPlotMax * 0.92) muPlotMax = Math.min(0.12, mu * 1.15);

      function rx(mVal) { return rp.l + (Math.min(muPlotMax, mVal) / muPlotMax) * rw; }
      function ry(share) { return rp.b - share * rh; }

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("母本稳态份额 x₀*(μ)（N=" + N + "）", rp.l, 18);

      for (var yp = 0; yp <= 4; yp++) {
        var yy2 = ry(yp / 4);
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(rp.l, yy2); ctx.lineTo(rp.r, yy2); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.font = "10px monospace";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText((yp * 25) + "%", rp.l - 6, yy2);
      }

      // Shaded area under x0*(mu)
      ctx.fillStyle = "rgba(94, 184, 232, 0.16)";
      ctx.beginPath();
      ctx.moveTo(rx(0), rp.b);
      for (var k = 0; k <= 80; k++) {
        var mk = (k / 80) * muPlotMax;
        ctx.lineTo(rx(mk), ry(masterShare(N, mk, s)));
      }
      ctx.lineTo(rx(muPlotMax), rp.b);
      ctx.closePath();
      ctx.fill();

      // Master share curve
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (var k2 = 0; k2 <= 80; k2++) {
        var mk2 = (k2 / 80) * muPlotMax;
        var yk2 = ry(masterShare(N, mk2, s));
        if (k2 === 0) ctx.moveTo(rx(mk2), yk2); else ctx.lineTo(rx(mk2), yk2);
      }
      ctx.stroke();

      // Critical cliff marker mu*
      if (muStar <= muPlotMax) {
        var xCrit = rx(muStar);
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(xCrit, rp.t); ctx.lineTo(xCrit, rp.b); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = COLORS.gold;
        ctx.font = "10.5px monospace";
        ctx.textAlign = xCrit > rp.r - 58 ? "right" : "left";
        ctx.textBaseline = "top";
        ctx.fillText("μ*=" + (muStar * 100).toFixed(2) + "%", xCrit > rp.r - 58 ? xCrit - 4 : xCrit + 4, rp.t + 4);
      }

      // Current mu dot on cliff curve
      var curRx = rx(mu);
      var curRy = ry(x0);
      ctx.fillStyle = melted ? COLORS.coral : COLORS.emerald;
      ctx.beginPath();
      ctx.arc(curRx, curRy, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(rp.l, rp.t, rw, rh);

      ctx.fillStyle = COLORS.muted;
      ctx.font = "10px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("0%", rp.l, rp.b + 5);
      ctx.textAlign = "right";
      ctx.fillText((muPlotMax * 100).toFixed(1) + "%", rp.r, rp.b + 5);

      // ---- Right Panel Bottom: Population Composition Spectrum Bar ----
      var barTop = 236;
      var barH = 26;
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("实时种群序列构成（母本 vs 近邻突变 vs 随机云）", rp.l, barTop - 6);

      var nearShare, randomShare;
      if (melted) {
        nearShare = 0.04;
        randomShare = 0.96;
      } else {
        // Near-master mutant cloud fraction shrinks as mu approaches mu*
        var rem = Math.max(0, 1 - x0);
        var proximity = Math.max(0.12, Math.min(0.85, 1 - mu / muStar));
        nearShare = rem * proximity;
        randomShare = Math.max(0, rem - nearShare);
      }

      var wMaster = x0 * rw;
      var wNear = nearShare * rw;
      var wRand = Math.max(0, rw - wMaster - wNear);

      ctx.fillStyle = COLORS.blue;
      ctx.fillRect(rp.l, barTop, wMaster, barH);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(rp.l + wMaster, barTop, wNear, barH);
      ctx.fillStyle = COLORS.coral;
      ctx.fillRect(rp.l + wMaster + wNear, barTop, wRand, barH);

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(rp.l, barTop, rw, barH);

      // Legend beneath spectrum bar
      var legY = barTop + barH + 16;
      ctx.font = "10.5px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.blue;
      ctx.fillText("■ 母本 " + (x0 * 100).toFixed(1) + "%", rp.l, legY);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("■ 近邻 " + (nearShare * 100).toFixed(0) + "%", rp.l + 96, legY);
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("■ 随机云 " + (randomShare * 100).toFixed(0) + "%", rp.l + 184, legY);
    }

    function applyPreset(name, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      st.N = cfg.N;
      st.muPct = cfg.mu;
      st.s = cfg.s;
      if (sN) sN.value = cfg.N;
      if (sMu) sMu.value = cfg.mu;
      if (sS) sS.value = cfg.s;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-1b-preset") === name);
      }
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-1b");
    }

    function bind(el, key) {
      if (!el) return;
      el.addEventListener("input", function () {
        st[key] = parseFloat(el.value);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-1b");
      });
    }
    bind(sN, "N");
    bind(sMu, "muPct");
    bind(sS, "s");

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-1b-preset"), true);
        });
      })(presetBtns[i]);
    }

    window.addEventListener("resize", draw);
    applyPreset("safe", false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 1C: Protocell Survival Machine Arms Race (Naked / Predator / Shielded)
     ======================================================================== */
  var lab1c = (function () {
    var cvArena = document.getElementById("cv-1c-arena");
    var cvChart = document.getElementById("cv-1c-chart");
    if (!cvArena || !cvChart) return null;

    var KEYS = ["N", "P", "S"];
    var NAMES = { N: "裸露快复制子", P: "化学掠夺者", S: "护盾细胞膜" };
    var STRAT_COL = { N: COLORS.emerald, P: COLORS.coral, S: COLORS.blue };

    var sCw = document.getElementById("s1c-cw");
    var sE = document.getElementById("s1c-e");
    var oCw = document.getElementById("o1c-cw");
    var oE = document.getElementById("o1c-e");

    var btnPlay = document.getElementById("btn-1c-play");
    var btnStep = document.getElementById("btn-1c-step");
    var btnMutP = document.getElementById("btn-1c-mut-p");
    var btnMutS = document.getElementById("btn-1c-mut-s");
    var btnReset = document.getElementById("btn-1c-reset");
    var presetBtns = document.querySelectorAll("[data-1c-preset]");

    var tGen = document.getElementById("t1c-gen");
    var tStatus = document.getElementById("t1c-status");
    var tDom = document.getElementById("t1c-dom");
    var tDomSub = document.getElementById("t1c-dom-sub");
    var tFit = document.getElementById("t1c-fit");
    var tFitSub = document.getElementById("t1c-fit-sub");
    var tPred = document.getElementById("t1c-pred");
    var tPredSub = document.getElementById("t1c-pred-sub");
    var coach = document.getElementById("coach-1c");
    var verdict = document.getElementById("verdict-1c");

    var PRESETS = {
      peace:         { cw: 18, e: 65, s: { N: 0.85, P: 0.00, S: 0.15 }, preRun: 35 },
      predator_boom: { cw: 18, e: 65, s: { N: 0.85, P: 0.15, S: 0.00 }, preRun: 35 },
      protocell_win: { cw: 18, e: 65, s: { N: 0.65, P: 0.25, S: 0.10 }, preRun: 42 },
      high_cost:     { cw: 56, e: 65, s: { N: 0.50, P: 0.25, S: 0.25 }, preRun: 45 }
    };

    var params = { cw: 18, e: 65 };
    var shares = { N: 0.65, P: 0.25, S: 0.10 };
    var initialShares = { N: 0.65, P: 0.25, S: 0.10 };
    var gen = 0;
    var stopGen = 120;
    var history = [];
    var running = false;
    var rafId = null;
    var lastStepAt = 0;

    var ARENA_W = 380, ARENA_H = 330;
    var AGENTS_N = 72;
    var agents = [];
    var flashes = [];

    function buildMatrix(cw, e) {
      return {
        N: { N: 100, P: Math.max(0, 100 - 1.5 * e), S: 92 },
        P: { N: 78 + 1.1 * e, P: Math.max(10, 78 - 0.35 * e), S: Math.max(10, 70 - 0.25 * e) },
        S: { N: Math.max(5, 100 - cw), P: Math.max(5, 108 - cw), S: Math.max(5, 112 - cw) }
      };
    }

    function normalizeShares(obj) {
      var sum = 0;
      for (var i = 0; i < KEYS.length; i++) {
        obj[KEYS[i]] = Math.max(0, obj[KEYS[i]] || 0);
        sum += obj[KEYS[i]];
      }
      if (sum <= 0) {
        obj.N = 1; obj.P = 0; obj.S = 0; sum = 1;
      }
      for (var j = 0; j < KEYS.length; j++) obj[KEYS[j]] /= sum;
    }

    function computeMetrics() {
      var M = buildMatrix(params.cw, params.e);
      var fit = {};
      var avg = 0;
      for (var i = 0; i < KEYS.length; i++) {
        var k = KEYS[i];
        var f = 0;
        for (var j = 0; j < KEYS.length; j++) {
          f += shares[KEYS[j]] * M[k][KEYS[j]];
        }
        fit[k] = f;
        avg += shares[k] * f;
      }
      // Encounter rate of successful chemical predation (P hitting N)
      var predRate = 2 * shares.P * shares.N * (params.e / 90);
      return { fit: fit, avg: avg, predRate: predRate, M: M };
    }

    function initAgents() {
      agents = [];
      for (var i = 0; i < AGENTS_N; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 0.5 + Math.random() * 0.7;
        agents.push({
          x: 18 + Math.random() * (ARENA_W - 36),
          y: 28 + Math.random() * (ARENA_H - 52),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          type: "N"
        });
      }
    }

    function syncAgents() {
      if (agents.length === 0) initAgents();
      var counts = {};
      var assigned = 0;
      for (var i = 0; i < KEYS.length; i++) {
        var c = Math.round(shares[KEYS[i]] * AGENTS_N);
        counts[KEYS[i]] = c;
        assigned += c;
      }
      var maxK = "N";
      for (var m = 1; m < KEYS.length; m++) {
        if (shares[KEYS[m]] > shares[maxK]) maxK = KEYS[m];
      }
      counts[maxK] = Math.max(0, counts[maxK] + (AGENTS_N - assigned));

      var idx = 0;
      for (var k = 0; k < KEYS.length; k++) {
        var key = KEYS[k];
        for (var n = 0; n < counts[key] && idx < agents.length; n++) {
          agents[idx++].type = key;
        }
      }
    }

    function recordHistory() {
      var met = computeMetrics();
      history.push({
        gen: gen,
        N: shares.N,
        P: shares.P,
        S: shares.S,
        avg: met.avg
      });
      if (history.length > 130) history.shift();
      return met;
    }

    function stepReplicator(steps) {
      var n = steps || 1;
      for (var s = 0; s < n; s++) {
        var met = computeMetrics();
        var w0 = 35;
        var denom = Math.max(1, w0 + met.avg);
        for (var i = 0; i < KEYS.length; i++) {
          var k = KEYS[i];
          if (shares[k] > 0) {
            shares[k] = shares[k] * Math.max(0.01, w0 + met.fit[k]) / denom;
            if (shares[k] < 0.0005) shares[k] = 0;
          }
        }
        normalizeShares(shares);
        gen++;
        recordHistory();
      }
      syncAgents();
      updateTelemetry();
    }

    function updateTelemetry() {
      var met = computeMetrics();
      if (oCw) oCw.textContent = "−" + Math.round(params.cw);
      if (oE) oE.textContent = String(Math.round(params.e));
      if (tGen) tGen.textContent = "第 " + gen + " 代";
      if (tStatus) tStatus.textContent = running ? "军备竞赛演化中…" : (gen === 0 ? "就绪 · 点击开始演化" : "已暂停 · 可投放突变体");

      var sorted = KEYS.map(function (k) { return { k: k, v: shares[k] }; })
        .filter(function (x) { return x.v >= 0.01; })
        .sort(function (a, b) { return b.v - a.v; });

      if (tDom && sorted.length > 0) {
        tDom.textContent = NAMES[sorted[0].k] + " " + Math.round(sorted[0].v * 100) + "%";
        tDom.style.color = STRAT_COL[sorted[0].k];
      }
      if (tDomSub) {
        tDomSub.textContent = sorted.map(function (x) {
          return x.k + ":" + Math.round(x.v * 100) + "%";
        }).join(" · ");
      }
      if (tFit) tFit.textContent = met.avg.toFixed(1);
      if (tFitSub) tFitSub.textContent = "护盾自稳 " + (112 - params.cw) + " · 裸露基准 100";
      if (tPred) tPred.textContent = (met.predRate * 100).toFixed(1) + "%";
      if (tPredSub) tPredSub.textContent = shares.S > 0.7 ? "细胞膜已阻断掠夺链" : "掠夺者拆解裸露比率";

      var isOsc = params.cw > 20 && params.cw < 52 && params.e >= 35 && shares.N > 0.04 && shares.P > 0.04 && shares.S > 0.04;

      if (coach) {
        if (shares.S > 0.80) {
          coach.textContent = "护盾细胞膜已锁定海域（" + Math.round(shares.S * 100) + "%）！平均复制效率回升至 " + met.avg.toFixed(1) + "。现在点击「投放 5% 掠夺者」，验证它还能不能攻破细胞壁！";
        } else if (shares.N > 0.85 && shares.P < 0.01) {
          coach.textContent = "没有掠夺者时，护盾建墙代价白白拖慢繁殖，裸露派稳稳清场。立刻点击「投放 5% 掠夺者」，看裸露和平期如何在 20 代内崩盘！";
        } else if (shares.P > 0.80 && shares.S < 0.01) {
          coach.textContent = "掠夺者撕碎了裸露派并接管海域，却把整体平均效率拖跌到 " + met.avg.toFixed(1) + "。现在点击「投放 5% 护盾细胞膜」，亲眼见证生存机器逆袭！";
        } else if (params.cw >= 52) {
          coach.textContent = "当前建墙成本 c_w = " + Math.round(params.cw) + " 过高，护盾派造膜耗尽自身收益，反而被掠夺者淘汰。把 c_w 调回 20 以下，看防线如何重新生效。";
        } else if (isOsc) {
          coach.textContent = "中等建墙成本（c_w = " + Math.round(params.cw) + "）触发了「裸露—掠夺—护盾」首尾相克循环：掠夺清裸露、护盾克掠夺、裸露省成本反超护盾！";
        } else {
          coach.textContent = "继续推进代数或拖动「建墙成本 c_w」与「掠夺效率 e」，观察海域在和平裸露、掠夺清场、拉锯振荡与护盾锁定四种相态间切换。";
        }
      }

      if (verdict) {
        if (shares.S > 0.72) {
          verdict.textContent = "掠夺者掀翻裸露垄断后，带膜原始细胞靠免疫拆解与锁料反超，锁定生存机器。";
        } else if (shares.N > 0.82 && shares.P < 0.02) {
          verdict.textContent = "没有掠夺者时，建墙只是白白拖慢复制，裸露快复制子稳稳占据整片海域。";
        } else if (params.cw >= 52) {
          verdict.textContent = "建墙代价高到压垮复制收益时，护盾细胞膜反被淘汰，重甲并非总能胜出。";
        } else if (isOsc) {
          verdict.textContent = "中等建墙成本下，裸露、掠夺与护盾首尾相克，海洋陷入持久军备拉锯。";
        } else {
          verdict.textContent = "掠夺者靠拆解裸露对手迅速清场，却也把整片海域的平均复制效率拖进低谷。";
        }
      }
    }

    function drawArena() {
      var ctx = setupHiDPI(cvArena, ARENA_W, ARENA_H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Grid
      ctx.strokeStyle = "#16221c";
      ctx.lineWidth = 1;
      for (var gx = 38; gx < ARENA_W; gx += 38) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, ARENA_H); ctx.stroke();
      }
      for (var gy = 33; gy < ARENA_H; gy += 33) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(ARENA_W, gy); ctx.stroke();
      }

      // Move agents
      for (var i = 0; i < agents.length; i++) {
        var a = agents[i];
        if (running) {
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < 14 || a.x > ARENA_W - 14) a.vx *= -1;
          if (a.y < 28 || a.y > ARENA_H - 26) a.vy *= -1;
        }
      }

      // Sample predation / shield-deflect flashes
      if (running && Math.random() < 0.36) {
        for (var p = 0; p < agents.length; p++) {
          for (var q = p + 1; q < agents.length; q++) {
            var dx = agents[p].x - agents[q].x;
            var dy = agents[p].y - agents[q].y;
            if (dx * dx + dy * dy < 200) {
              var ta = agents[p].type, tb = agents[q].type;
              if ((ta === "P" && tb === "N") || (ta === "N" && tb === "P")) {
                flashes.push({ x: (agents[p].x + agents[q].x) / 2, y: (agents[p].y + agents[q].y) / 2, kind: "cleave", life: 1.0 });
                break;
              } else if ((ta === "P" && tb === "S") || (ta === "S" && tb === "P")) {
                flashes.push({ x: (agents[p].x + agents[q].x) / 2, y: (agents[p].y + agents[q].y) / 2, kind: "shield", life: 1.0 });
                break;
              }
            }
          }
          if (flashes.length > 16) { flashes.shift(); break; }
        }
      }

      // Draw flashes
      for (var f = flashes.length - 1; f >= 0; f--) {
        var fl = flashes[f];
        var r = 7 + (1 - fl.life) * 16;
        ctx.strokeStyle = fl.kind === "cleave"
          ? "rgba(242, 107, 91, " + (fl.life * 0.85).toFixed(2) + ")"
          : "rgba(94, 184, 232, " + (fl.life * 0.80).toFixed(2) + ")";
        ctx.lineWidth = fl.kind === "cleave" ? 2.2 : 1.7;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, r, 0, Math.PI * 2);
        ctx.stroke();
        fl.life -= 0.055;
        if (fl.life <= 0) flashes.splice(f, 1);
      }

      // Draw agents
      for (var j = 0; j < agents.length; j++) {
        var ag = agents[j];
        if (ag.type === "N") {
          // Naked emerald strand
          ctx.fillStyle = COLORS.emerald;
          ctx.beginPath();
          ctx.arc(ag.x, ag.y, 4.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (ag.type === "P") {
          // Chemical predator: sharp coral chevron / spike
          ctx.fillStyle = COLORS.coral;
          ctx.beginPath();
          ctx.moveTo(ag.x, ag.y - 6.2);
          ctx.lineTo(ag.x + 5.6, ag.y + 4.4);
          ctx.lineTo(ag.x, ag.y + 1.4);
          ctx.lineTo(ag.x - 5.6, ag.y + 4.4);
          ctx.closePath();
          ctx.fill();
        } else {
          // Protocell: inner genetic core + outer lipid/protein membrane ring
          ctx.fillStyle = "rgba(94, 184, 232, 0.14)";
          ctx.strokeStyle = COLORS.blue;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(ag.x, ag.y, 8.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = COLORS.emerald;
          ctx.beginPath();
          ctx.arc(ag.x, ag.y, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Header & legend
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("PROTOCELL OCEAN · N=" + AGENTS_N + " UNITS", 12, 18);

      ctx.fillStyle = "rgba(12, 18, 16, 0.84)";
      ctx.fillRect(0, ARENA_H - 22, ARENA_W, 22);
      ctx.font = "10.5px sans-serif";
      ctx.textBaseline = "middle";
      var ly = ARENA_H - 11;
      ctx.fillStyle = COLORS.emerald; ctx.fillText("● 裸露复制子 N", 10, ly);
      ctx.fillStyle = COLORS.coral;   ctx.fillText("▲ 化学掠夺者 P", 122, ly);
      ctx.fillStyle = COLORS.blue;    ctx.fillText("◎ 护盾细胞膜 S", 236, ly);
    }

    function drawChart() {
      var W = 460, H = 330;
      var ctx = setupHiDPI(cvChart, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 44, r: 16, t: 24, b: 22 };
      var topH = 170;
      var gapY = 26;
      var botTop = pad.t + topH + gapY;
      var botH = H - botTop - pad.b;
      var gw = W - pad.l - pad.r;

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("三方占比轨迹（绿=裸露 / 红=掠夺 / 蓝=护盾膜）", pad.l, 15);

      for (var p = 0; p <= 4; p++) {
        var yy = pad.t + (1 - p / 4) * topH;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(W - pad.r, yy); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText((p * 25) + "%", pad.l - 6, yy);
      }

      var maxPts = Math.max(45, history.length - 1);
      function xAt(idx) { return pad.l + (idx / maxPts) * gw; }

      for (var ki = 0; ki < KEYS.length; ki++) {
        var key = KEYS[ki];
        var present = false;
        for (var c = 0; c < history.length; c++) {
          if (history[c][key] > 0.002) { present = true; break; }
        }
        if (!present) continue;
        ctx.strokeStyle = STRAT_COL[key];
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var i = 0; i < history.length; i++) {
          var hx = xAt(i);
          var hy = pad.t + (1 - history[i][key]) * topH;
          if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.stroke();
        var li = history.length - 1;
        if (li >= 0) {
          ctx.fillStyle = STRAT_COL[key];
          ctx.beginPath();
          ctx.arc(xAt(li), pad.t + (1 - history[li][key]) * topH, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bottom panel: Average Replication Efficiency
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("海域群体平均复制效率 f̄(t)", pad.l, botTop - 6);

      var yLo = 30, yHi = 120;
      function yFit(v) {
        var cl = Math.max(yLo, Math.min(yHi, v));
        return botTop + (1 - (cl - yLo) / (yHi - yLo)) * botH;
      }

      // Reference dashed line at 100 (Naked Peace baseline)
      var y100 = yFit(100);
      ctx.strokeStyle = "rgba(82, 209, 160, 0.35)";
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(pad.l, y100); ctx.lineTo(W - pad.r, y100); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = COLORS.muted;
      ctx.font = "10px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText("100", pad.l - 6, y100);
      ctx.fillText("40", pad.l - 6, yFit(40));

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(pad.l, pad.t, gw, topH);
      ctx.strokeRect(pad.l, botTop, gw, botH);

      if (history.length > 0) {
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var j = 0; j < history.length; j++) {
          var fx = xAt(j);
          var fy = yFit(history[j].avg);
          if (j === 0) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy);
        }
        ctx.stroke();
        var lj = history.length - 1;
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath();
        ctx.arc(xAt(lj), yFit(history[lj].avg), 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop(ts) {
      if (running) {
        if (ts - lastStepAt > 130) {
          stepReplicator(1);
          lastStepAt = ts;
          if (gen >= stopGen) {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 继续演化";
            updateTelemetry();
          }
        }
      }
      drawArena();
      drawChart();
      if (running || flashes.length > 0) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function resetOcean(customShares, preRunSteps, autoStart) {
      running = false;
      gen = 0;
      stopGen = 120;
      history = [];
      flashes = [];
      var src = customShares || initialShares;
      shares = { N: src.N || 0, P: src.P || 0, S: src.S || 0 };
      normalizeShares(shares);
      initialShares = { N: shares.N, P: shares.P, S: shares.S };
      recordHistory();
      if (preRunSteps && preRunSteps > 0) {
        stepReplicator(preRunSteps);
        if (btnPlay) btnPlay.textContent = "▶ 继续演化";
      } else {
        syncAgents();
        updateTelemetry();
        if (btnPlay) btnPlay.textContent = "▶ 开始演化";
      }
      drawArena();
      drawChart();
      if (autoStart) {
        running = true;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停演化";
        lastStepAt = performance.now();
        ensureLoop();
      }
    }

    function applyPreset(name, autoStart, markTried, preRunOnInit) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      params.cw = cfg.cw;
      params.e = cfg.e;
      if (sCw) sCw.value = cfg.cw;
      if (sE) sE.value = cfg.e;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-1c-preset") === name);
      }
      resetOcean(cfg.s, preRunOnInit ? cfg.preRun : 0, !!autoStart);
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-1c");
    }

    function injectMutant(kind) {
      var amt = 0.05;
      for (var i = 0; i < KEYS.length; i++) shares[KEYS[i]] *= (1 - amt);
      shares[kind] += amt;
      normalizeShares(shares);
      recordHistory();
      syncAgents();
      updateTelemetry();
      running = true;
      stopGen = gen + 80;
      if (btnPlay) btnPlay.textContent = "⏸ 暂停演化";
      lastStepAt = performance.now();
      ensureLoop();
      if (window.Unboring) {
        window.Unboring.markLabTried("lab-1c");
        window.Unboring.toast("已向海域投放 5% " + NAMES[kind] + "，观察 80 代能否掀翻原有格局！");
      }
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (!running && gen >= stopGen) stopGen = gen + 80;
        running = !running;
        btnPlay.textContent = running ? "⏸ 暂停演化" : "▶ 继续演化";
        updateTelemetry();
        if (running) {
          lastStepAt = performance.now();
          ensureLoop();
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-1c");
      });
    }
    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 继续演化";
        stepReplicator(5);
        drawArena();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-1c");
      });
    }
    if (btnMutP) btnMutP.addEventListener("click", function () { injectMutant("P"); });
    if (btnMutS) btnMutS.addEventListener("click", function () { injectMutant("S"); });
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        resetOcean(initialShares, 0, false);
        if (window.Unboring) window.Unboring.markLabTried("lab-1c");
      });
    }

    function bindP(el, key) {
      if (!el) return;
      el.addEventListener("input", function () {
        params[key] = parseFloat(el.value);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        updateTelemetry();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-1c");
      });
    }
    bindP(sCw, "cw");
    bindP(sE, "e");

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-1c-preset"), true, true, false);
        });
      })(presetBtns[i]);
    }

    window.addEventListener("resize", function () { drawArena(); drawChart(); });
    initAgents();
    applyPreset("protocell_win", false, false, true);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     Bridge: Quiz "Jump to Simulation" Verification Events
     ======================================================================== */
  window.addEventListener("unboring:load-sim", function (e) {
    var d = (e && e.detail) || {};
    if (d.labId === "lab-1a" && lab1a && d.preset) {
      lab1a.applyPreset(d.preset, true, true, false);
    } else if (d.labId === "lab-1b" && lab1b && d.preset) {
      lab1b.applyPreset(d.preset, true);
    } else if (d.labId === "lab-1c" && lab1c && d.preset) {
      lab1c.applyPreset(d.preset, true, true, false);
    }
  });
})();
