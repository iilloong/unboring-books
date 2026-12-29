/* ==========================================================================
   《自私的基因》第 08 章 · 3 座实时交互仿真仪
   - LAB 8A: 觅母传播网络（48 节点聚类社交图 + 宿主生物生育力背离曲线）
   - LAB 8B: 基因的长臂探测仪（模式 1 寄生虫毒力权衡 / 模式 2 海狸水坝高度优化）
   - LAB 8C: 全书八站演化概念星图（可点击因果连线 + 跨站直达入口）
   ========================================================================== */
(function () {
  "use strict";

  var COLORS = {
    bg: "#0c1210",
    panel: "#141d19",
    grid: "#1b2822",
    axis: "#4b6658",
    text: "#d6e2db",
    muted: "#8ea398",
    coral: "#f26b5b",
    emerald: "#52d1a0",
    gold: "#f2b349",
    violet: "#b78bfa",
    sky: "#5eb8e8"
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

  function fmtSigned(n, digits) {
    var d = typeof digits === "number" ? digits : 1;
    var val = isFinite(n) ? n : 0;
    if (Math.abs(val) < 0.0005) {
      return (0).toFixed(d);
    }
    if (val > 0) return "+" + val.toFixed(d);
    return "−" + Math.abs(val).toFixed(d);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /* ========================================================================
     LAB 8A: Meme vs Gene 48-Node Clustered Social Network Simulator
     ======================================================================== */
  var lab8a = (function () {
    var cvNet = document.getElementById("cv-8a-net");
    var cvChart = document.getElementById("cv-8a-chart");
    if (!cvNet || !cvChart) return null;

    var sBeta = document.getElementById("s8a-beta");
    var sDelta = document.getElementById("s8a-delta");
    var sSbio = document.getElementById("s8a-sbio");
    var oBeta = document.getElementById("o8a-beta");
    var oDelta = document.getElementById("o8a-delta");
    var oSbio = document.getElementById("o8a-sbio");
    var chkLock = document.getElementById("chk-8a-lock");

    var btnPlay = document.getElementById("btn-8a-play");
    var btnStep = document.getElementById("btn-8a-step");
    var btnSeed = document.getElementById("btn-8a-seed");
    var btnReset = document.getElementById("btn-8a-reset");
    var presetBtns = document.querySelectorAll("[data-8a-preset]");

    var tShare = document.getElementById("t8a-share");
    var tTick = document.getElementById("t8a-tick");
    var tFert = document.getElementById("t8a-fert");
    var tReff = document.getElementById("t8a-reff");
    var tRegime = document.getElementById("t8a-regime");
    var tMut = document.getElementById("t8a-mut");
    var coach = document.getElementById("coach-8a");
    var verdict = document.getElementById("verdict-8a");

    var NET_W = 380, NET_H = 330;
    var CHART_W = 460, CHART_H = 330;
    var N = 48;

    var params = { beta: 0.55, delta: 0.07, sbio: 0.65, lock: false };
    var PRESETS = {
      sync:       { beta: 0.28, delta: 0.08, sbio: 0.00, lock: false, label: "基因同步观念" },
      anti_bio:   { beta: 0.55, delta: 0.07, sbio: 0.65, lock: false, label: "反生育热梗" },
      memeplex:   { beta: 0.38, delta: 0.03, sbio: 0.35, lock: true,  label: "高保真教条团块" },
      high_noise: { beta: 0.24, delta: 0.48, sbio: 0.10, lock: false, label: "高失真口耳相传" }
    };

    var nodes = [];
    var edges = [];
    var adj = [];
    var avgDeg = 4.6;
    var pulses = [];
    var history = [];
    var tick = 0;
    var stopTick = 80;
    var running = false;
    var rafId = null;
    var lastStepAt = 0;

    // Deterministic pseudo-random generator for clean layout topology
    function makePrng(seed) {
      var s = seed % 2147483647;
      if (s <= 0) s += 2147483646;
      return function () {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };
    }

    function buildNetwork() {
      var rand = makePrng(80842);
      nodes = [];
      edges = [];
      adj = [];
      var centers = [
        { x: 102, y: 104 },
        { x: 278, y: 102 },
        { x: 104, y: 224 },
        { x: 276, y: 226 }
      ];
      var perCluster = 12;
      var i, j, c;
      for (c = 0; c < 4; c++) {
        for (i = 0; i < perCluster; i++) {
          var ring = i < 4 ? 22 : 52;
          var ang = (i < 4 ? (i / 4) : ((i - 4) / 8)) * Math.PI * 2 + c * 0.45 + (rand() - 0.5) * 0.22;
          var rad = ring + (rand() - 0.5) * 10;
          var nx = clamp(centers[c].x + Math.cos(ang) * rad, 24, NET_W - 24);
          var ny = clamp(centers[c].y + Math.sin(ang) * rad, 34, NET_H - 36);
          nodes.push({ id: nodes.length, x: nx, y: ny, cluster: c, state: 0 });
          adj.push([]);
        }
      }

      var edgeSet = {};
      function addEdge(u, v) {
        if (u === v) return;
        var a = u < v ? u : v;
        var b = u < v ? v : u;
        var key = a + "_" + b;
        if (edgeSet[key]) return;
        edgeSet[key] = true;
        edges.push([a, b]);
        adj[a].push(b);
        adj[b].push(a);
      }

      // Connect each node to 3 nearest peers in its cluster
      for (c = 0; c < 4; c++) {
        var base = c * perCluster;
        for (i = 0; i < perCluster; i++) {
          var u = base + i;
          var dists = [];
          for (j = 0; j < perCluster; j++) {
            if (i === j) continue;
            var v = base + j;
            var dx = nodes[u].x - nodes[v].x;
            var dy = nodes[u].y - nodes[v].y;
            dists.push({ v: v, d: dx * dx + dy * dy });
          }
          dists.sort(function (p, q) { return p.d - q.d; });
          for (var k = 0; k < 3; k++) addEdge(u, dists[k].v);
        }
      }

      // Inter-cluster long-range bridges (small-world links)
      var bridges = [
        [2, 13], [5, 19], [9, 22],
        [4, 26], [8, 30], [11, 35],
        [15, 38], [18, 41], [21, 45],
        [25, 37], [29, 42], [33, 46],
        [1, 39], [14, 27]
      ];
      for (var b = 0; b < bridges.length; b++) {
        addEdge(bridges[b][0], bridges[b][1]);
      }

      var totalDeg = 0;
      for (i = 0; i < N; i++) totalDeg += adj[i].length;
      avgDeg = totalDeg / N;
    }

    function countStates() {
      var memeN = 0, mutN = 0, baseN = 0;
      for (var i = 0; i < N; i++) {
        if (nodes[i].state === 1) memeN++;
        else if (nodes[i].state === 2) mutN++;
        else baseN++;
      }
      var share = memeN / N;
      var mutShare = mutN / N;
      var fert = 1 - share * params.sbio;
      return { memeN: memeN, mutN: mutN, baseN: baseN, share: share, mutShare: mutShare, fert: fert };
    }

    function computeReff() {
      var effDelta = params.lock ? params.delta * 0.36 : params.delta;
      var loss = effDelta + 0.18 * params.sbio;
      if (loss < 0.005) loss = 0.005;
      return (0.32 * params.beta * avgDeg) / loss;
    }

    function recordHistory() {
      var c = countStates();
      history.push({ tick: tick, share: c.share, mutShare: c.mutShare, fert: c.fert });
      if (history.length > 90) history.shift();
      return c;
    }

    function stepSim(steps, emitPulses) {
      var n = steps || 1;
      for (var s = 0; s < n; s++) {
        var nextState = [];
        var i, j, nb, memeNbrs;
        for (i = 0; i < N; i++) nextState[i] = nodes[i].state;

        for (i = 0; i < N; i++) {
          var cur = nodes[i].state;
          memeNbrs = 0;
          var sources = [];
          for (j = 0; j < adj[i].length; j++) {
            nb = adj[i][j];
            if (nodes[nb].state === 1) {
              memeNbrs++;
              sources.push(nb);
            }
          }

          if (cur === 1) {
            // Biological vertical turnover penalty
            if (Math.random() < 0.18 * params.sbio) {
              nextState[i] = 0;
              continue;
            }
            // Cultural mutation or forgetting (reduced under memeplex lock)
            var dEff = (params.lock && memeNbrs >= 2) ? params.delta * 0.28 : params.delta;
            if (Math.random() < dEff) {
              nextState[i] = Math.random() < 0.58 ? 2 : 0;
            }
          } else {
            // Mutated fragment decays back to baseline unless re-infected
            if (cur === 2 && Math.random() < 0.45) {
              nextState[i] = 0;
            }
            // Horizontal social transmission along graph edges
            if (memeNbrs > 0) {
              var pCatch = 1 - Math.pow(1 - 0.32 * params.beta, memeNbrs);
              if (Math.random() < pCatch) {
                nextState[i] = 1;
                if (emitPulses && pulses.length < 24 && sources.length > 0) {
                  var src = sources[Math.floor(Math.random() * sources.length)];
                  pulses.push({ from: src, to: i, t: 0 });
                }
              }
            }
          }
        }

        for (i = 0; i < N; i++) nodes[i].state = nextState[i];
        tick++;
        recordHistory();
      }
      updateTelemetry();
    }

    function updateTelemetry() {
      var c = countStates();
      var reff = computeReff();

      if (oBeta) oBeta.textContent = params.beta.toFixed(2);
      if (oDelta) oDelta.textContent = params.delta.toFixed(2);
      if (oSbio) oSbio.textContent = params.sbio > 0 ? "−" + Math.round(params.sbio * 100) + "%" : "0%";

      if (tShare) tShare.textContent = Math.round(c.share * 100) + "%";
      if (tTick) tTick.textContent = "第 " + tick + " 轮（" + c.memeN + " / " + N + " 人）";
      if (tFert) {
        tFert.textContent = Math.round(c.fert * 100) + "%";
        tFert.style.color = c.fert < 0.72 ? COLORS.coral : COLORS.emerald;
      }
      if (tReff) {
        tReff.textContent = reff.toFixed(2);
        tReff.style.color = reff >= 1.0 ? COLORS.gold : COLORS.muted;
      }
      if (tRegime) {
        tRegime.textContent = reff >= 1.0 ? "R_eff > 1：观念可自主扩散" : "R_eff < 1：趋于变形消散";
      }
      if (tMut) tMut.textContent = Math.round(c.mutShare * 100) + "%";

      if (coach) {
        if (reff < 1.0) {
          coach.textContent = "当前有效传播数 R_eff = " + reff.toFixed(2) + " < 1：遗忘变形与生育损耗压过了社交传染，目标觅母正在萎缩。试着拉高 β 或降低 δ 跨过 1.0 临界线！";
        } else if (params.sbio >= 0.45 && c.share >= 0.45) {
          coach.textContent = "典型「观念反噬基因」现场！携带者生育率被砍 " + Math.round(params.sbio * 100) + "%（全群平均生育力跌至 " + Math.round(c.fert * 100) + "%），但横向传播仍把热梗推上了 " + Math.round(c.share * 100) + "%！";
        } else if (params.lock) {
          coach.textContent = "教条复合体互锁已启动：拥有 2 位以上同道邻居的节点会亮起金色保护环，遗忘与走样被压到极低，整个社区倾向长期锁死。";
        } else if (params.sbio === 0) {
          coach.textContent = "零生物生育惩罚：横向传播与生物适应度步调一致，观念迅速铺开的同时宿主平均生育力稳守 100%。";
        } else {
          coach.textContent = "R_eff = " + reff.toFixed(2) + " > 1：目标觅母正在借助集群桥梁向外蔓延。点击网络中的任意节点，可以直接手动播撒或清除观念！";
        }
      }

      if (verdict) {
        if (reff < 1.0) {
          verdict.textContent = "拷贝失真过高时，观念还没跑出朋友圈就已变形消散，无法站稳脚跟。";
        } else if (params.lock) {
          verdict.textContent = "邻里互锁压低遗忘率后，教条团块能排斥异见并长期锁死绝大多数节点。";
        } else if (params.sbio === 0) {
          verdict.textContent = "横向扩散与生物生育同向发力时，观念与基因形成双赢并迅速铺满网络。";
        } else {
          verdict.textContent = "只要横向传播跑赢遗忘与生育损耗，哪怕伤害基因的观念也能横扫人群。";
        }
      }
    }

    function drawNet() {
      var ctx = setupHiDPI(cvNet, NET_W, NET_H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, NET_W, NET_H);

      // Subtle cluster halos
      var halos = [
        { x: 102, y: 104 }, { x: 278, y: 102 },
        { x: 104, y: 224 }, { x: 276, y: 226 }
      ];
      var i;
      for (i = 0; i < halos.length; i++) {
        ctx.fillStyle = "rgba(82, 209, 160, 0.03)";
        ctx.beginPath();
        ctx.arc(halos[i].x, halos[i].y, 68, 0, Math.PI * 2);
        ctx.fill();
      }

      // Header text
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("SOCIAL NETWORK · N=" + N + " · <k>=" + avgDeg.toFixed(1), 12, 18);

      // Draw edges
      for (i = 0; i < edges.length; i++) {
        var u = nodes[edges[i][0]];
        var v = nodes[edges[i][1]];
        var bothMeme = u.state === 1 && v.state === 1;
        ctx.strokeStyle = bothMeme ? "rgba(242, 107, 91, 0.36)" : "rgba(92, 122, 106, 0.22)";
        ctx.lineWidth = bothMeme ? 1.4 : 0.95;
        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(v.x, v.y);
        ctx.stroke();
      }

      // Draw animated transmission pulses
      for (i = pulses.length - 1; i >= 0; i--) {
        var pl = pulses[i];
        var a = nodes[pl.from];
        var b = nodes[pl.to];
        var px = a.x + (b.x - a.x) * pl.t;
        var py = a.y + (b.y - a.y) * pl.t;
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
        pl.t += 0.085;
        if (pl.t >= 1) pulses.splice(i, 1);
      }

      // Draw nodes
      for (i = 0; i < N; i++) {
        var nd = nodes[i];
        if (nd.state === 1) {
          // Check memeplex lock halo
          if (params.lock) {
            var mCnt = 0;
            for (var j = 0; j < adj[i].length; j++) {
              if (nodes[adj[i][j]].state === 1) mCnt++;
            }
            if (mCnt >= 2) {
              ctx.strokeStyle = "rgba(242, 179, 73, 0.72)";
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(nd.x, nd.y, 8.2, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
          ctx.fillStyle = "rgba(242, 107, 91, 0.22)";
          ctx.beginPath();
          ctx.arc(nd.x, nd.y, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = COLORS.coral;
          ctx.beginPath();
          ctx.arc(nd.x, nd.y, 5.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (nd.state === 2) {
          ctx.strokeStyle = COLORS.violet;
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.arc(nd.x, nd.y, 4.8, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = COLORS.emerald;
          ctx.beginPath();
          ctx.arc(nd.x, nd.y, 4.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bottom legend
      ctx.font = "11px sans-serif";
      ctx.textBaseline = "middle";
      var ly = NET_H - 13;
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("● 务实基因", 12, ly);
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("◉ 目标觅母", 86, ly);
      ctx.fillStyle = COLORS.violet;
      ctx.fillText("◌ 失真碎片", 160, ly);
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = "right";
      ctx.fillText("点击节点可播种", NET_W - 12, ly);
    }

    function drawChart() {
      var ctx = setupHiDPI(cvChart, CHART_W, CHART_H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, CHART_W, CHART_H);

      var pad = { l: 46, r: 16, t: 24, b: 22 };
      var topH = 156;
      var gapY = 30;
      var botTop = pad.t + topH + gapY;
      var botH = CHART_H - botTop - pad.b;
      var gw = CHART_W - pad.l - pad.r;
      var maxPts = Math.max(36, history.length - 1);
      function xAt(idx) { return pad.l + (idx / maxPts) * gw; }

      // Top panel: Meme Share & Mutated Share
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("目标觅母占比（红） vs 失真变异（紫）", pad.l, 15);

      var p, yy;
      for (p = 0; p <= 4; p++) {
        yy = pad.t + (1 - p / 4) * topH;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(CHART_W - pad.r, yy); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText((p * 25) + "%", pad.l - 6, yy);
      }

      if (history.length > 0) {
        // Coral fill under meme share
        ctx.fillStyle = "rgba(242, 107, 91, 0.12)";
        ctx.beginPath();
        ctx.moveTo(xAt(0), pad.t + topH);
        var i;
        for (i = 0; i < history.length; i++) {
          ctx.lineTo(xAt(i), pad.t + (1 - history[i].share) * topH);
        }
        ctx.lineTo(xAt(history.length - 1), pad.t + topH);
        ctx.closePath();
        ctx.fill();

        // Mutated purple curve
        ctx.strokeStyle = COLORS.violet;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (i = 0; i < history.length; i++) {
          var mx = xAt(i);
          var my = pad.t + (1 - history[i].mutShare) * topH;
          if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
        }
        ctx.stroke();

        // Meme coral curve
        ctx.strokeStyle = COLORS.coral;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (i = 0; i < history.length; i++) {
          var hx = xAt(i);
          var hy = pad.t + (1 - history[i].share) * topH;
          if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.stroke();

        var li = history.length - 1;
        ctx.fillStyle = COLORS.coral;
        ctx.beginPath();
        ctx.arc(xAt(li), pad.t + (1 - history[li].share) * topH, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bottom panel: Host Biological Fertility
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("宿主平均生物生育力（基准 = 100%）", pad.l, botTop - 6);

      var yLo = 0.2, yHi = 1.05;
      function yFert(v) {
        var cl = clamp(v, yLo, yHi);
        return botTop + (1 - (cl - yLo) / (yHi - yLo)) * botH;
      }

      var fTicks = [0.25, 0.50, 0.75, 1.0];
      for (var t = 0; t < fTicks.length; t++) {
        var fv = fTicks[t];
        var fy = yFert(fv);
        ctx.strokeStyle = fv === 1.0 ? "rgba(82, 209, 160, 0.35)" : COLORS.grid;
        ctx.setLineDash(fv === 1.0 ? [4, 3] : []);
        ctx.beginPath(); ctx.moveTo(pad.l, fy); ctx.lineTo(CHART_W - pad.r, fy); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = fv === 1.0 ? COLORS.emerald : COLORS.muted;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(Math.round(fv * 100) + "%", pad.l - 6, fy);
      }

      if (history.length > 0) {
        var y100 = yFert(1.0);
        // Shaded bio-fitness penalty area between 100% and actual fertility
        ctx.fillStyle = "rgba(242, 107, 91, 0.14)";
        ctx.beginPath();
        ctx.moveTo(xAt(0), y100);
        for (var k = 0; k < history.length; k++) {
          ctx.lineTo(xAt(k), yFert(history[k].fert));
        }
        ctx.lineTo(xAt(history.length - 1), y100);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = COLORS.emerald;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (var m = 0; m < history.length; m++) {
          var fx = xAt(m);
          var fyy = yFert(history[m].fert);
          if (m === 0) ctx.moveTo(fx, fyy); else ctx.lineTo(fx, fyy);
        }
        ctx.stroke();

        var lm = history.length - 1;
        ctx.fillStyle = COLORS.emerald;
        ctx.beginPath();
        ctx.arc(xAt(lm), yFert(history[lm].fert), 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(pad.l, pad.t, gw, topH);
      ctx.strokeRect(pad.l, botTop, gw, botH);
    }

    function loop(ts) {
      if (running) {
        if (ts - lastStepAt > 175) {
          stepSim(1, true);
          lastStepAt = ts;
          if (tick >= stopTick) {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 继续传播";
          }
        }
      }
      drawNet();
      drawChart();
      if (running || pulses.length > 0) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function seedNodes(indices) {
      for (var i = 0; i < indices.length; i++) {
        var idx = indices[i];
        if (idx >= 0 && idx < N) nodes[idx].state = 1;
      }
    }

    function resetNetwork(preWarmTicks, autoStart) {
      running = false;
      if (btnPlay) btnPlay.textContent = "▶ 开始传播";
      tick = 0;
      stopTick = 80;
      history = [];
      pulses = [];
      for (var i = 0; i < N; i++) nodes[i].state = 0;
      // Seed 6 initial carriers across 2 clusters so contagion starts immediately
      seedNodes([0, 1, 2, 12, 13, 24]);
      recordHistory();
      if (preWarmTicks > 0) {
        stepSim(preWarmTicks, false);
      } else {
        updateTelemetry();
      }
      drawNet();
      drawChart();
      if (autoStart) {
        running = true;
        stopTick = tick + 65;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停传播";
        lastStepAt = performance.now();
        ensureLoop();
      }
    }

    function applyPreset(name, autoStart, markTried, preWarm) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      params.beta = cfg.beta;
      params.delta = cfg.delta;
      params.sbio = cfg.sbio;
      params.lock = cfg.lock;
      if (sBeta) sBeta.value = Math.round(cfg.beta * 100);
      if (sDelta) sDelta.value = Math.round(cfg.delta * 100);
      if (sSbio) sSbio.value = Math.round(cfg.sbio * 100);
      if (chkLock) chkLock.checked = cfg.lock;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-8a-preset") === name);
      }
      resetNetwork(typeof preWarm === "number" ? preWarm : 0, !!autoStart);
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-8a");
    }

    function clearPresetHighlight() {
      for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
    }

    if (sBeta) {
      sBeta.addEventListener("input", function () {
        params.beta = parseInt(sBeta.value, 10) / 100;
        clearPresetHighlight();
        updateTelemetry();
        if (window.Unboring) window.Unboring.markLabTried("lab-8a");
      });
    }
    if (sDelta) {
      sDelta.addEventListener("input", function () {
        params.delta = parseInt(sDelta.value, 10) / 100;
        clearPresetHighlight();
        updateTelemetry();
        if (window.Unboring) window.Unboring.markLabTried("lab-8a");
      });
    }
    if (sSbio) {
      sSbio.addEventListener("input", function () {
        params.sbio = parseInt(sSbio.value, 10) / 100;
        clearPresetHighlight();
        updateTelemetry();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-8a");
      });
    }
    if (chkLock) {
      chkLock.addEventListener("change", function () {
        params.lock = !!chkLock.checked;
        clearPresetHighlight();
        updateTelemetry();
        drawNet();
        if (window.Unboring) window.Unboring.markLabTried("lab-8a");
      });
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (!running && tick >= stopTick) stopTick = tick + 65;
        running = !running;
        btnPlay.textContent = running ? "⏸ 暂停传播" : "▶ 继续传播";
        if (running) {
          lastStepAt = performance.now();
          ensureLoop();
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-8a");
      });
    }
    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 继续传播";
        stepSim(5, true);
        ensureLoop();
        if (window.Unboring) window.Unboring.markLabTried("lab-8a");
      });
    }
    if (btnSeed) {
      btnSeed.addEventListener("click", function () {
        var added = 0;
        for (var i = 0; i < N && added < 6; i++) {
          var idx = Math.floor(Math.random() * N);
          if (nodes[idx].state !== 1) {
            nodes[idx].state = 1;
            added++;
          }
        }
        recordHistory();
        updateTelemetry();
        running = true;
        stopTick = tick + 55;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停传播";
        lastStepAt = performance.now();
        ensureLoop();
        if (window.Unboring) {
          window.Unboring.markLabTried("lab-8a");
          window.Unboring.toast("已向社交网络投放新一批热梗种子！");
        }
      });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        resetNetwork(0, false);
        if (window.Unboring) window.Unboring.markLabTried("lab-8a");
      });
    }

    // Click node on network canvas to toggle meme manually
    cvNet.addEventListener("click", function (ev) {
      var rect = cvNet.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = ((ev.clientX - rect.left) / rect.width) * NET_W;
      var y = ((ev.clientY - rect.top) / rect.height) * NET_H;
      var best = -1, bestD = 260;
      for (var i = 0; i < N; i++) {
        var dx = nodes[i].x - x;
        var dy = nodes[i].y - y;
        var d2 = dx * dx + dy * dy;
        if (d2 < bestD) { bestD = d2; best = i; }
      }
      if (best >= 0) {
        nodes[best].state = nodes[best].state === 1 ? 0 : 1;
        recordHistory();
        updateTelemetry();
        drawNet();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-8a");
      }
    });
    cvNet.style.cursor = "pointer";

    for (var b = 0; b < presetBtns.length; b++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-8a-preset"), true, true, 0);
        });
      })(presetBtns[b]);
    }

    buildNetwork();
    // Pre-warm 12 ticks on initial load so both network and divergence chart render vividly immediately
    applyPreset("anti_bio", false, false, 12);
    window.addEventListener("resize", function () { drawNet(); drawChart(); });

    return {
      applyPreset: function (name) { applyPreset(name, true, true, 0); }
    };
  })();

  /* ========================================================================
     LAB 8B: Extended Phenotype Dual-Mode Probe
     Mode 1: Parasite Virulence Trade-off (Horizontal vs Vertical)
     Mode 2: Beaver Dam Height Optimization
     ======================================================================== */
  var lab8b = (function () {
    var cv = document.getElementById("cv-8b");
    if (!cv) return null;

    var btnModeP = document.getElementById("btn-8b-mode-p");
    var btnModeB = document.getElementById("btn-8b-mode-b");
    var boxP = document.getElementById("ctrl-8b-parasite");
    var boxB = document.getElementById("ctrl-8b-beaver");
    var presetBtns = document.querySelectorAll("[data-8b-preset]");

    var sPvert = document.getElementById("s8b-pvert");
    var sV = document.getElementById("s8b-v");
    var sB0 = document.getElementById("s8b-b0");
    var oPvert = document.getElementById("o8b-pvert");
    var oV = document.getElementById("o8b-v");
    var oB0 = document.getElementById("o8b-b0");

    var sH = document.getElementById("s8b-h");
    var sPred = document.getElementById("s8b-pred");
    var sFlood = document.getElementById("s8b-flood");
    var oH = document.getElementById("o8b-h");
    var oPred = document.getElementById("o8b-pred");
    var oFlood = document.getElementById("o8b-flood");

    var k1 = document.getElementById("k8b-1"), t1 = document.getElementById("t8b-1"), sub1 = document.getElementById("s8b-1");
    var k2 = document.getElementById("k8b-2"), t2 = document.getElementById("t8b-2"), sub2 = document.getElementById("s8b-2");
    var k3 = document.getElementById("k8b-3"), t3 = document.getElementById("t8b-3"), sub3 = document.getElementById("s8b-3");
    var k4 = document.getElementById("k8b-4"), t4 = document.getElementById("t8b-4"), sub4 = document.getElementById("s8b-4");
    var coach = document.getElementById("coach-8b");
    var verdict = document.getElementById("verdict-8b");

    var st = {
      mode: "parasite",
      pvert: 0.05,
      v: 0.68,
      b0: 3.2,
      h: 1.45,
      pred: 1.2,
      flood: 1.0
    };

    var MU0 = 0.50, ALPHA = 0.80, F0 = 3.2, GAMMA = 0.90;

    function horizTerm(v, pvert, b0) {
      return (1 - pvert) * (b0 * v) / (MU0 + ALPHA * v * v * v * v);
    }
    function vertTerm(v, pvert) {
      return pvert * F0 * (1 - GAMMA * v);
    }
    function totalR0(v, pvert, b0) {
      return horizTerm(v, pvert, b0) + vertTerm(v, pvert);
    }
    function findOptVirulence(pvert, b0) {
      var bestV = 0, bestR = totalR0(0, pvert, b0);
      for (var i = 1; i <= 200; i++) {
        var vv = i / 200;
        var rr = totalR0(vv, pvert, b0);
        if (rr > bestR) { bestR = rr; bestV = vv; }
      }
      return { vStar: bestV, rStar: bestR };
    }

    function damBenefit(h, pred) {
      return 100 * pred * (h * h) / (h * h + 1.0);
    }
    function damCost(h, flood) {
      return flood * (6 * h * h + 3 * h * h * h);
    }
    function damNet(h, pred, flood) {
      return damBenefit(h, pred) - damCost(h, flood);
    }
    function findOptHeight(pred, flood) {
      var bestH = 0, bestW = damNet(0, pred, flood);
      for (var i = 1; i <= 300; i++) {
        var hh = (i / 300) * 3.0;
        var ww = damNet(hh, pred, flood);
        if (ww > bestW) { bestW = ww; bestH = hh; }
      }
      return { hStar: bestH, wStar: bestW };
    }

    function drawParasiteMode(ctx, W, H) {
      var pvert = st.pvert, v = st.v, b0 = st.b0;
      var opt = findOptVirulence(pvert, b0);
      var rCur = totalR0(v, pvert, b0);
      var pCrit = (b0 / MU0) / (b0 / MU0 + F0 * GAMMA);
      var isSymbiosis = opt.vStar < 0.03;
      var hostFert = Math.max(0, 1 - GAMMA * v);

      // Update UI text
      if (oPvert) oPvert.textContent = Math.round(pvert * 100) + "%";
      if (oV) oV.textContent = Math.round(v * 100) + "%";
      if (oB0) oB0.textContent = b0.toFixed(1);

      if (k1) k1.textContent = "演化最优毒力 v*";
      if (t1) { t1.textContent = Math.round(opt.vStar * 100) + "%"; t1.style.color = isSymbiosis ? COLORS.emerald : COLORS.coral; }
      if (sub1) sub1.textContent = "温和相变阈值 p_crit ≈ " + Math.round(pCrit * 100) + "%";

      if (k2) k2.textContent = "当前试探再生数 R_0";
      if (t2) { t2.textContent = rCur.toFixed(2); t2.style.color = COLORS.gold; }
      if (sub2) sub2.textContent = "理论峰值 R_0* = " + opt.rStar.toFixed(2);

      if (k3) k3.textContent = "宿主残余生育力";
      if (t3) { t3.textContent = Math.round(hostFert * 100) + "%"; t3.style.color = hostFert < 0.5 ? COLORS.coral : COLORS.emerald; }
      if (sub3) sub3.textContent = "按试探毒力 v = " + Math.round(v * 100) + "% 估算";

      if (k4) k4.textContent = "演化关系裁定";
      if (t4) {
        t4.textContent = isSymbiosis ? "温和共生（线粒体式）" : (opt.vStar > 0.55 ? "致命神经劫持" : "中度寄生剥削");
        t4.style.color = isSymbiosis ? COLORS.emerald : (opt.vStar > 0.55 ? COLORS.coral : COLORS.gold);
      }
      if (sub4) sub4.textContent = isSymbiosis ? "垂直共享生殖出口" : "水平出口与宿主脱钩";

      if (coach) {
        if (isSymbiosis) {
          coach.textContent = "垂直占比 " + Math.round(pvert * 100) + "% 已越过相变线 " + Math.round(pCrit * 100) + "%！此时寄生虫必须搭宿主的卵细胞才能传代，任何伤害都会拉低 R_0，自然选择直接将最优毒力压归 0%。";
        } else if (v > opt.vStar + 0.12) {
          coach.textContent = "你试探的毒力 v = " + Math.round(v * 100) + "% 过头了！虽然水平传染加快，但宿主死得太快把 R_0 拉低到了 " + rCur.toFixed(2) + "（低于峰值 " + opt.rStar.toFixed(2) + "）。";
        } else {
          coach.textContent = "水平出口占 " + Math.round((1 - pvert) * 100) + "%，寄生虫基因不靠宿主后代传代，自然选择将毒力推高至 v* = " + Math.round(opt.vStar * 100) + "%——这正是柳叶吸虫劫持蚂蚁爬草尖的底层算盘。";
        }
      }
      if (verdict) {
        verdict.textContent = isSymbiosis
          ? "垂直传播占比越过阈值后，伤害宿主等于自断后路，最优毒力归零共生。"
          : "水平出口让寄生虫无须顾忌宿主死活，最优毒力停在强力劫持区间。";
      }

      // ---- Left Panel: Biological Route Schematic ----
      var lx0 = 16, lw = 304, ly0 = 16, lh = H - 32;
      ctx.fillStyle = "#101815";
      ctx.strokeStyle = "#24352d";
      ctx.lineWidth = 1;
      ctx.fillRect(lx0, ly0, lw, lh);
      ctx.strokeRect(lx0, ly0, lw, lh);

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("TRANSMISSION EXIT · 传播出口解剖", lx0 + 12, ly0 + 20);

      // Horizontal vs Vertical split bar
      var barX = lx0 + 12, barY = ly0 + 30, barW = lw - 24, barH = 12;
      var hFrac = 1 - pvert;
      ctx.fillStyle = COLORS.coral;
      ctx.fillRect(barX, barY, barW * hFrac, barH);
      ctx.fillStyle = COLORS.emerald;
      ctx.fillRect(barX + barW * hFrac, barY, barW * pvert, barH);

      ctx.font = "10.5px monospace";
      ctx.fillStyle = COLORS.coral;
      ctx.textAlign = "left";
      ctx.fillText("水平 " + Math.round(hFrac * 100) + "%", barX, barY + 25);
      ctx.fillStyle = COLORS.emerald;
      ctx.textAlign = "right";
      ctx.fillText("垂直 " + Math.round(pvert * 100) + "%", barX + barW, barY + 25);

      if (isSymbiosis) {
        // Draw vertical cellular lineage (Mitochondria symbiosis)
        var cx = lx0 + lw / 2;
        var yTop = ly0 + 112, yBot = ly0 + 220;
        // Parent cell
        ctx.strokeStyle = COLORS.emerald;
        ctx.lineWidth = 2;
        ctx.fillStyle = "rgba(82, 209, 160, 0.08)";
        ctx.beginPath(); ctx.ellipse(cx, yTop, 54, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Mitochondria inside parent
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath(); ctx.ellipse(cx - 18, yTop - 4, 11, 5.5, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 16, yTop + 6, 11, 5.5, -0.4, 0, Math.PI * 2); ctx.fill();

        // Vertical inheritance arrows
        ctx.strokeStyle = COLORS.emerald;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(cx - 22, yTop + 34); ctx.lineTo(cx - 46, yBot - 30); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 22, yTop + 34); ctx.lineTo(cx + 46, yBot - 30); ctx.stroke();

        // Two healthy offspring cells
        var kids = [cx - 56, cx + 56];
        for (var ki = 0; ki < 2; ki++) {
          ctx.fillStyle = "rgba(82, 209, 160, 0.08)";
          ctx.beginPath(); ctx.ellipse(kids[ki], yBot, 40, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = COLORS.gold;
          ctx.beginPath(); ctx.ellipse(kids[ki] - 9, yBot, 8, 4.2, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(kids[ki] + 10, yBot + 4, 8, 4.2, -0.3, 0, Math.PI * 2); ctx.fill();
        }

        ctx.fillStyle = COLORS.emerald;
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("随宿主卵细胞垂直传代：命运彻底绑定", cx, ly0 + lh - 16);
      } else {
        // Draw Lancet Fluke hijacking ant climbing grass blade toward sheep
        var gx0 = lx0 + 54, gyBot = ly0 + lh - 38;
        // Grass blade curving up
        ctx.strokeStyle = "#3f8d65";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(gx0, gyBot);
        ctx.quadraticCurveTo(gx0 + 18, gyBot - 82, gx0 + 76, gyBot - 150);
        ctx.stroke();
        // Second small leaf
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gx0 + 14, gyBot - 34);
        ctx.quadraticCurveTo(gx0 - 16, gyBot - 68, gx0 - 24, gyBot - 102);
        ctx.stroke();

        // Ant position climbs higher with virulence v
        var climb = 0.25 + 0.72 * clamp(opt.vStar, 0.1, 1);
        var antX = (1 - climb) * (1 - climb) * gx0 + 2 * (1 - climb) * climb * (gx0 + 18) + climb * climb * (gx0 + 76);
        var antY = (1 - climb) * (1 - climb) * gyBot + 2 * (1 - climb) * climb * (gyBot - 82) + climb * climb * (gyBot - 150);

        // Neural hijack waves around ant head
        ctx.strokeStyle = "rgba(242, 107, 91, 0.65)";
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(antX + 6, antY - 6, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(242, 107, 91, 0.30)";
        ctx.beginPath(); ctx.arc(antX + 6, antY - 6, 18, 0, Math.PI * 2); ctx.stroke();

        // Stylized ant (3 segments)
        ctx.fillStyle = "#e8efe9";
        ctx.beginPath(); ctx.arc(antX - 7, antY + 4, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(antX, antY - 1, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COLORS.coral;
        ctx.beginPath(); ctx.arc(antX + 6, antY - 6, 3.8, 0, Math.PI * 2); ctx.fill();

        // Target definitive host box (Sheep / next host)
        var sx = lx0 + lw - 88, sy = ly0 + 104;
        ctx.strokeStyle = COLORS.gold;
        ctx.fillStyle = "rgba(242, 179, 73, 0.10)";
        ctx.lineWidth = 1.5;
        ctx.fillRect(sx, sy, 74, 48);
        ctx.strokeRect(sx, sy, 74, 48);
        ctx.fillStyle = COLORS.gold;
        ctx.font = "bold 11.5px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("终宿主绵羊", sx + 37, sy + 22);
        ctx.fillStyle = COLORS.muted;
        ctx.font = "10px monospace";
        ctx.fillText("水平跳槽出口", sx + 37, sy + 38);

        // Dashed hijack arrow
        ctx.strokeStyle = COLORS.coral;
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(antX + 14, antY - 8); ctx.lineTo(sx - 4, sy + 22); ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = COLORS.coral;
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("脑虫劫持蚂蚁爬草尖：v* = " + Math.round(opt.vStar * 100) + "%", lx0 + lw / 2, ly0 + lh - 14);
      }

      // ---- Right Panel: R_0(v) Optimization Curve ----
      var rp = { l: 382, r: W - 24, t: 36, b: H - 48 };
      var rw = rp.r - rp.l, rh = rp.b - rp.t;
      var yMax = Math.max(4.5, Math.ceil((opt.rStar + 0.8) * 2) / 2);
      function rx(vv) { return rp.l + vv * rw; }
      function ry(val) { return rp.b - (clamp(val, 0, yMax) / yMax) * rh; }

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("基本再生数 R_0(v) 权衡曲线（总值 = 水平 + 垂直）", rp.l, 20);

      // Grid
      var stepY = yMax > 6 ? 2 : 1;
      for (var yv = 0; yv <= yMax + 0.01; yv += stepY) {
        var py = ry(yv);
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(rp.l, py); ctx.lineTo(rp.r, py); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.font = "10.5px monospace";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(yv.toFixed(0), rp.l - 7, py);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var xp = 0; xp <= 100; xp += 25) {
        var xx = rx(xp / 100);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(xx, rp.t); ctx.lineTo(xx, rp.b); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(xp + "%", xx, rp.b + 8);
      }
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11.5px sans-serif";
      ctx.fillText("寄生虫毒力与行为操纵强度 v", rp.l + rw / 2, H - 15);

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(rp.l, rp.t); ctx.lineTo(rp.l, rp.b); ctx.lineTo(rp.r, rp.b); ctx.stroke();

      // Plot horizontal component (dashed coral)
      ctx.strokeStyle = "rgba(242, 107, 91, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      var s;
      for (s = 0; s <= 100; s++) {
        var sv = s / 100;
        var hy = ry(horizTerm(sv, pvert, b0));
        if (s === 0) ctx.moveTo(rx(sv), hy); else ctx.lineTo(rx(sv), hy);
      }
      ctx.stroke();

      // Plot vertical component (dashed emerald)
      ctx.strokeStyle = "rgba(82, 209, 160, 0.55)";
      ctx.beginPath();
      for (s = 0; s <= 100; s++) {
        var sv2 = s / 100;
        var vy = ry(vertTerm(sv2, pvert));
        if (s === 0) ctx.moveTo(rx(sv2), vy); else ctx.lineTo(rx(sv2), vy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Plot total R_0(v) solid thick gold curve
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (s = 0; s <= 100; s++) {
        var sv3 = s / 100;
        var ty = ry(totalR0(sv3, pvert, b0));
        if (s === 0) ctx.moveTo(rx(sv3), ty); else ctx.lineTo(rx(sv3), ty);
      }
      ctx.stroke();

      // Optimal v* marker
      var ox = rx(opt.vStar), oy = ry(opt.rStar);
      ctx.strokeStyle = "rgba(242, 179, 73, 0.5)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, rp.b); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.bg;
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(ox, oy, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // User probe v marker
      var ux = rx(v), uy = ry(rCur);
      ctx.fillStyle = COLORS.sky;
      ctx.beginPath(); ctx.arc(ux, uy, 5, 0, Math.PI * 2); ctx.fill();

      // Compact top legend
      ctx.font = "11px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("━ 综合 R_0(v)   ◎ 最优 v*=" + Math.round(opt.vStar * 100) + "%", rp.r - 4, rp.t + 4);
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("┄ 水平项", rp.r - 78, rp.t + 20);
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("┄ 垂直项", rp.r - 4, rp.t + 20);
    }

    function drawBeaverMode(ctx, W, H) {
      var h = st.h, pred = st.pred, flood = st.flood;
      var opt = findOptHeight(pred, flood);
      var bCur = damBenefit(h, pred);
      var cCur = damCost(h, flood);
      var wCur = bCur - cCur;
      var collapsed = wCur < 0;

      if (oH) oH.textContent = h.toFixed(2) + " m";
      if (oPred) oPred.textContent = pred.toFixed(1) + "×";
      if (oFlood) oFlood.textContent = flood.toFixed(1) + "×";

      if (k1) k1.textContent = "演化最优坝高 h*";
      if (t1) { t1.textContent = opt.hStar.toFixed(2) + " m"; t1.style.color = COLORS.gold; }
      if (sub1) sub1.textContent = "理论最高净收益 " + fmtSigned(opt.wStar, 1);

      if (k2) k2.textContent = "当前池塘安全收益 B(h)";
      if (t2) { t2.textContent = fmtSigned(bCur, 1); t2.style.color = COLORS.emerald; }
      if (sub2) sub2.textContent = "隐蔽洞口 + 安全浮运林木";

      if (k3) k3.textContent = "筑坝与抗洪成本 C(h)";
      if (t3) { t3.textContent = "−" + cCur.toFixed(1); t3.style.color = COLORS.coral; }
      if (sub3) sub3.textContent = "水压与维修开销按 h²~h³ 飙升";

      if (k4) k4.textContent = "筑坝等位基因净收益";
      if (t4) {
        t4.textContent = fmtSigned(wCur, 1);
        t4.style.color = collapsed ? COLORS.coral : (Math.abs(h - opt.hStar) < 0.25 ? COLORS.emerald : COLORS.gold);
      }
      if (sub4) sub4.textContent = collapsed ? "能耗崩盘：会被选择淘汰" : (Math.abs(h - opt.hStar) < 0.25 ? "贴近自然选择最优点" : "偏离最佳工程高度");

      if (coach) {
        if (collapsed) {
          coach.textContent = "警告！坝高 " + h.toFixed(2) + " m 虽把池塘安全拉到 " + fmtSigned(bCur, 1) + "，但流体静压与维修能耗飙到 −" + cCur.toFixed(1) + "，净收益跌成 " + fmtSigned(wCur, 1) + "，疯狂筑坝基因必被淘汰。";
        } else if (Math.abs(h - opt.hStar) < 0.22) {
          coach.textContent = "正中自然选择甜点区 h* ≈ " + opt.hStar.toFixed(2) + " m！海狸基因不长在木头里，却借收益与成本的算术把体外水坝雕塑到最佳尺寸。";
        } else if (h < opt.hStar) {
          coach.textContent = "当前坝高 " + h.toFixed(2) + " m 偏低，池塘太浅难以淹没巢穴入口；向右拉高水坝，观察绿线 B(h) 上升如何快过红线 C(h)。";
        } else {
          coach.textContent = "当前坝高 " + h.toFixed(2) + " m 已越过最优点 h* = " + opt.hStar.toFixed(2) + " m，继续加高带来的安全边际收益早已饱和，能耗红线正在陡峭反超！";
        }
      }
      if (verdict) {
        verdict.textContent = collapsed
          ? "水坝过高导致水压与维修能耗暴涨，净收益跌破零线，过度筑坝会被淘汰。"
          : "筑坝基因像雕塑器官一样权衡池塘收益与建造成本，把水坝锁在最佳高度。";
      }

      // ---- Left Panel: Beaver Dam Cross-Section Blueprint ----
      var lx0 = 16, lw = 304, ly0 = 16, lh = H - 32;
      ctx.fillStyle = "#101815";
      ctx.strokeStyle = "#24352d";
      ctx.lineWidth = 1;
      ctx.fillRect(lx0, ly0, lw, lh);
      ctx.strokeRect(lx0, ly0, lw, lh);

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("BEAVER POND CROSS-SECTION · h=" + h.toFixed(2) + "m", lx0 + 12, ly0 + 20);

      var bedY = ly0 + lh - 46;
      var damX = lx0 + 210;
      var maxDamPx = 148;
      var damPx = (h / 3.0) * maxDamPx;
      var waterPx = Math.max(8, damPx * 0.88);
      var pondTop = bedY - waterPx;
      var pondLeft = lx0 + 18 + (1 - h / 3.0) * 86;

      // Ground bank & riverbed
      ctx.fillStyle = "#1c2822";
      ctx.fillRect(lx0 + 1, bedY, lw - 2, 45);
      ctx.strokeStyle = "#3b5246";
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(lx0 + 1, bedY); ctx.lineTo(lx0 + lw - 1, bedY); ctx.stroke();

      // Flooded safe pond behind dam
      ctx.fillStyle = "rgba(94, 184, 232, 0.28)";
      ctx.beginPath();
      ctx.moveTo(pondLeft, bedY);
      ctx.lineTo(pondLeft + 24, pondTop);
      ctx.lineTo(damX, pondTop);
      ctx.lineTo(damX, bedY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.sky;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(pondLeft + 24, pondTop); ctx.lineTo(damX, pondTop); ctx.stroke();

      // Downstream shallow creek
      ctx.fillStyle = "rgba(94, 184, 232, 0.16)";
      ctx.fillRect(damX + 20, bedY - 10, lx0 + lw - (damX + 21), 10);

      // Beaver lodge dome on left side of pond
      var lodgeX = lx0 + 96;
      ctx.fillStyle = "#6e4e2e";
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(lodgeX, bedY, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.text;
      ctx.font = "10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(waterPx > 26 ? "水下安全巢" : "巢口暴露!", lodgeX, bedY - 26);

      // Forest trees on left shore
      var tx = lx0 + 34;
      ctx.strokeStyle = "#52d1a0";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx, bedY); ctx.lineTo(tx, bedY - 46); ctx.stroke();
      ctx.fillStyle = "rgba(82, 209, 160, 0.35)";
      ctx.beginPath(); ctx.arc(tx, bedY - 52, 14, 0, Math.PI * 2); ctx.fill();

      // Mud & log dam structure
      ctx.fillStyle = collapsed ? "rgba(242, 107, 91, 0.45)" : "#8c5c2b";
      ctx.strokeStyle = collapsed ? COLORS.coral : COLORS.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(damX - 8, bedY);
      ctx.lineTo(damX, bedY - damPx);
      ctx.lineTo(damX + 16, bedY - damPx);
      ctx.lineTo(damX + 26, bedY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Hydrostatic pressure arrows pushing on dam
      if (damPx > 18) {
        ctx.strokeStyle = collapsed ? COLORS.coral : COLORS.sky;
        ctx.lineWidth = 1.4;
        var arrows = Math.min(4, Math.max(1, Math.round(h * 1.3)));
        for (var ai = 0; ai < arrows; ai++) {
          var ay = bedY - 12 - (ai / Math.max(1, arrows)) * (waterPx - 14);
          var alen = 14 + (bedY - ay) * 0.16;
          ctx.beginPath(); ctx.moveTo(damX - 6 - alen, ay); ctx.lineTo(damX - 6, ay); ctx.stroke();
        }
      }

      ctx.fillStyle = collapsed ? COLORS.coral : COLORS.emerald;
      ctx.font = "bold 11.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(collapsed ? "水压与维修透支！净收益 " + fmtSigned(wCur, 1) : "池塘水域收益 vs 筑坝能耗：净 " + fmtSigned(wCur, 1), lx0 + lw / 2, ly0 + lh - 14);

      // ---- Right Panel: B(h), C(h), W(h) Curves ----
      var rp = { l: 382, r: W - 24, t: 36, b: H - 48 };
      var rw = rp.r - rp.l, rh = rp.b - rp.t;
      var yMin = -80, yMax = 180;
      function rx(hh) { return rp.l + (hh / 3.0) * rw; }
      function ry(val) { return rp.t + (1 - (clamp(val, yMin, yMax) - yMin) / (yMax - yMin)) * rh; }

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("安全收益 B(h) · 筑坝成本 C(h) · 净收益 W(h)", rp.l, 20);

      var yTicks = [-80, -40, 0, 40, 80, 120, 160];
      for (var yi = 0; yi < yTicks.length; yi++) {
        var yv = yTicks[yi];
        var py = ry(yv);
        ctx.strokeStyle = yv === 0 ? "#476656" : COLORS.grid;
        ctx.setLineDash(yv === 0 ? [4, 4] : []);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(rp.l, py); ctx.lineTo(rp.r, py); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = yv === 0 ? COLORS.text : COLORS.muted;
        ctx.font = "10.5px monospace";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(yv > 0 ? "+" + yv : String(yv), rp.l - 6, py);
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var xh = 0; xh <= 30; xh += 5) {
        var hv = xh / 10;
        var xx = rx(hv);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(xx, rp.t); ctx.lineTo(xx, rp.b); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(hv.toFixed(1) + "m", xx, rp.b + 8);
      }
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11.5px sans-serif";
      ctx.fillText("海狸水坝修建高度 h（米）", rp.l + rw / 2, H - 15);

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(rp.l, rp.t); ctx.lineTo(rp.l, rp.b); ctx.lineTo(rp.r, rp.b); ctx.stroke();

      // Benefit curve (emerald)
      var s, hh;
      ctx.strokeStyle = "rgba(82, 209, 160, 0.72)";
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (s = 0; s <= 120; s++) {
        hh = (s / 120) * 3.0;
        if (s === 0) ctx.moveTo(rx(hh), ry(damBenefit(hh, pred)));
        else ctx.lineTo(rx(hh), ry(damBenefit(hh, pred)));
      }
      ctx.stroke();

      // Cost curve (coral)
      ctx.strokeStyle = "rgba(242, 107, 91, 0.72)";
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (s = 0; s <= 120; s++) {
        hh = (s / 120) * 3.0;
        if (s === 0) ctx.moveTo(rx(hh), ry(damCost(hh, flood)));
        else ctx.lineTo(rx(hh), ry(damCost(hh, flood)));
      }
      ctx.stroke();

      // Net fitness W(h) curve (bold gold)
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (s = 0; s <= 120; s++) {
        hh = (s / 120) * 3.0;
        if (s === 0) ctx.moveTo(rx(hh), ry(damNet(hh, pred, flood)));
        else ctx.lineTo(rx(hh), ry(damNet(hh, pred, flood)));
      }
      ctx.stroke();

      // Optimal h* bullseye
      var ox = rx(opt.hStar), oy = ry(opt.wStar);
      ctx.strokeStyle = "rgba(242, 179, 73, 0.5)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, rp.b); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.bg;
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(ox, oy, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // User h probe dot
      var ux = rx(h), uy = ry(wCur);
      ctx.fillStyle = collapsed ? COLORS.coral : COLORS.sky;
      ctx.beginPath(); ctx.arc(ux, uy, 5.2, 0, Math.PI * 2); ctx.fill();

      // Legend
      ctx.font = "11px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("━ 收益 B(h)", rp.l + 8, rp.t + 4);
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("━ 成本 C(h)", rp.l + 84, rp.t + 4);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("━ 净值 W(h)  ◎ h*=" + opt.hStar.toFixed(2) + "m", rp.l + 160, rp.t + 4);
    }

    function draw() {
      var W = 800, H = 330;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);
      if (st.mode === "parasite") drawParasiteMode(ctx, W, H);
      else drawBeaverMode(ctx, W, H);
    }

    function setMode(mode, markTried) {
      st.mode = mode === "beaver" ? "beaver" : "parasite";
      if (boxP) boxP.style.display = st.mode === "parasite" ? "" : "none";
      if (boxB) boxB.style.display = st.mode === "beaver" ? "" : "none";
      if (btnModeP) btnModeP.classList.toggle("primary", st.mode === "parasite");
      if (btnModeB) btnModeB.classList.toggle("primary", st.mode === "beaver");
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-8b");
    }

    var PRESETS = {
      fluke_horiz:  { mode: "parasite", pvert: 5,  v: 68, b0: 32 },
      vertical_sym: { mode: "parasite", pvert: 92, v: 4,  b0: 32 },
      beaver_opt:   { mode: "beaver",   h: 145, pred: 12, flood: 10 },
      beaver_over:  { mode: "beaver",   h: 290, pred: 12, flood: 13 }
    };

    function applyPreset(name, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      if (cfg.mode === "parasite") {
        st.pvert = cfg.pvert / 100;
        st.v = cfg.v / 100;
        st.b0 = cfg.b0 / 10;
        if (sPvert) sPvert.value = cfg.pvert;
        if (sV) sV.value = cfg.v;
        if (sB0) sB0.value = cfg.b0;
      } else {
        st.h = cfg.h / 100;
        st.pred = cfg.pred / 10;
        st.flood = cfg.flood / 10;
        if (sH) sH.value = cfg.h;
        if (sPred) sPred.value = cfg.pred;
        if (sFlood) sFlood.value = cfg.flood;
      }
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-8b-preset") === name);
      }
      setMode(cfg.mode, markTried);
    }

    function clearPreset() {
      for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
    }

    if (btnModeP) btnModeP.addEventListener("click", function () { clearPreset(); setMode("parasite", true); });
    if (btnModeB) btnModeB.addEventListener("click", function () { clearPreset(); setMode("beaver", true); });

    function bindRange(el, fn) {
      if (!el) return;
      el.addEventListener("input", function () {
        fn(parseFloat(el.value));
        clearPreset();
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-8b");
      });
    }
    bindRange(sPvert, function (val) { st.pvert = val / 100; });
    bindRange(sV,     function (val) { st.v = val / 100; });
    bindRange(sB0,    function (val) { st.b0 = val / 10; });
    bindRange(sH,     function (val) { st.h = val / 100; });
    bindRange(sPred,  function (val) { st.pred = val / 10; });
    bindRange(sFlood, function (val) { st.flood = val / 10; });

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-8b-preset"), true);
        });
      })(presetBtns[i]);
    }

    applyPreset("fluke_horiz", false);
    window.addEventListener("resize", draw);

    return {
      applyPreset: function (name) { applyPreset(name, true); }
    };
  })();

  /* ========================================================================
     LAB 8C: Full-Book 8-Station Evolution Concept Constellation
     ======================================================================== */
  var lab8c = (function () {
    var cv = document.getElementById("cv-8c");
    if (!cv) return null;

    var nodeBtns = document.querySelectorAll("[data-8c-node]");
    var tTitle = document.getElementById("t8c-title");
    var tCh = document.getElementById("t8c-ch");
    var tRule = document.getElementById("t8c-rule");
    var tAxis = document.getElementById("t8c-axis");
    var tLinks = document.getElementById("t8c-links");
    var tNeighbors = document.getElementById("t8c-neighbors");
    var linkJump = document.getElementById("link-8c-jump");
    var coach = document.getElementById("coach-8c");
    var verdict = document.getElementById("verdict-8c");

    var W = 800, H = 360;

    var STATIONS = [
      {
        id: 1, code: "01", name: "原始汤复制子", short: "原始汤复制子",
        ch: "对应原著第 1–2 章", href: "../ch01/",
        rule: "寿命 × 繁殖力 × 保真度", axis: "起点：化学复制竞赛",
        x: 90, y: 240, color: "#52d1a0",
        verdict: "物理稳定性与复制三定律一旦启动，自然选择便在无生命海洋中自行运转。",
        detail: "从无机分子的稳定性出发，只要出现能以自身为模板拷贝的复制子，寿命、繁殖力与保真度三性状便自动开启竞争——它既是第 02 站 DNA 的前身，也在第 08 站化身为文化觅母。"
      },
      {
        id: 2, code: "02", name: "不朽螺旋", short: "不朽螺旋",
        ch: "对应原著第 3–4 章", href: "../ch02/",
        rule: "跨代重组中的平均胜率", axis: "载体与拷贝：基因单位",
        x: 192, y: 112, color: "#5eb8e8",
        verdict: "减数分裂代代拆散个体基因组合，唯独短小稳定的等位基因跨越千年不朽。",
        detail: "赛艇桨手选拔揭示为何自然选择以基因而非个体记分：个体只活一世，减数分裂会打乱配对，只有能跨无数船舱稳定提升胜率的等位基因才会留在基因库中。"
      },
      {
        id: 3, code: "03", name: "生存机器", short: "生存机器",
        ch: "对应原著第 4 章", href: "../ch03/",
        rule: "实时反馈 + 内部模拟预演", axis: "控制权外包：神经与大脑",
        x: 342, y: 78, color: "#5eb8e8",
        verdict: "基因反应慢如世代更替，只好把实时决策外包给能推演未来的神经系统。",
        detail: "基因以代为节拍，捕食者却以秒为单位扑来。演化把即时控制权交给大脑与内部模拟——这份远见最终在第 08 站意外赋予人类反叛自私复制子的筹码。"
      },
      {
        id: 4, code: "04", name: "汉密尔顿法则", short: "汉密尔顿法则",
        ch: "对应原著第 6–7 章", href: "../ch04/",
        rule: "r · B > C（亲缘利他算术）", axis: "跨躯壳结算：血缘合作",
        x: 306, y: 256, color: "#52d1a0",
        verdict: "亲缘牺牲的底层账本很直接：基因在另一具身体里救下了自己的拷贝。",
        detail: "用亲缘系数 r 拆解家族利他与工蜂不育；它不仅在第 06 站引爆母子断奶冲突，也在第 08 站解释了柳叶吸虫脑虫为何愿为 r=1 的克隆同胞赴死。"
      },
      {
        id: 5, code: "05", name: "鹰鸽 ESS", short: "鹰鸽 ESS",
        ch: "对应原著第 5 章", href: "../ch05/",
        rule: "p* = (V+2T)/(C+2T) · 领地公约", axis: "对抗均衡：演化博弈论",
        x: 492, y: 174, color: "#f26b5b",
        verdict: "自然选择不保证群体总分最高，只锁死任何稀有叛徒都占不到便宜的均衡。",
        detail: "梅纳德·史密斯的 ESS 拆穿了物种克制的错觉：在非亲缘冲突里，均衡点往往低于全员和平，而领地主这类不对称标签无需裁判就能让流血清零。"
      },
      {
        id: 6, code: "06", name: "世代与两性", short: "世代与两性",
        ch: "对应原著第 8–9 章", href: "../ch06/",
        rule: "精卵不对称 · 投资边际冲突", axis: "家庭内部博弈：亲代与两性",
        x: 536, y: 290, color: "#b78bfa",
        verdict: "母子与伴侣各自捧着不同的基因账本，温情家庭背后藏着精密的投资拉锯。",
        detail: "把第 04 站亲缘不对称与第 05 站 ESS 合在一起，就能看懂幼崽为何在断奶期故意夸大饥饿、以及雄雌配子体积差如何催生出两性策略相位震荡。"
      },
      {
        id: 7, code: "07", name: "重复囚徒困境", short: "重复囚徒困境",
        ch: "对应原著第 10、12 章", href: "../ch07/",
        rule: "未来阴影 w · 一报还一报", axis: "陌生人合作：互惠演化",
        x: 644, y: 102, color: "#52d1a0",
        verdict: "当陌生人注定反复重逢，善良、报复与宽容让互惠合作无需血缘也能立足。",
        detail: "把第 05 站的单次博弈拉长到重复相遇，未来阴影让一报还一报击败奸诈背叛；同样的长期绑定逻辑在第 08 站让垂直传播的寄生虫演变为线粒体。"
      },
      {
        id: 8, code: "08", name: "觅母与延伸表型", short: "觅母与延伸表型",
        ch: "对应原著第 11、13 章", href: "../ch08/",
        rule: "R_eff > 1 · 垂直共享出口", axis: "终章跃迁：破界与反叛",
        x: 710, y: 244, color: "#f2b349",
        verdict: "从原始汤复制子到延伸表型与觅母，全书八站都遵循同一条复制算术。",
        detail: "基因的触角伸出皮肤筑起海狸水坝、劫持蚂蚁神经；而人脑里的观念脱离 DNA 开启横向复制。唯有看穿这两类复制子的算盘，人类才能凭远见发起反叛。"
      }
    ];

    var BRIDGES = [
      { a: 1, b: 2, label: "双螺旋接棒", cpY: 0 },
      { a: 1, b: 8, label: "三定律重启为觅母", cpY: 396 },
      { a: 2, b: 3, label: "外包实时控制", cpY: 0 },
      { a: 2, b: 4, label: "减数分裂给出 r", cpY: 0 },
      { a: 3, b: 5, label: "条件策略博弈", cpY: 0 },
      { a: 3, b: 8, label: "模拟大脑反叛复制子", cpY: 28 },
      { a: 4, b: 6, label: "亲缘差引爆断奶战", cpY: 0 },
      { a: 4, b: 8, label: "脑虫牺牲救 r=1 同胞", cpY: 215 },
      { a: 5, b: 6, label: "ESS 延展至两性", cpY: 0 },
      { a: 5, b: 7, label: "单次升级为重复博弈", cpY: 0 },
      { a: 7, b: 8, label: "长期绑定走向共生", cpY: 0 }
    ];

    var activeId = 8;
    var hoverId = -1;

    function getStation(id) {
      for (var i = 0; i < STATIONS.length; i++) {
        if (STATIONS[i].id === id) return STATIONS[i];
      }
      return STATIONS[7];
    }

    function getConnected(id) {
      var list = [];
      for (var i = 0; i < BRIDGES.length; i++) {
        if (BRIDGES[i].a === id) list.push({ other: BRIDGES[i].b, label: BRIDGES[i].label, br: BRIDGES[i] });
        else if (BRIDGES[i].b === id) list.push({ other: BRIDGES[i].a, label: BRIDGES[i].label, br: BRIDGES[i] });
      }
      return list;
    }

    function draw() {
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle naturalist star-chart grid & concentric arcs
      ctx.strokeStyle = "#16221c";
      ctx.lineWidth = 1;
      var r;
      for (r = 95; r <= 340; r += 82) {
        ctx.beginPath();
        ctx.arc(400, 195, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(20, 195); ctx.lineTo(W - 20, 195); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(400, 18); ctx.lineTo(400, H - 18); ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("CONSTELLATION MAP · 点击任意站点点亮全书因果连线", 16, 20);

      var conn = getConnected(activeId);
      var neighborSet = {};
      var i;
      for (i = 0; i < conn.length; i++) neighborSet[conn[i].other] = true;

      // Draw all bridges (dim first, active on top)
      for (var pass = 0; pass < 2; pass++) {
        for (i = 0; i < BRIDGES.length; i++) {
          var br = BRIDGES[i];
          var isAct = br.a === activeId || br.b === activeId;
          if ((pass === 0 && isAct) || (pass === 1 && !isAct)) continue;
          var sa = getStation(br.a);
          var sb = getStation(br.b);
          var midX = (sa.x + sb.x) / 2;
          var midY = br.cpY ? br.cpY : (sa.y + sb.y) / 2;

          ctx.strokeStyle = isAct ? "rgba(242, 179, 73, 0.82)" : "rgba(92, 122, 106, 0.24)";
          ctx.lineWidth = isAct ? 2.4 : 1.2;
          ctx.setLineDash(br.cpY && !isAct ? [4, 4] : []);
          ctx.beginPath();
          ctx.moveTo(sa.x, sa.y);
          if (br.cpY) ctx.quadraticCurveTo(midX, br.cpY, sb.x, sb.y);
          else ctx.lineTo(sb.x, sb.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Draw pill label along active bridge midpoint
          if (isAct) {
            var lx = br.cpY ? (0.25 * sa.x + 0.5 * midX + 0.25 * sb.x) : midX;
            var ly = br.cpY ? (0.25 * sa.y + 0.5 * br.cpY + 0.25 * sb.y) : midY;
            ctx.font = "10.5px sans-serif";
            var tw = ctx.measureText(br.label).width + 12;
            ctx.fillStyle = "rgba(12, 18, 16, 0.92)";
            ctx.strokeStyle = "rgba(242, 179, 73, 0.55)";
            ctx.lineWidth = 1;
            ctx.fillRect(lx - tw / 2, ly - 10, tw, 20);
            ctx.strokeRect(lx - tw / 2, ly - 10, tw, 20);
            ctx.fillStyle = "#f7d99c";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(br.label, lx, ly);
          }
        }
      }

      // Draw 8 station nodes
      for (i = 0; i < STATIONS.length; i++) {
        var st = STATIONS[i];
        var isFocus = st.id === activeId;
        var isNbr = !!neighborSet[st.id];
        var isHov = st.id === hoverId;

        if (isFocus) {
          ctx.fillStyle = "rgba(242, 179, 73, 0.16)";
          ctx.beginPath(); ctx.arc(st.x, st.y, 28, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = COLORS.gold;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(st.x, st.y, 22, 0, Math.PI * 2); ctx.stroke();
        } else if (isNbr || isHov) {
          ctx.strokeStyle = st.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(st.x, st.y, 20, 0, Math.PI * 2); ctx.stroke();
        }

        // Core disk
        ctx.fillStyle = isFocus ? st.color : (isNbr ? "#1b2822" : "#121a17");
        ctx.strokeStyle = (isFocus || isNbr || isHov) ? st.color : "#394d42";
        ctx.lineWidth = isFocus ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Number inside node
        ctx.fillStyle = isFocus ? "#0b100e" : ((isNbr || isHov) ? COLORS.text : COLORS.muted);
        ctx.font = "bold 12px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(st.code, st.x, st.y + 0.5);

        // Station short title below or above node
        var labelY = (st.id === 3 || st.id === 7) ? st.y - 26 : st.y + 29;
        ctx.fillStyle = isFocus ? COLORS.gold : (isNbr ? COLORS.text : COLORS.muted);
        ctx.font = (isFocus ? "bold " : "") + "12px sans-serif";
        ctx.fillText(st.short, st.x, labelY);
      }
    }

    function selectStation(id, markTried) {
      var st = getStation(id);
      activeId = st.id;
      var conn = getConnected(st.id);

      for (var i = 0; i < nodeBtns.length; i++) {
        nodeBtns[i].classList.toggle("active", parseInt(nodeBtns[i].getAttribute("data-8c-node"), 10) === activeId);
      }

      if (tTitle) tTitle.textContent = st.code + " · " + st.name;
      if (tCh) tCh.textContent = st.ch;
      if (tRule) tRule.textContent = st.rule;
      if (tAxis) tAxis.textContent = st.axis;
      if (tLinks) tLinks.textContent = conn.length + " 条因果连线";

      var nbrCodes = [];
      var bridgeDesc = [];
      for (var k = 0; k < conn.length; k++) {
        var nb = getStation(conn[k].other);
        nbrCodes.push(nb.code);
        bridgeDesc.push(nb.code + " " + nb.short + "（" + conn[k].label + "）");
      }
      if (tNeighbors) tNeighbors.textContent = "直连：" + nbrCodes.join(" · ");
      if (linkJump) {
        linkJump.setAttribute("href", st.href);
        linkJump.textContent = st.id === 8 ? "当前就在第 08 站" : ("前往第 " + st.code + " 站：" + st.short + " →");
      }
      if (coach) {
        coach.textContent = "【" + st.code + " " + st.name + "】" + st.detail + " 因果桥梁：" + bridgeDesc.join("；") + "。";
      }
      if (verdict) verdict.textContent = st.verdict;

      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-8c");
    }

    function hitNode(ev) {
      var rect = cv.getBoundingClientRect();
      if (!rect.width || !rect.height) return -1;
      var x = ((ev.clientX - rect.left) / rect.width) * W;
      var y = ((ev.clientY - rect.top) / rect.height) * H;
      for (var i = 0; i < STATIONS.length; i++) {
        var dx = STATIONS[i].x - x;
        var dy = STATIONS[i].y - y;
        if (dx * dx + dy * dy <= 28 * 28) return STATIONS[i].id;
      }
      return -1;
    }

    cv.addEventListener("click", function (ev) {
      var hit = hitNode(ev);
      if (hit > 0) selectStation(hit, true);
    });
    cv.addEventListener("mousemove", function (ev) {
      var hit = hitNode(ev);
      cv.style.cursor = hit > 0 ? "pointer" : "default";
      if (hit !== hoverId) {
        hoverId = hit;
        draw();
      }
    });
    cv.addEventListener("mouseleave", function () {
      if (hoverId !== -1) { hoverId = -1; draw(); }
    });

    for (var b = 0; b < nodeBtns.length; b++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          selectStation(parseInt(btn.getAttribute("data-8c-node"), 10), true);
        });
      })(nodeBtns[b]);
    }

    selectStation(8, false);
    window.addEventListener("resize", draw);

    return {
      selectStation: function (id) { selectStation(id, true); }
    };
  })();

  /* ========================================================================
     Bridge: Quiz "Jump to Simulation" Verification Events
     ======================================================================== */
  window.addEventListener("unboring:load-sim", function (e) {
    var d = (e && e.detail) || {};
    if (d.labId === "lab-8a" && lab8a && d.preset) {
      lab8a.applyPreset(d.preset);
    } else if (d.labId === "lab-8b" && lab8b && d.preset) {
      lab8b.applyPreset(d.preset);
    } else if (d.labId === "lab-8c" && lab8c && d.preset) {
      var num = parseInt(String(d.preset).replace("station_", ""), 10);
      lab8c.selectStation(isNaN(num) ? 8 : num);
    }
  });
})();
